# Deployment

Code is prepared (step 31); the backend changes are not compiled. Nothing is deployed. Steps are in `backend/deploy/README.md`. Facts checked 2026-12-22; check them again on deploy day.

## Options

|                         | MonsterASP.NET Free (chosen)                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| `backend/`              | Its one free website (IIS)                                                                 |
| SQL Server              | Free MSSQL 2025 database, 1 GB                                                             |
| `frontend/`             | Same site as the API, from `wwwroot`                                                       |
| Uploads survive restart | Expected (disk on the site); not confirmed                                                 |
| Request size            | Limit not published                                                                        |
| Card                    | None                                                                                       |
| Limits                  | 256 MB RAM, 5 GB storage, limited traffic, EU only, no backups                             |
| Sleep                   | Idle behaviour not confirmed                                                               |
| Long term               | No guarantee: free services may be changed or deleted any time, including after inactivity |
| Turn it off             | Delete the website and database, then the account                                          |

Rejected: Supabase. Its database is Postgres, and this app stays on SQL Server; it is also not a host for the ASP.NET API.

Rejected: Somee free hosting. It adds an ad and requires downloaded files to average 150 KB or less.

Sources:

* [https://learn.microsoft.com/en-us/azure/azure-sql/database/free-offer](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-offer)
* [https://azure.microsoft.com/en-us/pricing/details/app-service/windows/](https://azure.microsoft.com/en-us/pricing/details/app-service/windows/)
* [https://learn.microsoft.com/en-us/azure/app-service/operating-system-functionality](https://learn.microsoft.com/en-us/azure/app-service/operating-system-functionality)
* [https://learn.microsoft.com/en-us/azure/static-web-apps/quotas](https://learn.microsoft.com/en-us/azure/static-web-apps/quotas)
* [https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account](https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account)
* [https://www.monsterasp.net/ASP.NET-Freehosting/](https://www.monsterasp.net/ASP.NET-Freehosting/) and [https://www.monsterasp.net/Terms/](https://www.monsterasp.net/Terms/)
* [https://supabase.com/pricing](https://supabase.com/pricing)
* [https://somee.com/Faq/216/Free_ASP.NET_Hosting](https://somee.com/Faq/216/Free_ASP.NET_Hosting)

## Not confirmed

* A 105 MB request end to end on either host.
* App Service's request timeout (believed about 230 seconds), which would limit slow uploads.
* That F1 and the free SQL offer are available to your subscription in a nearby region.
* MonsterASP: request limit, idle sleep, settings on the free plan, and that redeploying keeps `uploads`.
* MonsterASP's terms exclude production processing of personal data from free plans. This app stores email addresses.

## Chosen option

B, MonsterASP.NET Free (chosen 2026-12-22): no card, free tier only.

* One website serves the Angular build from `wwwroot` and the API, so both share one address.
* Accepted risks: no backups or guarantees, 256 MB RAM, unknown upload limit. The terms exclude production processing of personal data, so use this as a school demo only.
* Log in and open the site now and then; unused free services are archived.

## Code needed before it can run there

1. Settings from the host (list below). Upload folder and allowed origin are hard-coded now.
2. CORS: read the allowed origin from settings. The live site is same-origin, so it needs no extra origin.
3. Data Protection: save keys to a persistent folder and set a fixed application name. Sign-in tokens and file links depend on them.
4. Swagger: already Development only. Keep the host on `Production` and check it is off.
5. HTTPS and forwarded headers: the host's IIS is expected to pass the scheme. Add forwarded headers only if redirects or links come out as `http`.
6. Health check at `/health`.
7. `web.config`: `maxAllowedContentLength` 110100480 (105 MB).
8. Angular `environment.ts`: production `apiOrigin` and `apiUrl`.
9. Serve Angular from `wwwroot` (`UseDefaultFiles`, `UseStaticFiles`), and `MapFallbackToFile` so `/courses/7` works on refresh. Unknown `/api` paths must still be 404.
10. Migrations: run an idempotent script (`dotnet ef migrations script --idempotent`) against the host database.

## Settings (placeholders only, real values live on the host)

| Name                                   | Value                                            |
| -------------------------------------- | ------------------------------------------------ |
| `ASPNETCORE_ENVIRONMENT`               | `Production`                                     |
| `ConnectionStrings__DefaultConnection` | `<connection string from the host>`              |
| `Cors__AllowedOrigins`                 | not needed for one same-origin site              |
| `Uploads__Root`                        | `<persistent folder outside the deployed files>` |
| `DataProtection__KeysPath`             | `<persistent folder, never served>`              |

## Smoke test

Run `docs/deploy-tests.http` against the live site.

## Rollback

Redeploy the last working commit. Migrations only go forward, so back up or export the database before applying one.

## Teardown after grading

1. Download anything you want to keep (database export and uploads).
2. In the control panel, delete the website and the database, then the account.
3. Delete any deployment secrets saved in GitHub.