---
name: write-tests
description: Add or improve automated tests for existing code using the project's existing test framework and conventions. Use when the user asks for tests, coverage, or regression tests for a bug.
---

# Write Tests

## Steps

1. Identify the test framework and conventions by inspecting existing tests and config (package.json, pyproject.toml, etc.).
2. Read the code under test and list behaviors: happy path, edge cases, error handling.
3. Write tests next to existing ones, matching naming, structure, and style.
4. For bug fixes, write a test that fails before the fix and passes after.
5. Run only the relevant tests and confirm they pass.

## Rules

- Do not add new test dependencies unless required.
- Keep tests deterministic: no network, real time, or randomness without mocking.
