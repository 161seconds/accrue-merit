# AccrueMerit

AccrueMerit opens on a virtual incense ritual with optional saved wishes. The app also includes a 3D merit garden, a karma journal, and a virtual wooden fish. The React/Vite frontend calls an ASP.NET Core API backed by MongoDB.

[Backend feature inventory and API contracts](backend/FUNCTIONAL_INVENTORY.md)

## Backend structure

The solution follows the Pegaxus project boundaries.

| Project | Responsibility |
| --- | --- |
| `AccrueMerit.API` | Controllers, bearer authentication, validation responses, Swagger, CORS, and health |
| `AccrueMerit.Service` | Account, karma, wish, wooden fish, and mission rules |
| `AccrueMerit.Repository` | MongoDB context, BSON mappings, indexes, and transactions |
| `AccrueMerit.Service.Test` | Unit tests and HTTP contract tests against MongoDB |

## Run locally

Install the .NET 10 SDK, Node.js 22.13 or later, and pnpm 11.8.0. The API uses MongoDB Atlas or a local replica set because updating a karma entry and its score must commit in one transaction.

1. Reuse `backend/.env` or copy [backend/.env.example](backend/.env.example) to `backend/.env`. Set `MONGODB_URI` to your database and give each JWT secret at least 32 UTF-8 bytes. For a new database, run the command below twice to generate separate secrets.

   ```bash
   node -p "require('node:crypto').randomBytes(32).toString('hex')"
   ```

2. Start the API from the repository root.

   ```bash
   dotnet run --project backend/AccrueMerit.API
   ```

3. In a second terminal, start the frontend.

   ```bash
   pnpm -C frontend install --frozen-lockfile
   pnpm -C frontend dev
   ```

The frontend runs at `http://localhost:5173`. By default, its Vite proxy forwards `/api` to port 5000. A configured `VITE_API_URL` overrides the proxy. Swagger opens at `http://localhost:5000/api-docs`, and the health endpoint is `http://localhost:5000/health`.

### Local MongoDB replica set

If you need a local database, this example listens on port 27018. MongoDB Atlas users can use their existing connection string.

```bash
docker run --name accrue-mongo -d -p 127.0.0.1:27018:27018 mongo:8.0 --replSet rs0 --bind_ip_all --port 27018
docker exec accrue-mongo mongosh --port 27018 --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27018"}]})'
```

## Existing MongoDB data

- Use the same `MONGODB_URI` and database name. The API reads the existing collections, ObjectIds, and settings. Startup creates missing indexes. Mission data continues to come from the existing `missions` collection.
- Keep the existing JWT secrets and `PASSWORD_SECRET` to preserve active sessions and password verification. The defaults for token lifetimes are `120m` and `100d`.
- New and changed passwords use the ASP.NET Core Identity hash format. The first successful login upgrades old hashes. An Express rollback would need support for that format.
- The server serves existing files from `backend/uploads`, or from the volume specified by `UPLOAD_DIR`.

## Verify

```powershell
dotnet build backend/AccrueMerit.slnx -c Release
$env:ACCRUE_TEST_MONGODB_URI = 'mongodb://127.0.0.1:27018/?replicaSet=rs0'
dotnet test backend/AccrueMerit.slnx -c Release
pnpm -C frontend run build:check
```

Use a test cluster for `ACCRUE_TEST_MONGODB_URI`. The integration tests create and delete their own databases.

Run the unit tests without MongoDB using `dotnet test backend/AccrueMerit.slnx -c Release --filter "Category!=Integration"`.

## Deploy

For Render, use the Dockerfile with the `backend` directory as the build context. Set the MongoDB and JWT environment variables on the service. The API reads Render's `PORT` and exposes `/health`. Preserve the current backend hostname to keep the Vercel `/api` rewrite working. [Dockerfile](backend/Dockerfile) · [Frontend rewrite](frontend/vercel.json)
