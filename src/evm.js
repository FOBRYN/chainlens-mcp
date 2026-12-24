export const MAX_UINT256 = (1n << 256n) - 1n;
export const UNLIMITED_THRESHOLD = 1n << 200n;

export const KNOWN_SELECTORS = Object.freeze({
  "0x095ea7b3": { name: "approve", sig: "approve(address,uint256)", params: ["address:spender", "uint256:amount"], category: "ERC-20" },
  "0xa9059cbb": { name: "transfer", sig: "transfer(address,uint256)", params: ["address:to", "uint256:amount"], category: "ERC-20" },
  "0x23b872dd": { name: "transferFrom", sig: "transferFrom(address,address,uint256)", params: ["address:from", "address:to", "uint256:amount"], category: "ERC-20" },
  "0x39509351": { name: "increaseAllowance", sig: "increaseAllowance(address,uint256)", params: ["address:spender", "uint256:addedValue"], category: "ERC-20" },
  "0x40c10f19": { name: "mint", sig: "mint(address,uint256)", params: ["address:to", "uint256:amount"], category: "Privilege" },
  "0xd505accf": { name: "permit", sig: "permit(address,address,uint256,uint256,uint8,bytes32,bytes32)", params: ["address:owner", "address:spender", "uint256:value", "uint256:deadline", "uint8:v", "bytes32:r", "bytes32:s"], category: "Permit" },
  "0x87517c45": { name: "approve", sig: "approve(address,address,uint160,uint48)", params: ["address:token", "address:spender", "uint160:amount", "uint48:expiration"], category: "Permit2" },
  "0xa22cb465": { name: "setApprovalForAll", sig: "setApprovalForAll(address,bool)", params: ["address:operator", "bool:approved"], category: "ERC-721/1155" },
  "0x3659cfe6": { name: "upgradeTo", sig: "upgradeTo(address)", params: ["address:newImplementation"], category: "Proxy" },
  "0x4f1ef286": { name: "upgradeToAndCall", sig: "upgradeToAndCall(address,bytes)", params: ["address:newImplementation", "offset:data"], category: "Proxy" },
  "0x8f283970": { name: "changeAdmin", sig: "changeAdmin(address)", params: ["address:newAdmin"], category: "Proxy" },
  "0x99a88ec4": { name: "upgrade", sig: "upgrade(address,address)", params: ["address:proxy", "address:implementation"], category: "Proxy" },
  "0x9623609d": { name: "upgradeAndCall", sig: "upgradeAndCall(address,address,bytes)", params: ["address:proxy", "address:implementation", "offset:data"], category: "Proxy" },
  "0xf2fde38b": { name: "transferOwnership", sig: "transferOwnership(address)", params: ["address:newOwner"], category: "Admin" },
  "0x715018a6": { name: "renounceOwnership", sig: "renounceOwnership()", params: [], category: "Admin" },
  "0x2f2ff15d": { name: "grantRole", sig: "grantRole(bytes32,address)", params: ["bytes32:role", "address:account"], category: "AccessControl" },
  "0xd547741f": { name: "revokeRole", sig: "revokeRole(bytes32,address)", params: ["bytes32:role", "address:account"], category: "AccessControl" },
  "0x8456cb59": { name: "pause", sig: "pause()", params: [], category: "Admin" },
  "0x6a761202": { name: "execTransaction", sig: "execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)", params: ["address:to", "uint256:value", "offset:data", "uint8:operation", "uint256:safeTxGas", "uint256:baseGas", "uint256:gasPrice", "address:gasToken", "address:refundReceiver", "offset:signatures"], category: "Safe" },
  "0x694e80c3": { name: "changeThreshold", sig: "changeThreshold(uint256)", params: ["uint256:threshold"], category: "Safe" },
  "0x0d582f13": { name: "addOwnerWithThreshold", sig: "addOwnerWithThreshold(address,uint256)", params: ["address:owner", "uint256:threshold"], category: "Safe" },
  "0xac9650d8": { name: "multicall", sig: "multicall(bytes[])", params: ["offset:data"], category: "Multicall" },
  "0x82ad56cb": { name: "aggregate3", sig: "aggregate3(tuple[])", params: ["offset:calls"], category: "Multicall" },
  "0x3593564c": { name: "execute", sig: "execute(bytes,bytes[],uint256)", params: ["offset:commands", "offset:inputs", "uint256:deadline"], category: "Router" },
  "0x04e45aaf": { name: "exactInputSingle", sig: "exactInputSingle(tuple)", params: ["address:tokenIn", "address:tokenOut", "uint24:fee", "address:recipient", "uint256:amountIn", "uint256:amountOutMinimum", "uint160:sqrtPriceLimitX96"], category: "UniswapV3" },
  "0xe1c7392a": { name: "initialize", sig: "initialize()", params: [], category: "Proxy" }
});

const EIP1967_SLOTS = [
  { name: "EIP-1967 Implementation", slot: "360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc" },
  { name: "EIP-1967 Admin", slot: "b53127684a568b3173ae13b9f8a6016e243e63b6e8ee1178d6a717850b5d6103" },
  { name: "EIP-1967 Beacon", slot: "a3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50" }
];

