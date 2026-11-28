using System.Globalization;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Common;
using Microsoft.IdentityModel.Tokens;
using MongoDB.Bson;

namespace AccrueMerit.Service.Users;

public sealed record JwtSettings(
    SymmetricSecurityKey AccessKey, SymmetricSecurityKey RefreshKey,
    TimeSpan AccessLifetime, TimeSpan RefreshLifetime, string LegacyPasswordSecret)
{
    public static JwtSettings Read(Func<string, string?> read) => new(
        ReadKey("JWT_SECRET_ACCESS_TOKEN", read),
        ReadKey("JWT_SECRET_REFRESH_TOKEN", read),
        ReadLifetime("ACCESS_TOKEN_EXPIRES_IN", read, TimeSpan.FromHours(2)),
        ReadLifetime("REFRESH_TOKEN_EXPIRES_IN", read, TimeSpan.FromDays(100)),
        read("PASSWORD_SECRET") is { Length: > 0 } secret ? secret : "accrue-merit-secret");

    public static TokenValidationParameters Validation(SymmetricSecurityKey key) => new()
    {
        IssuerSigningKey = key,
        ValidateIssuerSigningKey = true,
        ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
        ValidateIssuer = false,
        ValidateAudience = false,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero
    };

    private static SymmetricSecurityKey ReadKey(string name, Func<string, string?> read)
    {
        var key = Encoding.UTF8.GetBytes(read(name) ?? "");
        if (key.Length < 32)
            throw new InvalidOperationException($"{name} must contain at least 32 bytes for HS256.");
        return new SymmetricSecurityKey(key);
    }

    private static TimeSpan ReadLifetime(string name, Func<string, string?> read, TimeSpan defaultValue)
    {
        var value = read(name);
        if (string.IsNullOrEmpty(value))
            return defaultValue;

        // jsonwebtoken interprets an environment string like "3600" as milliseconds.
        var match = Regex.Match(value, @"^(\d+(?:\.\d+)?|\.\d+)\s*([a-z]*)$", RegexOptions.IgnoreCase);
        if (match.Success && double.TryParse(match.Groups[1].Value, NumberStyles.AllowDecimalPoint,
                CultureInfo.InvariantCulture, out var amount))
        {
            var multiplier = match.Groups[2].Value.ToLowerInvariant() switch
            {
                "" or "ms" or "msec" or "msecs" or "millisecond" or "milliseconds" => 1,
                "s" or "sec" or "secs" or "second" or "seconds" => 1000,
                "m" or "min" or "mins" or "minute" or "minutes" => 60_000,
                "h" or "hr" or "hrs" or "hour" or "hours" => 3_600_000,
                "d" or "day" or "days" => 86_400_000,
                "w" or "week" or "weeks" => 604_800_000,
                "y" or "yr" or "yrs" or "year" or "years" => 31_557_600_000,
                _ => 0
            };
            var milliseconds = amount * multiplier;
            if (milliseconds >= 1000 && milliseconds < TimeSpan.MaxValue.TotalMilliseconds)
                return TimeSpan.FromMilliseconds(milliseconds);
        }

        throw new InvalidOperationException($"{name} must be a lifetime of at least one second, such as '120m' or '100d'.");
    }
}

public sealed record TokenPair(
    [property: JsonPropertyName("access_token")] string AccessToken,
    [property: JsonPropertyName("refresh_token")] string RefreshToken);

public sealed class TokenService(JwtSettings options, TimeProvider clock)
{
    public const string UserClaim = "user_id";
    public const string InvalidAccess = "Access token không hợp lệ hoặc đã hết hạn";
    private const string InvalidRefresh = "Refresh token không hợp lệ hoặc đã hết hạn";

    public (TokenPair Pair, RefreshToken Record) Issue(string userId)
    {
        var now = clock.GetUtcNow();
        var issuedAt = now.ToUnixTimeSeconds();
        var refreshExpiry = (now + options.RefreshLifetime).ToUnixTimeSeconds();
        var access = Sign(userId, 0, issuedAt, (now + options.AccessLifetime).ToUnixTimeSeconds(), options.AccessKey);
        var refresh = Sign(userId, 1, issuedAt, refreshExpiry, options.RefreshKey);

        return (new TokenPair(access, refresh), new RefreshToken
        {
            Token = refresh,
            UserId = userId,
            CreatedAt = now.UtcDateTime,
            IssuedAt = issuedAt,
            ExpiresAt = refreshExpiry
        });
    }

    public string ReadRefreshUser(string? token)
    {
        if (string.IsNullOrEmpty(token))
            throw AppError.Unauthorized("Refresh token không được gửi kèm");

        try
        {
            var handler = new JwtSecurityTokenHandler { MapInboundClaims = false };
            var principal = handler.ValidateToken(token, JwtSettings.Validation(options.RefreshKey), out _);
            return ReadUserId(principal, "1") ?? throw AppError.Unauthorized(InvalidRefresh);
        }
        catch (Exception ex) when (ex is SecurityTokenException or ArgumentException)
        {
            throw AppError.Unauthorized(InvalidRefresh);
        }
    }

    public static string? ReadUserId(ClaimsPrincipal? principal, string tokenType)
    {
        var id = principal?.FindFirst(UserClaim)?.Value;
        return principal?.FindFirst("token_type")?.Value == tokenType && ObjectId.TryParse(id, out var objectId)
            ? objectId.ToString()
            : null;
    }

    private static string Sign(string userId, int type, long issuedAt, long expiresAt, SymmetricSecurityKey key)
    {
        var payload = new JwtPayload
        {
            [UserClaim] = userId,
            ["token_type"] = type,
            [JwtRegisteredClaimNames.Iat] = issuedAt,
            [JwtRegisteredClaimNames.Exp] = expiresAt,
            [JwtRegisteredClaimNames.Jti] = Guid.NewGuid().ToString("N")
        };
        var header = new JwtHeader(new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(header, payload));
    }
}
