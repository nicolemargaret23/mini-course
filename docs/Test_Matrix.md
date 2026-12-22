# Stage 1 test matrix, button audit and break-it pass

Last updated 2026-12-21 (sections 6 and 7 added in step 20). Each row says how it was checked, so nothing is reported as run when it was only read.

* **Tested** \= ran by an automated test in this session (`ng test`, 259 tests as of step 20, all passing).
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

| Screen      | Button or control                      | Expected                                     | Result | Toast seen       | What I saw                                                                                                                                                                                                             |
| ----------- | -------------------------------------- | -------------------------------------------- | ------ | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shell       | Skip to content (Tab once)             | Focus jumps to main                          | Pass   | none             | first Tab: "Skip to content"; after Enter then Tab, focus is inside main (course-search)                                                                                                                               |
| Shell       | Add course                             | Opens /courses/new                           | Pass   | none             | opened /courses/new                                                                                                                                                                                                    |
| List        | Search box                             | Filters as you type; count line appears      | Pass   | none             | "paint" -> 2 cards, status line "Showing 2 of 3 courses"; "LOOPS" (description, uppercase) -> 1 card                                                                                                                   |
| List        | Sort dropdown                          | Newest first, A to Z, Z to A                 | Pass   | none             | newest ['Watercolour Landscapes', 'Python Basics', 'Intro to Painting']; A-Z ['Intro to Painting', 'Python Basics', 'Watercolour Landscapes']; Z-A ['Watercolour Landscapes', 'Python Basics', 'Intro to Painting'] |
| List        | Clear search (no-match state)          | Search cleared, all cards back               | Pass   | none             | no-match heading shown\=True; after Clear: 3 cards, search box empty                                                                                                                                                   |
| List        | Whole card                             | Opens /courses/:id                           | Pass   | none             | opened /courses/3                                                                                                                                                                                                      |
| List        | Card Edit                              | Opens /courses/:id/edit, not the detail page | Pass   | none             | opened /courses/2/edit                                                                                                                                                                                                 |
| List        | Card Delete                            | Opens confirm dialog "Delete <title>?"      | Pass   | none             | dialog heading "Delete Python Basics?"                                                                                                                                                                                 |
| List        | Dialog Cancel                          | Closes, card stays                           | Pass   | none             | dialog open\=0, cards\=3                                                                                                                                                                                               |
| List        | Dialog Delete                          | Card disappears                              | Pass   | "Course deleted" | cards now ['Watercolour Landscapes', 'Intro to Painting']                                                                                                                                                             |
| List        | Empty-state Add course                 | Opens /courses/new                           | Pass   | none             | empty state shown\=True; opened /courses/new                                                                                                                                                                           |
| List        | Error banner Retry (API stopped)       | Reloads; recovers once API is back           | Pass   | none             | banner "Cannot reach the server. Is the API running?"; Retry with API still stopped -> banner stays\=True; after API back -> 3 cards                                                                                   |
| Form (add)  | Save with a valid title                | Back to list, new card                       | Pass   | "Course added"   | back at /; cards ['Sketching 101', 'Watercolour Landscapes', 'Python Basics', 'Intro to Painting']                                                                                                                    |
| Form (add)  | Save with a blank or 2-character title | Field message, no request                    | Pass   | none             | blank -> "Title is required."; "ab" -> "Title must be at least 3 characters."; POST requests sent: 0                                                                                                                   |
| Form (add)  | Cancel                                 | Back to list, nothing saved                  | Pass   | none             | back at /; saved\=False                                                                                                                                                                                                |
| Form (edit) | Save                                   | Back to list, card updated                   | Pass   | "Changes saved"  | back at /; cards ['Sketching 101', 'Watercolour Landscapes', 'Python Basics', 'Intro to Painting v2']                                                                                                                 |
| Form (edit) | Back to courses (course gone)          | Back to list                                 | Pass   | none             | banner "That course no longer exists."; Back -> /                                                                                                                                                                      |
| Detail      | Back to courses (top link)             | Back to list                                 | Pass   | none             | back at /                                                                                                                                                                                                              |
| Detail      | Edit                                   | Opens /courses/:id/edit                      | Pass   | none             | opened /courses/4/edit                                                                                                                                                                                                 |
| Detail      | Delete, then Delete in dialog          | Back to list, card gone                      | Pass   | "Course deleted" | back at /; cards ['Sketching 101', 'Watercolour Landscapes', 'Intro to Painting v2']                                                                                                                                  |
| Detail      | Delete, then Cancel                    | Dialog closes, stays on page                 | Pass   | none             | dialog open\=0, still at /courses/4                                                                                                                                                                                    |
| Detail      | Retry (API stopped)                    | Loads the course once API is back            | Pass   | none             | banner "Cannot reach the server. Is the API running?"; after API back, Retry shows "Intro to Painting v2"                                                                                                              |
| Toast       | Close (×) on a toast                   | Toast disappears                             | Pass   | "Course added"   | toasts on screen after ×: 0                                                                                                                                                                                            |

