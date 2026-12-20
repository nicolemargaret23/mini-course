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
Tag `stage-1-complete` before starting stage 1b, and `stage-1b-complete` before starting stage 2.
Code delivery: edit files directly. Name every file touched.
My machine: Windows, PowerShell, repo at C:\Users\gelaa\mini-course, Node v24.21.0, npm 12.2.3, .NET SDK 10.0.405, dotnet-ef 10.0.0 (global tool), SQL Server 2025 Express, instance NM\SQLEXPRESS (Windows authentication).
What you can run: dotnet, dotnet ef, npm, ng, tests. What only I can run: anything needing my SQL Express instance,
browser checks, screenshots. Label work "tested", "built" or "not run".
List manual steps (commands, SQL, installs). No unrelated refactors.
At most one question per reply, with a default. Never ask for or paste secrets.
Look up current setup commands and package versions in the official docs; do not rely on memory.

## 3. Project

Mini Course Catalog for a course exercise. Users list, search, sort, add, edit and delete courses and open a detail page for each.
Three stages, in this order:

* Stage 1: full CRUD plus a real app where every visible button works against the API: search, sort, toasts, clickable cards with a detail page.
  No login. Must pass the stage 1 checklist (section 8). The design preview page is already removed.
* Stage 1b: starts only after the stage 1 checklist passes and the tag `stage-1-complete` exists. Each course gets a banner (a colour or an uploaded photo).
* Stage 2: login (register, sign in, sign out). Courses are private per user. Stays last.
  Plan: docs/Project_Plan.md

## 4. Decisions (do not re-ask)

Versions: target net10.0 (LTS). EF Core packages and dotnet-ef must be 10.0.x. Do not install 11.x packages.
SQL connection string: Server\=.\SQLEXPRESS;Database\=CourseCatalogDb;Trusted_Connection\=True;TrustServerCertificate\=True
Stack: ASP.NET Core Web API (controllers, current .NET LTS), EF Core SqlServer, SQL Server Express,
Swagger UI, Angular (standalone components, reactive forms, SCSS, no UI library).
Layout: api/CourseCatalog.Api, web/, docs/, README.md, CLAUDE.md.
Ports: API https://localhost:7100, Angular http://localhost:4200.
Course: Id int identity key. Title required, trimmed, 3 to 100 chars. Description optional, max 500.
Stage 1b adds BannerColor (nullable) and BannerImagePath (nullable) to Course.
Wire format: DTOs only, never the EF entity. CourseDto {id, title, description}. CourseInputDto {title, description}.
Errors: ProblemDetails for 400 and 404.
CORS: only http://localhost:4200 (stage 2 also allows the Authorization header).
Database: changes only through new EF migrations. Never edit an applied migration. No manual schema edits.
API contract, stage 1 (frozen):

* GET /api/courses -> 200 array
* GET /api/courses/{id} -> 200 | 404
* POST /api/courses -> 201 + Location | 400
* PUT /api/courses/{id} -> 204 | 400 | 404
* DELETE /api/courses/{id} -> 204 | 404

Angular, stage 1:

* Screens call CourseService only, never HttpClient. Methods: list(), get(id), create(input), update(id, input), delete(id).
* Routes: / (list), /courses/new, /courses/:id (detail), /courses/:id/edit. `courses/new` must be listed before `courses/:id` in the route table.
* List: search box (client-side, matches title or description, case-insensitive), sort dropdown (Date added newest first, by Id descending, is the default; A to Z; Z to A),
  loading, empty, error (with Retry) and no-match states. The whole card is clickable and opens the detail page; Edit and Delete on the card do not.
* Detail page: full title and description, Edit, Delete (confirm dialog) and a Back link.
* Delete: confirm dialog "Delete <title>? This cannot be undone."; works from the list and from the detail page.
* Toasts: every success and every error uses the existing ToastService. Success wording is fixed and identical everywhere: "Course added", "Changes saved", "Course deleted".
  Error toasts show the message from api-error.ts. Field errors on a form also stay under their inputs.
* Errors shown: field messages under inputs; 404 "That course no longer exists."; network "Cannot reach the server. Is the API running?"
* Every visible button must work. `/design-preview` is gone (page, route and Toast demo buttons deleted, 2026-12-20). The `/` route belongs to the list page.
* Route ids: an id that is not an integer from 1 to 2147483647 (SQL int) counts as "not found" on the detail and edit pages, with no API call.

