using AccrueMerit.Service.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AccrueMerit.API.Controllers;

public sealed record ApiResponse<T>(string Message, T Result);
public sealed record ApiMessage(string Message);

[ApiController]
[Authorize]
public abstract class ApiControllerBase : ControllerBase
{
    protected string UserId => TokenService.ReadUserId(User, "0")!;
}
