using AccrueMerit.Service.WoodenFish;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace AccrueMerit.API.Controllers;

[Route("api/wooden-fish")]
public sealed class WoodenFishController(WoodenFishService woodenFish) : ApiControllerBase
{
    [HttpPost("tap")]
    public async Task<ApiResponse<TapResult>> Tap([FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] TapRequest? request, CancellationToken ct) =>
        new("Gõ mõ thành công", await woodenFish.TapAsync(UserId, request?.Count, ct));

    [HttpGet("count")]
    public async Task<ApiResponse<TapCount>> Count(CancellationToken ct) =>
        new("Lấy số lần gõ mõ thành công", await woodenFish.GetCountAsync(UserId, ct));
}
