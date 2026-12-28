/** Minimal Substrate helpers for a keyless Bittensor account lookup. */

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function rotl64(value: bigint, bits: number): bigint {
  return ((value << BigInt(bits)) | (value >> BigInt(64 - bits))) & 0xffffffffffffffffn;
}

function xxh64(data: Uint8Array, seed: bigint): Uint8Array {
  const P1 = 0x9e3779b185ebca87n;
  const P2 = 0xc2b2ae3d27d4eb4fn;
  const P3 = 0x165667b19e3779f9n;
  const P4 = 0x85ebca77c2b2ae63n;
  const P5 = 0x27d4eb2f165667c5n;
  const read64 = (offset: number) => {
    let value = 0n;
    for (let i = 0; i < 8; i++) value |= BigInt(data[offset + i] ?? 0) << BigInt(8 * i);
    return value;
  };
  const read32 = (offset: number) => {
    let value = 0;
    for (let i = 0; i < 4; i++) value |= (data[offset + i] ?? 0) << (8 * i);
    return BigInt(value >>> 0);
  };
  const round = (acc: bigint, lane: bigint) => {
    let next = (acc + lane * P2) & 0xffffffffffffffffn;
    next = rotl64(next, 31);
    return (next * P1) & 0xffffffffffffffffn;
  };

  let hash: bigint;
  let offset = 0;
  if (data.length >= 32) {
    let acc1 = (seed + P1 + P2) & 0xffffffffffffffffn;
    let acc2 = (seed + P2) & 0xffffffffffffffffn;
    let acc3 = seed & 0xffffffffffffffffn;
    let acc4 = (seed - P1) & 0xffffffffffffffffn;
    while (offset + 32 <= data.length) {
      acc1 = round(acc1, read64(offset));
      acc2 = round(acc2, read64(offset + 8));
      acc3 = round(acc3, read64(offset + 16));
      acc4 = round(acc4, read64(offset + 24));
      offset += 32;
    }
    hash = (rotl64(acc1, 1) + rotl64(acc2, 7) + rotl64(acc3, 12) + rotl64(acc4, 18)) & 0xffffffffffffffffn;
    for (const acc of [acc1, acc2, acc3, acc4]) {
      hash = (hash ^ round(0n, acc)) & 0xffffffffffffffffn;
      hash = (hash * P1 + P4) & 0xffffffffffffffffn;
    }
  } else {
    hash = (seed + P5) & 0xffffffffffffffffn;
  }

  hash = (hash + BigInt(data.length)) & 0xffffffffffffffffn;
  while (offset + 8 <= data.length) {
    hash = (hash ^ round(0n, read64(offset))) & 0xffffffffffffffffn;
    hash = (rotl64(hash, 27) * P1 + P4) & 0xffffffffffffffffn;
    offset += 8;
  }
  if (offset + 4 <= data.length) {
    hash = (hash ^ (read32(offset) * P1)) & 0xffffffffffffffffn;
    hash = (rotl64(hash, 23) * P2 + P3) & 0xffffffffffffffffn;
    offset += 4;
  }
  while (offset < data.length) {
    hash = (hash ^ (BigInt(data[offset]!) * P5)) & 0xffffffffffffffffn;
    hash = (rotl64(hash, 11) * P1) & 0xffffffffffffffffn;
    offset += 1;
  }
  hash ^= hash >> 33n;
  hash = (hash * P2) & 0xffffffffffffffffn;
  hash ^= hash >> 29n;
  hash = (hash * P3) & 0xffffffffffffffffn;
  hash ^= hash >> 32n;

  const out = new Uint8Array(8);
  for (let i = 0; i < 8; i++) out[i] = Number((hash >> BigInt(8 * i)) & 0xffn);
  return out;
}

export function twox128(text: string): Uint8Array {
  const data = new TextEncoder().encode(text);
  const out = new Uint8Array(16);
  out.set(xxh64(data, 0n), 0);
  out.set(xxh64(data, 1n), 8);
  return out;
}

export function base58Decode(value: string): Uint8Array {
  let n = 0n;
  for (const char of value) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) throw new Error("Invalid base58");
    n = n * 58n + BigInt(index);
  }
  const bytes: number[] = [];
  while (n > 0n) {
    bytes.push(Number(n & 0xffn));
    n >>= 8n;
  }
  bytes.reverse();
  let pad = 0;
  for (const char of value) {
    if (char === "1") pad += 1;
    else break;
  }
  return Uint8Array.from([...Array(pad).fill(0), ...bytes]);
}

