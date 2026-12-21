# J.A.R.V.I.S.

JARVIS is a personal intelligence system. Its language model is an interchangeable inference component; identity, skills, memory, research and execution tools belong to this project.

## Stack
- Cloudflare Pages + Pages Functions
- Cloudflare Workers AI (AI binding), default model @cf/zai-org/glm-4.7-flash
- Cloudflare D1 for account sessions, user-approved memory and agent feedback lessons
- GitHub OAuth for repository access
- GitHub branches + draft pull requests for approved code changes
- DuckDuckGo HTML search endpoint for public web results
- GitHub Actions for syntax and regression checks

## Cloudflare setup required
The code deploys from `main`, but private features remain unavailable until these bindings, migrations and secrets are configured on the Pages project.

1. Create a D1 database named `jarvis-db`.
2. Apply the migrations **in order** to that database:
   - `migrations/0001_initial.sql`
   - `migrations/0002_device_memory.sql`
   - `migrations/0004_agent_learning.sql`
   - `migrations/0005_agent_controls.sql`
   Migration 0004 creates the feedback and owner-approved lesson tables. Migration 0005 adds per-device specialist settings and short-lived live-progress records. Do not skip either migration. There is no 0003 migration in this repository.
3. In Pages > jarvis > Settings > Functions > D1 database bindings, add binding name `DB` and select `jarvis-db`. Apply it to Production (and Preview if wanted).
4. In Pages > Settings > Functions, bind the Cloudflare Workers AI binding as `AI`.
5. Create a GitHub OAuth App. Set its Authorization callback URL to `https://jarvis-2ct.pages.dev/api/auth/callback`. Homepage URL: `https://jarvis-2ct.pages.dev/`.
6. In Pages > Settings > Environment variables, add these as encrypted Production secrets: `GITHUB_CLIENT_ID` (OAuth App client ID), `GITHUB_CLIENT_SECRET` (OAuth App client secret), and `JARVIS_SESSION_SECRET` (a new random secret at least 32 characters long).
7. Redeploy the Pages project after adding bindings, migrations and secrets.

GitHub OAuth requests `repo` and `workflow` scopes. GitHub will show the permissions on its approval screen. The callback accepts only the `PopcornParty` account. The OAuth access token stays server-side in D1 and is never sent to browser JavaScript or local storage. Disconnecting removes the server-side session. The website link alone does not authorise access.

## Features and safety
- Chat and browser-provided speech input/output. Voice availability depends on browser and device support; it is not a server-side speech service.
- Multi-agent orchestration for substantial requests: a principal model plans work for up to eight specialist roles, workers run concurrently, results are independently evaluated, and the principal synthesises the answer. The planner chooses a task-appropriate subset; the 15 available role definitions are not 15 always-running agents.
- The Agent Team screen lets the owner enable or disable optional specialist roles per device. Independent critic, security-reviewer and test-engineer roles remain enabled as quality safeguards.\n- During orchestration, the chat displays live planning, worker status, evaluation and completion updates. The Agent Team screen shows actual completed/failed worker counts and elapsed time. Progress records are device-scoped and expire after 15 minutes.\n- The 45-second specialist watchdog marks slow workers failed, but the current non-streaming Workers AI binding does not expose a documented cancellation option; a timed-out inference may continue until Cloudflare ends it.\n- Helpful / Needs Work feedback is owner-only. A specific correction can be saved as an owner-approved lesson, scoped to the current device and capped at 30 lessons. Lessons are retrieved as contextual guidance; they do not fine-tune model weights or rewrite source code.
- Specialist reports are advisory. Workers have no independent GitHub credentials or execution tools. A report is not proof that code was changed, tested or deployed.
- Web research is owner-authenticated and searches public DuckDuckGo results. Search results are leads; open and verify original sources. This is not a full browser or crawler.
- Coding workspace lists authorised repositories, reads one text file at a time, and submits a complete replacement as a new branch and draft pull request after explicit confirmation. It is a constrained file editor, not a general shell or autonomous project runner.
- The self-improvement workflow can inspect a bounded set of permitted source files and propose changes in a draft pull request. The Code Workspace includes a supervised Auto Improve & Train runner with three bounded cycles (agent-role development, knowledge/learning quality, and user-experience reliability), live activity, pause/stop controls and device-local run history. It runs only while the page remains open; completed work is saved as draft PRs. It does not fine-tune model weights, merge or deploy automatically.
- Chat, memory, feedback and GitHub endpoints require a signed server-side session for the PopcornParty account. The browser receives only an HttpOnly session cookie.
- Saved memory is partitioned by a browser/device identifier as well as the owner account. Device IDs are for separation, not an authentication factor; the owner-only session is the security boundary.
- Features requiring D1, Workers AI or OAuth are unavailable until their bindings and secrets exist.

## Model configuration
Optional Pages environment variables can select the principal and specialist models. See [docs/INTELLIGENCE.md](docs/INTELLIGENCE.md). The default remains the existing free-tier-compatible model; do not configure a model unless it is available to the Cloudflare account and plan.

## Verification
Run locally with Node.js 20:

```sh
npm run check
npm test
```

These checks cover syntax and repository regression tests. A successful CI run does not prove that production Workers AI model access, D1 bindings/migrations, OAuth secrets or live GitHub permissions are configured correctly. Those deployment-specific integrations must be smoke-tested in the target Cloudflare environment before relying on them.

## Deploy
Cloudflare Pages uses production branch `main`, framework preset None, no build command, and output directory `public`. The root `functions` directory provides Pages Functions. Keep credentials in Cloudflare secrets, never Git.

Free tiers have quotas. This project does not promise unlimited inference, search or execution.
