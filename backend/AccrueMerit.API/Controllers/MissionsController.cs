using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Missions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AccrueMerit.API.Controllers;

[Route("api/missions")]
public sealed class MissionsController(MissionService missions) : ApiControllerBase
{
    [AllowAnonymous, HttpGet]
    public Task<List<Mission>> List(CancellationToken ct) => missions.ListAsync(ct);

    [HttpPost("complete")]
    public Task<MissionResult> Complete(CompleteMission request, CancellationToken ct) =>
        missions.CompleteAsync(UserId, request.MissionId, ct);
}
