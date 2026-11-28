using System.Globalization;

namespace AccrueMerit.Service.Common;

internal static class InputDate
{
    public static DateTime Read(string input, string field) =>
        DateTimeOffset.TryParse(input, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var date)
            ? date.UtcDateTime
            : throw AppError.BadRequest($"{field} không hợp lệ");
}
