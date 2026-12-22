# Submission Checklist

## Live Links & References

* **Live Deployment:** [https://nm-coursecatalog.doasp.net](https://nm-coursecatalog.doasp.net)
* **GitHub Repository:** [https://github.com/nicolemargaret23/mini-course](https://github.com/nicolemargaret23/mini-course)
* **Engineering Reflection:** [docs/reflection.md](reflection.md)
* **Screenshot Walkthrough:** [docs/api-test-screenshots.md](api-test-screenshots.md)
* **Editable Submission Doc:** [docs/submission/CourseCatalog_Aurel_Submission.docx](submission/CourseCatalog_Aurel_Submission.docx)
* **Exported Submission PDF:** [docs/submission/CourseCatalog_Aurel_Submission.pdf](submission/CourseCatalog_Aurel_Submission.pdf)
* **Original PDF Backup:** [docs/submission/backup/CourseCatalog_Aurel_Submission_original.pdf](submission/backup/CourseCatalog_Aurel_Submission_original.pdf)

## Demo Account

* **Email:** `nicolemargaretaurel@gmail.com`
* **Password:** `d3moUser!`

> **Reminder before pushing publicly:** Redact the password above (and in `README.md` / the submission `.docx` if sharing publicly) or move it to private instructor notes before making the repository public.

## Ordered Checklist

Complete these steps in order:

- [x] Confirm `docs/screenshots/` contains all **50 exact screenshot files**:
  - Core App & UI: `00-course-list.png`, `01-swagger.png`
  - CRUD & Validation: `02-list-200.png`, `03-create-201.png`, `04-get-200.png`, `05-update-204.png`, `06-delete-204.png`, `07-blank-title-400.png`, `08-short-title-400.png`, `09-long-title-400.png`, `10-get-404.png`, `11-put-404.png`, `12-delete-404.png`, `13-ssms-courses.png`
  - Banner Uploads: `14-banner-upload-200.png`, `15-banner-replace-old-404.png`, `16-banner-bad-file-400.png`, `17-banner-delete-file-gone-404.png`
  - Workspace Topics, Posts & Files: `18-topic-create-201.png`, `19-topic-duplicate-400.png`, `20-topic-blank-400.png`, `21-topic-one-char-400.png`, `22-topic-61-chars-400.png`, `23-topic-rename-204.png`, `24-topic-rename-existing-400.png`, `25-topic-list-with-posts-200.png`, `26-topic-delete-with-posts-204.png`, `27-topic-ssms-posts-no-topic.png`, `27.5-topic-ssms-posts-no-topic.png`, `28-topic-unknown-course-404.png`, `29-topic-unknown-topic-404.png`, `30-post-link-no-files-201.png`, `31-post-bad-links-400.png`, `32-post-pdf-mp4-201.png`, `33-post-bad-files-400.png`, `34-post-download-pdf-200.png`, `35-post-range-206.png`, `36-post-update-list-200.png`, `36.5-post-update-list-200.png`, `37-post-delete-files-gone-204.png`, `38-workspace.png`
  - Auth & Cross-User Security: `39-signed-link-mint-200.png`, `40-signed-link-range-206.png`, `41-signed-link-bad-token-404.png`, `42-login-user-a-200.png`, `43-no-token-401.png`, `44-cross-user-put-404.png`, `45-cross-user-banner-404.png`, `46-signed-link-mutated-404.png`, `47-wrong-password.png`
- [x] Write/review the Engineering Reflection in [docs/reflection.md](reflection.md) in your own words.
- [x] Generate the landscape submission Word doc (`docs/submission/CourseCatalog_Aurel_Submission.docx`) and export `docs/submission/CourseCatalog_Aurel_Submission.pdf` (original PDF backed up under `docs/submission/backup/`).
- [x] Verify the live links work in a browser: `https://nm-coursecatalog.doasp.net` and `https://github.com/nicolemargaret23/mini-course`.
- [ ] Verify the live demo account (`nicolemargaretaurel@gmail.com`) can sign in on `https://nm-coursecatalog.doasp.net`, and redact the password before any public push.
- [x] Read through the top section of `README.md` (overview table, live links, Run from zero, Git handover commands, config table, known limits, doc links, and demo account note).
- [ ] Copy/commit all updated docs into your local Git clone and push: `git add .`, `git commit -m "docs(submission): finalize reflection, screenshots, pdf, and checklist"`, `git push`.
- [ ] Create and push the Git tag: `git tag stage-2-complete` then `git push origin stage-2-complete` (and optionally `submitted`).
- [ ] Generate the clean zip archive strictly from committed Git-tracked files: `powershell -ExecutionPolicy Bypass -File docs\make-submission.ps1 -Name Aurel`. Confirm no `bin`, `obj`, `node_modules`, `.angular`, `dist`, `.vs`, `uploads`, or secret warnings appear.
- [ ] Grant instructor access (if the repo is private): GitHub → Settings → Collaborators → add the instructor.
- [ ] Hand in `CourseCatalog_Aurel_Submission.zip` and `docs/submission/CourseCatalog_Aurel_Submission.pdf` (plus share the demo password privately if redacted).
