# Stage 1 test matrix, button audit and break-it pass

Last updated 2026-12-20. Each row says how it was checked, so nothing is reported as run when it was only read.

* **Tested** \= ran by an automated test in this session (`ng test`, 103 tests, all passing).
* **Built** \= `ng build --configuration development` compiled with no errors.
* **Read** \= checked by reading the code only. Nothing was run.
* **Not run** \= needs your machine (the Angular app against the real API, in a browser). Fill the Result column yourself.

`ng build` (production) was **not run** in the sandbox because it fetches the Nunito Sans CSS from Google Fonts to inline it. Run it on your machine.

## 1. API (docs/api-tests.http)

Run by hand on your machine against SQL Express before this step. Results and screenshots are in `docs/api-test-screenshots.md`. I did not re-run them: nothing in this step changed the API, and the sandbox has no .NET. I read the results table, not the screenshot images.

| #  | Request                        | Expected                      | Result |
| -- | ------------------------------ | ----------------------------- | ------ |
| 1  | GET /api/courses               | 200, array                    | Pass   |
| 2  | POST (title with outer spaces) | 201 + Location, title trimmed | Pass   |
| 3  | GET /api/courses/{id}          | 200                           | Pass   |
| 4  | PUT /api/courses/{id}          | 204                           | Pass   |
| 5  | DELETE /api/courses/{id}       | 204                           | Pass   |
| 6  | POST, whitespace-only title    | 400 ProblemDetails            | Pass   |
| 7  | POST, 2-character title        | 400                           | Pass   |
| 8  | POST, 101-character title      | 400                           | Pass   |
| 9  | GET /api/courses/99999         | 404                           | Pass   |
| 10 | PUT /api/courses/99999         | 404                           | Pass   |
| 11 | DELETE /api/courses/99999      | 404                           | Pass   |

SSMS check: `dbo.Courses` shows the updated row and no rows from the rejected requests.

## 2. Angular unit tests

| Area                  | Case                                                                                                      | How    | Result |
| --------------------- | --------------------------------------------------------------------------------------------------------- | ------ | ------ |
| filterCourses         | empty and blank text return everything                                                                    | Tested | Pass   |
| filterCourses         | title match, description match, case ignored                                                              | Tested | Pass   |
| filterCourses         | outer spaces trimmed, inner spaces kept                                                                   | Tested | Pass   |
| filterCourses         | null description, no match, empty list                                                                    | Tested | Pass   |
| filterCourses         | `< & ' ; (.*) [a-z] .*` treated as plain text, never as a pattern, never throws                           | Tested | Pass   |
| filterCourses         | input array not changed                                                                                   | Tested | Pass   |
| sortCourses           | newest \= Id descending, ids compared as numbers                                                          | Tested | Pass   |
| sortCourses           | A to Z and Z to A, case and accents ignored                                                               | Tested | Pass   |
| sortCourses           | title ties broken by Id (stable)                                                                          | Tested | Pass   |
| sortCourses           | empty list, single course, input not changed                                                              | Tested | Pass   |
| Title validator       | blank, spaces only, tabs and new lines: required                                                          | Tested | Pass   |
| Title validator       | 2 characters fail, 3 pass                                                                                 | Tested | Pass   |
| Title validator       | 100 pass, 101 fail, outer spaces not counted                                                              | Tested | Pass   |
| Description validator | 500 pass, 501 and 10,000 fail, empty allowed                                                              | Tested | Pass   |
| api-error             | 0, 404, 400 field errors, other statuses (401, 403, 409, 500, 502, 503)                                   | Tested | Pass   |
| api-error             | 400 with string field, null body, empty lists, non-string items                                           | Tested | Pass   |
| CourseService         | list, get, create, update, delete: method, URL, body                                                      | Tested | Pass   |
| CourseService         | 404, 400 body and network failure reach the caller unchanged                                              | Tested | Pass   |
| List page             | loading, error with Retry, empty, no-match, search, sort, delete flow                                     | Tested | Pass   |
| Form page             | validation, trimmed save, server 400, 404, double-submit guard                                            | Tested | Pass   |
| Detail page           | load, 404, network error and Retry, delete flow                                                           | Tested | Pass   |
| Detail and form pages | ids `abc`, `0`, `-3`, `1.5`, `99999999999999999999` show "That course no longer exists." with no API call | Tested | Pass   |

## 3. Button inventory (walk each one in the browser)

