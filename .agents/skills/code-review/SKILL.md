---
name: code-review
description: Review staged or branch changes for bugs, logic errors, security issues, and missing tests. Use when the user asks for a code review, to check a diff, or before opening a pull request.
---

# Code Review

## Steps

1. Determine the scope: `git diff --staged`, otherwise `git diff` against the base branch (`git diff main...HEAD`).
2. Read changed files in full where the diff lacks context.
3. Check for, in priority order:
   - Correctness bugs and unhandled edge cases
   - Security issues (injection, secrets, unsafe input handling)
   - Missing or weak tests
   - Maintainability problems that matter (skip pure style nitpicks)
4. Report findings as a list: `file:line` — severity (high/medium/low) — issue — suggested fix.
5. If nothing significant is found, say so briefly.

## Rules

- Do not modify files unless asked.
- Only report issues you are confident about.
