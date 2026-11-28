using System.Text.Json.Serialization;
using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace AccrueMerit.Repository.Entities;

[BsonIgnoreExtraElements]
public sealed class Wish
{
    [BsonId, BsonRepresentation(BsonType.ObjectId), JsonPropertyName("_id")]
    public string Id { get; init; } = ObjectId.GenerateNewId().ToString();
    [BsonElement("user_id"), BsonRepresentation(BsonType.ObjectId), JsonPropertyName("user_id")]
    public string UserId { get; init; } = "";
    [BsonElement("category")]
    public string Category { get; init; } = "binh-an";
    [BsonElement("content")]
    public string Content { get; init; } = "";
    [BsonElement("incense_type"), JsonPropertyName("incense_type")]
    public string? IncenseType { get; init; } = "tram-huong";
    [BsonElement("created_at"), JsonPropertyName("created_at")]
    public DateTime CreatedAt { get; init; }
    [BsonElement("__v"), JsonPropertyName("__v")]
    public int Version { get; init; }
}
