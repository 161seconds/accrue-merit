using System.Text.Json;
using AccrueMerit.Repository.Entities;
using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using Xunit;

namespace AccrueMerit.Service.Test;

public sealed class MongoMappingTests
{
    private static readonly ObjectId UserId = ObjectId.Parse("644500000000000000000001");
    private static readonly DateTime Timestamp = new(2026, 4, 11, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void LegacyUserDocumentsKeepStoredValuesAndFillMissingDefaults()
    {
        var document = new BsonDocument
        {
            ["_id"] = UserId, ["username"] = "tester", ["created_at"] = Timestamp,
            ["stats"] = new BsonDocument("ducTotal", 10.5),
            ["settings"] = new BsonDocument("theme", "light"),
            ["legacyMetadata"] = true
        };

        var user = BsonSerializer.Deserialize<User>(document);

        Assert.Equal(UserId.ToString(), user.Id);
        Assert.Equal(Timestamp, user.CreatedAt);
        Assert.Equal(10.5, user.Stats.DucTotal);
        Assert.Equal(0, user.Stats.MoCount);
        Assert.Equal("light", user.Settings.Theme);
        Assert.Equal("Noto Serif", user.Settings.Font);
    }

    [Fact]
    public void ActivityOwnersUseObjectIdsInMongoAndStringsInJson()
    {
        var log = new KarmaLog { UserId = UserId.ToString(), Type = "duc", Points = 6.5, CreatedAt = Timestamp };
        var wish = new Wish { UserId = UserId.ToString(), IncenseType = "que", CreatedAt = Timestamp };
        var logDocument = log.ToBsonDocument();
        var wishDocument = wish.ToBsonDocument();

        Assert.Equal(UserId, logDocument["user_id"].AsObjectId);
        Assert.Equal(UserId, wishDocument["user_id"].AsObjectId);
        Assert.Equal(6.5, logDocument["points"].AsDouble);
        Assert.Equal(Timestamp, logDocument["created_at"].AsBsonDateTime.ToUniversalTime());
        Assert.Equal("que", wishDocument["incense_type"].AsString);
        Assert.Equal(UserId.ToString(), JsonSerializer.SerializeToElement(log, JsonSerializerOptions.Web).GetProperty("user_id").GetString());
        Assert.Equal(UserId.ToString(), JsonSerializer.SerializeToElement(wish, JsonSerializerOptions.Web).GetProperty("user_id").GetString());
    }

    [Fact]
    public void MissionBusinessIdAndMongoIdRemainSeparate()
    {
        var objectId = ObjectId.Parse("644500000000000000000002");
        var document = new BsonDocument
        {
            ["_id"] = objectId, ["id"] = "daily-good-deed", ["pts"] = 7, ["createdAt"] = Timestamp,
            ["chainDays"] = 3, ["isChain"] = true
        };

        var mission = BsonSerializer.Deserialize<Mission>(document);
        var json = JsonSerializer.SerializeToElement(mission, JsonSerializerOptions.Web);

        Assert.Equal(objectId.ToString(), json.GetProperty("_id").GetString());
        Assert.Equal("daily-good-deed", json.GetProperty("id").GetString());
        Assert.Equal(7, json.GetProperty("pts").GetDouble());
        Assert.True(json.GetProperty("isChain").GetBoolean());
        Assert.Equal(3, json.GetProperty("chainDays").GetInt32());
        Assert.Equal(Timestamp, json.GetProperty("createdAt").GetDateTime());
    }
}
