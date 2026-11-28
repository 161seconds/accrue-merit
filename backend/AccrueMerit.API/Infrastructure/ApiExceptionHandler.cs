using AccrueMerit.API.Controllers;
using AccrueMerit.Service.Common;
using Microsoft.AspNetCore.Diagnostics;

namespace AccrueMerit.API.Infrastructure;

internal sealed class ApiExceptionHandler : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
    {
        var (status, message) = exception switch
        {
            AppError error => (error.StatusCode, error.Message),
            BadHttpRequestException error => (error.StatusCode, "Yêu cầu không hợp lệ"),
            _ => (StatusCodes.Status500InternalServerError, "Lỗi hệ thống, vui lòng thử lại sau")
        };
        context.Response.StatusCode = status;
        await context.Response.WriteAsJsonAsync(new ApiMessage(message), cancellationToken: ct);
        return true;
    }
}
