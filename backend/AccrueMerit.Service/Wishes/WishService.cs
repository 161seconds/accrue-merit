using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using AccrueMerit.Repository;
using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Common;
using AccrueMerit.Service.Users;
using MongoDB.Bson;
using MongoDB.Driver;

namespace AccrueMerit.Service.Wishes;

public sealed class CreateWish
{
    [Required(ErrorMessage = "Loại nguyện là bắt buộc")]
    [RegularExpression("^(suc-khoe|gia-dao|hoc-tap|su-nghiep|tinh-duyen|binh-an|khac)$", ErrorMessage = "Loại nguyện không hợp lệ")]
    public string Category { get; init; } = "binh-an";

    [Required(ErrorMessage = "Nội dung lời nguyện là bắt buộc")]
    public string Content { get; init; } = "";

    [JsonPropertyName("incense_type")]
    [MinLength(1, ErrorMessage = "Loại nhang không hợp lệ")]
    [RegularExpression("^(tram-huong|que|nhai|bach-dan)$", ErrorMessage = "Loại nhang không hợp lệ")]
    public string? IncenseType { get; init; } = "tram-huong";
}

public sealed class WishQuery : PageQuery
{
    public string? Category { get; init; }
}

public sealed record WishPage(IReadOnlyList<Wish> Wishes, Pagination Pagination);

public sealed class WishService(MongoContext db, TimeProvider clock)
{
    private const string WishNotFound = "Không tìm thấy lời nguyện";

    public Task<Wish> CreateAsync(string userId, CreateWish request, CancellationToken ct)
    {
        var content = request.Content.Trim();
        if (content.Length > 300)
            throw AppError.BadRequest("Lời nguyện không được quá 300 ký tự");

        var wish = new Wish
        {
            UserId = userId,
            Category = request.Category,
            Content = content,
            IncenseType = request.IncenseType,
            CreatedAt = clock.GetUtcNow().UtcDateTime
        };
        return db.InTransactionAsync(async (session, retryCt) =>
        {
            // Write the user as well so concurrent account deletion cannot leave an orphan wish.
            var user = await db.Users.UpdateOneAsync(session, x => x.Id == userId,
                Builders<User>.Update.Inc(x => x.Version, 1), cancellationToken: retryCt);
            if (user.MatchedCount == 0)
                throw AppError.NotFound(UsersService.UserNotFound);

            await db.Wishes.InsertOneAsync(session, wish, cancellationToken: retryCt);
            return wish;
        }, ct);
    }

    public async Task<WishPage> ListAsync(string userId, WishQuery query, CancellationToken ct)
    {
        var filters = Builders<Wish>.Filter;
        var filter = filters.Eq(x => x.UserId, userId);
        if (!string.IsNullOrEmpty(query.Category))
            filter &= filters.Eq(x => x.Category, query.Category);

        var wishes = db.Wishes.Find(filter).SortByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)
            .Skip(query.GetSkip()).Limit(query.Limit).ToListAsync(ct);
        var total = db.Wishes.CountDocumentsAsync(filter, cancellationToken: ct);
        await Task.WhenAll(wishes, total);
        return new(await wishes, query.Describe(await total));
    }

    public async Task DeleteAsync(string userId, string id, CancellationToken ct)
    {
        if (!ObjectId.TryParse(id, out _))
            throw AppError.NotFound(WishNotFound);

        var removed = await db.Wishes.DeleteOneAsync(x => x.Id == id && x.UserId == userId, ct);
        if (removed.DeletedCount == 0)
            throw AppError.NotFound(WishNotFound);
    }
}
