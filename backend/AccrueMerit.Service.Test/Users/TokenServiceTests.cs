using System.IdentityModel.Tokens.Jwt;
using AccrueMerit.Service.Common;
using AccrueMerit.Service.Users;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace AccrueMerit.Service.Test.Users;

public sealed class TokenServiceTests
{
    private const string UserId = "644500000000000000000001";
    private static readonly JwtSettings Settings = JwtSettings.Read(ConfiguredSecrets);

    [Fact]
    public void SignedTokensAndStoredRefreshRecordUseTheLegacyContract()
    {
        var now = DateTimeOffset.UtcNow;
        var service = new TokenService(Settings, new FixedClock(now));
        var (pair, record) = service.Issue(UserId);
        var handler = new JwtSecurityTokenHandler { MapInboundClaims = false };

        var access = handler.ValidateToken(pair.AccessToken, JwtSettings.Validation(Settings.AccessKey), out var signedAccess);
        var expires = now.Add(Settings.RefreshLifetime).ToUnixTimeSeconds();
        Assert.Equal(UserId, TokenService.ReadUserId(access, "0"));
        Assert.Equal(now.Add(Settings.AccessLifetime).ToUnixTimeSeconds(), ((JwtSecurityToken)signedAccess).Payload.Expiration);
        Assert.Equal(UserId, service.ReadRefreshUser(pair.RefreshToken));
        Assert.Equal(pair.RefreshToken, record.Token);
        Assert.Equal(UserId, record.UserId);
        Assert.Equal(now.ToUnixTimeSeconds(), record.IssuedAt);
        Assert.Equal(expires, record.ExpiresAt);
        Assert.Equal(expires, handler.ReadJwtToken(pair.RefreshToken).Payload.Expiration);
    }

    [Fact]
    public void ReissuingWithinTheSameSecondCreatesDifferentRefreshTokens()
    {
        var service = new TokenService(Settings, new FixedClock(DateTimeOffset.UtcNow));

        Assert.NotEqual(service.Issue(UserId).Pair.RefreshToken, service.Issue(UserId).Pair.RefreshToken);
    }

    [Fact]
    public void AccessTokenCannotBeUsedForRefreshEvenWithTheSameSigningKey()
    {
        var service = new TokenService(Settings with { AccessKey = Settings.RefreshKey }, TimeProvider.System);
        var accessToken = service.Issue(UserId).Pair.AccessToken;

        Assert.Equal(401, Assert.Throws<AppError>(() => service.ReadRefreshUser(accessToken)).StatusCode);
    }

    [Fact]
    public void RefreshTokenSignedWithADifferentKeyIsRejected()
    {
        var otherSettings = Settings with { RefreshKey = Settings.AccessKey };
        var token = new TokenService(otherSettings, TimeProvider.System).Issue(UserId).Pair.RefreshToken;

        Assert.Equal(401, Assert.Throws<AppError>(() => new TokenService(Settings, TimeProvider.System).ReadRefreshUser(token)).StatusCode);
    }

    [Fact]
    public void ExpiredRefreshTokenIsRejected()
    {
        var expired = new FixedClock(DateTimeOffset.UtcNow.AddDays(-101));
        var service = new TokenService(Settings, expired);
        var token = service.Issue(UserId).Pair.RefreshToken;

        Assert.Equal(401, Assert.Throws<AppError>(() => service.ReadRefreshUser(token)).StatusCode);
    }

    [Fact]
    public void SignedTokenWithAnInvalidUserIdIsRejected()
    {
        var service = new TokenService(Settings, TimeProvider.System);
        var token = service.Issue("missing-object-id").Pair.RefreshToken;

        Assert.Equal(401, Assert.Throws<AppError>(() => service.ReadRefreshUser(token)).StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("invalid.jwt")]
    public void MissingOrMalformedRefreshTokensReturnUnauthorized(string? token)
    {
        var service = new TokenService(Settings, TimeProvider.System);

        Assert.Equal(401, Assert.Throws<AppError>(() => service.ReadRefreshUser(token)).StatusCode);
    }

    [Theory]
    [InlineData(null, 7200)]
    [InlineData("3600", 3.6)]
    [InlineData("1.5 hours", 5400)]
    [InlineData("1d", 86400)]
    public void AccessLifetimeAcceptsLegacyDurationFormats(string? value, double seconds)
    {
        var settings = JwtSettings.Read(key => key == "ACCESS_TOKEN_EXPIRES_IN" ? value : ConfiguredSecrets(key));

        Assert.Equal(TimeSpan.FromSeconds(seconds), settings.AccessLifetime);
        Assert.Equal(TimeSpan.FromDays(100), settings.RefreshLifetime);
    }

    [Theory]
    [InlineData("0s")]
    [InlineData("999ms")]
    [InlineData("not-a-duration")]
    public void InvalidDurationFailsAtStartup(string value)
    {
        var error = Assert.Throws<InvalidOperationException>(() =>
            JwtSettings.Read(key => key == "ACCESS_TOKEN_EXPIRES_IN" ? value : ConfiguredSecrets(key)));

        Assert.Contains("ACCESS_TOKEN_EXPIRES_IN", error.Message);
    }

    [Fact]
    public void ShortHmacSecretFailsAtStartup()
    {
        var error = Assert.Throws<InvalidOperationException>(() =>
            JwtSettings.Read(key => key == "JWT_SECRET_REFRESH_TOKEN" ? "short-secret" : ConfiguredSecrets(key)));

        Assert.Contains("JWT_SECRET_REFRESH_TOKEN", error.Message);
    }

    private static string? ConfiguredSecrets(string key) => key switch
    {
        "JWT_SECRET_ACCESS_TOKEN" => "unit-test-access-key-for-accrue-merit",
        "JWT_SECRET_REFRESH_TOKEN" => "unit-test-refresh-key-for-accrue-merit",
        _ => null
    };

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