/** Decode an SS58 address to its 32-byte account id. */
export function decodeSs58(address: string): Uint8Array {
  const raw = base58Decode(address);
  if (raw.length < 35) throw new Error("SS58 address is too short");
  const prefixLen = raw[0]! < 64 ? 1 : 2;
  const account = raw.slice(prefixLen, raw.length - 2);
  if (account.length !== 32) throw new Error("SS58 account id must be 32 bytes");
  return account;
}

export function toHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function blake2b128(data: Uint8Array): Promise<Uint8Array> {
  // Web Crypto does not expose BLAKE2. A compact software hash is used instead.
  return blake2b(data, 16);
}

function blake2b(data: Uint8Array, outLen: number): Uint8Array {
  // BLAKE2b-128/256 as required by Substrate storage keys. Implementation follows RFC 7693.
  const IV = [
    0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn, 0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n,
    0x510e527fade682d1n, 0x9b05688c2b3e6c1fn, 0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n,
  ];
  const SIGMA = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
    [11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4],
    [7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8],
    [9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13],
    [2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9],
    [12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11],
    [13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10],
    [6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5],
    [10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0],
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
  ];
  const h = IV.map((value, index) => (index === 0 ? value ^ 0x01010000n ^ BigInt(outLen) : value));
  const block = new Uint8Array(128);
  block.set(data);
  const m: bigint[] = [];
  for (let i = 0; i < 16; i++) {
    let value = 0n;
    for (let b = 0; b < 8; b++) value |= BigInt(block[i * 8 + b]!) << BigInt(8 * b);
    m.push(value);
  }
  const v = [...h, ...IV];
  v[12] ^= BigInt(data.length);
  v[14] ^= 0xffffffffffffffffn;
  const G = (a: number, b: number, c: number, d: number, x: bigint, y: bigint) => {
    v[a] = (v[a]! + v[b]! + x) & 0xffffffffffffffffn;
    v[d] = rotl64(v[d]! ^ v[a]!, 32); // rotr 32
    v[c] = (v[c]! + v[d]!) & 0xffffffffffffffffn;
    v[b] = rotl64(v[b]! ^ v[c]!, 40); // rotr 24
    v[a] = (v[a]! + v[b]! + y) & 0xffffffffffffffffn;
    v[d] = rotl64(v[d]! ^ v[a]!, 48); // rotr 16
    v[c] = (v[c]! + v[d]!) & 0xffffffffffffffffn;
    v[b] = rotl64(v[b]! ^ v[c]!, 1); // rotr 63
  };
  for (let round = 0; round < 12; round++) {
    const s = SIGMA[round]!;
    G(0, 4, 8, 12, m[s[0]!]!, m[s[1]!]!);
    G(1, 5, 9, 13, m[s[2]!]!, m[s[3]!]!);
    G(2, 6, 10, 14, m[s[4]!]!, m[s[5]!]!);
    G(3, 7, 11, 15, m[s[6]!]!, m[s[7]!]!);
    G(0, 5, 10, 15, m[s[8]!]!, m[s[9]!]!);
    G(1, 6, 11, 12, m[s[10]!]!, m[s[11]!]!);
    G(2, 7, 8, 13, m[s[12]!]!, m[s[13]!]!);
    G(3, 4, 9, 14, m[s[14]!]!, m[s[15]!]!);
  }
  for (let i = 0; i < 8; i++) h[i] = h[i]! ^ v[i]! ^ v[i + 8]!;
  const out = new Uint8Array(outLen);
  for (let i = 0; i < outLen; i++) out[i] = Number((h[Math.floor(i / 8)]! >> BigInt(8 * (i % 8))) & 0xffn);
  return out;
}

export async function systemAccountKey(account: Uint8Array): Promise<string> {
  const prefix = new Uint8Array(32);
  prefix.set(twox128("System"), 0);
  prefix.set(twox128("Account"), 16);
  const hashed = blake2b(account, 16);
  const key = new Uint8Array(prefix.length + hashed.length + account.length);
  key.set(prefix, 0);
  key.set(hashed, prefix.length);
  key.set(account, prefix.length + hashed.length);
  return `0x${toHex(key)}`;
}

/** Free balance in rao from a System.Account storage value. Missing storage is zero. */
export function freeBalanceRao(storage: string | null): bigint {
  if (!storage || storage === "0x") return 0n;
  const hex = storage.startsWith("0x") ? storage.slice(2) : storage;
  if (hex.length < 64) return 0n;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  let free = 0n;
  for (let i = 0; i < 16; i++) free |= BigInt(bytes[16 + i] ?? 0) << BigInt(8 * i);
  return free;
}
