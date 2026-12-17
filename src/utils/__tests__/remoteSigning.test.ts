import nacl from 'tweetnacl';
import { createHash, randomBytes, randomUUID } from 'crypto';
import {
  agentStatus,
  base64ToBytes,
  bytesToBase64,
  certificateCommonName,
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
  return JSON.parse(Buffer.from(plain).toString('utf-8'));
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
    const payload = { v: 1 as const, requestId: randomUUID(), pin: '123456', hashes: ['a'.repeat(64)], exp: 1_900_000_000 };
    const sealed = sealPin(payload, Buffer.from(recipient.publicKey).toString('base64'));
    expect(openLikeAgent(sealed, recipient.secretKey)).toEqual(payload);
    // Long enough for the backend's own check (key + nonce + tag + message).
    expect(Buffer.from(sealed, 'base64').length).toBeGreaterThanOrEqual(80);
    // Another key cannot open it.
    expect(() => openLikeAgent(sealed, nacl.box.keyPair().secretKey)).toThrow();
  });

  it('refuses a public key of the wrong length', () => {
    expect(() => sealPin({ v: 1, requestId: 'x', pin: '1', hashes: [], exp: 0 }, 'AAAA')).toThrow();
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
