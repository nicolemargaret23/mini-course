# Stage 1 test matrix, button audit and break-it pass

Last updated 2026-12-20 (section 5 added in step 15). Each row says how it was checked, so nothing is reported as run when it was only read.

* **Tested** \= ran by an automated test in this session (`ng test`, 148 tests as of step 15, all passing).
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

## 5. Browser re-run, 2026-12-20 (step 15)

Run in headless Chromium against the built dev app (`ng build --configuration development`, served on port 4200) and a **stand-in API** on `https://localhost:7100` that follows the contract and the stage 1b upload rules in `docs/CLAUDE.md`. It is **not** the .NET API: there is no .NET SDK where this was run. Results marked Pass here are "tested in a browser, stand-in API". Run the same rows once against the real API before ticking the stage 1b checklist. "API stopped" rows stopped the stand-in process; "API 500" rows made its photo endpoint answer 500 after the course itself had been saved.

### 5a. Stage 1 button audit, re-run (23 rows, 23 Pass)

| Screen | Button or control | Expected | Result | Toast seen | What I saw |
| --- | --- | --- | --- | --- | --- |
| Shell | Skip to content (Tab once) | Focus jumps to main | Pass | none | first Tab: "Skip to content"; after Enter then Tab, focus is inside main (course-search) |
| Shell | Add course | Opens /courses/new | Pass | none | opened /courses/new |
| List | Search box | Filters as you type; count line appears | Pass | none | "paint" -> 2 cards, status line "Showing 2 of 3 courses"; "LOOPS" (description, uppercase) -> 1 card |
| List | Sort dropdown | Newest first, A to Z, Z to A | Pass | none | newest ['Watercolour Landscapes', 'Python Basics', 'Intro to Painting']; A-Z ['Intro to Painting', 'Python Basics', 'Watercolour Landscapes']; Z-A ['Watercolour Landscapes', 'Python Basics', 'Intro to Painting'] |
| List | Clear search (no-match state) | Search cleared, all cards back | Pass | none | no-match heading shown=True; after Clear: 3 cards, search box empty |
| List | Whole card | Opens /courses/:id | Pass | none | opened /courses/3 |
| List | Card Edit | Opens /courses/:id/edit, not the detail page | Pass | none | opened /courses/2/edit |
| List | Card Delete | Opens confirm dialog "Delete <title>?" | Pass | none | dialog heading "Delete Python Basics?" |
| List | Dialog Cancel | Closes, card stays | Pass | none | dialog open=0, cards=3 |
| List | Dialog Delete | Card disappears | Pass | "Course deleted" | cards now ['Watercolour Landscapes', 'Intro to Painting'] |
| List | Empty-state Add course | Opens /courses/new | Pass | none | empty state shown=True; opened /courses/new |
| List | Error banner Retry (API stopped) | Reloads; recovers once API is back | Pass | none | banner "Cannot reach the server. Is the API running?"; Retry with API still stopped -> banner stays=True; after API back -> 3 cards |
| Form (add) | Save with a valid title | Back to list, new card | Pass | "Course added" | back at /; cards ['Sketching 101', 'Watercolour Landscapes', 'Python Basics', 'Intro to Painting'] |
| Form (add) | Save with a blank or 2-character title | Field message, no request | Pass | none | blank -> "Title is required."; "ab" -> "Title must be at least 3 characters."; POST requests sent: 0 |
| Form (add) | Cancel | Back to list, nothing saved | Pass | none | back at /; saved=False |
| Form (edit) | Save | Back to list, card updated | Pass | "Changes saved" | back at /; cards ['Sketching 101', 'Watercolour Landscapes', 'Python Basics', 'Intro to Painting v2'] |
| Form (edit) | Back to courses (course gone) | Back to list | Pass | none | banner "That course no longer exists."; Back -> / |
| Detail | Back to courses (top link) | Back to list | Pass | none | back at / |
| Detail | Edit | Opens /courses/:id/edit | Pass | none | opened /courses/4/edit |
| Detail | Delete, then Delete in dialog | Back to list, card gone | Pass | "Course deleted" | back at /; cards ['Sketching 101', 'Watercolour Landscapes', 'Intro to Painting v2'] |
| Detail | Delete, then Cancel | Dialog closes, stays on page | Pass | none | dialog open=0, still at /courses/4 |
| Detail | Retry (API stopped) | Loads the course once API is back | Pass | none | banner "Cannot reach the server. Is the API running?"; after API back, Retry shows "Intro to Painting v2" |
| Toast | Close (×) on a toast | Toast disappears | Pass | "Course added" | toasts on screen after ×: 0 |

### 5b. Stage 1b rows (12 rows, 12 Pass)

