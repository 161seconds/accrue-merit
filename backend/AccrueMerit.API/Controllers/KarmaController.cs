using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Karma;
using Microsoft.AspNetCore.Mvc;

namespace AccrueMerit.API.Controllers;

[Route("api/karma")]
public sealed class KarmaController(KarmaService karma) : ApiControllerBase
{
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    public async Task<ActionResult<ApiResponse<KarmaLog>>> Create(Requests.Create request, CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, new ApiResponse<KarmaLog>("Thêm bản ghi thành công", await karma.CreateAsync(UserId, request, ct)));

    [HttpGet]
    public async Task<ApiResponse<KarmaPage>> List([FromQuery] Requests.List query, CancellationToken ct) =>
        new("Lấy danh sách thành công", await karma.ListAsync(UserId, query, ct));

    [HttpGet("summary")]
    public async Task<ApiResponse<KarmaSummary>> Summary(CancellationToken ct) =>
        new("Lấy tổng hợp thành công", await karma.SummaryAsync(UserId, ct));

    [HttpGet("{id}")]
    public async Task<ApiResponse<KarmaLog>> Get(string id, CancellationToken ct) =>
        new("Lấy danh sách thành công", await karma.GetAsync(UserId, id, ct));

    [HttpPut("{id}")]
    public async Task<ApiResponse<KarmaLog>> Update(string id, Requests.Update request, CancellationToken ct) =>
        new("Cập nhật thành công", await karma.UpdateAsync(UserId, id, request, ct));

    [HttpDelete("{id}")]
    public async Task<ApiMessage> Delete(string id, CancellationToken ct)
    {
        await karma.DeleteAsync(UserId, id, ct);
        return new("Xoá bản ghi thành công");
    }
}
