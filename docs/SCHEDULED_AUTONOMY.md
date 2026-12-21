# JARVIS scheduled autonomy worker

This separate Cloudflare Worker is the scheduled D1 runtime that Pages Functions do not provide directly. It runs every six hours, scopes processing to the authorised PopcornParty owner and existing device IDs, evaluates the same eight deterministic core benchmarks, aggregates up to 500 recent feedback ratings per device, compares with the prior cycle, and records a run in `jarvis_improvement_runs`. Feedback stores only a broad skill label (`calculations`, `planning`, `coding`, `research`, or `general`), not the user's prompt. Each scheduled run updates `jarvis_skill_learning` with per-skill helpful/needs-work counts and a deterministic review lesson. These lessons are guidance for review only; they do not rewrite specialist profiles or change code.

It deliberately does not:
- invoke Workers AI or any other model API;
- claim to run 15 live reasoning agents;
- generate or modify source code;
- promote or deploy code;
- interpret feedback comments as executable instructions.

The worker is configured in `autonomy/wrangler.toml` and uses the existing D1 database. It must be deployed separately from the Pages project. The repository integration currently does not expose Cloudflare deployment credentials, so source configuration alone does not mean the cron is live. Deploy from the repository root with:

```sh
npx wrangler deploy --config autonomy/wrangler.toml
```

After deployment, verify the Worker in the Cloudflare dashboard and confirm a scheduled invocation creates rows in `jarvis_improvement_runs`. Until that verification, the unattended scheduler must be described as prepared, not active.
