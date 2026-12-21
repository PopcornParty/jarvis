# Independent language-model provider

JARVIS supports an optional OpenAI-compatible chat-completions endpoint. When all three settings are present, it takes priority over Cloudflare Workers AI for chat, multi-agent orchestration, specialist training, self-training and repository self-improvement.

Configure these in **Cloudflare Dashboard → Workers & Pages → jarvis → Settings → Variables and Secrets** for the Pages project:

| Name | Type | Value |
|---|---|---|
| `JARVIS_OPENAI_BASE_URL` | Variable | Provider's HTTPS API base URL, e.g. `https://api.example.com/v1` |
| `JARVIS_OPENAI_API_KEY` | Secret | API key issued by that provider |
| `JARVIS_OPENAI_MODEL` | Variable | Exact model identifier supported by that provider |

The adapter sends requests to `<BASE_URL>/chat/completions`, uses the configured model name, and keeps the API key server-side. Do not put API keys in GitHub source, browser code, chat messages, or public repository files. Use a provider and model whose terms, age requirements, privacy terms and pricing are suitable; a free tier is not guaranteed and may have rate limits.

The independent provider is selected before Cloudflare Workers AI. If it is not configured, JARVIS continues to use the Cloudflare AI binding when available. If neither is configured, the deterministic core remains available for its limited supported tasks.

The adapter is deliberately non-streaming and currently supports the OpenAI-compatible `/chat/completions` response shape. It does not automatically switch providers after an external-provider failure. This prevents surprise provider charges and makes the selected inference route explicit.

After saving the settings, redeploy/retry the Pages deployment if required by Cloudflare, then open `/api/health`. A configured provider should appear as `openai-compatible` under `configuration.inferenceProvider`, with `aiConfigured: true`. A health check confirms configuration, not successful model inference; test a normal chat request as well.
