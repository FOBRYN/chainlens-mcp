#!/usr/bin/env node
import { handleJsonRpcMessage } from "../src/mcp.js";

// Supports both newline-delimited JSON-RPC (MCP stdio 2024-11-05+) and Content-Length framing.
let buffer = Buffer.alloc(0);
let useContentLength = false;

function writeMessage(obj) {
  const payload = JSON.stringify(obj);
  if (useContentLength) {
    const byteLen = Buffer.byteLength(payload, "utf8");
    process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${payload}`);
  } else {
    process.stdout.write(`${payload}\n`);
  }
}

async function processLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    writeMessage({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    return;
  }
  const response = await handleJsonRpcMessage(parsed);
  if (response) writeMessage(response);
}

async function drainBuffer() {
  while (buffer.length > 0) {
    const asText = buffer.toString("utf8");
    if (asText.startsWith("Content-Length:") || useContentLength) {
      const headerEnd = buffer.indexOf("\r\n\r\n");
      if (headerEnd === -1) return;
      const header = buffer.slice(0, headerEnd).toString("utf8");
      const match = /Content-Length:\s*(\d+)/i.exec(header);
      if (!match) {
        buffer = buffer.slice(headerEnd + 4);
        continue;
      }
      const length = Number(match[1]);
      const frameEnd = headerEnd + 4 + length;
      if (buffer.length < frameEnd) return;
      useContentLength = true;
      const jsonText = buffer.slice(headerEnd + 4, frameEnd).toString("utf8");
      buffer = buffer.slice(frameEnd);
      await processLine(jsonText);
      continue;
    }

    const nl = buffer.indexOf("\n");
    if (nl === -1) return;
    const line = buffer.slice(0, nl).toString("utf8");
    buffer = buffer.slice(nl + 1);
    await processLine(line);
  }
}

let queue = Promise.resolve();
process.stdin.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  queue = queue.then(() => drainBuffer()).catch((err) => {
    process.stderr.write(`[chainlens-mcp] ${err.message}\n`);
  });
});

process.stdin.resume();
