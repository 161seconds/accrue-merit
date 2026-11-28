namespace AccrueMerit.Service.Common;

public sealed class AppError(int statusCode, string message) : Exception(message)
{
    public int StatusCode { get; } = statusCode;

    public static AppError BadRequest(string message) => new(400, message);
    public static AppError Unauthorized(string message) => new(401, message);
    public static AppError NotFound(string message) => new(404, message);
}
