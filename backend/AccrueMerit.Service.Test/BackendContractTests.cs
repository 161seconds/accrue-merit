using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using AccrueMerit.Repository.Entities;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using MongoDB.Bson;
using MongoDB.Driver;
using Xunit;

namespace AccrueMerit.Service.Test;

[Trait("Category", "Integration")]
public sealed class BackendContractTests
{
    private const string Password = "contract-password";

    [MongoFact]
    public async Task ActivityRoutesPreserveTheContractAndKeepPointsConsistent()
    {
        await using var app = new TestApp();
        var user = await Register(app, "owner");
        var other = await Register(app, "other");
        var duplicate = await app.Call(HttpMethod.Post, "/api/users/register",
            new { username = "owner", email = "duplicate@example.org", name = "Tester", password = Password, confirm_password = Password },
            expected: HttpStatusCode.Conflict);
        Assert.Equal("username đã tồn tại", duplicate.GetProperty("message").GetString());
        var token = user.GetProperty("access_token").GetString()!;
        var otherToken = other.GetProperty("access_token").GetString()!;
        var ownerId = ObjectId.Parse(user.GetProperty("user").GetProperty("_id").GetString());
        await app.Call(HttpMethod.Get, "/api/users/stats", expected: HttpStatusCode.Unauthorized);

        var initial = (await app.Call(HttpMethod.Post, "/api/karma",
            new { type = "duc", title = "Thiện", points = 6.5 }, token, HttpStatusCode.Created)).GetProperty("result");
        var logId = initial.GetProperty("_id").GetString();
        Assert.Equal(ownerId.ToString(), initial.GetProperty("user_id").GetString());
        await app.Call(HttpMethod.Post, "/api/karma", new { type = "duc", title = new string('x', 101), points = 10 },
            token, HttpStatusCode.BadRequest);
        await app.Call(HttpMethod.Post, "/api/karma", new { type = "toi", title = "Lỗi", points = 4 }, token, HttpStatusCode.Created);
        var filtered = (await app.Call(HttpMethod.Get,
            "/api/karma?type=duc&category=Kh%C3%A1c&startDate=2000-01-01&endDate=2099-01-01&page=1&limit=1",
            token: token)).GetProperty("result");
        Assert.Equal(1, filtered.GetProperty("pagination").GetProperty("total").GetInt32());
        Assert.Equal(logId, filtered.GetProperty("logs")[0].GetProperty("_id").GetString());
        await app.Call(HttpMethod.Get, $"/api/karma/{logId}", token: otherToken, expected: HttpStatusCode.NotFound);
        await app.Call(HttpMethod.Delete, $"/api/karma/{logId}", token: otherToken, expected: HttpStatusCode.NotFound);
        await app.Call(HttpMethod.Put, $"/api/karma/{logId}", new { points = 999 }, token, HttpStatusCode.BadRequest);

        await Task.WhenAll(
            app.Call(HttpMethod.Put, $"/api/karma/{logId}", new { points = 16, type = "toi", user_id = other.GetProperty("user").GetProperty("_id") }, token),
            app.Call(HttpMethod.Put, $"/api/karma/{logId}", new { points = 25.5 }, token));
        var log = (await app.Call(HttpMethod.Get, $"/api/karma/{logId}", token: token)).GetProperty("result");
        Assert.Equal("duc", log.GetProperty("type").GetString());
        var points = log.GetProperty("points").GetDouble();
        var summary = (await app.Call(HttpMethod.Get, "/api/karma/summary", token: token)).GetProperty("result");
        Assert.Equal(points, summary.GetProperty("ducByCategory")[0].GetProperty("total").GetDouble());
        Assert.Equal(4, summary.GetProperty("toiByCategory")[0].GetProperty("total").GetDouble());
        Assert.Equal(2, summary.GetProperty("recentLogs").GetArrayLength());
        Assert.Equal(points, (await app.Stats(token)).GetProperty("ducTotal").GetDouble());
        await app.Call(HttpMethod.Delete, $"/api/karma/{logId}", token: token);
        Assert.Equal(0, (await app.Stats(token)).GetProperty("ducTotal").GetDouble());

        var wish = (await app.Call(HttpMethod.Post, "/api/wishes",
            new { content = "Bình an" }, token, HttpStatusCode.Created)).GetProperty("result");
        Assert.Equal("tram-huong", wish.GetProperty("incense_type").GetString());
        var wishId = wish.GetProperty("_id").GetString();
        var wishes = (await app.Call(HttpMethod.Get, "/api/wishes?category=binh-an&limit=2", token: token)).GetProperty("result");
        Assert.Equal(wishId, wishes.GetProperty("wishes")[0].GetProperty("_id").GetString());
        await app.Call(HttpMethod.Post, "/api/wishes", new { content = "Lời nguyện", incense_type = "" }, token, HttpStatusCode.BadRequest);
        await app.Call(HttpMethod.Post, "/api/wishes", new { content = new string('x', 301) }, token, HttpStatusCode.BadRequest);
        await app.Call(HttpMethod.Delete, $"/api/wishes/{wishId}", token: otherToken, expected: HttpStatusCode.NotFound);
        await app.Call(HttpMethod.Delete, $"/api/wishes/{wishId}", token: token);
        await app.Call(HttpMethod.Post, "/api/wishes", new { content = "Lời nguyện", incense_type = "que" }, token, HttpStatusCode.Created);

        var tap = (await app.Call(HttpMethod.Post, "/api/wooden-fish/tap", token: token)).GetProperty("result");
        Assert.Equal(1, tap.GetProperty("added").GetInt32());
        await Task.WhenAll(Enumerable.Range(0, 4).Select(_ =>
            app.Call(HttpMethod.Post, "/api/wooden-fish/tap", new { count = 2 }, token)));
        var count = (await app.Call(HttpMethod.Get, "/api/wooden-fish/count", token: token)).GetProperty("result");
        Assert.Equal(9, count.GetProperty("moCount").GetDouble());

        var missionId = ObjectId.GenerateNewId();
        await app.Db.GetCollection<BsonDocument>("missions").InsertOneAsync(new BsonDocument
        {
            ["_id"] = missionId, ["id"] = "daily", ["icon"] = "lotus", ["desc"] = "Việc thiện",
            ["name"] = "Nhiệm vụ", ["pts"] = 7, ["isChain"] = true, ["chainDays"] = 3
        });
        var missions = await app.Call(HttpMethod.Get, "/api/missions");
        Assert.Equal(missionId.ToString(), missions[0].GetProperty("_id").GetString());
        Assert.Equal("daily", missions[0].GetProperty("id").GetString());
        Assert.True(missions[0].GetProperty("isChain").GetBoolean());
        await app.Call(HttpMethod.Post, "/api/missions/complete", new { missionId = (string?)null }, token, HttpStatusCode.BadRequest);
        await app.Call(HttpMethod.Post, "/api/missions/complete", new { missionId = "missing" }, token, HttpStatusCode.NotFound);
        foreach (var id in new[] { "daily", missionId.ToString() })
        {
            var completed = await app.Call(HttpMethod.Post, "/api/missions/complete", new { missionId = id }, token);
            Assert.Equal(7, completed.GetProperty("ptsAdded").GetDouble());
            Assert.Equal(id, completed.GetProperty("missionId").GetString());
        }
        Assert.Equal(23, (await app.Stats(token)).GetProperty("ducTotal").GetDouble());
        await app.Call(HttpMethod.Post, "/api/medias/upload-image", token: token);

        await app.Call(HttpMethod.Delete, "/api/users/account", new { password = Password }, token);
        Assert.Equal(0, await app.Db.GetCollection<BsonDocument>("wishes").CountDocumentsAsync(new BsonDocument("user_id", ownerId)));
        Assert.Equal(0, await app.Db.GetCollection<BsonDocument>("karmalogs").CountDocumentsAsync(new BsonDocument("user_id", ownerId)));
        Assert.Equal(0, await app.Db.GetCollection<BsonDocument>("refreshtokens").CountDocumentsAsync(new BsonDocument("user_id", ownerId)));
        await app.Call(HttpMethod.Get, "/api/users/me", token: token, expected: HttpStatusCode.NotFound);
        await app.Call(HttpMethod.Post, "/api/wishes", new { content = "Đã xóa tài khoản" }, token, HttpStatusCode.NotFound);
    }