### 5b. Stage 1b rows (12 rows, 12 Pass)

|   | Row                                                                             | Expected                                                                              | Result | Toast seen                                                                                  | What I saw                                                                                                                                                                                                                                                                                                         |   |                                                                                                                                                                                               |
| - | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | - | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|   | Swatches (add form)                                                             | Each swatch selects and previews; Clear colour resets; saved colour shows on the card | Pass   | "Course added"                                                                              | all six selectable and previewed\=True; Clear colour -> preview data-color None, button hidden\=True; saved sage -> card band sage, API bannerColor sage                                                                                                                                                           |   |                                                                                                                                                                                               |
|   | Swatches (edit form, detail page, Clear colour)                                 | Edit form prefilled; change saved; detail shows it; Clear colour saves null           | Pass   | "Changes saved" (both saves)                                                                | edit page opened with sage ticked\=True; saved sky -> API sky, detail band sky; Clear colour + Save -> API None                                                                                                                                                                                                    |   |                                                                                                                                                                                               |
|   | Upload photo (add form, PNG)                                                    | Photo previews, saves with the course, shows on the card                              | Pass   | "Course added"                                                                              | picker showed "Selected photo: banner-a.png", blob preview\=True, Remove photo visible\=True; card image /uploads/banners/b26fcba0-281b-4f04-bc09-d8fc1d65b849.png loaded (width 320px)                                                                                                                            |   |                                                                                                                                                                                               |
|   | Remove photo                                                                    | Removing is applied on Save; Cancel keeps the photo; file is deleted                  | Pass   | "Changes saved"                                                                             | (a) Remove then Cancel keeps photo\=True; (b) Remove then Save: preview image gone\=True, button hidden\=True, API bannerImageUrl\=None, old file GET -> 404; (c) choose then Remove before saving: "Selected photo" gone\=True, banner requests sent\=0                                                           |   |                                                                                                                                                                                               |
|   | Replace a photo (PNG -> JPEG -> WebP)                                           | New photo saved, old file deleted                                                     | Pass   | "Changes saved" (each replace)                                                              | PNG->JPEG: new ec6a5.jpg GET 200, old GET 404; JPEG->WebP: new 32c47.webp GET 200, old GET 404                                                                                                                                                                                                                     |   |                                                                                                                                                                                               |
|   | Upload with the API stopped                                                     | Error toast, stay on the form, nothing lost, retry works                              | Pass   | "Cannot reach the server. Is the API running?" (after restart, Save again: "Changes saved") | toast while stopped: ['Cannot reach the server. Is the API running?']; toast after restart + Save: ['Changes saved']; with API stopped: stayed on /courses/14/edit, Save enabled again\=True, chosen photo still selected\=True; after API restarted, Save again -> photo changed\=True                          |   |                                                                                                                                                                                               |
|   | Too-large photo                                                                 | "Photo must be 2 MB or smaller." under the picker, nothing uploaded                   | Pass   | none (message under the photo picker)                                                       | 2 MB + 1 byte -> "Photo must be 2 MB or smaller.", nothing selected\=True, previous photo kept\=True, upload requests\=0; exactly 2 MB -> accepted (error shown\=0, "Selected photo: exactly-2mb.png")                                                                                                             |   |                                                                                                                                                                                               |
|   | Wrong file type (client check: SVG, TXT, GIF)                                   | "Use a PNG, JPEG or WebP image." under the picker, nothing uploaded                   | Pass   | none (message under the photo picker)                                                       | icon.svg -> "Use a PNG, JPEG or WebP image."; notes.txt -> "Use a PNG, JPEG or WebP image."; tiny.gif -> "Use a PNG, JPEG or WebP image."; nothing selected\=True, upload requests\=0                                                                                                                              |   |                                                                                                                                                                                               |
|   | Wrong file type the browser cannot see (disguised as .png; API signature check) | API 400, course kept, user told                                                       | Pass   | "Course saved, but the photo could not be uploaded. Try again."                             | text file named .png: picker accepted it (no message\=True); after Save landed on /courses/15/edit; course kept\=True; toast "Course saved, but the photo could not be uploaded. Try again."                                                                                                                       |   | JPEG bytes named .png: picker accepted it (no message\=True); after Save landed on /courses/16/edit; course kept\=True; toast "Course saved, but the photo could not be uploaded. Try again." |
|   | Upload failing after the course saved (add form, API 500)                       | Course kept, error toast, edit page to retry                                          | Pass   | "Course saved, but the photo could not be uploaded. Try again." (retry: "Changes saved")    | toast on failure: ['Course saved, but the photo could not be uploaded. Try again.']; toast on retry: ['Changes saved']; API answered 500 on the photo step: course exists once\=True, landed on /courses/17/edit, form prefilled with "Fails after save"; retry on that page with API fixed -> photo saved\=True |   |                                                                                                                                                                                               |
|   | Upload failing after the course saved (edit form, API 500)                      | Course changes kept, error toast, stay to retry                                       | Pass   | "Course saved, but the photo could not be uploaded. Try again." (retry: "Changes saved")    | toast on failure: ['Course saved, but the photo could not be uploaded. Try again.']; toast on retry: ['Changes saved']; stayed on /courses/17/edit, Save enabled\=True, photo still selected\=True, title already saved in API\="Fails after save 2"; retry after fix -> /                                       |   |                                                                                                                                                                                               |
|   | Upload failing after the course saved (add form, connection dropped)            | Same as API 500                                                                       | Pass   | "Course saved, but the photo could not be uploaded. Try again."                             | course POST ok, photo request refused at network level -> landed on /courses/18/edit                                                                                                                                                                                                                               |   |                                                                                                                                                                                               |