const PRIVILEGE_SELECTORS = [
  { selector: "3659cfe6", label: "upgradeTo(address)", weight: 18 },
  { selector: "4f1ef286", label: "upgradeToAndCall(address,bytes)", weight: 18 },
  { selector: "f2fde38b", label: "transferOwnership(address)", weight: 10 },
  { selector: "2f2ff15d", label: "grantRole(bytes32,address)", weight: 8 },
  { selector: "40c10f19", label: "mint(address,uint256)", weight: 12 },
  { selector: "8f283970", label: "changeAdmin(address)", weight: 15 }
];

export function normalizeHex(input) {
  if (typeof input !== "string") return null;
  const cleaned = input.trim().replace(/\s+/g, "");
  if (!cleaned) return null;
  const body = cleaned.startsWith("0x") || cleaned.startsWith("0X") ? cleaned.slice(2) : cleaned;
  if (!/^[0-9a-fA-F]*$/.test(body) || body.length % 2 !== 0) return null;
  return "0x" + body.toLowerCase();
}

function decodeWord(wordHex, typeSpec) {
  const [type, label = "arg"] = typeSpec.split(":");
  const raw = "0x" + wordHex;
  const val = BigInt(raw);
  if (type === "address") return { name: label, type, value: "0x" + wordHex.slice(24), raw };
  if (type === "bool") return { name: label, type, value: val !== 0n, raw };
  if (type === "bytes32") return { name: label, type, value: raw, raw };
  if (type === "offset") return { name: label, type: "bytes/dynamic (offset)", value: Number(val), raw };
  if (type.startsWith("uint")) {
    const out = { name: label, type, value: val.toString(10), raw };
    if (val === MAX_UINT256) out.annotation = "MAX_UINT256 (unlimited)";
    else if (val >= UNLIMITED_THRESHOLD && type === "uint256") out.annotation = "Near-max uint256 (effectively unlimited)";
    return out;
  }
  return { name: label, type, value: val.toString(10), raw };
}

export function decodeCalldata(rawInput) {
  const hex = normalizeHex(rawInput);
  if (!hex) return { ok: false, error: "Invalid hex calldata (expected even-length 0x-prefixed hex string)." };
  const byteLength = (hex.length - 2) / 2;
  if (byteLength === 0) {
    return { ok: true, kind: "native_transfer", selector: null, byteLength: 0, match: null, params: [], riskFlags: [], riskLevel: "low" };
  }
  if (byteLength < 4) {
    return { ok: false, error: `Calldata too short (${byteLength} bytes); need at least 4 bytes.` };
  }

  const selector = hex.slice(0, 10);
  const body = hex.slice(10);
  const words = [];
  for (let i = 0; i + 64 <= body.length; i += 64) {
    words.push(body.slice(i, i + 64));
  }

  const match = KNOWN_SELECTORS[selector] || null;
  const params = match
    ? match.params.map((spec, idx) =>
        idx < words.length ? decodeWord(words[idx], spec) : { name: spec.split(":")[1] || `arg${idx}`, type: spec.split(":")[0], value: "(missing word)", raw: null }
      )
    : [];

  const riskFlags = [];
  if ((selector === "0x095ea7b3" || selector === "0x39509351") && params[1]?.raw && BigInt(params[1].raw) >= UNLIMITED_THRESHOLD) {
    riskFlags.push({ code: "UNLIMITED_APPROVAL", severity: "high", detail: `Unlimited token approval to ${params[0]?.value}.` });
  }
  if (selector === "0xd505accf" && params[2]?.raw && BigInt(params[2].raw) >= UNLIMITED_THRESHOLD) {
    riskFlags.push({ code: "UNLIMITED_PERMIT", severity: "high", detail: `Unlimited EIP-2612 permit to ${params[1]?.value}.` });
  }
  if (selector === "0xa22cb465" && params[1]?.value === true) {
    riskFlags.push({ code: "OPERATOR_APPROVAL_ALL", severity: "high", detail: `Grants full operator approval to ${params[0]?.value}.` });
  }
  if (["0x3659cfe6", "0x4f1ef286", "0x99a88ec4", "0x9623609d"].includes(selector)) {
    riskFlags.push({ code: "PROXY_UPGRADE", severity: "critical", detail: "Replaces proxy implementation contract." });
  }
  if (selector === "0x8f283970") {
    riskFlags.push({ code: "PROXY_ADMIN_CHANGE", severity: "critical", detail: "Changes proxy admin address." });
  }
  if (selector === "0xf2fde38b") {
    riskFlags.push({ code: "OWNERSHIP_TRANSFER", severity: "high", detail: `Transfers ownership to ${params[0]?.value}.` });
  }
  if (selector === "0x2f2ff15d") {
    const isAdmin = params[0]?.raw === "0x" + "0".repeat(64);
    riskFlags.push({
      code: isAdmin ? "DEFAULT_ADMIN_GRANT" : "ROLE_GRANT",
      severity: isAdmin ? "critical" : "medium",
      detail: isAdmin ? `Grants DEFAULT_ADMIN_ROLE to ${params[1]?.value}.` : `Grants role to ${params[1]?.value}.`
    });
  }
  if (selector === "0x6a761202" && params[3]?.value === "1") {
    riskFlags.push({ code: "SAFE_DELEGATECALL", severity: "critical", detail: `Safe execTransaction DELEGATECALL to ${params[0]?.value}.` });
  }
  if (selector === "0x87517c45" && params[2]?.raw && BigInt(params[2].raw) === (1n << 160n) - 1n) {
    riskFlags.push({ code: "PERMIT2_MAX_ALLOWANCE", severity: "high", detail: `Max Permit2 allowance to ${params[1]?.value}.` });
  }

  let riskLevel = "low";
  if (riskFlags.some((f) => f.severity === "critical")) riskLevel = "critical";
  else if (riskFlags.some((f) => f.severity === "high")) riskLevel = "high";
  else if (riskFlags.some((f) => f.severity === "medium")) riskLevel = "medium";

  return { ok: true, kind: "function_call", selector, byteLength, wordCount: words.length, match, params, riskFlags, riskLevel };
}

