using System.Text.Json.Serialization;
using AccrueMerit.Repository;
using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Common;
using AccrueMerit.Service.Users;
using MongoDB.Bson;
using MongoDB.Driver;
using MongoDB.Driver.Linq;

namespace AccrueMerit.Service.Karma;

public sealed record KarmaPage(IReadOnlyList<KarmaLog> Logs, Pagination Pagination);
public sealed record CategorySummary([property: JsonPropertyName("_id")] string? Category, double Total, int Count);
public sealed record KarmaSummary(IReadOnlyList<CategorySummary> DucByCategory, IReadOnlyList<CategorySummary> ToiByCategory,
    IReadOnlyList<KarmaLog> RecentLogs);

public sealed class KarmaService(MongoContext db, TimeProvider clock)
{
    private static readonly FilterDefinitionBuilder<KarmaLog> Filter = Builders<KarmaLog>.Filter;
    private static readonly UpdateDefinitionBuilder<KarmaLog> Update = Builders<KarmaLog>.Update;
    private const string LogNotFound = "Không tìm thấy bản ghi";

    public Task<KarmaLog> CreateAsync(string userId, Requests.Create request, CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var log = new KarmaLog
        {
            UserId = userId,
            Type = request.Type,
            Title = ReadTitle(request.Title),
            Description = ReadText(request.Description ?? "", 500, "Mô tả"),
            Category = ReadText(request.Category ?? "Khác", 30, "Danh mục"),
            Points = request.Points!.Value,
            CreatedAt = now,
            UpdatedAt = now
        };

        return db.InTransactionAsync(async (session, retryCt) =>
        {
            await IncrementStatsAsync(session, userId, log.Type, log.Points, retryCt);
            await db.KarmaLogs.InsertOneAsync(session, log, cancellationToken: retryCt);
            return log;
        }, ct);
    }

    public async Task<KarmaPage> ListAsync(string userId, Requests.List query, CancellationToken ct)
    {
        var filter = Filter.Eq(x => x.UserId, userId);
        if (!string.IsNullOrEmpty(query.Type))
            filter &= Filter.Eq(x => x.Type, query.Type);
        if (!string.IsNullOrEmpty(query.Category))
            filter &= Filter.Eq(x => x.Category, query.Category);
        if (!string.IsNullOrEmpty(query.StartDate))
            filter &= Filter.Gte(x => x.CreatedAt, InputDate.Read(query.StartDate, "startDate"));
        if (!string.IsNullOrEmpty(query.EndDate))
            filter &= Filter.Lte(x => x.CreatedAt, InputDate.Read(query.EndDate, "endDate"));

        var logs = Newest(filter).Skip(query.GetSkip()).Limit(query.Limit).ToListAsync(ct);
        var total = db.KarmaLogs.CountDocumentsAsync(filter, cancellationToken: ct);
        await Task.WhenAll(logs, total);
        return new(await logs, query.Describe(await total));
    }

    public async Task<KarmaLog> GetAsync(string userId, string id, CancellationToken ct) =>
        await db.KarmaLogs.Find(OwnedLog(userId, id)).FirstOrDefaultAsync(ct)
        ?? throw AppError.NotFound(LogNotFound);

    public Task<KarmaLog> UpdateAsync(string userId, string id, Requests.Update request, CancellationToken ct)
    {
        var filter = OwnedLog(userId, id);
        var updates = new List<UpdateDefinition<KarmaLog>>();
        if (request.Title is not null)
            updates.Add(Update.Set(x => x.Title, ReadTitle(request.Title)));
        if (request.Description is not null)
            updates.Add(Update.Set(x => x.Description, ReadText(request.Description, 500, "Mô tả")));
        if (request.Category is not null)
            updates.Add(Update.Set(x => x.Category, ReadText(request.Category, 30, "Danh mục")));
        if (request.Points is { } points)
            updates.Add(Update.Set(x => x.Points, points));
        if (updates.Count == 0)
            return GetAsync(userId, id, ct);

        updates.Add(Update.Set(x => x.UpdatedAt, clock.GetUtcNow().UtcDateTime));
        return db.InTransactionAsync(async (session, retryCt) =>
        {
            var log = await db.KarmaLogs.Find(session, filter).FirstOrDefaultAsync(retryCt)
                ?? throw AppError.NotFound(LogNotFound);
            if (request.Points is { } newPoints && newPoints != log.Points)
                await IncrementStatsAsync(session, userId, log.Type, newPoints - log.Points, retryCt);

            return await db.KarmaLogs.FindOneAndUpdateAsync(session, filter, Update.Combine(updates),
                new() { ReturnDocument = ReturnDocument.After }, retryCt);
        }, ct);
    }

    public Task DeleteAsync(string userId, string id, CancellationToken ct)
    {
        var filter = OwnedLog(userId, id);
        return db.InTransactionAsync(async (session, retryCt) =>
        {
            var log = await db.KarmaLogs.Find(session, filter).FirstOrDefaultAsync(retryCt)
                ?? throw AppError.NotFound(LogNotFound);

            await IncrementStatsAsync(session, userId, log.Type, -log.Points, retryCt);
            await db.KarmaLogs.DeleteOneAsync(session, filter, cancellationToken: retryCt);
            return true;
        }, ct);
    }

    public async Task<KarmaSummary> SummaryAsync(string userId, CancellationToken ct)
    {
        var categories = db.KarmaLogs.AsQueryable().Where(x => x.UserId == userId)
            .GroupBy(x => new { x.Type, x.Category })
            .Select(group => new
            {
                group.Key.Type,
                group.Key.Category,
                Total = group.Sum(x => x.Points),
                Count = group.Count()
            }).ToListAsync(ct);
        var recent = Newest(Filter.Eq(x => x.UserId, userId)).Limit(5).ToListAsync(ct);
        await Task.WhenAll(categories, recent);

        var groups = (await categories).ToLookup(x => x.Type, x => new CategorySummary(x.Category, x.Total, x.Count));
        return new(groups["duc"].ToArray(), groups["toi"].ToArray(), await recent);
    }

    private IFindFluent<KarmaLog, KarmaLog> Newest(FilterDefinition<KarmaLog> filter) =>
        db.KarmaLogs.Find(filter).SortByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id);

    private async Task IncrementStatsAsync(IClientSessionHandle session, string userId, string type, double points,
        CancellationToken ct)
    {
        var update = Builders<User>.Update;
        var increment = type == "duc" ? update.Inc(x => x.Stats.DucTotal, points) : update.Inc(x => x.Stats.ToiTotal, points);
        var matched = await db.Users.UpdateOneAsync(session, x => x.Id == userId,
            update.Combine(increment, update.Set(x => x.UpdatedAt, clock.GetUtcNow().UtcDateTime)), cancellationToken: ct);
        if (matched.MatchedCount == 0)
            throw AppError.NotFound(UsersService.UserNotFound);
    }

    private static FilterDefinition<KarmaLog> OwnedLog(string userId, string id) =>
        ObjectId.TryParse(id, out _) ? Filter.Where(x => x.Id == id && x.UserId == userId) : throw AppError.NotFound(LogNotFound);

    private static string ReadTitle(string title)
    {
        var value = ReadText(title, 100, "Tên");
        return value.Length > 0 ? value : throw AppError.BadRequest("Tên hành động là bắt buộc");
    }

    private static string ReadText(string input, int maxLength, string field)
    {
        var value = input.Trim();
        return value.Length <= maxLength ? value : throw AppError.BadRequest($"{field} không được quá {maxLength} ký tự");
    }
}
