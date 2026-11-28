using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Wishes;
using Microsoft.AspNetCore.Mvc;

namespace AccrueMerit.API.Controllers;

[Route("api/wishes")]
public sealed class WishesController(WishService wishes) : ApiControllerBase
{
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<Wish>>> Create(CreateWish request, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, new ApiResponse<Wish>("Gửi lời nguyện thành công", await wishes.CreateAsync(UserId, request, ct)));

    [HttpGet]
    public async Task<ApiResponse<WishPage>> List([FromQuery] WishQuery query, CancellationToken ct) =>
        new("Lấy danh sách lời nguyện thành công", await wishes.ListAsync(UserId, query, ct));

    [HttpDelete("{id}")]
    public async Task<ApiMessage> Delete(string id, CancellationToken ct)
    {
        await wishes.DeleteAsync(UserId, id, ct);
        return new("Xoá lời nguyện thành công");
    }
}
