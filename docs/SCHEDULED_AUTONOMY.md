# JARVIS scheduled autonomy worker

This separate Cloudflare Worker is the scheduled D1 runtime that Pages Functions do not provide directly. It runs every six hours, scopes processing to the authorised PopcornParty owner and existing device IDs, evaluates the same eight deterministic core benchmarks, aggregates up to 500 recent feedback ratings per device, compares with the prior cycle, and records a run in `jarvis_improvement_runs`. Feedback stores only a broad skill label (`calculations`, `planning`, `coding`, `research`, or `general`), not the user's prompt. Each scheduled run updates `jarvis_skill_learning` with per-skill helpful/needs-work counts and a deterministic review lesson. It also records benchmark pass rates for calculations, planning, reasoning-boundary honesty, and conversation, comparing each group with the previous cycle. This is a measurable regression signal, not proof that feedback lessons caused an improvement; no skill profile is rewritten. These lessons are guidance for review only; they do not rewrite specialist profiles or change code.

It deliberately does not:
- invoke Workers AI or any other model API;
- claim to run 15 live reasoning agents;
- generate or modify source code;
- promote or deploy code;
- interpret feedback comments as executable instructions.

The worker is configured in `autonomy/wrangler.toml` and uses the existing D1 database. It must be deployed separately from the Pages project. The repository integration currently does not expose Cloudflare deployment credentials, so source configuration alone does not mean the cron is live. A manual GitHub Actions deployment workflow is provided at `.github/workflows/deploy-autonomy.yml`. Add two repository Actions secrets named `CLOUDFLARE_API_TOKEN` (a token with permission to deploy Workers and access the bound D1 database) and `CLOUDFLARE_ACCOUNT_ID`, then run **Deploy JARVIS scheduled autonomy** from the Actions tab. Alternatively, deploy from the repository root with `npx wrangler deploy --config autonomy/wrangler.toml`.

After deployment, verify the Worker in the Cloudflare dashboard and confirm a scheduled invocation creates rows in `jarvis_improvement_runs`. Until that verification, the unattended scheduler must be described as prepared, not active.
