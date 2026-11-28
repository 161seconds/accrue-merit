using System.ComponentModel.DataAnnotations;
using AccrueMerit.Repository;
using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Common;
using AccrueMerit.Service.Users;
using MongoDB.Driver;

namespace AccrueMerit.Service.WoodenFish;

public sealed class TapRequest
{
    [Range(0, int.MaxValue, ErrorMessage = "Số lần gõ mõ phải là số nguyên không âm")]
    public int? Count { get; init; }
}

public sealed record TapResult(double MoCount, double DucTotal, int Added);
public sealed record TapCount(double MoCount);

public sealed class WoodenFishService(MongoContext db, TimeProvider clock)
{
    public async Task<TapResult> TapAsync(string userId, int? count, CancellationToken ct)
    {
        var added = count is > 0 ? count.Value : 1;
        var updates = Builders<User>.Update.Inc(x => x.Stats.MoCount, added)
            .Inc(x => x.Stats.DucTotal, added)
            .Set(x => x.UpdatedAt, clock.GetUtcNow().UtcDateTime);
        var user = await db.Users.FindOneAndUpdateAsync(x => x.Id == userId, updates,
            new() { ReturnDocument = ReturnDocument.After }, ct)
            ?? throw AppError.NotFound(UsersService.UserNotFound);
        return new(user.Stats.MoCount, user.Stats.DucTotal, added);
    }

    public async Task<TapCount> GetCountAsync(string userId, CancellationToken ct) =>
        await db.Users.Find(x => x.Id == userId).Project(x => new TapCount(x.Stats.MoCount)).FirstOrDefaultAsync(ct)
        ?? throw AppError.NotFound(UsersService.UserNotFound);
}