Stage 1b decisions (additive; the stage 1 endpoints keep working unchanged):

* Course gets BannerColor (string, nullable, one of lilac, blush, sage, sand, sky, butter) and BannerImagePath (string, nullable; holds only the stored file name, never exposed).
* CourseDto gets bannerColor and bannerImageUrl (e.g. /uploads/banners/<guid>.png, or null). CourseInputDto gets bannerColor. Any other colour value -> 400.
* PUT /api/courses/{id} stays a full replace: leaving bannerColor out sets it to null. The Angular form always sends the current value.
* New endpoints:
  * PUT /api/courses/{id}/banner (multipart field "file") -> 200 CourseDto | 400 | 404
  * DELETE /api/courses/{id}/banner -> 204 | 404
* Upload rules:
  * Allowed: PNG, JPEG, WebP only. No SVG. Maximum 2 MB.
  * Check the extension (.png, .jpg, .jpeg, .webp) AND the file signature (magic bytes). Both must agree. Never trust the client's file name or content type.
  * Save under a random GUID name in api/CourseCatalog.Api/uploads/banners. The extension comes from the detected type, not the client name. The folder is gitignored.
  * Serve read-only from /uploads (static files). No directory listing.
  * Delete the old file when a banner is replaced or removed, and when the course is deleted.
  * Order: write the new file, update the row, then delete the old file. If the database step fails, delete the new file.
* A course with both a photo and a colour shows the photo; the colour is the fallback.
* Banner success toast is "Changes saved". No new success wording.
* Swatches use design tokens. lilac, blush, sage and sand map to the existing tints 1 to 4; sky and butter are two new tokens added in stage 1b.
* Photo errors: too large, wrong file type, and upload failed after the course was saved (the course is kept and the user lands on its edit page to retry). Wording in Project_Plan.md section 8.
* Angular data layer (screens still call `CourseService` only): `Course` has `bannerColor` and `bannerImageUrl`, `CourseInput` has `bannerColor` (all `string | null`). `uploadBanner(id, file)` is `PUT /{id}/banner` with `FormData` field `file` and no Content-Type header set by us, returns `Course`. `removeBanner(id)` is `DELETE /{id}/banner`. `environment.apiOrigin` (`https://localhost:7100`) is prefixed to `/uploads/...` by `bannerImageSrc(url)`. `checkBannerFile(file)` (`courses/banner.utils.ts`) gives the same two messages as the API, size checked before type. `toApiError`: 413 is "The photo is too large."; a 400 from the banner endpoint shows the server's message (the first field error, under `file`).

Stage 2 decisions:

* ASP.NET Core Identity built-in API endpoints with bearer tokens under /api/auth (register, login, refresh). Verify in current docs.
* Course.OwnerId set by the server from the token, never in a DTO. Queries filter by the caller.
* Another user's course id returns 404. No token returns 401.
* Email and password only. No roles, email confirmation, password reset or social login.
* Angular: AuthService (signals), interceptor, auth guard, guest guard. Tokens in localStorage (documented trade-off).
* Sign-in and register pages: split layout, hero left (tagline, carousel dots), form right. Spec in Project_Plan.md.
* Uploaded banners are served by unguessable file name without a token. Decide in stage 2 whether that is acceptable (Project_Plan.md section 10).

Secrets: none in the repo. Local SQL Express uses Windows auth. Never commit passwords.
  Design: see section 4b.

## 4b. Design

Mood: whimsical blush bathroom: pearly square tiles, rising soap bubbles and twinkling glints; cocoa text, one plum accent, springy rounded cards and pill buttons. Playful motion, calm colour.
Taken from four reference sites (feel only, nothing copied): dusty-soft palette, pill controls and big radii, Classroom-style card (tinted band, initial badge, action footer), one strong action colour.
All tokens live in `web/src/styles.scss`. Screens and components use only these tokens and the pieces below. No raw colours, sizes or shadows.

