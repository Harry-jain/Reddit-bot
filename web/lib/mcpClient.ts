import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import path from "path";
import fs from "fs";

let clientPromise: Promise<Client> | null = null;

function getServerCommand() {
  const serverDir = path.join(process.cwd(), "..", "server");
  const serverPath = path.join(serverDir, "main.py");

  if (process.env.PYTHON_BIN) {
    return { pythonBin: process.env.PYTHON_BIN, serverPath };
  }

  const candidates =
    process.platform === "win32"
      ? [path.join(serverDir, ".venv", "Scripts", "python.exe")]
      : [
          path.join(serverDir, ".venv", "bin", "python"),
          path.join(serverDir, "venv", "bin", "python"),
        ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return { pythonBin: candidate, serverPath };
    }
  }

  const fallback = process.platform === "win32" ? "python" : "python3";
  return { pythonBin: fallback, serverPath };
}

export async function getMcpClient(): Promise<Client> {
  if (clientPromise) return clientPromise;

  clientPromise = (async () => {
    const { pythonBin, serverPath } = getServerCommand();

    const transport = new StdioClientTransport({
      command: pythonBin,
      args: [serverPath],
      stderr: "pipe",
    });

    const client = new Client(
      { name: "trend-mcp-web", version: "0.1.0" },
      { capabilities: {} }
    );

    transport.stderr?.on("data", (chunk: Buffer) => {
      console.error("[trend-mcp server]", chunk.toString());
    });

    await client.connect(transport);
    return client;
  })();

  return clientPromise;
}

export async function callTool(name: string, args: Record<string, unknown>) {
  const client = await getMcpClient();
  const result = await client.callTool({ name, arguments: args });
  const textBlock = (result.content as any[])?.find((c) => c.type === "text");
  if (!textBlock) return null;
  try {
    return JSON.parse(textBlock.text);
  } catch {
    return textBlock.text;
  }
}
