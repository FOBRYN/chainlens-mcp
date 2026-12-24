import { RESOURCE_DEFINITIONS, TOOL_DEFINITIONS, executeTool, readResource } from "./tools.js";

export const SERVER_INFO = {
  name: "chainlens-mcp",
  version: "1.0.0"
};

export const PROTOCOL_VERSION = "2025-03-26";

export async function handleJsonRpcMessage(msg, deps = {}) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    return {
      jsonrpc: "2.0",
      id: msg?.id ?? null,
      error: { code: -32600, message: "Invalid JSON-RPC 2.0 Request" }
    };
  }

  // Notifications have no id and expect no response.
  if (msg.id === undefined) {
    return null;
  }

  const { id, method, params = {} } = msg;

  try {
    if (method === "initialize") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: params.protocolVersion || PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false },
            resources: { listChanged: false }
          },
          serverInfo: SERVER_INFO
        }
      };
    }

    if (method === "ping") {
      return { jsonrpc: "2.0", id, result: {} };
    }

    if (method === "tools/list") {
      return { jsonrpc: "2.0", id, result: { tools: TOOL_DEFINITIONS } };
    }

    if (method === "tools/call") {
      if (!params.name || typeof params.name !== "string") {
        return { jsonrpc: "2.0", id, error: { code: -32602, message: "Missing tool name" } };
      }
      try {
        const result = await executeTool(params.name, params.arguments || {}, deps);
        const isErr = result && typeof result === "object" && result.ok === false;
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            isError: Boolean(isErr)
          }
        };
      } catch (toolErr) {
        return {
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: JSON.stringify({ ok: false, error: toolErr.message }) }],
            isError: true
          }
        };
      }
    }

    if (method === "resources/list") {
      return { jsonrpc: "2.0", id, result: { resources: RESOURCE_DEFINITIONS } };
    }

    if (method === "resources/read") {
      if (!params.uri) {
        return { jsonrpc: "2.0", id, error: { code: -32602, message: "Missing resource uri" } };
      }
      const content = await readResource(params.uri, deps);
      return { jsonrpc: "2.0", id, result: { contents: [content] } };
    }

    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${method}` }
    };
  } catch (err) {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32603, message: err.message || "Internal error" }
    };
  }
}