* Colours: `--color-bg` #FBF3F1, `--color-surface` #FFFFFF, `--color-text` #3B2A2A, `--color-muted` #6B5757, `--color-accent` #7B4B6E (hover #653B5A, text on it `--color-on-accent` #FFF), `--color-danger` #B3261E (hover #8F1D17, `--color-danger-soft` #FDECEB), `--color-border` #EAD9D5, `--color-border-strong` #9A8585 (inputs), `--color-focus` \= accent, card band tints `--color-tint-1..4`, backdrop `--color-tile-a/b`, `--color-grout`, `--color-bubble`, `--color-sparkle-1..3`.
* Motion: `--ease-spring`, `--duration-fast/base/slow`. A global `prefers-reduced-motion` rule shortens all animation and transitions.
* Fonts: `--font-display` Macondo Swash Caps (Google Fonts, SIL Open Font License) for headings and the card badge letter, self-hosted from `web/public/fonts/macondo-swash-caps.woff2` via `@font-face` in `styles.scss`. One weight only (Regular), so headings use weight 400 and `font-synthesis: none`. `--font-body` Nunito Sans, still loaded by the Google Fonts link in `web/src/index.html`; `ng build` fetches that CSS to inline it, so a production build needs internet until body text is self-hosted too. No underline under the page title.
* Type scale: `--text-sm` .875rem, `--text-base` 1rem, `--text-lg` 1.125rem, `--text-xl` 1.5rem, `--text-2xl` fluid 1.75 to 2.75rem.
* Spacing: `--space-1..8` \= .25, .5, .75, 1, 1.5, 2, 3, 4 rem.
* Shape and depth: `--radius-sm/md/lg/pill` \= .5, .75, 1.25rem, 999px; `--shadow-sm`, `--shadow-md`; `--container-max` 70rem.
* Global in styles.scss: base element styles, input/textarea (use `aria-invalid="true"` and `.field-error` for errors), `.container`, `.course-grid` (auto-fill, min 17rem, one column at 360px), `.visually-hidden`, `.skip-link`.
* Pieces (`web/src/app/ui/`): `Button` (`button[appButton]` / `a[appButton]`, `variant` primary|secondary|danger|danger-outline; `danger` is the filled confirm button for dialogs, `danger-outline` is for cards and rows), `CourseCard` (inputs title, description, tone 1..4; outputs edit, delete), `Dialog` (native `<dialog>`, `[(open)]`, `heading`, footer buttons marked `dialogAction`), `EmptyState` (heading, message, projected action), `LoadingState` (skeleton grid, `count`), `ErrorBanner` (message, `retryable`, output retry), `Backdrop` (fixed bath-tile background, bubbles, glints, aria-hidden; used once in the shell), `Toasts` + `ToastService` (`show(message, 'success'|'error')`, polite live region, auto-dismiss). `Dialog` also has `dismissible` (false blocks Esc and backdrop click while a request runs). Cards take `[style.--i]` for the staggered entrance.
* Shell: skip link, rounded hero band (app name, tagline, Add course), centred `<main>`.
* Accessibility: all text pairs checked at 4.5:1 or better and UI borders at 3:1 by script; axe-core clean at 360px and 1440px; 44px minimum button height; focus ring on `:focus-visible`; motion respects `prefers-reduced-motion`.
* The temporary `/design-preview` page is deleted. The `ui/` pieces stay.

## 5. Status (2026-12-20)

