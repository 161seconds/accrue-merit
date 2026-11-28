using AccrueMerit.Repository;
using AccrueMerit.Repository.Entities;
using AccrueMerit.Service.Common;
using AccrueMerit.Service.Users;
using MongoDB.Bson;
using MongoDB.Driver;

namespace AccrueMerit.Service.Missions;

public sealed record CompleteMission(string? MissionId);
public sealed record MissionResult(string Message, string MissionId, double PtsAdded);

public sealed class MissionService(MongoContext db, TimeProvider clock)
{
    public Task<List<Mission>> ListAsync(CancellationToken ct) =>
        db.Missions.Find(Builders<Mission>.Filter.Empty).ToListAsync(ct);

    public async Task<MissionResult> CompleteAsync(string userId, string? missionId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(missionId))
            throw AppError.BadRequest("missionId là bắt buộc");

        Mission? mission = null;
        if (ObjectId.TryParse(missionId, out _))
            mission = await db.Missions.Find(x => x.ObjectId == missionId).FirstOrDefaultAsync(ct);
        mission ??= await db.Missions.Find(x => x.Id == missionId).FirstOrDefaultAsync(ct)
            ?? throw AppError.NotFound("Không tìm thấy nhiệm vụ");

        var updated = await db.Users.UpdateOneAsync(x => x.Id == userId, Builders<User>.Update
            .Inc(x => x.Stats.DucTotal, mission.Pts)
            .Set(x => x.UpdatedAt, clock.GetUtcNow().UtcDateTime), cancellationToken: ct);
        if (updated.MatchedCount == 0)
            throw AppError.NotFound(UsersService.UserNotFound);
        return new("Đã ghi nhận hoàn thành nhiệm vụ và cộng điểm", missionId, mission.Pts);
    }
}
