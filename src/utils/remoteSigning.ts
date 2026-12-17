import nacl from 'tweetnacl';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import type { RemoteSigningAgent, RemoteSigningCertificate, SignRequestState } from '../api/remoteSigning';
import type { StatusTone } from '../components/ui/StatusPill';
import { timeAgo } from './date';

// tweetnacl looks for window.crypto or Node's crypto module and finds neither in React Native,
// so without this every randomBytes call (key pair, nonce) throws. expo-crypto reads the
// platform CSPRNG; it hands out at most 1024 bytes per call, hence the chunks.
let prngReady = false;
function ensurePrng(): void {
  if (prngReady) return;
  nacl.setPRNG((target: Uint8Array, length: number) => {
    for (let offset = 0; offset < length; offset += 1024) {
      const chunk = Crypto.getRandomBytes(Math.min(1024, length - offset));
      target.set(chunk, offset);
    }
  });
  prngReady = true;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP: Record<string, number> = Object.fromEntries(B64.split('').map((c, i) => [c, i]));

// Own base64 and UTF-8 code, so the bytes that get hashed and sealed do not depend on which
// atob, btoa or TextEncoder the JS engine of a given app build happens to ship.
export function base64ToBytes(input: string): Uint8Array<ArrayBuffer> {
  const clean = input.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let index = 0;
  for (let i = 0; i < clean.length; i++) {
    buffer = (buffer << 6) | B64_LOOKUP[clean[i]];
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[index++] = (buffer >> bits) & 0xff;
    }
  }
  return index === out.length ? out : out.subarray(0, index);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
  }
  const rest = bytes.length - i;
  if (rest === 1) {
    const n = bytes[i] << 16;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + '==';
  } else if (rest === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + '=';
  }
  return out;
}

export function utf8Bytes(text: string): Uint8Array {
  const out: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0)!;
    if (code < 0x80) out.push(code);
    else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 63));
    else if (code < 0x10000) out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    else out.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 63), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
  }
  return Uint8Array.from(out);
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}

export interface SealedPinPayload {
  v: 1;
  /** The same UUID sent as `id`: the agent refuses a PIN typed for another request. */
  requestId: string;
  pin: string;
  /** Lowercase hex SHA-256 of each uploaded file, in the order of `files[]`. */
  hashes: string[];
  /** Unix seconds after which the agent ignores the envelope. */
  exp: number;
}

/**
 * Seals the payload to the agent's Curve25519 key with NaCl box and a one-time sender key.
 * The server relays the result and can neither read the PIN nor change the hashes.
 * Wire format, base64: sender public key (32) | nonce (24) | box.
 */
export function sealPin(payload: SealedPinPayload, publicKeyBase64: string): string {
  ensurePrng();
  const recipient = base64ToBytes(publicKeyBase64);
  if (recipient.length !== nacl.box.publicKeyLength) {
    throw new Error('remote-signing: agent public key has the wrong length');
  }
  const sender = nacl.box.keyPair();
  const nonce = nacl.randomBytes(nacl.box.nonceLength);
  const box = nacl.box(utf8Bytes(JSON.stringify(payload)), nonce, recipient, sender.secretKey);
  const out = new Uint8Array(sender.publicKey.length + nonce.length + box.length);
  out.set(sender.publicKey, 0);
  out.set(nonce, sender.publicKey.length);
  out.set(box, sender.publicKey.length + nonce.length);
  // The one-time secret key has done its job; do not leave it around in memory.
  sender.secretKey.fill(0);
  return bytesToBase64(out);
}

/** SHA-256 of the exact bytes at `uri`, the same file that the upload sends. Lowercase hex. */
export async function sha256OfFile(uri: string): Promise<string> {
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  const bytes = base64ToBytes(base64);
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
  return bytesToHex(new Uint8Array(digest));
}

/** UUID v4 sent as the request `id` and sealed with the PIN. */
export function newRequestId(): string {
  return Crypto.randomUUID();
}

/** The person's name from a certificate subject: the CN of a DN, or the agent's own "CN (O)" label. */
export function certificateCommonName(subject: string): string {
  const match = /(?:^|[,/\n]\s*)CN=([^,/\n]+)/.exec(subject);
  return (match ? match[1] : subject).trim();
}

export type AgentStatus = 'locked' | 'offline' | 'noToken' | 'noCertificate' | 'ready';

export function agentStatus(agent: RemoteSigningAgent): AgentStatus {
  if (agent.locked) return 'locked';
  if (!agent.online) return 'offline';
  if (!agent.tokenPresent) return 'noToken';
  if (usableCertificates(agent).length === 0) return 'noCertificate';
  return 'ready';
}

/** Certificates still valid today. An expired one would only fail on the computer. */
export function usableCertificates(agent: RemoteSigningAgent, now = Date.now()): RemoteSigningCertificate[] {
  return (agent.certificates ?? []).filter((c) => {
    if (!c.notAfter) return true;
    const end = Date.parse(c.notAfter);
    // A date the phone cannot read is left for the computer to judge.
    return Number.isNaN(end) || end > now;
  });
}

export function canSignWith(agent: RemoteSigningAgent): boolean {
  return agentStatus(agent) === 'ready';
}

/** One line that says what the computer can do right now. */
export function agentStatusLine(agent: RemoteSigningAgent, t: (key: string, options?: Record<string, unknown>) => string): string {
  const status = agentStatus(agent);
  if (status !== 'offline') return t(`remoteSigning.status.${status}`);
  return agent.lastSeenAt
    ? t('remoteSigning.status.offline', { time: timeAgo(agent.lastSeenAt).toLowerCase() })
    : t('remoteSigning.status.offlineNever');
}

export function agentStatusTone(status: AgentStatus): StatusTone {
  switch (status) {
    case 'ready': return 'success';
    case 'locked': return 'error';
    case 'offline': return 'neutral';
    default: return 'warning';
  }
}

/**
 * Why the sign button is off, from the best computer on the list: one that only lacks the
 * token says more than another that is switched off.
 */
export function signBlocker(agents: RemoteSigningAgent[]): 'noAgent' | Exclude<AgentStatus, 'ready'> | null {
  if (agents.length === 0) return 'noAgent';
  const statuses = agents.map(agentStatus);
  if (statuses.includes('ready')) return null;
  for (const s of ['noCertificate', 'noToken', 'locked', 'offline'] as const) {
    if (statuses.includes(s)) return s;
  }
  return 'offline';
}

export function requestStateTone(state: SignRequestState): StatusTone {
  switch (state) {
    case 'signed': return 'success';
    case 'failed': return 'error';
    case 'expired': return 'warning';
    case 'cancelled': return 'neutral';
    default: return 'info';
  }
}

/** i18n key under remoteSigning.failure for a `failure` value of a failed request. */
export function failureKey(failure: string | null): string {
  switch (failure) {
    case 'wrong-pin': return 'wrongPin';
    case 'locked': return 'locked';
    case 'expired': return 'expired';
    case 'envelope': return 'envelope';
    case 'mismatch': return 'mismatch';
    case 'certificate-missing': return 'certificateMissing';
    case 'certificate-unsupported': return 'certificateUnsupported';
    case 'download': return 'download';
    case 'too-large': return 'tooLarge';
    case 'signing': return 'signing';
    case 'upload': return 'upload';
    case 'agent-silent': return 'agentSilent';
    default: return 'unknown';
  }
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
