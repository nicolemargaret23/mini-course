## Course Catalog: Project Plan (`docs/Project_Plan.md`)

### 1. What and why

A mini Course Catalog where signed-in users list, add, edit, and delete their own courses. It exercises a full vertical slice: SQL Server table, EF Core migration, REST API, and an Angular client that stays in sync with the API. Because data lives in the database and each user signs in, the same list is available on any device.

### 2. Scope

| In scope                                                       | Out of scope                                     |
| -------------------------------------------------------------- | ------------------------------------------------ |
| Course model: Id, Title, Description (+ OwnerId in stage 2)    | Roles, admin screens                             |
| Five endpoints under /api/courses                              | Pagination, server-side search or sorting        |
| EF Core code-first migrations on SQL Server Express            | Images, categories, prices, enrolment            |
| Angular list, add/edit form, delete with confirm               | Deployment, Docker, CI                           |
| Server and client validation                                   | Email confirmation, password reset, social login |
| Stage 2: register, sign in, sign out, private courses per user | Concurrency control (last write wins)            |
| Handling of validation, not-found, network and session errors  | Production logging and monitoring                |

### 3. Stages

| Stage | Result                                               | Done when                                  |
| ----- | ---------------------------------------------------- | ------------------------------------------ |
| 1     | Full CRUD, no login                                  | The six acceptance items in section 9 pass |
| 2     | Login, OwnerId on courses, split-screen sign-in page | The extra items in section 9 pass          |

Tag the repo `stage-1-complete` before starting stage 2.

### 4. Stack

| Layer              | Choice                                                                      | Reason                                                      |
| ------------------ | --------------------------------------------------------------------------- | ----------------------------------------------------------- |
| API                | ASP.NET Core Web API with controllers (current .NET LTS, version to verify) | Required; controllers map cleanly to the five endpoints     |
| Data access        | EF Core, SqlServer provider                                                 | Required; migrations give a repeatable schema               |
| Database           | SQL Server Express                                                          | Required; free and local                                    |
| API docs           | Swagger UI                                                                  | Required for testing the endpoints                          |
| Auth (stage 2)     | ASP.NET Core Identity built-in API endpoints, bearer tokens                 | Less code and fewer security mistakes than hand-rolled JWTs |
| Client             | Angular, standalone components, reactive forms, SCSS                        | Required; reactive forms mirror the server rules            |
| Client data access | CourseService over HttpClient; AuthService and an interceptor in stage 2    | Screens never call HTTP directly                            |
| Wire format        | DTOs, not the EF entity                                                     | Stops over-posting and keeps the contract stable            |
| Errors             | ProblemDetails                                                              | One error shape the form can read                           |
| CORS               | Only http://localhost:4200, Authorization header allowed in stage 2         | Narrowest rule that works                                   |

### 5. Architecture

flowchart LR

&#x20; subgraph Angular["Angular app :4200"]

&#x20;   P[Pages: list, form, sign in, register] --> SV[CourseService / AuthService]

&#x20;   SV --> I[Interceptor adds token]

&#x20; end

&#x20; I -->|HTTPS JSON + bearer token| A[/api/auth<br/>Identity endpoints/]

&#x20; I -->|HTTPS JSON + bearer token| C[CoursesController<br/>/api/courses]

&#x20; A --> D[AppDbContext]

&#x20; C --> D

&#x20; D --> S[(SQL Server Express<br/>CourseCatalogDb)]

In stage 1 there is no `/api/auth`, no token, and no interceptor.

### 6. Data model (ERD)

erDiagram

&#x20; ASPNETUSERS ||--o{ COURSES : owns

&#x20; ASPNETUSERS {

&#x20;   string Id PK

&#x20;   string Email

&#x20;   string PasswordHash

&#x20; }

&#x20; COURSES {

&#x20;   int Id PK "identity"

&#x20;   nvarchar_100 Title "NOT NULL, 3 to 100 chars"

