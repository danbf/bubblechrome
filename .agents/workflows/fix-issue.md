---
description: Investigate and fix a GitHub issue end to end
argument-hint: <issue-number>
---

# Fix Issue Workflow

Issue: $ARGUMENTS

1. Read the issue: `gh issue view $ARGUMENTS --comments`.
2. Locate the relevant code and reproduce the problem.
3. Use the `write-tests` skill to add a failing regression test.
4. Implement the smallest fix that makes the test pass.
5. Run the relevant tests and any linters.
6. Use the `code-review` skill on the diff and address findings.
7. Commit on a branch named `fix/issue-$ARGUMENTS` with a message referencing the issue, then summarize the change.
