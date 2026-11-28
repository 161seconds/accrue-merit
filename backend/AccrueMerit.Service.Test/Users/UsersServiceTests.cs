using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Users;
using Microsoft.AspNetCore.Identity;
using Xunit;

namespace AccrueMerit.Service.Test.Users;

public sealed class UsersServiceTests
{
    private const string Password = "mật-khẩu-đúng";
    private const string LegacySecret = "legacy-test-secret";
    private static readonly DateTime LoginAt = new(2026, 4, 11, 17, 30, 0, DateTimeKind.Utc);
    private readonly PasswordHasher<User> hasher = new();

    [Theory]
    [InlineData(null, 1)]
    [InlineData(0, 4)]
    [InlineData(1, 5)]
    [InlineData(3, 1)]
    [InlineData(-1, 4)]
    public void StreakUsesCalendarDays(int? daysSinceLogin, int expected)
    {
        var stats = new UserStats
        {
            Streak = 4,
            LastActiveDate = daysSinceLogin is { } days ? LoginAt.AddDays(-days) : null
        };

        Assert.Equal(expected, UsersService.LoginStreak(stats, LoginAt, TimeZoneInfo.Utc));
    }

    [Fact]
    public void StreakAdvancesAtLocalMidnightWithinTheSameUtcDay()
    {
        var localZone = TimeZoneInfo.CreateCustomTimeZone("UTC+7", TimeSpan.FromHours(7), "UTC+7", "UTC+7");
        var stats = new UserStats { Streak = 4, LastActiveDate = LoginAt.AddHours(-1) };

        Assert.Equal(5, UsersService.LoginStreak(stats, LoginAt, localZone));
        Assert.Equal(4, UsersService.LoginStreak(stats, LoginAt, TimeZoneInfo.Utc));
    }

    [Theory]
    [InlineData(Password, PasswordVerificationResult.SuccessRehashNeeded)]
    [InlineData("mật-khẩu-sai", PasswordVerificationResult.Failed)]
    public void LegacyHashRequestsAnUpgradeOnlyWhenThePasswordMatches(string input, PasswordVerificationResult expected)
    {
        var user = new User
        {
            Password = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(Password + LegacySecret)))
        };

        Assert.Equal(expected, UsersService.VerifyPassword(user, input, LegacySecret, hasher));
    }

    [Theory]
    [InlineData(Password, PasswordVerificationResult.Success)]
    [InlineData("mật-khẩu-sai", PasswordVerificationResult.Failed)]
    public void IdentityHashesAreVerifiedWithoutTheLegacySecret(string input, PasswordVerificationResult expected)
    {
        var user = new User();
        user.Password = hasher.HashPassword(user, Password);

        Assert.Equal(expected, UsersService.VerifyPassword(user, input, "different-secret", hasher));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not-valid-base64")]
    [InlineData("AQIDBA==")]
    public void InvalidStoredHashesFailVerification(string? storedHash)
    {
        var user = new User { Password = storedHash! };

        Assert.Equal(PasswordVerificationResult.Failed, UsersService.VerifyPassword(user, Password, LegacySecret, hasher));
    }

    [Fact]
    public void ProfileAndLoginPayloadsHideTheStoredPassword()
    {
        var user = new User { Password = "stored-hash", Version = 3 };
        var profile = JsonSerializer.SerializeToElement(UserProfile.From(user), JsonSerializerOptions.Web);
        var login = JsonSerializer.SerializeToElement(
            new AuthResult("access-token", "refresh-token", UserProfile.From(user, includeVersion: true)),
            JsonSerializerOptions.Web);
        var loginUser = login.GetProperty("user");

        Assert.Equal(user.Id, profile.GetProperty("_id").GetString());
        Assert.False(profile.TryGetProperty("password", out _));
        Assert.False(profile.TryGetProperty("__v", out _));
        Assert.False(loginUser.TryGetProperty("password", out _));
        Assert.Equal(3, loginUser.GetProperty("__v").GetInt32());
        Assert.Equal("access-token", login.GetProperty("access_token").GetString());
        Assert.Equal("refresh-token", login.GetProperty("refresh_token").GetString());
    }
}
