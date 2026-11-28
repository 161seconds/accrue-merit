using System.Text.Json.Serialization;
using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace AccrueMerit.Repository.Entities;

[BsonIgnoreExtraElements]
public sealed class User
{
    [BsonId, BsonRepresentation(BsonType.ObjectId)]
    [JsonPropertyName("_id")]
    public string Id { get; init; } = ObjectId.GenerateNewId().ToString();

    [BsonElement("username")]
    public string Username { get; init; } = "";
    [BsonElement("email")]
    public string Email { get; init; } = "";
    [BsonElement("password"), JsonIgnore]
    public string Password { get; set; } = "";
    [BsonElement("name")]
    public string Name { get; init; } = "";
    [BsonElement("date_of_birth"), JsonPropertyName("date_of_birth")]
    public DateTime? DateOfBirth { get; init; }
    [BsonElement("avatar")]
    public string Avatar { get; init; } = "";
    [BsonElement("verify")]
    public int Verify { get; init; }
    [BsonElement("stats")]
    public UserStats Stats { get; init; } = new();
    [BsonElement("settings")]
    public UserSettings Settings { get; init; } = new();
    [BsonElement("created_at"), JsonPropertyName("created_at")]
    public DateTime CreatedAt { get; init; }
    [BsonElement("updated_at"), JsonPropertyName("updated_at")]
    public DateTime UpdatedAt { get; init; }
    [BsonElement("__v"), JsonIgnore]
    public int Version { get; init; }
}

[BsonIgnoreExtraElements]
public sealed class UserStats
{
    [BsonElement("ducTotal")]
    public double DucTotal { get; init; }
    [BsonElement("toiTotal")]
    public double ToiTotal { get; init; }
    [BsonElement("moCount")]
    public double MoCount { get; init; }
    [BsonElement("streak")]
    public int Streak { get; init; }
    [BsonElement("lastActiveDate")]
    public DateTime? LastActiveDate { get; init; }
}

[BsonIgnoreExtraElements]
public sealed class UserSettings
{
    [BsonElement("font")]
    public string Font { get; init; } = "Noto Serif";
    [BsonElement("theme")]
    public string Theme { get; init; } = "dark";
    [BsonElement("language")]
    public string Language { get; init; } = "vi";
}
