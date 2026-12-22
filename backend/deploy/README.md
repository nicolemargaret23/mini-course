# Deploy to MonsterASP.NET

Run from `backend/CourseCatalog.Api` unless said otherwise.

1. Check it compiles: `dotnet build`.
2. Make the database script (again after every new migration):
   `dotnet ef migrations script --idempotent --output ..\deploy\schema.sql`
3. Apply `schema.sql` to the host database. It contains `GO` lines; if the host's web SQL tool rejects them, use SSMS.
4. Put your site address in `frontend/src/environments/environment.ts`, then run `npm run build` in `frontend/`.
5. `dotnet publish -c Release -o ..\..\publish`, then upload `publish` into the server's `/wwwroot`, and the contents of `frontend/dist/web/browser` into `/wwwroot/wwwroot`.
6. In the control panel (Scripting, Environment variables) set `ASPNETCORE_ENVIRONMENT=Production`,
   `ConnectionStrings__DefaultConnection`, `Uploads__Root` and `DataProtection__KeysPath`.
   The last two must be folders that a redeploy does not overwrite or delete, and that are not under `wwwroot`.
7. Never delete the server's `uploads` or `keys` folders. On the Free plan, ask support by ticket to enable HTTPS.
8. Run `docs/deploy-tests.http`.
