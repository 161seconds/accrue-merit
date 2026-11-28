using System.Text.Json.Serialization;
using AccrueMerit.Repository.Entities;

namespace AccrueMerit.Service.Users;

public sealed record UserProfile(
    [property: JsonPropertyName("_id")] string Id, string Username, string Email, string Name,
    [property: JsonPropertyName("date_of_birth")] DateTime? DateOfBirth, string Avatar,
    int Verify, UserStats Stats, UserSettings Settings,
    [property: JsonPropertyName("created_at")] DateTime CreatedAt,
    [property: JsonPropertyName("updated_at")] DateTime UpdatedAt,
    [property: JsonPropertyName("__v"), JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? Version)
{
    public static UserProfile From(User user, bool includeVersion = false) =>
        new(user.Id, user.Username, user.Email, user.Name, user.DateOfBirth, user.Avatar, user.Verify,
            user.Stats, user.Settings, user.CreatedAt, user.UpdatedAt, includeVersion ? user.Version : null);
}

public sealed record AuthResult(
    [property: JsonPropertyName("access_token")] string AccessToken,
    [property: JsonPropertyName("refresh_token")] string RefreshToken,
    UserProfile User);
