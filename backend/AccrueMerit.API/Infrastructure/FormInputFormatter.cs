using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Formatters;
using Microsoft.Extensions.Options;

namespace AccrueMerit.API.Infrastructure;

internal sealed class FormInputFormatter : InputFormatter
{
    public FormInputFormatter() => SupportedMediaTypes.Add("application/x-www-form-urlencoded");

    public override async Task<InputFormatterResult> ReadRequestBodyAsync(InputFormatterContext context)
    {
        var http = context.HttpContext;
        try
        {
            var form = await http.Request.ReadFormAsync(http.RequestAborted);
            var options = http.RequestServices.GetRequiredService<IOptions<JsonOptions>>().Value.JsonSerializerOptions;
            var fields = form.ToDictionary(field => field.Key, field => field.Value.ToString());
            return await InputFormatterResult.SuccessAsync(
                JsonSerializer.SerializeToElement(fields, options).Deserialize(context.ModelType, options));
        }
        catch (Exception ex) when (ex is JsonException or InvalidDataException)
        {
            context.ModelState.TryAddModelError(context.ModelName, "Lỗi xác thực dữ liệu");
            return await InputFormatterResult.FailureAsync();
        }
    }
}