&#x20;   nvarchar_500 Description "NULL, max 500"

&#x20;   string OwnerId FK "stage 2, NOT NULL"

&#x20; }

Stage 1 has only `COURSES` (without `OwnerId`). The database enforces NOT NULL and maximum lengths. The title minimum of 3 is enforced by the API and the form.

### 7. API contract

DTOs: `CourseDto { id, title, description }`, `CourseInputDto { title, description }`. `OwnerId` never appears in a DTO.

| Method and route         | Body           | Success                   | Errors        |
| ------------------------ | -------------- | ------------------------- | ------------- |
| GET /api/courses         | none           | 200, array of CourseDto   | 401 (stage 2) |
| GET /api/courses/{id}    | none           | 200, CourseDto            | 404, 401      |
| POST /api/courses        | CourseInputDto | 201 + Location, CourseDto | 400, 401      |
| PUT /api/courses/{id}    | CourseInputDto | 204                       | 400, 404, 401 |
| DELETE /api/courses/{id} | none           | 204                       | 404, 401      |

Validation: title is trimmed, then required, 3 to 100 characters. Description is optional, maximum 500.

Stage 2 additions: POST `/api/auth/register` (200 or 400), POST `/api/auth/login` (200 with tokens or 401), POST `/api/auth/refresh`. Courses are filtered by the caller, and another user's course id returns 404.

### 8. Screens and error states

| Screen                      | Route              | Behaviour                                                                                         |
| --------------------------- | ------------------ | ------------------------------------------------------------------------------------------------- |
| Course list                 | /                  | Card grid, search by title, Add button, Edit and Delete per card; loading, empty and error states |
| Add course                  | /courses/new       | Title and description, Save disabled while saving                                                 |
| Edit course                 | /courses/\:id/edit | Prefilled form; friendly message if the course no longer exists                                   |
| Delete                      | dialog on the list | Confirm text with the title; card disappears without a reload                                     |
| Sign in, Register (stage 2) | /login, /register  | Split layout: hero with tagline and carousel dots on the left, form on the right                  |

| Error state                                                                             | Where             | Result                                          |
| --------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------- |
| Blank, whitespace-only or under-3-character title; title over 100; description over 500 | Form and API      | Field message; API returns 400                  |
| Course id not found                                                                     | API               | 404 ProblemDetails                              |
| Edit URL for a deleted course                                                           | Angular           | "That course no longer exists" with a Back link |
| API stopped                                                                             | Angular           | Banner with Retry                               |
| Double click on Save or Delete                                                          | Angular           | Buttons disabled while running                  |
| Wrong password, email already used, weak password (stage 2)                             | Sign-in, Register | Friendly message from the server                |
| Expired session, missing token (stage 2)                                                | Angular, API      | 401, user sent to sign in                       |

### 9. Acceptance checklist

Stage 1:

* [ ] API starts without errors
* [ ] The EF migration creates the `Courses` table
* [ ] All five endpoints work in Swagger or an HTTP client
* [ ] Angular loads the course list from the API
* [ ] Create, edit and delete update the screen without a manual refresh
* [ ] Validation blocks a blank or too-short title

Stage 2:

* [ ] Register and sign in work
* [ ] Each user sees only their own courses
* [ ] `/api/courses` without a token returns 401
* [ ] Another user's course id returns 404

### 10. Risks and open questions

* The title minimum of 3 and the description limit of 500 are assumptions. Confirm them with your instructor.
* Exact .NET and Angular versions, and whether the .NET template includes Swagger UI, must be verified against the official docs in the scaffold step.
* The SQL Express instance name (commonly `.\SQLEXPRESS`) must be confirmed on your machine.
* Stage 2 changes the exercise scope. Check that your instructor accepts login, and keep the stage 1 tag for submission if not.
* Stage 1 test rows have no owner, so they must be deleted before the stage 2 migration.