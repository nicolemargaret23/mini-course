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
  Design: see section 4b.

## 4b. Design

Mood: whimsical blush page with candy stripes, drifting bubbles and twinkling sparkles; cocoa text, one plum accent, springy rounded cards and pill buttons. Playful motion, calm colour.
Taken from four reference sites (feel only, nothing copied): dusty-soft palette, pill controls and big radii, Classroom-style card (tinted band, initial badge, action footer), one strong action colour.
All tokens live in `web/src/styles.scss`. Screens and components use only these tokens and the pieces below. No raw colours, sizes or shadows.

* Colours: `--color-bg` #FBF3F1, `--color-surface` #FFFFFF, `--color-text` #3B2A2A, `--color-muted` #6B5757, `--color-accent` #7B4B6E (hover #653B5A, text on it `--color-on-accent` #FFF), `--color-danger` #B3261E (hover #8F1D17, `--color-danger-soft` #FDECEB), `--color-border` #EAD9D5, `--color-border-strong` #9A8585 (inputs), `--color-focus` \= accent, card band tints `--color-tint-1..4`, backdrop `--color-stripe-a/b`, `--color-bubble`, `--color-sparkle-1..3`.
* Motion: `--ease-spring`, `--duration-fast/base/slow`. A global `prefers-reduced-motion` rule shortens all animation and transitions.
* Fonts: `--font-display` Macondo Swash Caps (Google Fonts, SIL Open Font License) for headings and the card badge letter, self-hosted from `web/public/fonts/macondo-swash-caps.woff2` via `@font-face` in `styles.scss`. One weight only (Regular), so headings use weight 400 and `font-synthesis: none`. `--font-body` Nunito Sans, still loaded by the Google Fonts link in `web/src/index.html`; `ng build` fetches that CSS to inline it, so a production build needs internet until body text is self-hosted too. No underline under the page title.
* Type scale: `--text-sm` .875rem, `--text-base` 1rem, `--text-lg` 1.125rem, `--text-xl` 1.5rem, `--text-2xl` fluid 1.75 to 2.75rem.
* Spacing: `--space-1..8` \= .25, .5, .75, 1, 1.5, 2, 3, 4 rem.
* Shape and depth: `--radius-sm/md/lg/pill` \= .5, .75, 1.25rem, 999px; `--shadow-sm`, `--shadow-md`; `--container-max` 70rem.
* Global in styles.scss: base element styles, input/textarea (use `aria-invalid="true"` and `.field-error` for errors), `.container`, `.course-grid` (auto-fill, min 17rem, one column at 360px), `.visually-hidden`, `.skip-link`.
* Pieces (`web/src/app/ui/`): `Button` (`button[appButton]` / `a[appButton]`, `variant` primary|secondary|danger|danger-outline; `danger` is the filled confirm button for dialogs, `danger-outline` is for cards and rows), `CourseCard` (inputs title, description, tone 1..4; outputs edit, delete), `Dialog` (native `<dialog>`, `[(open)]`, `heading`, footer buttons marked `dialogAction`), `EmptyState` (heading, message, projected action), `LoadingState` (skeleton grid, `count`), `ErrorBanner` (message, `retryable`, output retry), `Backdrop` (fixed striped background, bubbles, sparkles, aria-hidden; used once in the shell), `Toasts` + `ToastService` (`show(message, 'success'|'error')`, polite live region, auto-dismiss). `Dialog` also has `dismissible` (false blocks Esc and backdrop click while a request runs). Cards take `[style.--i]` for the staggered entrance.
* Shell: skip link, rounded hero band (app name, tagline, Add course), centred `<main>`.
* Accessibility: all text pairs checked at 4.5:1 or better and UI borders at 3:1 by script; axe-core clean at 360px and 1440px; 44px minimum button height; focus ring on `:focus-visible`; motion respects `prefers-reduced-motion`.
* Temporary: `/design-preview` page (fake data) and the `/` redirect to it. Delete both when the list screen is built.

## 5. Status (2026-12-20)

* Scaffold done (`api/CourseCatalog.Api` and `web/`).
* `Course` model, `AppDbContext`, `InitialCreate` migration, and `CourseCatalogDb` database update completed and verified in SSMS (`dbo.Courses` schema confirmed).
* `CoursesController`, `CourseDto`, `CourseInputDto` (title trimmed on binding), `AngularDev` CORS policy, `docs/api-tests.http` and root `README.md` written.
* API tested by hand against SQL Express; screenshots in `docs/api-test-screenshots.md`.
* Design tokens, app shell, UI pieces and the `/design-preview` page done (section 4b). Dev build and unit tests pass; contrast and axe checks clean; looked at 360px and 1440px. Production `ng build` not run (it needs internet for the font link).
* Angular data layer done: `courses/course.model.ts`, `course.service.ts` (`@Service`, base URL from `environment.apiUrl`), `api-error.ts` (`toApiError`), `provideHttpClient()` in `app.config.ts`. Specs with `HttpTestingController` pass (15 tests total). No screen calls the API yet. Not yet run against the real API.
* Next up: list page at `/` (Step 7), then add/edit form, then delete dialog.

## 6. Next

* [x] Scaffold `api/` and `web/` (Swagger UI, EF packages, `.gitignore`, README skeleton).
* [x] `Course` model, `AppDbContext`, `InitialCreate` migration, update database.
* [x] `CoursesController` with DTOs, validation, CORS, `docs/api-tests.http`.
* [x] Design system and app shell (tokens, pieces, `/design-preview`).
* [x] Angular models, `CourseService`, error helper.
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