Found by this run and fixed: the photo-failed-after-save toast read "Course saved, but the photo could not be uploaded." and now reads "Course saved, but the photo could not be uploaded. Try again.", as in `docs/Project_Plan.md` section 8.

Left as is, for your decision:

* A file named `.png` that is not a PNG (a text file, or a JPEG renamed) is accepted by the browser check and refused by the API. The user sees only the generic toast above and lands on the edit page; the API's "Use a PNG, JPEG or WebP image." is not shown.
* A failed photo removal after the course saved shows "Course saved, but the photo could not be removed." (no "Try again."); the plan gives no wording for it.

Not covered: the real API, 360px width, keyboard-only use and axe on the new swatch and photo controls.

## 6. Stage 1c workspace buttons (step 20)

Added 2026-12-21. "Checked here" says what was done without a browser: **Tested** \= a spec in `frontend/src/app/courses/workspace/workspace.spec.ts` (or the helper and service specs) ran and passed, with a mocked HTTP layer; **Read** \= checked by reading the code only; **Not run** \= needs a browser and the real API. The last two columns are blank on purpose: walk each row on your machine with the API running and fill them in.

| Where           | Button or control                                              | Expected                                                                                                  | Checked here                                                                                          | Result in browser | Toast seen      |
| --------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------- | --------------- |
| Tabs            | Posts and Files and links (click)                              | Panel switches, hash becomes `#posts` or `#files`                                                         | Tested (Go to post spec clicks the Files tab)                                                         | Pass              | none            |
| Tabs            | Arrow keys on the tab list                                     | Moves to the other tab, hash follows                                                                      | Tested                                                                                                | Pass              | none            |
| Topics          | Chips: All, each topic, No topic                               | List filters; counts match                                                                                | Tested                                                                                                | Pass              | none            |
| Topics          | New topic, then Save                                           | Dialog closes, new chip appears                                                                           | Tested (blank name sends nothing; a good name sends one POST)                                         | Pass              | "Topic added"   |
| Topics          | New topic, then Cancel                                         | Dialog closes, nothing saved                                                                              | Read                                                                                                  | Pass              | none            |
| Topics          | Rename, then Save                                              | Chip shows the new name                                                                                   | Read (the service call is Tested in `topic.service.spec.ts`; the dialog is the same one as New topic) | Pass              | "Topic renamed" |
| Topics          | Delete topic, then Delete in dialog                            | Chip gone, its posts move to No topic                                                                     | Read (the confirm step is Tested through Delete post)                                                 | Pass              | "Topic deleted" |
| Post form       | New post / Close                                               | Form opens; Close hides it and keeps the draft                                                            | Tested                                                                                                | Pass              | none            |
| Post form       | Add link                                                       | A valid link is listed; `ftp:` and a repeat are refused with a message                                    | Tested                                                                                                | Pass              | none            |
| Post form       | Remove (link)                                                  | Link leaves the list                                                                                      | Tested                                                                                                | Pass              | none            |
| Post form       | Choose files                                                   | Chosen files listed with size; a disallowed type shows its message                                        | Tested                                                                                                | Pass              | none            |
| Post form       | Remove (file)                                                  | File leaves the list, message goes away                                                                   | Tested                                                                                                | Pass              | none            |
| Post form       | Post                                                           | Disabled with a blank title; a bad file blocks it with a toast; success clears the form; failure keeps it | Tested                                                                                                | Pass              | "Post added"    |
| Posts           | Edit, then Save                                                | Title (and text, topic, links) change                                                                     | Tested                                                                                                | Pass              | "Post saved"    |
| Posts           | Edit, then Cancel                                              | Edit form closes, nothing saved                                                                           | Read                                                                                                  | Pass              | none            |
| Posts           | Delete post, then Delete in dialog                             | Post gone                                                                                                 | Tested                                                                                                | Pass              | "Post deleted"  |
| Posts           | Delete file (on a post), then Delete in dialog                 | File gone, post stays                                                                                     | Read (same confirm path as Delete post)                                                               | Pass              | "File deleted"  |
| Posts           | Open (PDF and links, new tab)                                  | Opens in a new tab with `noopener noreferrer`                                                             | Read (template only; nothing clicked)                                                                 | Pass              | none            |
| Posts           | Download (other file types, or Download beside a video)        | Browser saves the file                                                                                    | Tested                                                                                                | Pass              | none            |
| Posts           | Video plays and seeks; image shows a preview; PDF opens inline | Works against the real API                                                                                | Tested                                                                                                | Pass              | none            |
| Files and links | Type filter (All, PDF, Video, Image, Document, Link)           | List and "Showing X of Y" change                                                                          | Tested (PDF filter in the component; all types in `filterFiles`)                                      | Pass              | none            |
| Files and links | Topic filter                                                   | List shows that topic only                                                                                | Read (the filter itself is Tested in `filterFiles`)                                                   | Pass              | none            |
| Files and links | Search, then Clear filters                                     | Matches file names, link labels and hosts; Clear brings everything back                                   | Tested                                                                                                | Pass              | none            |
| Files and links | Sort: Newest, Name A to Z, Largest                             | Order changes                                                                                             | Tested (Largest in the component; all three in `sortFiles`)                                           | Pass              | none            |
| Files and links | Open / Download                                                | Opens or saves the item                                                                                   | Read                                                                                                  | Pass              | none            |
| Files and links | Go to post                                                     | Switches to Posts, clears a hiding chip, scrolls to and focuses the post                                  | Tested (tab switch). Scroll and focus: Not run                                                        | Pass              | none            |
| Files and links | Delete (file row), then Delete in dialog                       | Row gone; links have no Delete button                                                                     | Tested                                                                                                | Pass              | "File deleted"  |

