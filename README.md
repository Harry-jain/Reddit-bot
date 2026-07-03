# Trend Pulse — Reddit & Hacker News MCP

A small MCP project: search trending posts from Reddit or Hacker News, tag sentiment per
headline, and cluster them into topics — end to end, no paid API or LLM required.

- **`server/`** — Python MCP server (FastMCP) with 4 tools: `fetch_trending_posts`,
  `analyze_sentiment` (VADER), `cluster_topics` (TF-IDF + KMeans), and `get_trend_report`
  (chains all three in one call).
- **`web/`** — Next.js frontend that spawns the Python server over stdio and calls
  `get_trend_report` from `/api/trends`.

## How it flows

See [`docs/app-flow.mmd`](docs/app-flow.mmd) for the full input → output diagram. Short version:

```
Browser → Next.js page.tsx
            → /api/trends → MCP client → get_trend_report tool
                → fetch_trending_posts (Reddit / HN API)
                → analyze_sentiment (VADER, local)
                → cluster_topics (TF-IDF + KMeans, local)
```

## Why this exists

Reddit and Hacker News both surface "what's trending" but neither tells you the *shape* of
what's trending — how many posts are actually about the same story, or whether the overall mood
is upbeat or sour. This does that grouping and tagging locally, in a few seconds, without needing
a Reddit API key, an OpenAI key, or any paid sentiment/clustering service.

It's also a second reference implementation of the same MCP pattern used in the arXiv project:
swap the data source and the analysis functions, and the plumbing (stdio transport, one
`get_X_report` convenience tool, a Next.js route calling it) barely changes.

## Who it helps

- **Anyone tracking a niche** — set the subreddit and see, at a glance, whether today's posts
  cluster around one story or several, and how people are reacting.
- **MCP learners** — a second, slightly more advanced example after the arXiv project: multiple
  data sources behind one tool, and tools that call other tools internally.
- **Agent builders** — `get_trend_report` (and the 3 tools it wraps) work from any MCP-compatible
  client, not just this frontend.

## Setup

### Quickest path
```bash
./setup.sh
cd web && npm install && npm run dev
```
`web/lib/mcpClient.ts` auto-detects `server/.venv` — no manual `PYTHON_BIN` needed.

### Manual setup
```bash
cd server
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

cd ../web
npm install
npm run dev
```

Open http://localhost:3000, pick Reddit or Hacker News, hit "Get trends".

## Troubleshooting

Same fix as the arXiv project applies if you see a "module not found" error: it means the
Python process Next.js spawned isn't the one you installed requirements into. Run `./setup.sh`
(creates the venv exactly where `mcpClient.ts` looks for it) or set `PYTHON_BIN` in
`web/.env.local` to your venv's python path, then restart `npm run dev`.

## Next steps
- Add a `save_trend_snapshot` tool to track sentiment/topic shifts over time
- Swap KMeans for a lighter frequency-based clustering if you want to drop the scikit-learn dependency
- Wire in an LLM via `mcp_servers` to generate a plain-English summary of each cluster