* Scaffold done (`api/CourseCatalog.Api` and `web/`).
* `Course` model, `AppDbContext`, `InitialCreate` migration, and `CourseCatalogDb` database update completed and verified in SSMS (`dbo.Courses` schema confirmed).
* `CoursesController`, `CourseDto`, `CourseInputDto` (title trimmed on binding), `AngularDev` CORS policy, `docs/api-tests.http` and root `README.md` written.
* API tested by hand against SQL Express; screenshots in `docs/api-test-screenshots.md`.
* Design tokens, app shell, UI pieces and the `/design-preview` page done (section 4b). Dev build and unit tests pass; contrast and axe checks clean; looked at 360px and 1440px. Production `ng build` not run (it needs internet for the font link).
* Angular data layer done: `courses/course.model.ts`, `course.service.ts` (`@Service`, base URL from `environment.apiUrl`), `api-error.ts` (`toApiError`), `provideHttpClient()` in `app.config.ts`. Specs with `HttpTestingController` pass (15 tests total). No screen calls the API yet. Not yet run against the real API.
* Scope changed (docs only so far, no code): stage 1 now includes search, sort, toasts, a detail page and every button working; stage 1b (banners) follows; stage 2 stays last. See section 4 and Project_Plan.md.
* List page done: `courses/course-list-page.*` at `/` (loading, error with Retry, empty, no-match, search, sort), pure `filterCourses`/`sortCourses` in `courses/course-list.utils.ts`, clickable cards (stretched title link, `link` input on `CourseCard`), header Add course goes to `/courses/new`. Routes `/`, `courses/new`, `courses/:id`, `courses/:id/edit` all exist. Delete on cards does nothing yet. Dev build and 36 unit tests pass; checked in a browser against a mocked API at 360px and 1440px (axe clean, keyboard focus ring on the card, Edit and card click navigate). Not yet run against the real API.
* Add/edit form done: `courses/course-form-page.*` for `/courses/new` and `/courses/:id/edit` (reactive form, trimmed validators in `course-form.validators.ts` matching the API, messages after touch or submit, server 400 field errors under the field, Save disabled while saving, toasts "Course added" and "Changes saved", 404 shows "That course no longer exists." with a Back link). 52 unit tests pass; browser check against a mocked API at 360px and 1440px (axe clean). Not yet run against the real API.
* Delete done on the list page: Delete on a card opens the `Dialog` ("Delete <title>?" and "This cannot be undone."), Cancel and Delete are disabled while the request runs, success removes the card (exit animation, focus moves to the page heading) and toasts "Course deleted", 404 removes the card and shows the error toast "That course no longer exists.", network or server error keeps the card, closes the dialog and shows an error toast. A failure shows a banner or a toast, never both (list load error, form load error and form 404 are banner only). Backdrop changed from candy stripes to bath tiles. 64 unit tests pass; checked in a browser against a mocked API. Not yet run against the real API.
* Detail page done: `courses/course-detail-page.*` at `/courses/:id` (replaces `PlaceholderPage`, which is deleted). Banner band in the same tone as the card, badge, full title, full description with line breaks kept (`white-space: pre-line`, muted italic "No description" when empty), Edit to `/courses/:id/edit`, Delete with the same `Dialog` (success: toast "Course deleted" and back to `/`; 404: error toast and back to `/`; network or server error: stay, close dialog, error toast), Back to courses link. Loading state; 404 or a non-numeric id shows "That course no longer exists." with Back to courses; network error shows `ErrorBanner` with Retry. Load failures are banner only, no toast. 77 unit tests pass; checked in a browser against a mocked API at 1200px. Not yet run against the real API.
* Step 11 (test stage 1) done on the code side: added specs for `filterCourses`, `sortCourses` (special characters, ties, empty list, accents), the title and description rules (2, 3, 100, 101, 500, 501 and 10,000 characters), `toApiError` (string fields, null body, other statuses) and `CourseService` (404, 400 and network errors reach the caller). `ng test` passes: 103 tests (tested). `ng build --configuration development` compiles (built). API: all 11 cases passed when you ran `docs/api-tests.http` by hand (`docs/api-test-screenshots.md`); not re-run in this step because the API did not change. Results are in `docs/Test_Matrix.md`; the browser columns are still blank for you to fill in.
* Step 12 (break-it pass and clean up): found and fixed one break by reading the code: `/courses/99999999999999999999` and its `/edit` twin called the API with a number too big for `int` and showed a raw validation message. Now they show "That course no longer exists." with no API call (guard in `course-detail-page.ts` and `course-form-page.ts`, specs in both). Everything else in the break-it list is covered by code that already guards it (see `docs/Test_Matrix.md` section 4). Removed `/design-preview`: `web/src/app/pages/`, its route in `app.routes.ts`, and the Toast demo buttons that lived on that page. README rewritten (prerequisites, create the database, run the API, run Angular, run tests). Not done: walking every button in a browser, stopping the API mid-use, 360px and keyboard passes. Those need your machine.
* Stage 1b Angular data layer done (no screen changes): banner fields on `Course` and `CourseInput`, `apiOrigin` in both environment files, `CourseService.uploadBanner` and `removeBanner`, `bannerImageSrc` and `checkBannerFile` in `courses/banner.utils.ts`, 413 text in `api-error.ts`. The form page now sends the loaded `bannerColor` (null when adding) so a full-replace PUT does not clear it. Specs for the service calls, both helpers and `toApiError` added; `ng test` passes 122 tests (tested), `ng build --configuration development` compiles (built). Not run against the real API. The API side (banner endpoints, `AddCourseBanner` migration, `UploadService`) is in the code; I did not run it.
* Production `ng build` not run (needs internet for the font link).
* Next up: you walk the button inventory in `docs/Test_Matrix.md` section 3 against the real API (the Angular app has only been tested with a mocked API so far), then fix anything that fails. After that, commit and tag `stage-1-complete`.

## 6. Next

