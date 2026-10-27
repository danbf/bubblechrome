# .agents

Shared agent configuration.

- `skills/<name>/SKILL.md` — skills with `name` and `description` frontmatter.
- `workflows/*.md` — reusable multi-step prompts (slash commands in Claude Code).

Claude Code reads `.claude/skills` and `.claude/commands`; these are symlinks into this directory, so edit files here.
