import nacl from 'tweetnacl';
import { createHash, randomBytes, randomUUID } from 'crypto';
import {
  agentStatus,
  base64ToBytes,
  bytesToBase64,
  certificateCommonName,
  confirmKey,
  fingerprint,
  isValidPin,
  keyTrust,
  sealPin,
  sha256OfFile,
  signBlocker,
  utf8Bytes,
} from '../remoteSigning';
import type { RemoteSigningAgent } from '../../api/remoteSigning';

// jest.mock calls are hoisted above the imports by babel-jest.

jest.mock('expo-crypto', () => {
  const nodeCrypto = jest.requireActual<typeof import('crypto')>('crypto');
  return {
    getRandomBytes: (n: number) => new Uint8Array(nodeCrypto.randomBytes(n)),
    randomUUID: () => nodeCrypto.randomUUID(),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    digest: async (_algorithm: string, data: Uint8Array) => {
      const out = nodeCrypto.createHash('sha256').update(Buffer.from(data)).digest();
      return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
    },
  };
});

const mockFiles: Record<string, string> = {};
jest.mock('expo-file-system/legacy', () => ({
  EncodingType: { Base64: 'base64' },
  readAsStringAsync: async (uri: string) => mockFiles[uri],
}));

// Same steps as open() in the agent (agent/src/remote/sealed.ts), so a change on either side shows here.
function openLikeAgent(sealed: string, secretKey: Uint8Array) {
  const raw = Buffer.from(sealed, 'base64');
  const head = nacl.box.publicKeyLength + nacl.box.nonceLength;
  const plain = nacl.box.open(raw.subarray(head), raw.subarray(nacl.box.publicKeyLength, head), raw.subarray(0, nacl.box.publicKeyLength), secretKey);
  if (!plain) throw new Error('not for this key');
  const payload = JSON.parse(Buffer.from(plain).toString('utf-8'));
  if (payload?.v !== 1 || typeof payload.requestId !== 'string' || typeof payload.pin !== 'string'
    || !Array.isArray(payload.hashes) || !payload.hashes.every((h: unknown) => typeof h === 'string' && /^[a-f0-9]{64}$/.test(h))
    || typeof payload.exp !== 'number' || typeof payload.certificateId !== 'string' || typeof payload.visible !== 'boolean'
    || (payload.placement !== null && (typeof payload.placement !== 'object' || Array.isArray(payload.placement)))) {
    throw new Error('envelope content malformed');
  }
  if (!/^[\x21-\x7e]{4,64}$/.test(payload.pin)) throw new Error('PIN has characters or a length no token accepts');
  return payload;
}

function envelope(overrides: Record<string, unknown> = {}) {
  return {
    v: 1 as const,
    requestId: randomUUID(),
    pin: '123456',
    hashes: ['a'.repeat(64)],
    exp: 1_900_000_000,
    certificateId: 'pkcs11:token-exemplu:01',
    visible: true,
    placement: null,
    ...overrides,
  };
}

function agent(overrides: Partial<RemoteSigningAgent> = {}): RemoteSigningAgent {
  return {
    id: 'a1', name: 'Laptop birou', platform: 'darwin', version: '1.11.0', publicKey: '',
    online: true, locked: false, tokenPresent: true,
    certificates: [{ id: 'c1', subject: 'Ion Popescu (Exemplu SRL)', issuer: 'CA Test', notAfter: '2099-01-01', kind: 'token' }],
    lastSeenAt: null, createdAt: '2026-01-01T00:00:00+00:00',
    ...overrides,
  };
}