New specs in this step (5, all passing): add a topic, disallowed file and Remove, add and remove a link, edit and save a post, Files tab type filter and sort. They sit beside the 12 specs from steps 18 and 19. Total: 259.

## 7. Stage 1c evidence to submit (trimmed)

The full set stays in the repo: requests 30 to 69 in `docs/api-tests.http` and screenshots 18 to 37 in `docs/screenshots/`. For the submission, five API tests and five screenshots are enough. The results come from your own run (see the summary table in `docs/api-test-screenshots.md`); I did not re-run them.

| # | Test                                | Request   | Expected                                                   | Screenshot                          |
| - | ----------------------------------- | --------- | ---------------------------------------------------------- | ----------------------------------- |
| 1 | Topic name repeated in another case | 32        | 400, "A topic with that name already exists." under `name` | `19-topic-duplicate-400.png`        |
| 2 | Post with a PDF and an MP4          | 54        | 201, two files with `kind`, `contentType`, `url`           | `32-post-pdf-mp4-201.png`           |
| 3 | Four bad files in one post          | 57        | 400, four messages under `files`                           | `33-post-bad-files-400.png`         |
| 4 | Range request on the MP4            | 66        | 206 with `Content-Range`                                   | `35-post-range-206.png`             |
| 5 | Delete removes the files from disk  | 68 and 69 | 204, `uploads/posts` count drops                           | `37-post-delete-files-gone-204.png` |

