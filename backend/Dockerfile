FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Directory.Build.props ./
COPY AccrueMerit.API/AccrueMerit.API.csproj AccrueMerit.API/
COPY AccrueMerit.Service/AccrueMerit.Service.csproj AccrueMerit.Service/
COPY AccrueMerit.Repository/AccrueMerit.Repository.csproj AccrueMerit.Repository/
RUN dotnet restore AccrueMerit.API
COPY AccrueMerit.API/ AccrueMerit.API/
COPY AccrueMerit.Service/ AccrueMerit.Service/
COPY AccrueMerit.Repository/ AccrueMerit.Repository/
RUN dotnet publish AccrueMerit.API -c Release --no-restore -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
RUN mkdir uploads && chown app:app uploads
USER app
EXPOSE 5000
ENTRYPOINT ["dotnet", "AccrueMerit.API.dll"]
