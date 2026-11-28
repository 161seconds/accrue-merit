using AccrueMerit.API.Controllers;
using AccrueMerit.API.Infrastructure;
using AccrueMerit.Repository;
using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Karma;
using AccrueMerit.Service.Missions;
using AccrueMerit.Service.Users;
using AccrueMerit.Service.Wishes;
using AccrueMerit.Service.WoodenFish;
using DotNetEnv;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.Extensions.FileProviders;
using Microsoft.OpenApi;
using MongoDB.Driver;

var currentDirectory = Directory.GetCurrentDirectory();
var backendDirectory = new[] { currentDirectory, Path.Combine(currentDirectory, "backend"), Path.GetFullPath("..", currentDirectory) }
    .FirstOrDefault(path => File.Exists(Path.Combine(path, "AccrueMerit.slnx"))) ?? currentDirectory;
var envFile = Path.Combine(backendDirectory, ".env");
if (File.Exists(envFile))
    Env.NoClobber().Load(envFile);

var builder = WebApplication.CreateBuilder(args);
if (string.IsNullOrEmpty(builder.Configuration["urls"]))
    builder.WebHost.UseUrls($"http://*:{builder.Configuration["PORT"] ?? "5000"}");
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 10 * 1024 * 1024);

builder.Services.AddControllers(options =>
{
    options.SuppressImplicitRequiredAttributeForNonNullableReferenceTypes = true;
    options.InputFormatters.Add(new FormInputFormatter());
}).ConfigureApiBehaviorOptions(options =>
{
    options.InvalidModelStateResponseFactory = context =>
    {
        var error = context.ModelState.Values.SelectMany(value => value.Errors).FirstOrDefault()?.ErrorMessage;
        var message = new ApiMessage(string.IsNullOrEmpty(error) ? "Lỗi xác thực dữ liệu" : error);
        return context.ActionDescriptor is ControllerActionDescriptor
            { ControllerName: "Users", ActionName: nameof(UsersController.Login) or nameof(UsersController.Register) }
            ? new UnprocessableEntityObjectResult(message)
            : new BadRequestObjectResult(message);
    };
});

builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddProblemDetails();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy
    .WithOrigins("https://accrue-merit.vercel.app", "http://localhost:5173")
    .WithMethods("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE")
    .AllowAnyHeader().AllowCredentials()));

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton(services => JwtSettings.Read(
    name => services.GetRequiredService<IConfiguration>()[name]));
builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddSingleton<TokenService>();
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme).Configure<JwtSettings>((options, tokens) =>
{
    options.MapInboundClaims = false;
    options.TokenValidationParameters = JwtSettings.Validation(tokens.AccessKey);
    options.Events = new JwtBearerEvents
    {
        OnTokenValidated = context =>
        {
            if (TokenService.ReadUserId(context.Principal, "0") is null)
                context.Fail(TokenService.InvalidAccess);
            return Task.CompletedTask;
        },
        OnChallenge = async context =>
        {
            context.HandleResponse();
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            context.Response.Headers.WWWAuthenticate = "Bearer";
            var message = context.Request.Headers.Authorization.ToString().StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)
                ? TokenService.InvalidAccess
                : "Access token không được gửi kèm";
            await context.Response.WriteAsJsonAsync(new ApiMessage(message), cancellationToken: context.HttpContext.RequestAborted);
        }
    };
});
builder.Services.AddAuthorization();

builder.Services.AddSingleton(services =>
{
    var uri = services.GetRequiredService<IConfiguration>()["MONGODB_URI"];
    if (string.IsNullOrWhiteSpace(uri))
        throw new InvalidOperationException("MONGODB_URI is required.");
    var url = MongoUrl.Create(uri);
    var settings = MongoClientSettings.FromUrl(url);
    settings.ServerSelectionTimeout = TimeSpan.FromSeconds(5);
    settings.SocketTimeout = TimeSpan.FromSeconds(45);
    settings.MaxConnectionPoolSize = 10;
    return new MongoContext(new MongoClient(settings).GetDatabase(url.DatabaseName ?? "test"));
});
builder.Services.AddScoped<UsersService>();
builder.Services.AddScoped<KarmaService>();
builder.Services.AddScoped<WishService>();
builder.Services.AddScoped<WoodenFishService>();
builder.Services.AddScoped<MissionService>();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo { Title = "AccrueMerit API", Version = "v1" });
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme { Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT" });
    options.OperationFilter<BearerOperationFilter>();
});

var app = builder.Build();
_ = app.Services.GetRequiredService<JwtSettings>();
var mongo = app.Services.GetRequiredService<MongoContext>();
await mongo.InitializeAsync(app.Lifetime.ApplicationStopping);

app.UseExceptionHandler();
app.UseCors();
app.UseSwagger(options => options.RouteTemplate = "api-docs/{documentName}/openapi.json");
app.UseSwaggerUI(options =>
{
    options.RoutePrefix = "api-docs";
    options.SwaggerEndpoint("./v1/openapi.json", "AccrueMerit API");
});

var uploadDirectory = Path.GetFullPath(app.Configuration["UPLOAD_DIR"] ?? "uploads", backendDirectory);
Directory.CreateDirectory(uploadDirectory);
using var uploads = new PhysicalFileProvider(uploadDirectory);
foreach (var prefix in new[] { "/static", "/api/static" })
    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = uploads, RequestPath = prefix, ServeUnknownFileTypes = true, DefaultContentType = "application/octet-stream"
    });

app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapGet("/health", async (CancellationToken ct) =>
{
    var database = "connected";
    try
    {
        await mongo.PingAsync(ct);
    }
    catch (Exception ex) when (ex is MongoException or TimeoutException)
    {
        database = "disconnected";
    }
    return new { status = "ok", database, timestamp = DateTime.UtcNow };
});

app.Run();

public partial class Program;
