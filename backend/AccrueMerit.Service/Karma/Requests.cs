using System.ComponentModel.DataAnnotations;
using AccrueMerit.Service.Common;

namespace AccrueMerit.Service.Karma;

public static class Requests
{
    public sealed class Create
    {
        [Required(ErrorMessage = "Loại hành động (duc/toi) là bắt buộc")]
        [RegularExpression("^(duc|toi)$", ErrorMessage = "Loại hành động phải là duc hoặc toi")]
        public string Type { get; init; } = "";

        [Required(ErrorMessage = "Tên hành động là bắt buộc")]
        public string Title { get; init; } = "";

        public string? Description { get; init; }

        [Required(ErrorMessage = "Số điểm là bắt buộc")]
        [Range(1d, 100d, ErrorMessage = "Điểm phải từ 1 đến 100")]
        public double? Points { get; init; }

        public string? Category { get; init; }
    }

    public sealed class Update
    {
        public string? Title { get; init; }
        public string? Description { get; init; }
        [Range(1d, 100d, ErrorMessage = "Điểm phải từ 1 đến 100")]
        public double? Points { get; init; }
        public string? Category { get; init; }
    }

    public sealed class List : PageQuery
    {
        public string? Type { get; init; }
        public string? Category { get; init; }
        public string? StartDate { get; init; }
        public string? EndDate { get; init; }
    }
}