export function inspectBytecode(rawInput) {
  const hex = normalizeHex(rawInput);
  if (!hex) return { ok: false, error: "Invalid hex bytecode." };
  const body = hex.slice(2);
  const byteLength = body.length / 2;
  if (byteLength === 0) {
    return {
      ok: true,
      isContract: false,
      byteLength: 0,
      riskScore: 0,
      riskLevel: "none",
      proxy: { isMinimalProxy: false, implementation: null, eip1967Slots: [] },
      opcodes: { selfdestruct: 0, delegatecall: 0, callcode: 0, create: 0, create2: 0 },
      privilegeSelectors: [],
      findings: []
    };
  }

  const minimalProxyMatch = /^363d3d373d3d3d363d73([0-9a-f]{40})5af43d82803e903d91602b57fd5bf3$/.exec(body);
  const isMinimalProxy = Boolean(minimalProxyMatch);
  const implementation = minimalProxyMatch ? "0x" + minimalProxyMatch[1] : null;

  const opcodes = { selfdestruct: 0, delegatecall: 0, callcode: 0, create: 0, create2: 0, sstore: 0, sload: 0 };
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) bytes[i] = parseInt(body.slice(i * 2, i * 2 + 2), 16);

  let ip = 0;
  while (ip < bytes.length) {
    const op = bytes[ip];
    if (op >= 0x60 && op <= 0x7f) {
      ip += 1 + (op - 0x5f);
      continue;
    }
    if (op === 0xff) opcodes.selfdestruct++;
    else if (op === 0xf4) opcodes.delegatecall++;
    else if (op === 0xf2) opcodes.callcode++;
    else if (op === 0xf0) opcodes.create++;
    else if (op === 0xf5) opcodes.create2++;
    else if (op === 0x55) opcodes.sstore++;
    else if (op === 0x54) opcodes.sload++;
    ip++;
  }

  const eip1967Slots = EIP1967_SLOTS.filter((e) => body.includes(e.slot)).map((e) => e.name);
  const privilegeSelectors = PRIVILEGE_SELECTORS.filter((e) => body.includes("63" + e.selector));

  let riskScore = 0;
  const findings = [];
  if (opcodes.selfdestruct > 0) { riskScore += 35; findings.push({ severity: "critical", code: "SELFDESTRUCT_OPCODE", count: opcodes.selfdestruct }); }
  if (opcodes.callcode > 0) { riskScore += 30; findings.push({ severity: "high", code: "CALLCODE_OPCODE", count: opcodes.callcode }); }
  if (isMinimalProxy) { riskScore += 15; findings.push({ severity: "medium", code: "EIP1167_MINIMAL_PROXY", implementation }); }
  else if (opcodes.delegatecall > 0) { riskScore += 20; findings.push({ severity: "medium", code: "DELEGATECALL_OPCODE", count: opcodes.delegatecall }); }
  if (eip1967Slots.length > 0) { riskScore += 18; findings.push({ severity: "medium", code: "EIP1967_PROXY_SLOTS", slots: eip1967Slots }); }
  if (opcodes.create2 > 0) { riskScore += 10; findings.push({ severity: "low", code: "CREATE2_OPCODE", count: opcodes.create2 }); }
  for (const hit of privilegeSelectors) { riskScore += hit.weight; findings.push({ severity: hit.weight >= 15 ? "medium" : "low", code: "PRIVILEGE_SELECTOR", selector: hit.label }); }

  riskScore = Math.min(100, riskScore);
  const riskLevel = riskScore >= 65 ? "critical" : riskScore >= 40 ? "high" : riskScore >= 20 ? "medium" : "low";

  return {
    ok: true,
    isContract: true,
    byteLength,
    riskScore,
    riskLevel,
    proxy: { isMinimalProxy, implementation, eip1967Slots },
    opcodes,
    privilegeSelectors: privilegeSelectors.map((s) => s.label),
    findings
  };
}
