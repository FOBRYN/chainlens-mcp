import { decodeCalldata, inspectBytecode } from "./evm.js";
import { validateSolanaMint } from "./solana.js";
import {
  BASE_USDC_PAYTO,
  DEFAULT_X402_API_BASE,
  SOLANA_USDC_PAYTO,
  callX402Endpoint,
  fetchX402Catalog,
  formatX402Snippet
} from "./x402-client.js";

export const TOOL_DEFINITIONS = [
  {
    name: "decode_evm_calldata",
    description: "Decode raw 0x-prefixed EVM transaction calldata locally (free). Identifies ERC-20/Permit2/NFT/Proxy/Safe/Router selectors and flags unlimited approvals, proxy upgrades, ownership transfers, and Safe delegatecalls.",
    inputSchema: {
      type: "object",
      properties: {
        calldata: { type: "string", description: "0x-prefixed raw EVM calldata hex string" }
      },
      required: ["calldata"]
    }
  },
  {
    name: "inspect_evm_bytecode",
    description: "Run static security heuristics on raw EVM runtime bytecode locally (free). Skips PUSH data bytes, detects SELFDESTRUCT, CALLCODE, DELEGATECALL, CREATE2, EIP-1167 minimal proxies, EIP-1967 storage slots, and privilege selectors.",
    inputSchema: {
      type: "object",
      properties: {
        bytecode: { type: "string", description: "0x-prefixed EVM runtime bytecode hex string" }
      },
      required: ["bytecode"]
    }
  },
  {
    name: "validate_solana_mint",
    description: "Validate a Solana Base58 public key (32-byte exact decode). Optionally fetches live Solana Mainnet RPC parsed SPL Mint / Token-2022 state to flag active mint authority, freeze authority, permanent delegate, or transfer fees.",
    inputSchema: {
      type: "object",
      properties: {
        mint: { type: "string", description: "Solana SPL token mint address (Base58)" },
        fetchOnChain: { type: "boolean", description: "If true, queries Solana mainnet public RPC for live mint risk flags", default: false }
      },
      required: ["mint"]
    }
  },
  {
    name: "x402_list_endpoints",
    description: "Fetch the live ChainLens x402 Base USDC API catalog (/.well-known/x402.json) and /health status with exact per-call USDC pricing and payTo wallet.",
    inputSchema: {
      type: "object",
      properties: {}
    }
  },
  {
    name: "x402_probe_payment",
    description: "Probe a ChainLens x402 paid endpoint without payment and decode the live HTTP 402 PAYMENT-REQUIRED header (price in atomic USDC, Base asset contract, payTo wallet, Bazaar schema).",
    inputSchema: {
      type: "object",
      properties: {
        endpoint: { type: "string", description: "Path like /api/v1/evm/audit or full ChainLens API URL" },
        method: { type: "string", enum: ["GET", "POST"], default: "GET" },
        query: { type: "object", description: "Optional URL query parameters" },
        body: { type: "object", description: "Optional JSON body for POST endpoints" }
      },
      required: ["endpoint"]
    }
  },
  {
    name: "x402_call_paid_endpoint",
    description: "Call a live ChainLens x402 Base USDC paid endpoint forwarding a pre-signed PAYMENT-SIGNATURE header (or dry-run returning decoded 402 payment terms if omitted).",
    inputSchema: {
      type: "object",
      properties: {
        endpoint: { type: "string", description: "Path like /api/v1/evm/audit or full ChainLens API URL" },
        method: { type: "string", enum: ["GET", "POST"], default: "GET" },
        query: { type: "object" },
        body: { type: "object" },
        paymentSignature: { type: "string", description: "Optional signed x402 PAYMENT-SIGNATURE / X-PAYMENT header value" }
      },
      required: ["endpoint"]
    }
  },
  {
    name: "format_x402_client_snippet",
    description: "Generate ready-to-run Node (@x402/fetch), curl, or MCP client configuration snippets for any ChainLens x402 endpoint.",
    inputSchema: {
      type: "object",
      properties: {
        language: { type: "string", enum: ["node", "curl", "mcp"], default: "node" },
        endpoint: { type: "string", default: "/api/v1/evm/audit?address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913&chain=base" },
        method: { type: "string", enum: ["GET", "POST"], default: "GET" }
      }
    }
  }
];

export const RESOURCE_DEFINITIONS = [
  {
    uri: "chainlens://config/wallets",
    name: "ChainLens x402 Payout & Support Wallets",
    description: "Canonical Base USDC payTo and Solana USDC support wallet metadata.",
    mimeType: "application/json"
  },
  {
    uri: "chainlens://catalog/x402",
    name: "ChainLens Live x402 Catalog",
    description: "Live /.well-known/x402.json fetched from ChainLens x402 API.",
    mimeType: "application/json"
  }
];

export async function executeTool(name, args = {}, deps = {}) {
  const fetchImpl = deps.fetchImpl || fetch;
  const apiBase = deps.apiBase || process.env.CHAINLENS_API_BASE || DEFAULT_X402_API_BASE;

  switch (name) {
    case "decode_evm_calldata":
      return decodeCalldata(args.calldata);
    case "inspect_evm_bytecode":
      return inspectBytecode(args.bytecode);
    case "validate_solana_mint":
      return validateSolanaMint(args.mint, { fetchOnChain: Boolean(args.fetchOnChain), fetchImpl });
    case "x402_list_endpoints":
      return fetchX402Catalog({ baseUrl: apiBase, fetchImpl });
    case "x402_probe_payment":
      return callX402Endpoint({ endpoint: args.endpoint, method: args.method || "GET", query: args.query, body: args.body, baseUrl: apiBase, fetchImpl });
    case "x402_call_paid_endpoint":
      return callX402Endpoint({
        endpoint: args.endpoint,
        method: args.method || "GET",
        query: args.query,
        body: args.body,
        paymentSignature: args.paymentSignature || null,
        baseUrl: apiBase,
        fetchImpl
      });
    case "format_x402_client_snippet":
      return { snippet: formatX402Snippet({ language: args.language || "node", endpoint: args.endpoint, method: args.method || "GET", baseUrl: apiBase }) };
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export async function readResource(uri, deps = {}) {
  const fetchImpl = deps.fetchImpl || fetch;
  const apiBase = deps.apiBase || process.env.CHAINLENS_API_BASE || DEFAULT_X402_API_BASE;

  if (uri === "chainlens://config/wallets") {
    return {
      uri,
      mimeType: "application/json",
      text: JSON.stringify(
        {
          x402ApiBase: apiBase,
          network: "eip155:8453",
          baseUsdcPayTo: BASE_USDC_PAYTO,
          solanaUsdcSupport: SOLANA_USDC_PAYTO
        },
        null,
        2
      )
    };
  }
  if (uri === "chainlens://catalog/x402") {
    const data = await fetchX402Catalog({ baseUrl: apiBase, fetchImpl });
    return { uri, mimeType: "application/json", text: JSON.stringify(data, null, 2) };
  }
  throw new Error(`Unknown resource URI: ${uri}`);
}
