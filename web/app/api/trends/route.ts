import { NextRequest, NextResponse } from "next/server";
import { callTool } from "@/lib/mcpClient";

export async function POST(request: NextRequest) {
  const { source, subreddit, limit, numClusters } = await request.json();

  if (source !== "reddit" && source !== "hackernews") {
    return NextResponse.json(
      { error: 'source must be "reddit" or "hackernews"' },
      { status: 400 }
    );
  }

  try {
    const report = await callTool("get_trend_report", {
      source,
      subreddit: subreddit ?? "",
      limit: limit ?? 15,
      num_clusters: numClusters ?? 4,
    });
    return NextResponse.json(report);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
