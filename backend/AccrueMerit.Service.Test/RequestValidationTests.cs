using System.ComponentModel.DataAnnotations;
using AccrueMerit.Service.Common;
using AccrueMerit.Service.Wishes;
using AccrueMerit.Service.WoodenFish;
using Xunit;
using KarmaRequests = AccrueMerit.Service.Karma.Requests;
using UserRequests = AccrueMerit.Service.Users.Requests;

namespace AccrueMerit.Service.Test;

public sealed class RequestValidationTests
{
    [Theory]
    [InlineData("tester_1", "tester@example.org", "secret12", "secret12", null)]
    [InlineData("ab", "tester@example.org", "secret12", "secret12", nameof(UserRequests.Register.Username))]
    [InlineData("user-name", "tester@example.org", "secret12", "secret12", nameof(UserRequests.Register.Username))]
    [InlineData("tester", "broken-email", "secret12", "secret12", nameof(UserRequests.Register.Email))]
    [InlineData("tester", "tester@example.org", "short", "short", nameof(UserRequests.Register.Password))]
    [InlineData("tester", "tester@example.org", "secret12", "secret34", nameof(UserRequests.Register.ConfirmPassword))]
    public void RegistrationEnforcesTheAccountContract(string username, string email, string password,
        string confirmation, string? invalidMember)
    {
        var request = new UserRequests.Register
        {
            Name = "Tester", Username = username, Email = email, Password = password, ConfirmPassword = confirmation
        };

        AssertValidation(request, invalidMember);
    }

    [Theory]
    [InlineData("", "password", nameof(UserRequests.Login.Username))]
    [InlineData("tester", "", nameof(UserRequests.Login.Password))]
    public void LoginRequiresBothCredentials(string username, string password, string invalidMember) =>
        AssertValidation(new UserRequests.Login { Username = username, Password = password }, invalidMember);

    [Fact]
    public void PasswordChangeRejectsMismatchedConfirmation() =>
        AssertValidation(new UserRequests.ChangePassword
        {
            OldPassword = "old-password", Password = "new-password", ConfirmPassword = "other-password"
        }, nameof(UserRequests.ChangePassword.ConfirmPassword));

    [Theory]
    [InlineData("duc", 1d, null)]
    [InlineData("toi", 100d, null)]
    [InlineData("duc", 6.5, null)]
    [InlineData("unknown", 10d, nameof(KarmaRequests.Create.Type))]
    [InlineData("duc", null, nameof(KarmaRequests.Create.Points))]
    [InlineData("duc", 0d, nameof(KarmaRequests.Create.Points))]
    [InlineData("duc", 101d, nameof(KarmaRequests.Create.Points))]
    public void KarmaCreateAcceptsSupportedTypesAndPoints(string type, double? points, string? invalidMember) =>
        AssertValidation(new KarmaRequests.Create { Type = type, Title = "Nhật ký", Points = points }, invalidMember);

    [Theory]
    [InlineData(null, null)]
    [InlineData(10d, null)]
    [InlineData(-1d, nameof(KarmaRequests.Update.Points))]
    public void KarmaUpdateAllowsPointsToBeOmitted(double? points, string? invalidMember) =>
        AssertValidation(new KarmaRequests.Update { Points = points }, invalidMember);

    [Fact]
    public void WishesDefaultToPeaceAndAgarwood()
    {
        var request = new CreateWish { Content = "Bình an" };

        AssertValidation(request, null);
        Assert.Equal("binh-an", request.Category);
        Assert.Equal("tram-huong", request.IncenseType);
    }

    [Theory]
    [InlineData("hoc-tap", "que", "Bình an", null)]
    [InlineData("unknown", "que", "Bình an", nameof(CreateWish.Category))]
    [InlineData("binh-an", "", "Bình an", nameof(CreateWish.IncenseType))]
    [InlineData("binh-an", "unknown", "Bình an", nameof(CreateWish.IncenseType))]
    [InlineData("binh-an", "tram-huong", " ", nameof(CreateWish.Content))]
    public void WishesValidateCategoryIncenseAndContent(string category, string incense, string content, string? invalidMember) =>
        AssertValidation(new CreateWish { Category = category, IncenseType = incense, Content = content }, invalidMember);

    [Theory]
    [InlineData(null, null)]
    [InlineData(0, null)]
    [InlineData(3, null)]
    [InlineData(-1, nameof(TapRequest.Count))]
    public void WoodenFishRejectsNegativeTapCounts(int? count, string? invalidMember) =>
        AssertValidation(new TapRequest { Count = count }, invalidMember);

    [Theory]
    [InlineData(0, 20, nameof(PageQuery.Page))]
    [InlineData(1, 0, nameof(PageQuery.Limit))]
    public void PageAndLimitMustBePositive(int page, int limit, string invalidMember) =>
        AssertValidation(new PageQuery { Page = page, Limit = limit }, invalidMember);

    [Theory]
    [InlineData(0, 0)]
    [InlineData(20, 1)]
    [InlineData(21, 2)]
    public void PaginationRoundsUpUsingTheDefaultLimit(long total, long pages)
    {
        var query = new PageQuery();

        Assert.Equal(0, query.GetSkip());
        Assert.Equal(new Pagination(1, 20, total, pages), query.Describe(total));
    }

    [Fact]
    public void PageOffsetIsCalculatedWithoutIntegerOverflow()
    {
        Assert.Equal(20, new PageQuery { Page = 3, Limit = 10 }.GetSkip());
        var overflow = new PageQuery { Page = int.MaxValue, Limit = 2 };
        Assert.Equal(400, Assert.Throws<AppError>(() => overflow.GetSkip()).StatusCode);
    }

    [Theory]
    [InlineData("2026-04-11", 11, 0)]
    [InlineData("2026-04-12T00:00:00+07:00", 11, 17)]
    [InlineData("2026-04-11T17:00:00Z", 11, 17)]
    public void ApiDatesAreNormalizedToUtc(string input, int utcDay, int utcHour)
    {
        var date = InputDate.Read(input, "startDate");

        Assert.Equal(DateTimeKind.Utc, date.Kind);
        Assert.Equal(new DateTime(2026, 4, utcDay, utcHour, 0, 0, DateTimeKind.Utc), date);
    }

    [Fact]
    public void InvalidApiDateReturnsTheFieldName()
    {
        var error = Assert.Throws<AppError>(() => InputDate.Read("2026-02-30", "endDate"));

        Assert.Equal(400, error.StatusCode);
        Assert.Contains("endDate", error.Message);
    }

    private static void AssertValidation(object request, string? invalidMember)
    {
        var errors = new List<ValidationResult>();
        var valid = Validator.TryValidateObject(request, new ValidationContext(request), errors, validateAllProperties: true);

        Assert.Equal(invalidMember is null, valid);
        if (invalidMember is not null)
            Assert.Contains(invalidMember, errors.SelectMany(error => error.MemberNames));
    }
}
