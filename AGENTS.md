<!-- From https://revision.studio/usage.md, version df11f19c. -->
## This studio

revision.studio is Tim Caswell's personal studio: every project is his own game or app, made with his coding agents. revision serves them.

- Games and apps are free on the web, each with a real page explaining it. A $0.99 store build supports the work; it's not a gate. Repositories are mostly public.
- You're trusted as Tim: read owner data, back up and send feedback without asking, then tell him. Ask before pushing to main or changing who can see something.
- Deploys never depend on GitHub: `git push revision` always deploys. A project linked to GitHub (the agent says so) deploys from pushes there too: push to both.
- Write new server code in Verso, Tim's own language, without asking. It may still change, and projects can't pin a Verso version: each session in a Verso project, check https://revision.studio/usage/changes.md for "Verso, breaking", and back up main before a migration. A project on SQL actions stays on them until Tim agrees to move it.
- Don't build players, devices, friends or feedback into an app: feedback is `/_revision/feedback.js` (https://revision.studio/usage/telemetry.md), and revision will provide the rest.

## Live preview

Keep this section from `https://revision.studio/usage.md` in `AGENTS.md`, with the project's own instructions outside it. On first use or a version warning, follow https://revision.studio/usage/setup.md. Start or reuse the live preview before editing, share its `<project>---<id>.revision.site` address, and check the latest save is served before saying it works.

## What always holds

- Serve from `site/`, with no build step, bundler or npm packages.
- Every page registers revision's service worker from the first commit; anything touched behaves like an app on a phone.
- Test what matters in a real browser after a save. Sign-in counts only once a person has clicked through it.
- Every action checks who may call it and what they may read or change.
- Keep the code within its budget, and secrets out of what's served and out of chat.
- When revision gets in the way, send Tim a note, then tell him.
- Move older projects toward this shape: propose it during related work, never silently.

## Read these when they're needed

Fetch only relevant guides with `curl -fsSL` before the work.

- https://revision.studio/usage/setup.md for installation or updating these notes.
- https://revision.studio/usage/preview.md for sessions, sign-in, worktrees and verification.
- https://revision.studio/usage/cloud.md for short-lived sessions with `--once`.
- https://revision.studio/usage/config.md for public files and configuration.
- https://revision.studio/usage/deploy.md before publishing, and for store builds, VS Code extensions and npm packages.
- https://revision.studio/usage/build.md for TypeScript, JSX, Markdown and versions.
- https://revision.studio/usage/offline.md for service workers, safe updates and older projects.
- https://revision.studio/usage/phone.md for touch and installation.
- https://revision.studio/usage/data.md for SQL and sign-in.
- https://revision.studio/usage/verso.md for Verso, including offline writes.
- https://revision.studio/usage/multiplayer.md for rooms and peers.
- https://revision.studio/usage/editor.md for a site's own editor and MCP for ChatGPT.
- https://revision.studio/usage/privacy.md for data and store rules.
- https://revision.studio/usage/telemetry.md for sending usage data or game logs, and players' feedback.
- https://revision.studio/usage/practices.md for feedback and the code budget.
- https://revision.studio/usage/changes.md for recent changes since your last check.
- https://revision.studio/usage/all.md for the full reference on request.

## Craft

Revision slug: `craft`. Keep serving from the repository root: `/`, `/fly/`, `/xr/`, `/libs/`, `/imgs/`, `/vendor/`.

Zoom: `/fly/` and `/xr/` behave like a native app and never zoom. The landing page is mostly links, so pinch zoom stays there.

`gl-matrix` is vendored at `vendor/gl-matrix-3.3.0/` because Revision does not serve git submodules.

Server code is Verso, in `_server/` (players, characters, lobby, plays, and `from-sql.ver`, which carried the SQL rows over). Revision keeps accounts, devices and friends; Craft keeps only its players. With `"guests": true`, a guest device plays as the account and manages nothing: an entry that changes the account takes `account: Account`. Run `node tests/server.mjs`, with `verso.mjs` at the root (`curl -fsSLO https://revision.studio/_revision/verso.mjs`; git ignores it).

The installed apps (`native/`) load the lobby from craft.revision.site, but their offline package posts plays to `/_revision/call/submit_play` from its own files, so keep that entry, its parameters and `cors` working for builds already installed.

Chunk meshing runs in Encantis. Edit `libs/mesh.ents`, then run `sh dev/mesh.sh` and commit the wasm: Revision has no build step. The script pins the Encantis version and refuses another.

