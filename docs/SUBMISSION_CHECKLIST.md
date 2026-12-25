# Task 3 submission

- [x] Registration, sign-in, group projects, boards, assignments, comments and persistent backend
- [x] Authenticated real-time board and notification updates
- [x] Local project retrieval and linked source answers
- [ ] Review code, limitations and test report personally before submission
- [ ] Record a two-to-three-minute walkthrough using the demo script
- [ ] Publish source after approval, verify repository visibility and inspect public commit identity
- [ ] Publish the demonstration on LinkedIn with #CodeAlpha and verify the video link
- [ ] Complete the [official submission form](https://forms.gle/KJ63d6pjECndz5dh8) with the requested details and verified links by **10 January 2027, 11:59 PM IST**. Retain confirmation.

## Later publication

Once approved, sign in to GitHub in a browser as Moazzam014. Create an empty CodeAlpha_TaskFlow repository without a generated README, license or .gitignore. Choose visibility appropriate to the assignment. From this repository run the following in PowerShell.

```powershell
git status
git log --format="%h %ae %ce %s"
git remote add origin https://github.com/Moazzam014/CodeAlpha_TaskFlow.git
git push -u origin main
```

Complete Git Credential Manager's browser authentication if prompted. No GitHub CLI is required. Never include tokens in the URL. On a new clone, restore the local Git noreply identity and run `git config --local core.hooksPath .githooks` before contributing.
