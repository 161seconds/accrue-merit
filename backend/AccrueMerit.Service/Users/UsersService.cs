using System.Security.Cryptography;
using System.Text;
using AccrueMerit.Repository;
using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Common;
using Microsoft.AspNetCore.Identity;
using MongoDB.Driver;

namespace AccrueMerit.Service.Users;

public sealed class UsersService(
    MongoContext db, TokenService tokens, JwtSettings options, IPasswordHasher<User> passwords, TimeProvider clock)
{
    private static readonly UpdateDefinitionBuilder<User> Update = Builders<User>.Update;
    public const string UserNotFound = "Không tìm thấy người dùng";
    private const string OldPasswordIncorrect = "Mật khẩu cũ không đúng";

    public async Task<AuthResult> RegisterAsync(Requests.Register request, CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var user = new User
        {
            Username = request.Username.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            Name = request.Name.Trim(),
            CreatedAt = now,
            UpdatedAt = now
        };
        user.Password = passwords.HashPassword(user, request.Password);
        var (pair, record) = tokens.Issue(user.Id);

        try
        {
            return await db.InTransactionAsync(async (session, retryCt) =>
            {
                await db.Users.InsertOneAsync(session, user, cancellationToken: retryCt);
                await db.RefreshTokens.InsertOneAsync(session, record, cancellationToken: retryCt);
                return new AuthResult(pair.AccessToken, pair.RefreshToken, UserProfile.From(user));
            }, ct);
        }
        catch (MongoWriteException ex) when (ex.WriteError.Category == ServerErrorCategory.DuplicateKey)
        {
            var field = ex.WriteError.Message.Contains("username_1", StringComparison.Ordinal) ? "username" : "email";
            throw new AppError(409, $"{field} đã tồn tại");
        }
    }

    public Task<AuthResult> LoginAsync(Requests.Login request, CancellationToken ct)
    {
        var username = request.Username.Trim();
        return db.InTransactionAsync(async (session, retryCt) =>
        {
            var user = await db.Users.Find(session, x => x.Username == username).FirstOrDefaultAsync(retryCt)
                ?? throw new AppError(422, "Tài khoản không tồn tại");
            var verification = VerifyPassword(user, request.Password, options.LegacyPasswordSecret, passwords);
            if (verification == PasswordVerificationResult.Failed)
                throw new AppError(422, "Mật khẩu không chính xác");

            var now = clock.GetUtcNow().UtcDateTime;
            var streak = LoginStreak(user.Stats, now, clock.LocalTimeZone);
            var updates = new List<UpdateDefinition<User>>
            {
                Update.Set(x => x.Stats.Streak, streak),
                Update.Set(x => x.Stats.LastActiveDate, now),
                Update.Set(x => x.UpdatedAt, now)
            };
            if (verification == PasswordVerificationResult.SuccessRehashNeeded)
                updates.Add(Update.Set(x => x.Password, passwords.HashPassword(user, request.Password)));

            var updated = await db.Users.FindOneAndUpdateAsync(session, x => x.Id == user.Id,
                Update.Combine(updates), new() { ReturnDocument = ReturnDocument.After }, retryCt);
            var (pair, record) = tokens.Issue(user.Id);
            await db.RefreshTokens.InsertOneAsync(session, record, cancellationToken: retryCt);
            return new AuthResult(pair.AccessToken, pair.RefreshToken, UserProfile.From(updated, includeVersion: true));
        }, ct);
    }

    public async Task LogoutAsync(string userId, string? refreshToken, CancellationToken ct)
    {
        if (tokens.ReadRefreshUser(refreshToken) != userId)
            throw AppError.Unauthorized("Refresh token không hợp lệ");
        await db.RefreshTokens.DeleteManyAsync(x => x.UserId == userId && x.Token == refreshToken, ct);
    }

    public Task<TokenPair> RefreshAsync(string? refreshToken, CancellationToken ct)
    {
        var userId = tokens.ReadRefreshUser(refreshToken);
        var (pair, record) = tokens.Issue(userId);

        return db.InTransactionAsync(async (session, retryCt) =>
        {
            // Previous Express logins could store the same JWT more than once in one second.
            var removed = await db.RefreshTokens.DeleteManyAsync(session,
                x => x.UserId == userId && x.Token == refreshToken, cancellationToken: retryCt);
            if (removed.DeletedCount == 0)
                throw AppError.Unauthorized("Refresh token không tồn tại");

            await db.RefreshTokens.InsertOneAsync(session, record, cancellationToken: retryCt);
            return pair;
        }, ct);
    }

    public async Task<UserProfile> GetProfileAsync(string userId, CancellationToken ct) =>
        UserProfile.From(await GetUserAsync(userId, ct));

    public async Task<UserProfile> UpdateProfileAsync(string userId, Requests.UpdateProfile request, CancellationToken ct)
    {
        var updates = new List<UpdateDefinition<User>>();
        if (!string.IsNullOrEmpty(request.Name))
        {
            var name = request.Name.Trim();
            if (name.Length == 0)
                throw AppError.BadRequest("Tên không được để trống");
            updates.Add(Update.Set(x => x.Name, name));
        }
        if (!string.IsNullOrEmpty(request.Avatar))
            updates.Add(Update.Set(x => x.Avatar, request.Avatar));
        if (!string.IsNullOrEmpty(request.DateOfBirth))
            updates.Add(Update.Set(x => x.DateOfBirth, InputDate.Read(request.DateOfBirth, "date_of_birth")));

        return UserProfile.From(await UpdateUserAsync(userId, updates, ct));
    }

    public async Task ChangePasswordAsync(string userId, Requests.ChangePassword request, CancellationToken ct)
    {
        var user = await GetUserAsync(userId, ct);
        if (VerifyPassword(user, request.OldPassword, options.LegacyPasswordSecret, passwords) == PasswordVerificationResult.Failed)
            throw AppError.BadRequest(OldPasswordIncorrect);

        var updated = await db.Users.UpdateOneAsync(x => x.Id == userId && x.Password == user.Password, Update
            .Set(x => x.Password, passwords.HashPassword(user, request.Password))
            .Set(x => x.UpdatedAt, clock.GetUtcNow().UtcDateTime), cancellationToken: ct);
        if (updated.MatchedCount == 0)
            throw AppError.BadRequest(OldPasswordIncorrect);
    }

    public async Task<UserSettings> UpdateSettingsAsync(string userId, Requests.UpdateSettings request, CancellationToken ct)
    {
        var updates = new List<UpdateDefinition<User>>();
        if (!string.IsNullOrEmpty(request.Font))
            updates.Add(Update.Set(x => x.Settings.Font, request.Font));
        if (!string.IsNullOrEmpty(request.Theme))
            updates.Add(Update.Set(x => x.Settings.Theme, request.Theme));
        if (!string.IsNullOrEmpty(request.Language))
            updates.Add(Update.Set(x => x.Settings.Language, request.Language));

        return (await UpdateUserAsync(userId, updates, ct)).Settings;
    }

    public async Task<UserStats> GetStatsAsync(string userId, CancellationToken ct) =>
        (await GetUserAsync(userId, ct)).Stats;

    public async Task DeleteAccountAsync(string userId, string password, CancellationToken ct)
    {
        var user = await GetUserAsync(userId, ct);
        if (VerifyPassword(user, password, options.LegacyPasswordSecret, passwords) == PasswordVerificationResult.Failed)
            throw AppError.BadRequest(OldPasswordIncorrect);

        await db.InTransactionAsync(async (session, retryCt) =>
        {
            var removed = await db.Users.DeleteOneAsync(session, x => x.Id == userId && x.Password == user.Password,
                cancellationToken: retryCt);
            if (removed.DeletedCount == 0)
                throw AppError.BadRequest(OldPasswordIncorrect);

            await db.KarmaLogs.DeleteManyAsync(session, x => x.UserId == userId, cancellationToken: retryCt);
            await db.Wishes.DeleteManyAsync(session, x => x.UserId == userId, cancellationToken: retryCt);
            await db.RefreshTokens.DeleteManyAsync(session, x => x.UserId == userId, cancellationToken: retryCt);
            return true;
        }, ct);
    }

    private async Task<User> GetUserAsync(string userId, CancellationToken ct) =>
        await db.Users.Find(x => x.Id == userId).FirstOrDefaultAsync(ct)
        ?? throw AppError.NotFound(UserNotFound);

    private async Task<User> UpdateUserAsync(string userId, List<UpdateDefinition<User>> updates, CancellationToken ct)
    {
        if (updates.Count == 0)
            return await GetUserAsync(userId, ct);

        updates.Add(Update.Set(x => x.UpdatedAt, clock.GetUtcNow().UtcDateTime));
        return await db.Users.FindOneAndUpdateAsync(x => x.Id == userId, Update.Combine(updates),
            new() { ReturnDocument = ReturnDocument.After }, ct)
            ?? throw AppError.NotFound(UserNotFound);
    }

    internal static int LoginStreak(UserStats stats, DateTime utcNow, TimeZoneInfo localZone)
    {
        if (stats.LastActiveDate is not { } last)
            return 1;

        var today = TimeZoneInfo.ConvertTimeFromUtc(utcNow, localZone).Date;
        var lastDay = TimeZoneInfo.ConvertTimeFromUtc(last, localZone).Date;
        return (today - lastDay).Days switch
        {
            1 => stats.Streak + 1,
            > 1 => 1,
            _ => stats.Streak
        };
    }

    internal static PasswordVerificationResult VerifyPassword(User user, string password,
        string legacySecret, IPasswordHasher<User> hasher)
    {
        if (string.IsNullOrEmpty(user.Password))
            return PasswordVerificationResult.Failed;

        if (user.Password.Length == 64 && user.Password.All(Uri.IsHexDigit))
        {
            var legacy = SHA256.HashData(Encoding.UTF8.GetBytes(password + legacySecret));
            return CryptographicOperations.FixedTimeEquals(legacy, Convert.FromHexString(user.Password))
                ? PasswordVerificationResult.SuccessRehashNeeded
                : PasswordVerificationResult.Failed;
        }

        try
        {
            return hasher.VerifyHashedPassword(user, user.Password, password);
        }
        catch (FormatException)
        {
            return PasswordVerificationResult.Failed;
        }
    }
}