describe('remote signing helpers', () => {
  it('base64 round-trips every length, like Buffer does', () => {
    for (let n = 0; n < 70; n++) {
      const bytes = new Uint8Array(randomBytes(n));
      const encoded = bytesToBase64(bytes);
      expect(encoded).toBe(Buffer.from(bytes).toString('base64'));
      expect(Buffer.from(base64ToBytes(encoded)).equals(Buffer.from(bytes))).toBe(true);
    }
  });

  it('encodes UTF-8 like Buffer', () => {
    const text = 'PIN ăîșțâ € 𝄞';
    expect(Buffer.from(utf8Bytes(text)).equals(Buffer.from(text, 'utf-8'))).toBe(true);
  });

  it('seals a payload the agent can open with its secret key', () => {
    const recipient = nacl.box.keyPair();
    const payload = envelope();
    const sealed = sealPin(payload, Buffer.from(recipient.publicKey).toString('base64'));
    expect(openLikeAgent(sealed, recipient.secretKey)).toEqual(payload);
    // Long enough for the backend's own check (key + nonce + tag + message).
    expect(Buffer.from(sealed, 'base64').length).toBeGreaterThanOrEqual(80);
    // Another key cannot open it.
    expect(() => openLikeAgent(sealed, nacl.box.keyPair().secretKey)).toThrow();
  });

  it('refuses a public key of the wrong length', () => {
    expect(() => sealPin(envelope(), 'AAAA')).toThrow();
  });

  it('carries certificate, visibility and placement under the seal', () => {
    const recipient = nacl.box.keyPair();
    const key = Buffer.from(recipient.publicKey).toString('base64');
    const hidden = envelope({ visible: false });
    expect(openLikeAgent(sealPin(hidden, key), recipient.secretKey)).toEqual(hidden);
    const placed = envelope({ placement: { page: -1, x: 0.6, y: 0.8, width: 0.3, height: 0.1 } });
    expect(openLikeAgent(sealPin(placed, key), recipient.secretKey)).toEqual(placed);
  });

  it('accepts only the PIN format the agent accepts, and never seals another', () => {
    for (const pin of ['1234', 'Ab#9xY!z', '~'.repeat(64)]) expect(isValidPin(pin)).toBe(true);
    for (const pin of ['', '123', '12 34', 'parolă1', '1'.repeat(65), '1234\n', '\t1234']) expect(isValidPin(pin)).toBe(false);
    const key = Buffer.from(nacl.box.keyPair().publicKey).toString('base64');
    expect(() => sealPin(envelope({ pin: '12 34' }), key)).toThrow();
  });

  it('prints the key fingerprint the way the computer does', async () => {
    const raw = randomBytes(32);
    const hex = createHash('sha256').update(raw).digest('hex').slice(0, 16).toUpperCase();
    const expected = `${hex.slice(0, 4)} ${hex.slice(4, 8)} ${hex.slice(8, 12)} ${hex.slice(12, 16)}`;
    const code = await fingerprint(raw.toString('base64'));
    expect(code).toBe(expected);
    expect(code).toMatch(/^[0-9A-F]{4}( [0-9A-F]{4}){3}$/);
  });

  it('remembers confirmed keys and notices a changed one', async () => {
    const first = Buffer.from(randomBytes(32)).toString('base64');
    const second = Buffer.from(randomBytes(32)).toString('base64');
    await expect(keyTrust('agent-1', first)).resolves.toBe('new');
    await confirmKey('agent-1', first);
    await expect(keyTrust('agent-1', first)).resolves.toBe('confirmed');
    await expect(keyTrust('agent-1', second)).resolves.toBe('changed');
    await expect(keyTrust('agent-2', first)).resolves.toBe('new');
  });

  it('treats an unreadable store as not confirmed', async () => {
    const SecureStore = jest.requireMock<{ getItemAsync: jest.Mock }>('expo-secure-store');
    SecureStore.getItemAsync.mockRejectedValueOnce(new Error('keystore locked'));
    await expect(keyTrust('agent-1', 'x')).resolves.toBe('new');
  });

  it('hashes the exact bytes of the file', async () => {
    const content = Buffer.from('%PDF-1.7 exemplu');
    mockFiles['file:///cache/a.pdf'] = content.toString('base64');
    await expect(sha256OfFile('file:///cache/a.pdf')).resolves.toBe(createHash('sha256').update(content).digest('hex'));
  });

  it('reads the common name of a certificate subject', () => {
    expect(certificateCommonName('CN=Ion Popescu, O=Exemplu SRL, C=RO')).toBe('Ion Popescu');
    expect(certificateCommonName('Ion Popescu (Exemplu SRL)')).toBe('Ion Popescu (Exemplu SRL)');
  });

  it('says why signing is not possible', () => {
    expect(signBlocker([])).toBe('noAgent');
    expect(signBlocker([agent()])).toBeNull();
    expect(signBlocker([agent({ online: false }), agent({ id: 'a2', tokenPresent: false })])).toBe('noToken');
    expect(agentStatus(agent({ locked: true, online: false }))).toBe('locked');
    expect(agentStatus(agent({ certificates: [{ id: 'c', subject: 'x', issuer: 'y', notAfter: '2000-01-01', kind: 'token' }] }))).toBe('noCertificate');
  });
});