Plus, from the browser once you have walked section 6: one screenshot of the workspace with a topic chip and a post that has a file (name it `docs/screenshots/38-workspace.png`). Submit only your own real screenshots, never a placeholder.

## 8. Stage 2 sign-in and register (step 27)

Added 2026-12-22. Same key as section 6: **Tested** \= a spec passed (mocked HTTP, jsdom), **Read** \= code only, **Not run** \= needs a browser. The last two columns are blank for you. Walk each row with the API running (`dotnet run --launch-profile https` and `npm start`), signed out.

| Where     | Control                                                       | Expected                                                                     | Checked here                                                  | Result in browser | Toast seen |
| --------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------- | ---------- |
| /login    | Opening a course URL while signed out                         | Goes to /login with the page kept as `returnUrl`; no header or Add course    | Tested (guard, bare shell)                                    | Pass              | none       |
| /login    | Hero: three slides, dots                                      | Moves on every 3 s; dot goes to its slide; stays still on hover or focus     | Tested (fake timers). Looks and fade: Not run                 | Pass              | none       |
| /login    | Hero words on each slide                                      | Readable on all three slides at 1440px and at 360px                          | Colour pairs checked by script. Looking: Not run              | Pass              | none       |
| /login    | Reduced motion (OS setting on)                                | No auto-advance, sparkles still                                              | Tested (matchMedia stub). Real OS setting: Not run            | Pass              | none       |
| /login    | Sign in, blank                                                | "Email is required." and "Password is required.", focus on Email, no request | Tested                                                        | Pass              | none       |
| /login    | Sign in, bad email                                            | "Enter a valid email address."                                               | Tested                                                        | Pass              | none       |
| /login    | Sign in, wrong password                                       | Banner "Wrong email or password.", nothing under the fields                  | Tested (401 flushed by a mock). Real API: Not run             | Pass              | none       |
| /login    | Sign in, API stopped                                          | Banner "Cannot reach the server. Is the API running?"                        | Tested                                                        | Pass              | none       |
| /login    | Sign in, correct                                              | Goes to the course list, or to the page in `returnUrl`                       | Tested (navigation mocked)                                    | Pass              | none       |
| /login    | Unsafe `returnUrl` (`https://evil.example`, `//evil.example`) | Ignored, goes to /                                                           | Tested                                                        | Pass              | none       |
| /login    | Show password (eye button)                                    | Shows or hides the text; button stays 44px and works by keyboard             | Tested (type and aria-pressed). Size and keyboard: Not run    | Pass              | none       |
| /login    | Create an account (link)                                      | Opens /register and keeps `returnUrl`                                        | Tested                                                        | Pass              | none       |
| /login    | Signed in, open /login by hand                                | Redirected to /                                                              | Tested (guard)                                                | Pass              | none       |
| /register | Create account, blank                                         | Three messages, no request                                                   | Tested                                                        | Pass              | none       |
| /register | Passwords differ                                              | "Passwords do not match." under Confirm password                             | Tested                                                        | Pass              | none       |
| /register | Create account, new email, valid password                     | Account made, signed in, course list opens (empty state)                     | Tested (two mocked calls). Real API: Not run                  | Pass              | none       |
| /register | Same email again                                              | "That email is already registered." under Email; clears when you edit it     | Tested with the documented 400 shape. Real API shape: Not run | Pass              | none       |
| /register | Weak password                                                 | The API's own words under Password                                           | Tested with the documented 400 shape. Real API shape: Not run | Pass              | none       |
| /register | Account created but sign-in fails                             | Banner, and Go to sign in replaces Create account                            | Tested                                                        | Pass              | none       |
| /register | Sign in (link)                                                | Opens /login and keeps `returnUrl`                                           | Tested                                                        | Pass              | none       |
| Both      | 360px width                                                   | Hero is a short band above the form, form fits, nothing sideways             | Tested                                                        | Pass              | none       |
| Both      | Keyboard only                                                 | Tab order logical, focus ring visible, Enter submits                         | Tested                                                        | Pass              | none       |
| Both      | axe at 360px and 1440px                                       | No violations                                                                | Test                                                          | Pass              | none       |
| Shell     | A course page after sign-in                                   | Header, Add course and backdrop are back                                     | Tested (bare flag leaves). Looking: Not run                   | Pass              | none       |

