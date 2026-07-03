"""
Minimal MCP server for Reddit / Hacker News trend analysis.

4 tools over stdio:
  - fetch_trending_posts : pull trending posts from Reddit or Hacker News (free public APIs)
  - analyze_sentiment     : tag each post positive/neutral/negative (VADER, local, no API key)
  - cluster_topics        : group posts by topic via TF-IDF + KMeans (scikit-learn, local)
  - get_trend_report      : convenience tool chaining all three in one call

No paid API keys required.
"""

import re
from typing import List, Dict, Optional

import requests
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.cluster import KMeans
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("trend-analysis")

HEADERS = {"User-Agent": "trend-mcp/0.1 (personal research tool)"}
_sentiment = SentimentIntensityAnalyzer()


def _fetch_reddit(subreddit: str, limit: int) -> List[Dict]:
    sub = subreddit.strip() or "all"
    url = f"https://www.reddit.com/r/{sub}/top.json"
    resp = requests.get(url, headers=HEADERS, params={"limit": limit, "t": "day"}, timeout=10)
    resp.raise_for_status()
    children = resp.json().get("data", {}).get("children", [])
    posts = []
    for c in children:
        d = c.get("data", {})
        posts.append(
            {
                "id": d.get("id"),
                "title": d.get("title", ""),
                "url": f"https://reddit.com{d.get('permalink', '')}",
                "score": d.get("score", 0),
                "comments": d.get("num_comments", 0),
                "source": "reddit",
                "subreddit": d.get("subreddit"),
            }
        )
    return posts


def _fetch_hackernews(limit: int) -> List[Dict]:
    ids = requests.get(
        "https://hacker-news.firebaseio.com/v0/topstories.json", timeout=10
    ).json()[:limit]
    posts = []
    for item_id in ids:
        item = requests.get(
            f"https://hacker-news.firebaseio.com/v0/item/{item_id}.json", timeout=10
        ).json()
        if not item:
            continue
        posts.append(
            {
                "id": str(item.get("id")),
                "title": item.get("title", ""),
                "url": item.get("url", f"https://news.ycombinator.com/item?id={item_id}"),
                "score": item.get("score", 0),
                "comments": item.get("descendants", 0),
                "source": "hackernews",
                "subreddit": None,
            }
        )
    return posts


@mcp.tool()
def fetch_trending_posts(source: str, subreddit: str = "", limit: int = 15) -> List[Dict]:
    """Fetch trending posts from Reddit or Hacker News.

    Args:
        source: "reddit" or "hackernews"
        subreddit: subreddit name, only used when source is "reddit" (defaults to r/all)
        limit: number of posts to fetch (default 15)
    """
    if source == "reddit":
        return _fetch_reddit(subreddit, limit)
    elif source == "hackernews":
        return _fetch_hackernews(limit)
    else:
        raise ValueError('source must be "reddit" or "hackernews"')


@mcp.tool()
def analyze_sentiment(posts: List[Dict]) -> List[Dict]:
    """Tag each post's title as positive, neutral, or negative sentiment.

    Args:
        posts: list of post dicts (from fetch_trending_posts), each needs a "title" field
    """
    tagged = []
    for p in posts:
        score = _sentiment.polarity_scores(p.get("title", ""))["compound"]
        if score >= 0.2:
            label = "positive"
        elif score <= -0.2:
            label = "negative"
        else:
            label = "neutral"
        tagged.append({**p, "sentiment": label, "sentiment_score": round(score, 3)})
    return tagged


def _clean(text: str) -> str:
    return re.sub(r"[^a-zA-Z0-9\s]", " ", text.lower())


@mcp.tool()
def cluster_topics(posts: List[Dict], num_clusters: int = 4) -> Dict:
    """Group posts into topic clusters using TF-IDF + KMeans over titles.

    Args:
        posts: list of post dicts, each needs a "title" field
        num_clusters: how many topic clusters to form (default 4)
    """
    if len(posts) < 2:
        return {"clusters": [], "posts": posts}

    titles = [_clean(p.get("title", "")) for p in posts]
    k = max(1, min(num_clusters, len(posts)))

    vectorizer = TfidfVectorizer(stop_words="english", max_features=500)
    matrix = vectorizer.fit_transform(titles)

    if matrix.shape[1] == 0:
        return {"clusters": [], "posts": posts}

    km = KMeans(n_clusters=k, n_init=10, random_state=42)
    labels = km.fit_predict(matrix)

    terms = vectorizer.get_feature_names_out()
    clusters = []
    for cluster_id in range(k):
        centroid = km.cluster_centers_[cluster_id]
        top_terms = [terms[i] for i in centroid.argsort()[-3:][::-1]]
        member_ids = [posts[i]["id"] for i in range(len(posts)) if labels[i] == cluster_id]
        clusters.append(
            {
                "cluster_id": int(cluster_id),
                "keywords": top_terms,
                "post_ids": member_ids,
            }
        )

    posts_with_clusters = [
        {**p, "cluster_id": int(labels[i])} for i, p in enumerate(posts)
    ]
    return {"clusters": clusters, "posts": posts_with_clusters}


@mcp.tool()
def get_trend_report(
    source: str, subreddit: str = "", limit: int = 15, num_clusters: int = 4
) -> Dict:
    """Fetch trending posts, tag sentiment, and cluster by topic in one call.

    Args:
        source: "reddit" or "hackernews"
        subreddit: subreddit name, only used when source is "reddit"
        limit: number of posts to analyze (default 15)
        num_clusters: how many topic clusters to form (default 4)
    """
    posts = fetch_trending_posts(source, subreddit, limit)
    posts = analyze_sentiment(posts)
    clustered = cluster_topics(posts, num_clusters)

    total = len(posts) or 1
    sentiment_counts = {"positive": 0, "neutral": 0, "negative": 0}
    for p in posts:
        sentiment_counts[p["sentiment"]] += 1
    sentiment_summary = {k: round(v / total * 100, 1) for k, v in sentiment_counts.items()}

    return {
        "posts": clustered["posts"],
        "clusters": clustered["clusters"],
        "sentiment_summary": sentiment_summary,
    }


if __name__ == "__main__":
    mcp.run(transport="stdio")