* [x] Scaffold `api/` and `web/` (Swagger UI, EF packages, `.gitignore`, README skeleton).
* [x] `Course` model, `AppDbContext`, `InitialCreate` migration, update database.
* [x] `CoursesController` with DTOs, validation, CORS, `docs/api-tests.http`.
* [x] Design system and app shell (tokens, pieces, `/design-preview`).
* [x] Angular models, `CourseService`, error helper.
* [ ] Stage 1, in this order, one commit each:
  * [x] List page at `/`: loading, empty, error with Retry, search, sort, no-match state, clickable cards
  * [x] Add and edit form (`/courses/new`, `/courses/:id/edit`) with toasts
  * [x] Delete confirm dialog with toast, on the list
  * [x] Detail page `/courses/:id` with Edit and Delete
  * [x] Remove `/design-preview`
  * [ ] Check that every visible button works in a browser against the real API (you). API tests already pass.
  * [ ] Stage 1 checklist passes, README and handoff updated, tag `stage-1-complete`
* [ ] Proposed, not decided: course workspace on the detail page (idea from the Iskolar Archive reference: post announcements, upload files, organise them under topics, like a Classroom page). Needs a discussion first: it adds new tables, endpoints and upload rules, so it is a stage of its own. Default if you agree: after stage 1b and before stage 2.
* [ ] Stage 1b (banners): migration, upload and delete endpoints, form swatches and photo picker, banner on cards and detail, checklist, tag `stage-1b-complete`
  * [x] Angular data layer: model fields, `apiOrigin`, `uploadBanner`, `removeBanner`, `bannerImageSrc`, `checkBannerFile`, 413 text
  * [ ] Form: swatches, photo picker with `checkBannerFile`, remove, live preview; upload after save and the "Course saved, but the photo could not be uploaded. Try again." path
  * [ ] Banner on cards and the detail page (photo first, colour as fallback), using `bannerImageSrc`
* [ ] Stage 2 login, last, only after the stage 1b checklist passes.

## 7. Known risks and unverified items

* Title minimum of 3 and description maximum of 500 are my assumptions, not from the exercise.
* Exact .NET and Angular versions, and Swagger UI setup, not yet verified in docs.
* SQL Express instance name not yet confirmed.
* Stages 1b and 2 widen the exercise scope. The stage 1 tag is the safe submission.
* Stage 1b writes files to disk. Uploaded files are untrusted input: the signature check, size limit, GUID names and no SVG are what make it safe. Not verifiable until the API runs on your machine.
* Stage 1 test rows have no owner and must be deleted before the stage 2 migration.
* `checkBannerFile` reads only `file.type` (the browser's guess). The API's extension and signature checks are the real gate, and an empty file is rejected there ("The file is empty."), not on the client.
* `apiOrigin` is hard-coded to `https://localhost:7100` in both environment files. A real deployment needs its own value.
* The Angular app is not verified against the real API in a browser yet. The API itself passed its manual tests; every green Angular result is from unit tests with a mocked API.
* Toast wording is fixed: "Course added", "Changes saved", "Course deleted". Do not invent variants.

## 8. Acceptance checklist

Stage 1: API starts without errors; migration creates the Courses table; all five endpoints work in Swagger or an HTTP client;
Angular loads the list; create, edit and delete update the screen without a refresh; validation blocks a blank or too-short title.
Also: search filters title and description and shows a no-match state; sort has Date added newest first, A to Z, Z to A;
toasts read "Course added", "Changes saved", "Course deleted" and every failure shows an error toast;
clicking a card opens /courses/:id and the card's own buttons do not; /courses/new is not captured by /courses/:id;
every visible button works; `/design-preview` is gone; axe clean at 360px and 1440px; usable by keyboard.
Stage 1b: migration adds the two nullable columns; PUT banner accepts PNG, JPEG, WebP up to 2 MB and returns 200 with bannerImageUrl;
rejects over 2 MB, SVG, a wrong extension and a file whose signature does not match (400), unknown id (404);
files land under a GUID name in uploads/banners and stay out of git; replace, remove and course delete remove the old file;
bannerColor outside the six values returns 400; form, cards and detail show the banner; the four new error states behave as in Project_Plan.md.
Stage 2: register and sign in work; each user sees only their own courses; /api/courses without a token returns 401;
another user's course id returns 404.

## 9. Updating this file

At the end of a session, update sections 5 to 7 and commit. Replace stale lines instead of appending.