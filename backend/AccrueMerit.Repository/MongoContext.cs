using AccrueMerit.Repository.Entities;
using MongoDB.Bson;
using MongoDB.Driver;

namespace AccrueMerit.Repository;

public sealed class MongoContext(IMongoDatabase database)
{
    public IMongoCollection<User> Users { get; } = database.GetCollection<User>("users");
    public IMongoCollection<RefreshToken> RefreshTokens { get; } = database.GetCollection<RefreshToken>("refreshtokens");
    public IMongoCollection<KarmaLog> KarmaLogs { get; } = database.GetCollection<KarmaLog>("karmalogs");
    public IMongoCollection<Wish> Wishes { get; } = database.GetCollection<Wish>("wishes");
    public IMongoCollection<Mission> Missions { get; } = database.GetCollection<Mission>("missions");

    public Task PingAsync(CancellationToken ct) =>
        database.RunCommandAsync<BsonDocument>(new BsonDocument("ping", 1), cancellationToken: ct);

    public async Task InitializeAsync(CancellationToken ct)
    {
        var hello = await database.RunCommandAsync<BsonDocument>(new BsonDocument("hello", 1), cancellationToken: ct);
        if (!hello.Contains("setName") && hello.GetValue("msg", "").AsString != "isdbgrid")
            throw new InvalidOperationException("MongoDB must be a replica set or sharded cluster for atomic account and karma updates.");

        await Task.WhenAll(
            Users.Indexes.CreateManyAsync([
                new(Builders<User>.IndexKeys.Ascending(x => x.Username), new() { Unique = true }),
                new(Builders<User>.IndexKeys.Ascending(x => x.Email), new() { Unique = true })
            ], ct),
            RefreshTokens.Indexes.CreateOneAsync(
                new CreateIndexModel<RefreshToken>(Builders<RefreshToken>.IndexKeys.Ascending(x => x.UserId).Ascending(x => x.Token)),
                cancellationToken: ct),
            KarmaLogs.Indexes.CreateManyAsync([
                new(Builders<KarmaLog>.IndexKeys.Ascending(x => x.UserId)),
                new(Builders<KarmaLog>.IndexKeys.Ascending(x => x.UserId).Descending(x => x.CreatedAt)),
                new(Builders<KarmaLog>.IndexKeys.Ascending(x => x.UserId).Ascending(x => x.Type))
            ], ct),
            Wishes.Indexes.CreateManyAsync([
                new(Builders<Wish>.IndexKeys.Ascending(x => x.UserId)),
                new(Builders<Wish>.IndexKeys.Ascending(x => x.UserId).Descending(x => x.CreatedAt))
            ], ct),
            Missions.Indexes.CreateOneAsync(
                new CreateIndexModel<Mission>(Builders<Mission>.IndexKeys.Ascending(x => x.Id), new() { Unique = true }),
                cancellationToken: ct));
    }

    public async Task<T> InTransactionAsync<T>(Func<IClientSessionHandle, CancellationToken, Task<T>> action, CancellationToken ct)
    {
        using var session = await database.Client.StartSessionAsync(cancellationToken: ct);
        return await session.WithTransactionAsync(action,
            new TransactionOptions(ReadConcern.Snapshot, ReadPreference.Primary, WriteConcern.WMajority), ct);
    }
}
