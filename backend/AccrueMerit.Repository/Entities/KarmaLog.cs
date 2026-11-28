using System.Text.Json.Serialization;
using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace AccrueMerit.Repository.Entities;

[BsonIgnoreExtraElements]
public sealed class KarmaLog
{
    [BsonId, BsonRepresentation(BsonType.ObjectId), JsonPropertyName("_id")]
    public string Id { get; init; } = ObjectId.GenerateNewId().ToString();
    [BsonElement("user_id"), BsonRepresentation(BsonType.ObjectId), JsonPropertyName("user_id")]
    public string UserId { get; init; } = "";
    [BsonElement("type")]
    public string Type { get; init; } = "";
    [BsonElement("title")]
    public string Title { get; init; } = "";
    [BsonElement("description")]
    public string? Description { get; init; } = "";
    [BsonElement("points")]
    public double Points { get; init; }
    [BsonElement("category")]
    public string? Category { get; init; } = "Khác";
    [BsonElement("created_at"), JsonPropertyName("created_at")]
    public DateTime CreatedAt { get; init; }
    [BsonElement("updated_at"), JsonPropertyName("updated_at")]
    public DateTime UpdatedAt { get; init; }
    [BsonElement("__v"), JsonPropertyName("__v")]
    public int Version { get; init; }
}
