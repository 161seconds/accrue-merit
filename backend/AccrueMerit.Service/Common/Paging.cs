using System.ComponentModel.DataAnnotations;

namespace AccrueMerit.Service.Common;

public class PageQuery
{
    [Range(1, int.MaxValue, ErrorMessage = "page phải lớn hơn 0")]
    public int Page { get; init; } = 1;
    [Range(1, int.MaxValue, ErrorMessage = "limit phải lớn hơn 0")]
    public int Limit { get; init; } = 20;

    public int GetSkip()
    {
        var skip = (Page - 1L) * Limit;
        return skip <= int.MaxValue ? (int)skip : throw AppError.BadRequest("Trang vượt quá giới hạn");
    }

    public Pagination Describe(long total) => new(Page, Limit, total, (long)Math.Ceiling(total / (double)Limit));
}

public sealed record Pagination(int Page, int Limit, long Total, long TotalPages);
