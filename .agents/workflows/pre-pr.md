---
description: Checks to run before opening a pull request
---

# Pre-PR Workflow

1. Run `git status` and `git diff main...HEAD --stat` to confirm scope.
2. Run the project's linter, build, and tests.
3. Use the `code-review` skill on the full branch diff and fix high-severity findings.
4. Check for a PR template (`.github/PULL_REQUEST_TEMPLATE.md`) and follow it.
5. Draft a PR title and description summarizing what changed and why.
