using System.Text.Json.Serialization;
using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace AccrueMerit.Repository.Entities;

[BsonIgnoreExtraElements]
public sealed class Mission
{
    [BsonId, BsonRepresentation(BsonType.ObjectId), JsonPropertyName("_id")]
    public string ObjectId { get; init; } = "";
    [BsonElement("id")]
    public string Id { get; init; } = "";
    [BsonElement("icon")]
    public string Icon { get; init; } = "";
    [BsonElement("name")]
    public string Name { get; init; } = "";
    [BsonElement("desc")]
    public string Desc { get; init; } = "";
    [BsonElement("pts")]
    public double Pts { get; init; }
    [BsonElement("streakBonus")]
    public bool StreakBonus { get; init; }
    [BsonElement("isChain")]
    public bool IsChain { get; init; }
    [BsonElement("chainDays")]
    public int ChainDays { get; init; }
    [BsonElement("createdAt"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public DateTime? CreatedAt { get; init; }
    [BsonElement("updatedAt"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public DateTime? UpdatedAt { get; init; }
    [BsonElement("__v"), JsonPropertyName("__v"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public int? Version { get; init; }
}
