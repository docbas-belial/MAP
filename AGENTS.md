# Repo layout (non-obvious)

- `MAP/` is the active app (Next.js 16 App Router, React 19, JS). Run all npm commands from `MAP/` (`npm run dev|build|start|lint`); no test runner is configured.
- `_archive_legacy/` is legacy static/GAS backup; not used by the Next app.
- `.agents/skills/` contains installed skill files (metadata in `skills-lock.json`), not runtime code.

See `MAP/AGENTS.md` for app architecture, data contracts, env, and gotchas.