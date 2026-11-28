using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Users;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace AccrueMerit.API.Controllers;

[Route("api/users")]
public sealed class UsersController(UsersService users) : ApiControllerBase
{
    [AllowAnonymous, HttpPost("register")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<AuthResult>>> Register(Requests.Register request, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, new ApiResponse<AuthResult>("Đăng ký thành công", await users.RegisterAsync(request, ct)));

    [AllowAnonymous, HttpPost("login")]
    public async Task<ApiResponse<AuthResult>> Login(Requests.Login request, CancellationToken ct) =>
        new("Đăng nhập thành công", await users.LoginAsync(request, ct));

    [HttpPost("logout")]
    public async Task<ApiMessage> Logout([FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] Requests.Refresh? request, CancellationToken ct)
    {
        await users.LogoutAsync(UserId, request?.RefreshToken, ct);
        return new("Đăng xuất thành công");
    }

    [AllowAnonymous, HttpPost("refresh-token")]
    public async Task<ApiResponse<TokenPair>> Refresh([FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] Requests.Refresh? request, CancellationToken ct) =>
        new("Refresh token thành công", await users.RefreshAsync(request?.RefreshToken, ct));

    [HttpGet("me")]
    public async Task<ApiResponse<UserProfile>> Profile(CancellationToken ct) =>
        new("Lấy thông tin thành công", await users.GetProfileAsync(UserId, ct));

    [HttpPatch("me")]
    public async Task<ApiResponse<UserProfile>> UpdateProfile(Requests.UpdateProfile request, CancellationToken ct) =>
        new("Cập nhật thông tin thành công", await users.UpdateProfileAsync(UserId, request, ct));

    [HttpPut("change-password")]
    public async Task<ApiMessage> ChangePassword(Requests.ChangePassword request, CancellationToken ct)
    {
        await users.ChangePasswordAsync(UserId, request, ct);
        return new("Đổi mật khẩu thành công");
    }

    [HttpPut("settings")]
    public async Task<ApiResponse<UserSettings>> UpdateSettings(Requests.UpdateSettings request, CancellationToken ct) =>
        new("Cập nhật cài đặt thành công", await users.UpdateSettingsAsync(UserId, request, ct));

    [HttpGet("stats")]
    public async Task<ApiResponse<UserStats>> Stats(CancellationToken ct) =>
        new("Lấy thống kê thành công", await users.GetStatsAsync(UserId, ct));

    [HttpDelete("account")]
    public async Task<ApiMessage> DeleteAccount(Requests.DeleteAccount request, CancellationToken ct)
    {
        await users.DeleteAccountAsync(UserId, request.Password, ct);
        return new("Xoá tài khoản thành công");
    }
}