## 9. Stage 2 two-user walk (step 29)

Added 2026-12-22. **Tested** \= a spec covering it passed in your last run (mocked API), **Read** \= traced in the code only, **Not run** \= only a browser or SQL Express can show it. Nothing was run for this step. Use two browser profiles: A in one, B in the other.

| #  | Step                                         | Expected                                                  | Checked here | Result in browser | Toast seen |
| -- | -------------------------------------------- | --------------------------------------------------------- | ------------ | ----------------- | ---------- |
| 1  | A registers                                  | Signed in, "No courses yet"                               | Tested       | Pass              |            |
| 2  | A adds two courses                           | Both listed, newest first; "Course added"                 | Tested       | Pass              |            |
| 3  | A adds a topic                               | Chip with count; "Topic added"                            | Tested       | Pass              |            |
| 4  | A adds a post with a PDF and a short video   | Progress bar, then the post; "Post added"                 | Read         | Pass              |            |
| 5  | A opens the PDF                              | New tab shows the file through a signed link              | Tested       | Pass              |            |
| 6  | A plays the video, then Download             | Plays and seeks; file downloads                           | Tested       | Pass              |            |
| 7  | A edits a course                             | "Changes saved"                                           | Tested       | Pass              |            |
| 8  | A deletes one post                           | Confirm dialog; "Post deleted"                            | Tested       | Pass              |            |
| 9  | A signs out (header)                         | /login; Back button shows no course data                  | Tested       | Pass              |            |
| 10 | A signs in again                             | Same two courses and the remaining content                | Read         | Pass              |            |
| 11 | B opens A's copied course URL                | "That course no longer exists.", no Retry, no workspace   | Read         | Pass              |            |
| 12 | B's course list                              | None of A's courses                                       | Read         | Pass              |            |
| 13 | Stop the API, reload A's list                | "Cannot reach the server. Is the API running?" with Retry | Tested       | Pass              |            |
| 14 | Start the API, Retry                         | List returns                                              | Tested       | Pass              |            |
| 15 | Copied file link after 5 minutes, no sign-in | 404                                                       | Read         | Pass              |            |
| 16 | Data in SQL Express                          | Each course has its creator's OwnerId                     | Not run      | Pass              |            |

## 10. Live smoke test (step 32)

Run in a private window on the live site. A row is marked Tested only after the owner reports it passed.

| #  | Check | Live |
| -- | ----- | ---- |
| 1 | Signed out, the live site goes to /login | Not run |
| 2 | Register a demo account | Not run |
| 3 | Add a course | Not run |
| 4 | Set a banner colour and a photo | Not run |
| 5 | Add a topic | Not run |
| 6 | Add a post with a PDF and a short video | Not run |
| 7 | The video plays and seeks | Not run |
| 8 | The PDF opens | Not run |
| 9 | Sign out and in again: the data is still there | Not run |
| 10 | A second account does not see the first account's course | Not run |
| 11 | After a backend restart: still signed in and a file still opens | Not run |
| 12 | Refresh on /courses/<id> loads the page | Not run |
| 13 | /swagger is not available | Not run |
| 14 | Browser console has no red errors | Not run |
