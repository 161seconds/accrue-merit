using Microsoft.AspNetCore.Mvc;

namespace AccrueMerit.API.Controllers;

[Route("api/medias")]
public sealed class MediasController : ApiControllerBase
{
    [HttpPost("upload-image")]
    // ponytail: Keep the existing response contract until real image upload is requested.
    public ApiMessage UploadImage() => new("Upload thành công");
}
