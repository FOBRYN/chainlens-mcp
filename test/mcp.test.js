import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { decodeCalldata, inspectBytecode } from "../src/evm.js";
import { assessParsedSolanaMint, decodeBase58, isValidSolanaPubkey } from "../src/solana.js";
import { decodePaymentRequiredHeader, formatX402Snippet, resolveAllowedEndpoint } from "../src/x402-client.js";
import { handleJsonRpcMessage } from "../src/mcp.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BIN_PATH = join(__dirname, "..", "bin", "chainlens-mcp.js");

test("evm decoder flags unlimited approval and UUPS upgrade", () => {
  const approve = decodeCalldata(
    "0x095ea7b30000000000000000000000001111111254eeb25477b68fb85ed929f73a960582ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff"
  );
  assert.equal(approve.riskLevel, "high");
  assert.equal(approve.riskFlags[0].code, "UNLIMITED_APPROVAL");

  const upgrade = decodeCalldata("0x3659cfe6000000000000000000000000a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48");
  assert.equal(upgrade.riskLevel, "critical");
  assert.equal(upgrade.riskFlags[0].code, "PROXY_UPGRADE");
});

test("evm bytecode skips PUSH data bytes and flags EIP-1167 clones", () => {
  assert.equal(inspectBytecode("0x60ff00").opcodes.selfdestruct, 0);
  const clone = inspectBytecode("0x363d3d373d3d3d363d73bebebebebebebebebebebebebebebebebebebebe5af43d82803e903d91602b57fd5bf3");
  assert.equal(clone.proxy.isMinimalProxy, true);
});

test("solana base58 validation and mint risk assessment", () => {
  // Real USDC mint on Solana mainnet
  assert.equal(isValidSolanaPubkey("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"), true);
  assert.equal(isValidSolanaPubkey("5Kbegb4P6CjYbFBzA8EoQxsSSMmADHcUj3CQ8h4x6XDF"), true);
  assert.equal(isValidSolanaPubkey("not-a-valid-mint!"), false);
  assert.equal(decodeBase58("11111111111111111111111111111111").length, 32);

  const risky = assessParsedSolanaMint(
    {
      owner: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
      data: {
        program: "spl-token-2022",
        parsed: {
          info: {
            decimals: 6,
            supply: "1000000",
            isInitialized: true,
            mintAuthority: "Auth111111111111111111111111111111111111111",
            freezeAuthority: "Frz1111111111111111111111111111111111111111",
            extensions: [{ extension: "permanentDelegate" }]
          }
        }
      }
    },
    "FakeMint"
  );
  assert.equal(risky.ok, true);
  assert.equal(risky.riskLevel, "critical");
  assert.equal(risky.riskFlags.length, 3);
});

test("x402 client helpers decode headers, block foreign origins, format snippets", () => {
  const hdr = Buffer.from(
    JSON.stringify({
      x402Version: 2,
      error: "Payment required",
      accepts: [{ scheme: "exact", network: "eip155:8453", amount: "5000", asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", payTo: "0xA8B6fe1027abf8fa68eB462884015d8a1967e6cA" }],
      extensions: { bazaar: {} }
    })
  ).toString("base64");
  const parsed = decodePaymentRequiredHeader(hdr);
  assert.equal(parsed.accepts[0].amountUsd, "$0.005 USDC");
  assert.throws(() => resolveAllowedEndpoint("https://evil.example/api/v1/evm/audit"));
  assert.ok(formatX402Snippet({ language: "curl" }).includes("chainlens-x402-api"));
});

test("handleJsonRpcMessage supports initialize, tools/list, tools/call, resources", async () => {
  const init = await handleJsonRpcMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
  assert.equal(init.result.serverInfo.name, "chainlens-mcp");

  const notif = await handleJsonRpcMessage({ jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(notif, null);

  const list = await handleJsonRpcMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  assert.equal(list.result.tools.length, 7);

  const call = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "validate_solana_mint",
      arguments: { mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", fetchOnChain: false }
    }
  });
  const body = JSON.parse(call.result.content[0].text);
  assert.equal(body.ok, true);
  assert.equal(body.validBase58Pubkey, true);

  const res = await handleJsonRpcMessage({ jsonrpc: "2.0", id: 4, method: "resources/read", params: { uri: "chainlens://config/wallets" } });
  assert.ok(res.result.contents[0].text.includes("0xA8B6fe1027abf8fa68eB462884015d8a1967e6cA"));
});

test("stdio server responds end-to-end over newline-delimited JSON-RPC", async () => {
  const child = spawn(process.execPath, [BIN_PATH], { stdio: ["pipe", "pipe", "pipe"] });
  let stdout = "";
  child.stdout.on("data", (d) => (stdout += d.toString("utf8")));

  const done = new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`exit ${code}`))));
  });

  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) + "\n");
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) + "\n");
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 3, method: "ping" }) + "\n");
  child.stdin.end();

  await done;
  const lines = stdout.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(lines.length, 3);
  assert.equal(lines[0].result.serverInfo.name, "chainlens-mcp");
  assert.equal(lines[1].result.tools.length, 7);
  assert.deepEqual(lines[2].result, {});
});
