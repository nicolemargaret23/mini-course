# Course Catalog: context for the AI assistant

Read this, then continue from "Next". Do not re-ask decided items.

## 1. Start here

Run `dotnet build` in api/CourseCatalog.Api and `ng build` in web/ (skip a command if that folder does not exist yet).
Reply with one line: current state and what you will do next.
Kickoff prompt: "Read CLAUDE.md, verify status, continue from Next."

## 2. How we work

Phases: understand (no code) -> discuss (no code) -> implement only when I say "go". One small step at a time.
A clear bug report may be fixed directly.
Git: commit after each finished step using Conventional Commits (feat, fix, chore, docs, test, style, refactor),
for example "feat(api): add courses crud endpoints with validation". No step numbers in messages.
Tag `stage-1-complete` before starting stage 2.
Code delivery: edit files directly. Name every file touched.
My machine: Windows, PowerShell, repo at C:\Users\gelaa\mini-course, Node v24.21.0, npm 12.2.3, .NET SDK 10.0.405, dotnet-ef 10.0.0 (global tool), SQL Server 2025 Express, instance NM\SQLEXPRESS (Windows authentication).
What you can run: dotnet, dotnet ef, npm, ng, tests. What only I can run: anything needing my SQL Express instance,
browser checks, screenshots. Label work "tested", "built" or "not run".
List manual steps (commands, SQL, installs). No unrelated refactors.
At most one question per reply, with a default. Never ask for or paste secrets.
Look up current setup commands and package versions in the official docs; do not rely on memory.

## 3. Project

Mini Course Catalog for a course exercise. Users list, add, edit and delete courses.
Two stages:

* Stage 1: full CRUD, one user type, no login. Must pass the six acceptance items below.
* Stage 2: login (register, sign in, sign out). Courses are private per user.
  Plan: docs/Project_Plan.md

## 4. Decisions (do not re-ask)

Versions: target net10.0 (LTS). EF Core packages and dotnet-ef must be 10.0.x. Do not install 11.x packages.
SQL connection string: Server\=.\SQLEXPRESS;Database\=CourseCatalogDb;Trusted_Connection\=True;TrustServerCertificate\=True
Stack: ASP.NET Core Web API (controllers, current .NET LTS), EF Core SqlServer, SQL Server Express,
Swagger UI, Angular (standalone components, reactive forms, SCSS, no UI library).
Layout: api/CourseCatalog.Api, web/, docs/, README.md, CLAUDE.md.
Ports: API https://localhost:7100, Angular http://localhost:4200.
Course: Id int identity key. Title required, trimmed, 3 to 100 chars. Description optional, max 500.
Wire format: DTOs only, never the EF entity. CourseDto {id, title, description}. CourseInputDto {title, description}.
Errors: ProblemDetails for 400 and 404.
CORS: only http://localhost:4200 (stage 2 also allows the Authorization header).
Database: changes only through new EF migrations. Never edit an applied migration. No manual schema edits.
API contract (frozen):

* GET /api/courses -> 200 array
* GET /api/courses/{id} -> 200 | 404
* POST /api/courses -> 201 + Location | 400
* PUT /api/courses/{id} -> 204 | 400 | 404
* DELETE /api/courses/{id} -> 204 | 404
  Angular: screens call CourseService only, never HttpClient. Methods: list(), get(id), create(input), update(id, input), delete(id).
  Errors shown: field messages under inputs; 404 "That course no longer exists."; network "Cannot reach the server. Is the API running?"
  Screens: / (list, search, loading/empty/error states), /courses/new, /courses/:id/edit, delete confirm dialog.
  Stage 2 decisions:
* ASP.NET Core Identity built-in API endpoints with bearer tokens under /api/auth (register, login, refresh). Verify in current docs.
* Course.OwnerId set by the server from the token, never in a DTO. Queries filter by the caller.
* Another user's course id returns 404. No token returns 401.
* Email and password only. No roles, email confirmation, password reset or social login.
* Angular: AuthService (signals), interceptor, auth guard, guest guard. Tokens in localStorage (documented trade-off).
* Sign-in and register pages: split layout, hero left (tagline, carousel dots), form right. Spec in Project_Plan.md.
  Secrets: none in the repo. Local SQL Express uses Windows auth. Never commit passwords.
  Design: <fill in after the design system step>.

## 5. Status (<date>)

* Scaffold done (`api/CourseCatalog.Api` and `web/`).
* `Course` model, `AppDbContext`, `InitialCreate` migration, and `CourseCatalogDb` database update completed and verified in SSMS (`dbo.Courses` schema confirmed).
* `CoursesController`, `CourseDto`, `CourseInputDto` (title trimmed on binding), `AngularDev` CORS policy, `docs/api-tests.http` and root `README.md` written. Not built or run yet: run `dotnet build`, then the requests in `docs/api-tests.http`.
* Next up: verify the API against SQL Express, then the design system and app shell.

## 6. Next

* [x] Scaffold `api/` and `web/` (Swagger UI, EF packages, `.gitignore`, README skeleton).
* [x] `Course` model, `AppDbContext`, `InitialCreate` migration, update database.
* [x] `CoursesController` with DTOs, validation, CORS, `docs/api-tests.http` (written; pending your build and test run).
* [ ] Design system and app shell (attach inspiration screenshots).
* [ ] Angular models, `CourseService`, error helper.
* [ ] List page, add/edit form, delete dialog.
* [ ] Tests, break-it pass, README, handoff.
* [ ] Sidelined (do not start unless asked): stage 2 login, until the stage 1 checklist passes.

## 7. Known risks and unverified items

* Title minimum of 3 and description maximum of 500 are my assumptions, not from the exercise.
* Exact .NET and Angular versions, and Swagger UI setup, not yet verified in docs.
* SQL Express instance name not yet confirmed.
* Stage 2 widens the exercise scope. Stage 1 tag is the safe submission.
* Stage 1 test rows have no owner and must be deleted before the stage 2 migration.

## 8. Acceptance checklist

Stage 1: API starts without errors; migration creates the Courses table; all five endpoints work in Swagger or an HTTP client;
Angular loads the list; create, edit and delete update the screen; validation blocks a blank or too-short title.
Stage 2: register and sign in work; each user sees only their own courses; /api/courses without a token returns 401;
another user's course id returns 404.

## 9. Updating this file

At the end of a session, update sections 5 to 7 and commit. Replace stale lines instead of appending.