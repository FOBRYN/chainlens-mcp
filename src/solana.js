const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_MAP = new Map([...BASE58_ALPHABET].map((ch, idx) => [ch, BigInt(idx)]));

export function decodeBase58(str) {
  if (typeof str !== "string" || str.length === 0) return null;
  let value = 0n;
  for (const ch of str) {
    const digit = BASE58_MAP.get(ch);
    if (digit === undefined) return null;
    value = value * 58n + digit;
  }
  const hex = value === 0n ? "" : value.toString(16).padStart(Math.ceil(value.toString(16).length / 2) * 2, "0");
  const bytes = [];
  for (const ch of str) {
    if (ch === "1") bytes.push(0);
    else break;
  }
  for (let i = 0; i < hex.length; i += 2) {
    bytes.push(parseInt(hex.slice(i, i + 2), 16));
  }
  return new Uint8Array(bytes);
}

export function isValidSolanaPubkey(address) {
  if (typeof address !== "string") return false;
  const trimmed = address.trim();
  if (trimmed.length < 32 || trimmed.length > 44) return false;
  const decoded = decodeBase58(trimmed);
  return decoded !== null && decoded.length === 32;
}

export function assessParsedSolanaMint(accountValue, mintAddress) {
  if (!accountValue || !accountValue.data?.parsed?.info) {
    return { ok: false, error: "Account is not a parsed SPL Mint account." };
  }
  const program = accountValue.data.program || "unknown";
  const info = accountValue.data.parsed.info;
  const riskFlags = [];
  let riskScore = 0;

  if (info.mintAuthority) {
    riskScore += 35;
    riskFlags.push({ code: "ACTIVE_MINT_AUTHORITY", severity: "high", detail: `Mint authority is active: ${info.mintAuthority}` });
  }
  if (info.freezeAuthority) {
    riskScore += 30;
    riskFlags.push({ code: "ACTIVE_FREEZE_AUTHORITY", severity: "high", detail: `Freeze authority can lock holder token accounts: ${info.freezeAuthority}` });
  }
  const extensions = Array.isArray(info.extensions) ? info.extensions : [];
  for (const ext of extensions) {
    if (ext.extension === "permanentDelegate") {
      riskScore += 35;
      riskFlags.push({ code: "PERMANENT_DELEGATE", severity: "critical", detail: "Token-2022 permanent delegate extension can burn/transfer tokens from any account." });
    }
    if (ext.extension === "transferFeeConfig") {
      riskScore += 15;
      riskFlags.push({ code: "TRANSFER_FEE_CONFIG", severity: "medium", detail: "Token-2022 transfer fee extension is enabled." });
    }
    if (ext.extension === "nonTransferable") {
      riskFlags.push({ code: "NON_TRANSFERABLE", severity: "low", detail: "Token-2022 soulbound / non-transferable mint." });
    }
  }

  riskScore = Math.min(100, riskScore);
  const riskLevel = riskScore >= 65 ? "critical" : riskScore >= 35 ? "high" : riskScore >= 15 ? "medium" : "low";

  return {
    ok: true,
    mint: mintAddress,
    program,
    owner: accountValue.owner,
    decimals: info.decimals,
    supply: info.supply,
    isInitialized: Boolean(info.isInitialized),
    mintAuthority: info.mintAuthority || null,
    freezeAuthority: info.freezeAuthority || null,
    extensions: extensions.map((e) => e.extension),
    riskScore,
    riskLevel,
    riskFlags
  };
}

export async function validateSolanaMint(mint, { fetchOnChain = false, rpcUrl = "https://api.mainnet-beta.solana.com", fetchImpl = fetch } = {}) {
  const trimmed = typeof mint === "string" ? mint.trim() : "";
  const valid = isValidSolanaPubkey(trimmed);
  if (!valid) {
    return { ok: false, mint: trimmed, validBase58Pubkey: false, error: "Invalid Solana Base58 public key (must decode to exactly 32 bytes)." };
  }
  if (!fetchOnChain) {
    return { ok: true, mint: trimmed, validBase58Pubkey: true, onChainFetched: false };
  }
  try {
    const res = await fetchImpl(rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAccountInfo",
        params: [trimmed, { encoding: "jsonParsed" }]
      })
    });
    if (!res.ok) return { ok: false, mint: trimmed, validBase58Pubkey: true, error: `Solana RPC HTTP ${res.status}` };
    const data = await res.json();
    if (data.error) return { ok: false, mint: trimmed, validBase58Pubkey: true, error: data.error.message || "Solana RPC error" };
    if (!data.result?.value) return { ok: false, mint: trimmed, validBase58Pubkey: true, error: "Account not found on Solana mainnet." };
    return { validBase58Pubkey: true, onChainFetched: true, ...assessParsedSolanaMint(data.result.value, trimmed) };
  } catch (err) {
    return { ok: false, mint: trimmed, validBase58Pubkey: true, error: `Solana RPC request failed: ${err.message}` };
  }
}
