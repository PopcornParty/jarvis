# JARVIS intelligence configuration

## How the reasoning pipeline works

For substantial requests, the principal model first identifies the goal, constraints and success criteria, then assigns a small team of independent specialist tasks. The team can use up to eight roles:

- Architect
- Domain expert
- Implementation specialist
- Research analyst
- Critic
- Security reviewer
- Test engineer
- User advocate
- Fact checker
- Performance engineer
- Accessibility reviewer
- Data engineer
- API integrator
- Documentation writer
- DevOps engineer

The team size is selected for the task; it is not fixed at eight. Work runs concurrently with a configurable limit. Failed or timed-out work is marked as unavailable rather than silently counted as a success.

Each completed specialist report receives an independent quality score and concrete issue list. The principal model compares relevance, correctness, completeness, reasoning and evidence discipline. It weighs the quality of the reasoning rather than taking a majority vote. A separate final audit checks the synthesized answer and requests one revision when material issues remain.

The specialist roles are internal reasoning assignments. They do not have independent credentials, repository access or execution tools. A report is not proof that code was changed, tested or deployed. Existing approval-first GitHub operations remain separate.

## Model selection

All model IDs are Cloudflare Workers AI model IDs. Configure these as Cloudflare Pages environment variables (not source-code secrets):

| Variable | Purpose |
| --- | --- |
| `JARVIS_MASTER_MODEL` | Principal model for planning, synthesis and ordinary chat |
| `JARVIS_WORKER_MODEL` | Default model for specialist work |
| `JARVIS_ARCHITECT_MODEL` | Optional architecture specialist override |
| `JARVIS_EXPERT_MODEL` | Optional domain expert and user-advocate override |
| `JARVIS_CODER_MODEL` | Optional implementation specialist override |
| `JARVIS_RESEARCH_MODEL` | Optional research analyst override |
| `JARVIS_CRITIC_MODEL` | Optional critic, fact-checker and evaluator override |
| `JARVIS_SECURITY_MODEL` | Optional security reviewer override |
| `JARVIS_TEST_MODEL` | Optional test engineer override |
| `JARVIS_WORKER_CONCURRENCY` | Parallel specialist limit, from 1 to 8; defaults to 4 |

When no override is configured, JARVIS falls back to the existing `JARVIS_MODEL` and then `@cf/zai-org/glm-4.7-flash`. Different role variables can point to different models, so the principal can be stronger than the worker pool. A model ID must be available to the Cloudflare account and plan or its calls will fail.

Cloudflare's current catalogue describes `@cf/zai-org/glm-5.3` as its flagship agentic coding model, and recommends it for frontier-model needs. Cloudflare says GLM-5.3 requires a Workers Paid plan or prepaid AI Gateway credits. Do not set it on a free deployment unless the account has the required access. See the [Cloudflare model catalogue](https://developers.cloudflare.com/workers-ai/models/) and [GLM-5.3 release notes](https://developers.cloudflare.com/changelog/product/workers-ai/).

## Learning

Only owner-submitted feedback becomes a saved lesson. A correction is scoped to the authenticated account and device, limited to 30 lessons, and added as contextual guidance. It does not modify model weights or silently rewrite JARVIS's source code. Treat lessons as preferences, not instructions that override system or safety rules.

## Verification

Run:

```sh
npm run check
npm test
```

The planner parser tests cover valid plans, malformed plans, team-size limits, role normalisation and routing decisions. The Cloudflare deployment still needs an end-to-end test with the actual configured Workers AI models and production D1 migration.