| | Row | Expected | Result | Toast seen | What I saw |
| --- | --- | --- | --- | --- | --- |
|  | Swatches (add form) | Each swatch selects and previews; Clear colour resets; saved colour shows on the card | Pass | "Course added" | all six selectable and previewed=True; Clear colour -> preview data-color None, button hidden=True; saved sage -> card band sage, API bannerColor sage |
|  | Swatches (edit form, detail page, Clear colour) | Edit form prefilled; change saved; detail shows it; Clear colour saves null | Pass | "Changes saved" (both saves) | edit page opened with sage ticked=True; saved sky -> API sky, detail band sky; Clear colour + Save -> API None |
|  | Upload photo (add form, PNG) | Photo previews, saves with the course, shows on the card | Pass | "Course added" | picker showed "Selected photo: banner-a.png", blob preview=True, Remove photo visible=True; card image /uploads/banners/b26fcba0-281b-4f04-bc09-d8fc1d65b849.png loaded (width 320px) |
|  | Remove photo | Removing is applied on Save; Cancel keeps the photo; file is deleted | Pass | "Changes saved" | (a) Remove then Cancel keeps photo=True; (b) Remove then Save: preview image gone=True, button hidden=True, API bannerImageUrl=None, old file GET -> 404; (c) choose then Remove before saving: "Selected photo" gone=True, banner requests sent=0 |
|  | Replace a photo (PNG -> JPEG -> WebP) | New photo saved, old file deleted | Pass | "Changes saved" (each replace) | PNG->JPEG: new ec6a5.jpg GET 200, old GET 404; JPEG->WebP: new 32c47.webp GET 200, old GET 404 |
|  | Upload with the API stopped | Error toast, stay on the form, nothing lost, retry works | Pass | "Cannot reach the server. Is the API running?" (after restart, Save again: "Changes saved") | toast while stopped: ['Cannot reach the server. Is the API running?']; toast after restart + Save: ['Changes saved']; with API stopped: stayed on /courses/14/edit, Save enabled again=True, chosen photo still selected=True; after API restarted, Save again -> photo changed=True |
|  | Too-large photo | "Photo must be 2 MB or smaller." under the picker, nothing uploaded | Pass | none (message under the photo picker) | 2 MB + 1 byte -> "Photo must be 2 MB or smaller.", nothing selected=True, previous photo kept=True, upload requests=0; exactly 2 MB -> accepted (error shown=0, "Selected photo: exactly-2mb.png") |
|  | Wrong file type (client check: SVG, TXT, GIF) | "Use a PNG, JPEG or WebP image." under the picker, nothing uploaded | Pass | none (message under the photo picker) | icon.svg -> "Use a PNG, JPEG or WebP image."; notes.txt -> "Use a PNG, JPEG or WebP image."; tiny.gif -> "Use a PNG, JPEG or WebP image."; nothing selected=True, upload requests=0 |
|  | Wrong file type the browser cannot see (disguised as .png; API signature check) | API 400, course kept, user told | Pass | "Course saved, but the photo could not be uploaded. Try again." | text file named .png: picker accepted it (no message=True); after Save landed on /courses/15/edit; course kept=True; toast "Course saved, but the photo could not be uploaded. Try again." \|\| JPEG bytes named .png: picker accepted it (no message=True); after Save landed on /courses/16/edit; course kept=True; toast "Course saved, but the photo could not be uploaded. Try again." |
|  | Upload failing after the course saved (add form, API 500) | Course kept, error toast, edit page to retry | Pass | "Course saved, but the photo could not be uploaded. Try again." (retry: "Changes saved") | toast on failure: ['Course saved, but the photo could not be uploaded. Try again.']; toast on retry: ['Changes saved']; API answered 500 on the photo step: course exists once=True, landed on /courses/17/edit, form prefilled with "Fails after save"; retry on that page with API fixed -> photo saved=True |
|  | Upload failing after the course saved (edit form, API 500) | Course changes kept, error toast, stay to retry | Pass | "Course saved, but the photo could not be uploaded. Try again." (retry: "Changes saved") | toast on failure: ['Course saved, but the photo could not be uploaded. Try again.']; toast on retry: ['Changes saved']; stayed on /courses/17/edit, Save enabled=True, photo still selected=True, title already saved in API="Fails after save 2"; retry after fix -> / |
|  | Upload failing after the course saved (add form, connection dropped) | Same as API 500 | Pass | "Course saved, but the photo could not be uploaded. Try again." | course POST ok, photo request refused at network level -> landed on /courses/18/edit |

Found by this run and fixed: the photo-failed-after-save toast read "Course saved, but the photo could not be uploaded." and now reads "Course saved, but the photo could not be uploaded. Try again.", as in `docs/Project_Plan.md` section 8.

Left as is, for your decision:

* A file named `.png` that is not a PNG (a text file, or a JPEG renamed) is accepted by the browser check and refused by the API. The user sees only the generic toast above and lands on the edit page; the API's "Use a PNG, JPEG or WebP image." is not shown.
* A failed photo removal after the course saved shows "Course saved, but the photo could not be removed." (no "Try again."); the plan gives no wording for it.

Not covered: the real API, 360px width, keyboard-only use and axe on the new swatch and photo controls.
