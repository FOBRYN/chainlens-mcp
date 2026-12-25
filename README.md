# chainlens-mcp

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-fobryn-chainlens-mcp-ffb99815/badge.svg)](https://www.tensorblock.co/mcp/servers/github-fobryn-chainlens-mcp-ffb99815)

Zero-dependency **Model Context Protocol (MCP) Server** for EVM calldata decoding, static bytecode risk analysis, Solana SPL / Token-2022 mint validation, and live **x402 Base USDC** pay-per-call API execution via [`ChainLens x402 API`](https://chainlens-x402-api.dlagdhi.workers.dev).

- **Live Web UI:** [`https://chainlens-web.dlagdhi.workers.dev`](https://chainlens-web.dlagdhi.workers.dev)
- **Live x402 API:** [`https://chainlens-x402-api.dlagdhi.workers.dev`](https://chainlens-x402-api.dlagdhi.workers.dev)
- **Base USDC `payTo`:** `0xA8B6fe1027abf8fa68eB462884015d8a1967e6cA`
- **Solana USDC Support:** `5Kbegb4P6CjYbFBzA8EoQxsSSMmADHcUj3CQ8h4x6XDF`

## 1-Command Install (Claude Desktop / Cursor / VS Code / Antigravity)

Add to your MCP config JSON:

```json
{
  "mcpServers": {
    "chainlens": {
      "command": "npx",
      "args": ["-y", "github:FOBRYN/chainlens-mcp"]
    }
  }
}
```

## Included Tools (7)

| Tool | Cost | Purpose |
| --- | --- | --- |
| `decode_evm_calldata` | Free (local) | Decode 4-byte selectors & ABI params, flag unlimited approvals, Permit2, proxy upgrades, ownership transfers, Safe delegatecalls |
| `inspect_evm_bytecode` | Free (local) | PUSH-aware static opcode scanner (SELFDESTRUCT, CALLCODE, DELEGATECALL, CREATE2, EIP-1167 clones, EIP-1967 slots, privilege selectors) |
| `validate_solana_mint` | Free (local / public RPC) | Exact 32-byte Base58 validator + optional Solana Mainnet SPL / Token-2022 risk flags (mint/freeze authority, permanent delegate, transfer fee) |
| `x402_list_endpoints` | Free (live) | Sync live `/.well-known/x402.json` catalog and `/health` from ChainLens x402 API |
| `x402_probe_payment` | Free (live) | Probe HTTP `402 Payment Required` and decode base64 `PAYMENT-REQUIRED` header |
| `x402_call_paid_endpoint` | x402 Base USDC | Forward a pre-signed `PAYMENT-SIGNATURE` header to any ChainLens x402 route (or dry-run returning payment terms) |
| `format_x402_client_snippet` | Free (local) | Generate copy-paste Node (`@x402/fetch`), `curl`, or MCP config snippets |

## Included Resources (2)

- `chainlens://config/wallets` — canonical Base USDC `payTo` and Solana USDC support addresses
- `chainlens://catalog/x402` — live ChainLens x402 catalog JSON

## Transport & Security

- Zero runtime npm dependencies (pure Node.js `>=20` ESM)
- Supports both newline-delimited JSON-RPC 2.0 and `Content-Length` framed stdio transport
- Never stores or requires private keys in the MCP server
- Origin-locked allowlist on x402 requests to prevent SSRF

## Test

```bash
npm run check
npm test
```

## License

MIT
