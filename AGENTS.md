# AGENTS.md

This repository is for Bubblechrome, a Google Chrome extension. Keep changes focused on the extension and its supporting documentation unless the user requests otherwise.

## Project overview
- The project is at an early stage; no extension implementation or toolchain is established yet.
- Do not assume a framework, package manager, feature set, or release process. Follow existing project conventions as they are introduced.

## Repository layout
- `AGENTS.md` — main entry point for agent guidance
- `README.md` — project documentation
- `.agents/skills/generate/GENERATE.md` — guidance for creating or updating the extension
- `.agents/workflows/PULL-REQUEST-CHECKLIST.md` and `.agents/workflows/DEPLOYMENT.md` — review and release guidance

## Working conventions
- Keep changes small, structured, and easy to verify; avoid unrelated features or tooling.
- Follow current Chrome extension platform requirements and prefer Manifest V3 for new extension work.
- Request only the permissions and host access needed for the requested behavior.
- Treat web page content, messages, and external data as untrusted; never commit secrets.
- Update relevant documentation and run the applicable existing checks. Report anything that could not be verified.

## PR instructions
- Keep pull requests focused and summarize user-visible changes.
- Describe the checks performed, including manual Chrome testing when applicable, and note any unverified behavior.
