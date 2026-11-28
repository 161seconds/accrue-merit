using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace AccrueMerit.Repository.Entities;

[BsonIgnoreExtraElements]
public sealed class RefreshToken
{
    [BsonId]
    public ObjectId Id { get; set; }
    [BsonElement("token")]
    public string Token { get; init; } = "";
    [BsonElement("user_id"), BsonRepresentation(BsonType.ObjectId)]
    public string UserId { get; init; } = "";
    [BsonElement("created_at")]
    public DateTime CreatedAt { get; init; }
    [BsonElement("iat")]
    public long IssuedAt { get; init; }
    [BsonElement("exp")]
    public long ExpiresAt { get; init; }
}