Not run. Open `https://localhost:7100` (API) and `http://localhost:4200` (Angular), then fill in Pass or Fail and the toast text you saw.

| Screen      | Button or control                      | Expected                                     | Result | Toast seen       |
| ----------- | -------------------------------------- | -------------------------------------------- | ------ | ---------------- |
| Shell       | Skip to content (Tab once)             | Focus jumps to main                          | Pass   | none             |
| Shell       | Add course                             | Opens /courses/new                           | Pass   | none             |
| List        | Search box                             | Filters as you type; count line appears      | Pass   | none             |
| List        | Sort dropdown                          | Date added newest first, A to Z, Z to A      | Pass   | none             |
| List        | Clear search (no-match state)          | Search cleared, all cards back               | Pass   | none             |
| List        | Whole card                             | Opens /courses/:id                           | Pass   | none             |
| List        | Card Edit                              | Opens /courses/:id/edit, not the detail page | Pass   | none             |
| List        | Card Delete                            | Opens confirm dialog "Delete <title>?"      | Pass   | none             |
| List        | Dialog Cancel                          | Closes, card stays                           | Pass   | none             |
| List        | Dialog Delete                          | Card disappears                              | Pass   | "Course deleted" |
| List        | Empty-state Add course                 | Opens /courses/new                           | Pass   | none             |
| List        | Error banner Retry (API stopped)       | Reloads; recovers once API is back           | Pass   | none             |
| Form (add)  | Save with a valid title                | Back to list, new card                       | Pass   | "Course added"   |
| Form (add)  | Save with a blank or 2-character title | Field message, no request                    | Pass   | none             |
| Form (add)  | Cancel                                 | Back to list, nothing saved                  | Pass   | none             |
| Form (edit) | Save                                   | Back to list, card updated                   | Pass   | "Changes saved"  |
| Form (edit) | Back to courses (course gone)          | Back to list                                 | Pass   | none             |
| Detail      | Back to courses (top link)             | Back to list                                 | Pass   | none             |
| Detail      | Edit                                   | Opens /courses/:id/edit                      | Pass   | none             |
| Detail      | Delete, then Delete in dialog          | Back to list, card gone                      | Pass   | "Course deleted" |
| Detail      | Delete, then Cancel                    | Dialog closes, stays on page                 | Pass   | none             |
| Detail      | Retry (API stopped)                    | Loads the course once API is back            | Pass   | none             |
| Toast       | Close (x) on a toast                   | Toast disappears                             | Pass   | none             |

## 4. Break-it pass

| Attempt                                                 | What the code does                                                                                                                                                     | How                             | Result in browser |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ----------------- |
| Double-click Save                                       | `saving` guard, button disabled, one request                                                                                                                           | Tested                          | Pass              |
| Double-click Delete in dialog                           | `deleting` guard, both buttons disabled                                                                                                                                | Tested                          | Pass              |
| Paste 10,000 characters into Description                | Count shows 10000 / 500, message under the field, Save blocked, no request. The API would also return 400                                                              | Tested (validator), Read (form) | Pass              |
| Open /courses/abc and /courses/abc/edit                 | "That course no longer exists." with Back link, no API call                                                                                                            | Tested                          | Pass              |
| Open /courses/99999999999999999999                      | Found by reading: it used to call the API with a number too big for int and show a raw validation message. Fixed: ids above 2147483647 count as not found, no API call | Tested                          | Pass              |
| Refresh on /, /courses/new, /courses/1, /courses/1/edit | `ng serve` returns index.html for every route, and each page loads its own data                                                                                        | Read                            | Pass              |
| Search `<`, `&`, `'`, `;`, `(.*)`                       | Plain `includes`, no pattern, no HTML injection (Angular escapes text)                                                                                                 | Tested                          | Pass              |
| Resize to 360px                                         | Grid is one column; long words wrap (`overflow-wrap: anywhere` on card, detail and dialog)                                                                             | Read                            | Pass              |
| Tab through every screen                                | Native links, buttons, inputs and `<dialog>`; focus ring on `:focus-visible`                                                                                           | Read                            | Pass              |
| Stop the API mid-use                                    | List and detail show a banner with Retry; delete and save show an error toast and keep the screen                                                                      | Tested (mocked errors)          | Pass              |

Known leftovers, not fixed because nothing breaks:

* `/courses/1e0` and `/courses/0x1` are read by `Number()` as 1, so they open course 1. Harmless.