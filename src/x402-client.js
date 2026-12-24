export const DEFAULT_X402_API_BASE = "https://chainlens-x402-api.dlagdhi.workers.dev";
export const BASE_USDC_PAYTO = "0xA8B6fe1027abf8fa68eB462884015d8a1967e6cA";
export const SOLANA_USDC_PAYTO = "5Kbegb4P6CjYbFBzA8EoQxsSSMmADHcUj3CQ8h4x6XDF";

export function formatUsdcAtomic(amountStr) {
  if (amountStr === undefined || amountStr === null) return null;
  const s = String(amountStr);
  if (!/^\d+$/.test(s)) return null;
  const atomic = BigInt(s);
  const whole = atomic / 1_000_000n;
  const frac = (atomic % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return frac ? `$${whole}.${frac} USDC` : `$${whole} USDC`;
}

export function decodePaymentRequiredHeader(headerValue) {
  if (!headerValue || typeof headerValue !== "string") return null;
  try {
    const jsonStr = Buffer.from(headerValue.trim(), "base64").toString("utf8");
    const parsed = JSON.parse(jsonStr);
    const accepts = Array.isArray(parsed.accepts)
      ? parsed.accepts.map((a) => ({
          scheme: a.scheme,
          network: a.network,
          asset: a.asset,
          payTo: a.payTo,
          amountAtomic: a.amount,
          amountUsd: formatUsdcAtomic(a.amount),
          maxTimeoutSeconds: a.maxTimeoutSeconds
        }))
      : [];
    return {
      x402Version: parsed.x402Version ?? null,
      error: parsed.error ?? null,
      resource: parsed.resource ?? null,
      accepts,
      hasBazaar: Boolean(parsed.extensions?.bazaar)
    };
  } catch {
    return null;
  }
}

export function resolveAllowedEndpoint(pathOrUrl, baseUrl = DEFAULT_X402_API_BASE) {
  const allowed = new URL(baseUrl);
  let target;
  if (pathOrUrl.startsWith("/")) {
    target = new URL(pathOrUrl, allowed.origin);
  } else {
    target = new URL(pathOrUrl);
  }
  if (target.origin !== allowed.origin) {
    throw new Error(`Endpoint origin must match ${allowed.origin}.`);
  }
  if (!target.pathname.startsWith("/api/")) {
    throw new Error("Endpoint path must start with /api/.");
  }
  return target.toString();
}

export async function fetchX402Catalog({ baseUrl = DEFAULT_X402_API_BASE, fetchImpl = fetch } = {}) {
  const [catRes, healthRes] = await Promise.all([
    fetchImpl(`${baseUrl}/.well-known/x402.json`, { headers: { Accept: "application/json" } }),
    fetchImpl(`${baseUrl}/health`, { headers: { Accept: "application/json" } })
  ]);
  if (!catRes.ok) throw new Error(`Catalog fetch failed: HTTP ${catRes.status}`);
  const catalog = await catRes.json();
  const health = healthRes.ok ? await healthRes.json() : null;
  return { catalog, health };
}

export async function callX402Endpoint({
  endpoint,
  method = "GET",
  query = {},
  body = null,
  paymentSignature = null,
  baseUrl = DEFAULT_X402_API_BASE,
  fetchImpl = fetch
}) {
  const targetUrl = new URL(resolveAllowedEndpoint(endpoint, baseUrl));
  if (query && typeof query === "object") {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null) targetUrl.searchParams.set(k, String(v));
    }
  }
  const upperMethod = String(method).toUpperCase() === "POST" ? "POST" : "GET";
  const headers = { Accept: "application/json" };
  if (upperMethod === "POST") headers["Content-Type"] = "application/json";
  if (paymentSignature) {
    headers["PAYMENT-SIGNATURE"] = paymentSignature;
    headers["X-PAYMENT"] = paymentSignature;
  }

  const res = await fetchImpl(targetUrl.toString(), {
    method: upperMethod,
    headers,
    body: upperMethod === "POST" ? JSON.stringify(body || {}) : undefined
  });

  const rawPaymentRequired = res.headers.get("PAYMENT-REQUIRED") || res.headers.get("payment-required");
  const paymentTerms = decodePaymentRequiredHeader(rawPaymentRequired);
  const text = await res.text();
  let jsonBody = null;
  try {
    jsonBody = JSON.parse(text);
  } catch {
    // leave null
  }

  return {
    url: targetUrl.toString(),
    method: upperMethod,
    status: res.status,
    paid: Boolean(paymentSignature) && res.ok,
    paymentRequired: paymentTerms,
    data: jsonBody ?? text.slice(0, 4000)
  };
}

export function formatX402Snippet({ language = "node", endpoint = "/api/v1/evm/audit?address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913&chain=base", method = "GET", baseUrl = DEFAULT_X402_API_BASE }) {
  const fullUrl = resolveAllowedEndpoint(endpoint, baseUrl);
  const m = String(method).toUpperCase() === "POST" ? "POST" : "GET";
  if (language === "curl") {
    if (m === "POST") {
      return `curl -i -X POST "${fullUrl}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"calldata":"0x095ea7b3..."}'`;
    }
    return `curl -i "${fullUrl}"`;
  }
  if (language === "mcp") {
    return JSON.stringify(
      {
        mcpServers: {
          chainlens: {
            command: "npx",
            args: ["-y", "github:FOBRYN/chainlens-mcp"]
          }
        }
      },
      null,
      2
    );
  }
  return `// npm install @x402/fetch @x402/evm viem\nimport { wrapFetchWithPayment, x402Client } from "@x402/fetch";\nimport { registerExactEvmScheme } from "@x402/evm/exact/client";\nimport { privateKeyToAccount } from "viem/accounts";\n\nconst signer = privateKeyToAccount(process.env.EVM_PRIVATE_KEY);\nconst client = new x402Client();\nregisterExactEvmScheme(client, { signer });\nconst fetchWithPay = wrapFetchWithPayment(fetch, client);\n\nconst res = await fetchWithPay(${JSON.stringify(fullUrl)}, { method: ${JSON.stringify(m)} });\nconsole.log(await res.json());`;
}
