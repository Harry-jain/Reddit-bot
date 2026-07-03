"use client";

import { useState } from "react";

type Post = {
  id: string;
  title: string;
  url: string;
  score: number;
  comments: number;
  source: string;
  subreddit: string | null;
  sentiment: "positive" | "neutral" | "negative";
  sentiment_score: number;
  cluster_id?: number;
};

type Cluster = {
  cluster_id: number;
  keywords: string[];
  post_ids: string[];
};

type Report = {
  posts: Post[];
  clusters: Cluster[];
  sentiment_summary: { positive: number; neutral: number; negative: number };
};

const SENTIMENT_COLOR: Record<string, string> = {
  positive: "var(--pos)",
  neutral: "var(--neu)",
  negative: "var(--neg)",
};

export default function Home() {
  const [source, setSource] = useState<"reddit" | "hackernews">("hackernews");
  const [subreddit, setSubreddit] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasRun, setHasRun] = useState(false);

  async function handleFetch(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setHasRun(true);
    try {
      const res = await fetch("/api/trends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source, subreddit, limit: 15, numClusters: 4 }),
      });
      const data = await res.json();
      setReport(data);
    } finally {
      setLoading(false);
    }
  }

  const grouped = report
    ? report.clusters.map((cluster) => ({
        cluster,
        posts: report.posts.filter((p) => p.cluster_id === cluster.cluster_id),
      }))
    : [];

  return (
    <main>
      <header className="masthead">
        <div className="eyebrow">MCP · Reddit + HN · sentiment & topic clustering</div>
        <h1>
          What's trending, <em>and how it feels.</em>
        </h1>
        <p className="subtitle">
          Pulls live posts from Reddit or Hacker News, tags sentiment per headline, and clusters
          them into topics — all through MCP tool calls, no LLM or paid API involved.
        </p>
      </header>

      <form className="controls" onSubmit={handleFetch}>
        <div className="source-toggle">
          <button
            type="button"
            className={source === "hackernews" ? "active" : ""}
            onClick={() => setSource("hackernews")}
          >
            Hacker News
          </button>
          <button
            type="button"
            className={source === "reddit" ? "active" : ""}
            onClick={() => setSource("reddit")}
          >
            Reddit
          </button>
        </div>

        <div className="search-row">
          {source === "reddit" && (
            <input
              value={subreddit}
              onChange={(e) => setSubreddit(e.target.value)}
              placeholder="subreddit (default: all)"
            />
          )}
          <button type="submit" disabled={loading}>
            {loading ? "Analyzing…" : "Get trends"}
          </button>
        </div>
      </form>

      {report && (
        <>
          <div className="sentiment-bar">
            <span className="pos" style={{ width: `${report.sentiment_summary.positive}%` }} />
            <span className="neu" style={{ width: `${report.sentiment_summary.neutral}%` }} />
            <span className="neg" style={{ width: `${report.sentiment_summary.negative}%` }} />
          </div>
          <div className="sentiment-legend">
            <span><span className="dot" style={{ background: "var(--pos)" }} />{report.sentiment_summary.positive}% positive</span>
            <span><span className="dot" style={{ background: "var(--neu)" }} />{report.sentiment_summary.neutral}% neutral</span>
            <span><span className="dot" style={{ background: "var(--neg)" }} />{report.sentiment_summary.negative}% negative</span>
          </div>
        </>
      )}

      <section>
        <h2>
          Trending now
          {report && <span className="count">{report.posts.length}</span>}
        </h2>

        {!hasRun && <p className="empty">Pick a source and hit "Get trends".</p>}
        {hasRun && !loading && report && report.posts.length === 0 && (
          <p className="empty">No posts came back — try again in a moment.</p>
        )}

        {grouped.map(({ cluster, posts }) => (
          <div className="cluster-group" key={cluster.cluster_id}>
            <div className="cluster-label"># {cluster.keywords.join(" · ")}</div>
            {posts.map((p, i) => (
              <div className="card" key={p.id} style={{ animationDelay: `${i * 0.05}s` }}>
                <div className="card-top">
                  <h3>{p.title}</h3>
                  <span className="sentiment-badge">
                    <span className="dot" style={{ background: SENTIMENT_COLOR[p.sentiment] }} />
                    {p.sentiment}
                  </span>
                </div>
                <div className="meta">
                  <span>{p.score} pts</span>
                  <span>{p.comments} comments</span>
                  {p.subreddit && <span>r/{p.subreddit}</span>}
                  <a href={p.url} target="_blank" rel="noreferrer">
                    Open ↗
                  </a>
                </div>
              </div>
            ))}
          </div>
        ))}
      </section>
    </main>
  );
}