    [MongoFact]
    public async Task LegacyAccountsAndTokensSurviveTheCutover()
    {
        await using var app = new TestApp();
        var id = ObjectId.GenerateNewId();
        var now = DateTime.UtcNow;
        var legacyHash = Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(Password + TestApp.LegacyPepper)));
        await app.Db.GetCollection<BsonDocument>("users").InsertOneAsync(new BsonDocument
        {
            ["_id"] = id, ["username"] = "legacy", ["email"] = "legacy@example.org", ["name"] = "Tài khoản cũ",
            ["password"] = legacyHash, ["created_at"] = now, ["updated_at"] = now, ["__v"] = 0,
            ["stats"] = new BsonDocument { ["ducTotal"] = 21, ["streak"] = 4, ["lastActiveDate"] = now.AddDays(-1) }
        });
        var access = LegacyToken(id, 0, TestApp.AccessKey);
        var refresh = LegacyToken(id, 1, TestApp.RefreshKey);
        var oldTokens = app.Db.GetCollection<BsonDocument>("refreshtokens");
        await oldTokens.InsertManyAsync(Enumerable.Range(0, 2).Select(_ => new BsonDocument
        {
            ["token"] = refresh, ["user_id"] = id, ["created_at"] = now,
            ["iat"] = new DateTimeOffset(now).ToUnixTimeSeconds(),
            ["exp"] = new DateTimeOffset(now.AddHours(1)).ToUnixTimeSeconds()
        }));
        var profile = (await app.Call(HttpMethod.Get, "/api/users/me", token: access)).GetProperty("result");
        Assert.Equal(id.ToString(), profile.GetProperty("_id").GetString());
        Assert.False(profile.TryGetProperty("password", out _));
        Assert.Equal(21, profile.GetProperty("stats").GetProperty("ducTotal").GetDouble());
        await app.Call(HttpMethod.Get, "/api/users/me", token: refresh, expected: HttpStatusCode.Unauthorized);

        var replays = await Task.WhenAll(Enumerable.Range(0, 2).Select(_ =>
            app.Http.PostAsJsonAsync("/api/users/refresh-token", new { refresh_token = refresh })));
        using var winner = Assert.Single(replays, x => x.StatusCode == HttpStatusCode.OK);
        using var rejected = Assert.Single(replays, x => x.StatusCode == HttpStatusCode.Unauthorized);
        var pair = (await winner.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("result");
        var newRefresh = pair.GetProperty("refresh_token").GetString();
        var newAccess = pair.GetProperty("access_token").GetString();
        Assert.NotEqual(refresh, newRefresh);
        Assert.Equal(0, await oldTokens.CountDocumentsAsync(new BsonDocument("token", refresh)));
        var other = await Register(app, "another");
        await app.Call(HttpMethod.Post, "/api/users/logout", new { refresh_token = newRefresh },
            other.GetProperty("access_token").GetString(), HttpStatusCode.Unauthorized);
        await app.Call(HttpMethod.Post, "/api/users/logout", new { refresh_token = newRefresh }, newAccess);
        await app.Call(HttpMethod.Post, "/api/users/refresh-token", new { refresh_token = newRefresh }, expected: HttpStatusCode.Unauthorized);

        using var form = new FormUrlEncodedContent(new Dictionary<string, string> { ["username"] = "legacy", ["password"] = Password });
        using var login = await app.Http.PostAsync("/api/users/login", form);
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var loginUser = (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("result").GetProperty("user");
        Assert.Equal(5, loginUser.GetProperty("stats").GetProperty("streak").GetInt32());
        var persistedUser = await app.Db.GetCollection<User>("users").Find(x => x.Id == id.ToString()).SingleAsync();
        Assert.NotEqual(legacyHash, persistedUser.Password);

        var changed = (await app.Call(HttpMethod.Patch, "/api/users/me",
            new { name = "Tên mới", date_of_birth = "1999-01-02" }, access)).GetProperty("result");
        Assert.Equal("Tên mới", changed.GetProperty("name").GetString());
        Assert.Equal(new DateTime(1999, 1, 2, 0, 0, 0, DateTimeKind.Utc), changed.GetProperty("date_of_birth").GetDateTime());
        var settings = (await app.Call(HttpMethod.Put, "/api/users/settings", new { theme = "light" }, access)).GetProperty("result");
        Assert.Equal("light", settings.GetProperty("theme").GetString());
        await app.Call(HttpMethod.Put, "/api/users/change-password",
            new { old_password = Password, password = "changed-password", confirm_password = "changed-password" }, access);
        await app.Call(HttpMethod.Post, "/api/users/login", new { username = "legacy", password = Password },
            expected: HttpStatusCode.UnprocessableEntity);
        await app.Call(HttpMethod.Post, "/api/users/login", new { username = "legacy", password = "changed-password" });
    }

    [MongoFact]
    public async Task HealthSwaggerStaticAndCorsRemainAvailable()
    {
        await using var app = new TestApp();
        var health = await app.Call(HttpMethod.Get, "/health");
        Assert.Equal("ok", health.GetProperty("status").GetString());
        Assert.Equal("connected", health.GetProperty("database").GetString());
        Assert.True(health.GetProperty("timestamp").TryGetDateTime(out _));

        var spec = await app.Call(HttpMethod.Get, "/api-docs/v1/openapi.json");
        var routes = spec.GetProperty("paths");
        Assert.Equal(25, routes.EnumerateObject().Sum(route => route.Value.EnumerateObject().Count()));
        Assert.True(routes.GetProperty("/api/users/me").GetProperty("get").TryGetProperty("security", out _));
        Assert.False(routes.GetProperty("/api/missions").GetProperty("get").TryGetProperty("security", out _));
        Assert.Contains("Swagger UI", await app.Http.GetStringAsync("/api-docs/index.html"));

        foreach (var prefix in new[] { "/static", "/api/static" })
        {
            Assert.Equal("asset", await app.Http.GetStringAsync(prefix + "/contract.txt"));
            using var head = new HttpRequestMessage(HttpMethod.Head, prefix + "/contract.txt");
            using var response = await app.Http.SendAsync(head);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Empty(await response.Content.ReadAsStringAsync());
        }

        using var preflight = new HttpRequestMessage(HttpMethod.Options, "/api/users/me");
        preflight.Headers.Add("Origin", "http://localhost:5173");
        preflight.Headers.Add("Access-Control-Request-Method", "PATCH");
        preflight.Headers.Add("Access-Control-Request-Headers", "content-type, authorization");
        using var cors = await app.Http.SendAsync(preflight);
        Assert.Equal(HttpStatusCode.NoContent, cors.StatusCode);
        Assert.Contains("PATCH", string.Join(", ", cors.Headers.GetValues("Access-Control-Allow-Methods")));
    }

    private static async Task<JsonElement> Register(TestApp app, string username) =>
        (await app.Call(HttpMethod.Post, "/api/users/register",
            new { username, email = $"{username}@example.org", name = "Tester", password = Password, confirm_password = Password },
            expected: HttpStatusCode.Created)).GetProperty("result");

    private static string LegacyToken(ObjectId userId, int type, string key)
    {
        var now = DateTimeOffset.UtcNow;
        return new JsonWebTokenHandler().CreateToken(JsonSerializer.Serialize(new
        {
            user_id = userId.ToString(), token_type = type, iat = now.ToUnixTimeSeconds(), exp = now.AddHours(1).ToUnixTimeSeconds()
        }), new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)), SecurityAlgorithms.HmacSha256));
    }

    private sealed class TestApp : IAsyncDisposable
    {
        public const string AccessKey = "test-access-key-used-only-by-backend-contract-tests";
        public const string RefreshKey = "test-refresh-key-used-only-by-backend-contract-tests";
        public const string LegacyPepper = "test-legacy-password-pepper";
        private readonly string uploadDirectory = Directory.CreateTempSubdirectory("accrue-merit-test-").FullName;
        private readonly WebApplicationFactory<Program> factory;
        public IMongoDatabase Db { get; }
        public HttpClient Http { get; }

        public TestApp()
        {
            var mongo = new MongoUrlBuilder(Environment.GetEnvironmentVariable(MongoFactAttribute.Variable))
            {
                DatabaseName = $"accruemerit_test_{Guid.NewGuid():N}"
            }.ToMongoUrl();
            Db = new MongoClient(mongo).GetDatabase(mongo.DatabaseName);
            File.WriteAllText(Path.Combine(uploadDirectory, "contract.txt"), "asset");

            factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
                host.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["MONGODB_URI"] = mongo.ToString(),
                    ["JWT_SECRET_ACCESS_TOKEN"] = AccessKey,
                    ["JWT_SECRET_REFRESH_TOKEN"] = RefreshKey,
                    ["ACCESS_TOKEN_EXPIRES_IN"] = "120m",
                    ["REFRESH_TOKEN_EXPIRES_IN"] = "100d",
                    ["PASSWORD_SECRET"] = LegacyPepper,
                    ["UPLOAD_DIR"] = uploadDirectory
                })));
            Http = factory.CreateClient();
        }

        public async Task<JsonElement> Stats(string token) =>
            (await Call(HttpMethod.Get, "/api/users/stats", token: token)).GetProperty("result");

        public async Task<JsonElement> Call(HttpMethod method, string path, object? body = null, string? token = null,
            HttpStatusCode expected = HttpStatusCode.OK)
        {
            using var request = new HttpRequestMessage(method, path);
            if (body is not null)
                request.Content = JsonContent.Create(body);
            if (token is not null)
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

            using var response = await Http.SendAsync(request);
            Assert.True(response.StatusCode == expected,
                $"{method} {path} expected {(int)expected}, got {(int)response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
            return await response.Content.ReadFromJsonAsync<JsonElement>();
        }

        public async ValueTask DisposeAsync()
        {
            Http.Dispose();
            await factory.DisposeAsync();
            await Db.Client.DropDatabaseAsync(Db.DatabaseNamespace.DatabaseName);
            File.Delete(Path.Combine(uploadDirectory, "contract.txt"));
            Directory.Delete(uploadDirectory);
        }
    }
}

internal sealed class MongoFactAttribute : FactAttribute
{
    public const string Variable = "ACCRUE_TEST_MONGODB_URI";

    public MongoFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(Variable)))
            Skip = $"Set {Variable} to a test MongoDB replica set.";
    }
}
