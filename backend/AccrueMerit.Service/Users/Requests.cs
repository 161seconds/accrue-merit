using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace AccrueMerit.Service.Users;

public static class Requests
{
    public sealed class Register
    {
        [Required(ErrorMessage = "Tên không được để trống")]
        [StringLength(50, ErrorMessage = "Tên phải từ 1 đến 50 ký tự")]
        public string Name { get; init; } = "";

        [Required(ErrorMessage = "Username không được để trống")]
        [StringLength(30, MinimumLength = 3, ErrorMessage = "Username phải từ 3 đến 30 ký tự")]
        [RegularExpression("^[a-zA-Z0-9_]+$", ErrorMessage = "Username chỉ được chứa chữ, số và dấu gạch dưới")]
        public string Username { get; init; } = "";

        [Required(ErrorMessage = "Email không được để trống"), EmailAddress(ErrorMessage = "Email không đúng định dạng")]
        public string Email { get; init; } = "";

        [Required(ErrorMessage = "Password không được để trống")]
        [StringLength(50, MinimumLength = 6, ErrorMessage = "Password phải dài từ 6 đến 50 ký tự")]
        public string Password { get; init; } = "";

        [JsonPropertyName("confirm_password")]
        [Required(ErrorMessage = "Xác nhận mật khẩu không được để trống")]
        [Compare(nameof(Password), ErrorMessage = "Xác nhận mật khẩu không khớp")]
        public string ConfirmPassword { get; init; } = "";
    }

    public sealed class Login
    {
        [Required(ErrorMessage = "Username không được để trống")]
        public string Username { get; init; } = "";
        [Required(ErrorMessage = "Password không được để trống")]
        public string Password { get; init; } = "";
    }

    public sealed record Refresh([property: JsonPropertyName("refresh_token")] string? RefreshToken);

    public sealed class UpdateProfile
    {
        [StringLength(50, ErrorMessage = "Tên phải từ 1 đến 50 ký tự")]
        public string? Name { get; init; }
        public string? Avatar { get; init; }
        [JsonPropertyName("date_of_birth")]
        public string? DateOfBirth { get; init; }
    }

    public sealed class ChangePassword
    {
        [JsonPropertyName("old_password"), Required(ErrorMessage = "Mật khẩu cũ là bắt buộc")]
        public string OldPassword { get; init; } = "";
        [Required(ErrorMessage = "Mật khẩu là bắt buộc")]
        public string Password { get; init; } = "";
        [JsonPropertyName("confirm_password")]
        [Required(ErrorMessage = "Xác nhận mật khẩu không được để trống")]
        [Compare(nameof(Password), ErrorMessage = "Xác nhận mật khẩu không khớp")]
        public string ConfirmPassword { get; init; } = "";
    }

    public sealed record UpdateSettings(string? Font, string? Theme, string? Language);

    public sealed class DeleteAccount
    {
        [Required(ErrorMessage = "Mật khẩu là bắt buộc")]
        public string Password { get; init; } = "";
    }
}
