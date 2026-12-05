# Claude chat widget for your portfolio site

```
assets/js/chat-widget.js → the widget (served by GitHub Pages)
chat-worker/worker.js         → Cloudflare Worker (holds your API key, calls Claude)
chat-worker/knowledge.md      → your Q&A — edit this to change what it knows
chat-worker/wrangler.toml     → Worker config (allowed sites)
```

## Setup (~15 min)

1. **Get an API key** at https://console.anthropic.com → API Keys. Set a monthly spend limit under Billing → Limits (e.g. $10).
2. **Fill in `chat-worker/knowledge.md`** — replace the TODOs.
3. **Deploy the Worker** (free Cloudflare account):
   ```bash
   cd chat-worker
   npx wrangler login
   npx wrangler secret put ANTHROPIC_API_KEY   # paste key
   npx wrangler deploy                          # prints https://portfolio-chat.<you>.workers.dev
   ```
4. **Add the widget to your site** — before `</body>` on each page:
   ```html
   <script src="/RESUME/assets/js/chat-widget.js"
           data-endpoint="https://portfolio-chat.YOU.workers.dev"
           data-title="Ask about Neil's work"
           data-greeting="Hi! Ask me about Neil's projects, services, or how to get in touch."
           data-suggestions="What does Neil do?|Is he available for freelance?|How do I contact him?"
           data-accent="#E8552D" defer></script>
   ```
5. Commit and push. Done.

**Updating answers:** edit `knowledge.md`, then `npx wrangler deploy`.

## Notes
- Everything in `knowledge.md` is sent to Claude as context (with prompt caching), not retrieved from a vector DB. For a FAQ-sized knowledge base (up to ~50 pages of text) that's more accurate and much simpler than true RAG. Only add a search/embeddings step if it gets very large.
- Cost: on Haiku, a typical visitor question is a fraction of a cent.
- Only sites in `ALLOWED_ORIGINS` can call the Worker. For stronger abuse protection, add a Cloudflare rate-limiting rule on the Worker route.
- Reusing on another site (e.g. a client site): deploy a second Worker with its own `knowledge.md`, `name`, and `ALLOWED_ORIGINS`.
