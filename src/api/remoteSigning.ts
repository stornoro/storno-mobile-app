import client from './client';

export type RemoteSigningPlatform = 'darwin' | 'win32' | 'linux';

export interface RemoteSigningCertificate {
  id: string;
  subject: string;
  issuer: string;
  notAfter: string | null;
  kind: string;
}

export interface RemoteSigningAgent {
  id: string;
  name: string;
  platform: RemoteSigningPlatform | string;
  version: string | null;
  /** Curve25519 public key, base64. The PIN is sealed to it. */
  publicKey: string;
  online: boolean;
  locked: boolean;
  tokenPresent: boolean;
  certificates: RemoteSigningCertificate[];
  lastSeenAt: string | null;
  createdAt: string;
}

export interface RemoteSigningAgentsResponse {
  /** False on the free plan: the screen explains it and offers no signing. */
  available: boolean;
  ttlSeconds: number;
  maxDocuments: number;
  maxFileBytes: number;
  /** All files of one request together. */
  maxTotalBytes: number;
  data: RemoteSigningAgent[];
}

export type SignRequestState = 'pending' | 'claimed' | 'signed' | 'failed' | 'expired' | 'cancelled';

export type SignRequestFailure =
  | 'wrong-pin'
  | 'locked'
  | 'expired'
  | 'envelope'
  | 'mismatch'
  | 'certificate-missing'
  | 'certificate-unsupported'
  | 'download'
  | 'too-large'
  | 'signing'
  | 'upload'
  | 'agent-silent';

export interface SignRequestDocument {
  id: string;
  name: string;
  sha256: string;
  size: number;
  outcome: 'signed' | 'failed' | 'skipped' | null;
  message: string | null;
  signed: boolean;
  signedName: string | null;
  signedSha256: string | null;
  signedSize: number | null;
}

export interface SignRequest {
  id: string;
  agentId: string;
  state: SignRequestState;
  failure: SignRequestFailure | string | null;
  /** Romanian sentence from the agent, when it sent one. */
  message: string | null;
  certificateId: string;
  createdAt: string;
  expiresAt: string;
  claimedAt: string | null;
  finishedAt: string | null;
  documents: SignRequestDocument[];
}

/** Error codes of POST /requests. The body is always `{ error, code }`. */
export type CreateSignRequestErrorCode =
  | 'PLAN_LIMIT'
  | 'AGENT_LOCKED'
  | 'AGENT_OFFLINE'
  | 'CERTIFICATE_UNAVAILABLE'
  | 'DUPLICATE_REQUEST'
  | 'FILE_TOO_LARGE'
  | 'TOTAL_TOO_LARGE'
  | 'FILE_TYPE'
  | 'DOCUMENT_COUNT'
  | 'INVALID_SEALED'
  | 'INVALID_ID'
  | 'INVALID_PLACEMENT'
  | 'TOO_MANY_REQUESTS'
  | 'UPLOAD_FAILED';

/** Fractions of the page, origin top left; page is 1-based or -1 for the last page. */
export interface SignPlacement {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SignRequestFile {
  uri: string;
  name: string;
}

export interface CreateSignRequestInput {
  id: string;
  agentId: string;
  certificateId: string;
  sealed: string;
  visible: boolean;
  /** Must be the same value that was sealed with the PIN. */
  placement: SignPlacement | null;
  files: SignRequestFile[];
}

export const OPEN_STATES: SignRequestState[] = ['pending', 'claimed'];

export function isOpenState(state: SignRequestState | undefined): boolean {
  return !!state && OPEN_STATES.includes(state);
}

/** Path of a signed document, relative to the API base. Used with FileSystem.downloadAsync. */
export function signedDocumentPath(requestId: string, documentId: string): string {
  return `/v1/remote-signing/requests/${requestId}/documents/${documentId}/download`;
}

export const remoteSigningApi = {
  agents: () => client.get<RemoteSigningAgentsResponse>('/v1/remote-signing/agents'),
  requests: () => client.get<{ data: SignRequest[] }>('/v1/remote-signing/requests'),
  get: (id: string) => client.get<SignRequest>(`/v1/remote-signing/requests/${id}`),
  cancel: (id: string) => client.post<SignRequest>(`/v1/remote-signing/requests/${id}/cancel`, {}),
  create: (input: CreateSignRequestInput) => {
    const form = new FormData();
    form.append('id', input.id);
    form.append('agentId', input.agentId);
    form.append('certificateId', input.certificateId);
    form.append('sealed', input.sealed);
    form.append('visible', input.visible ? '1' : '0');
    // Left out when null: with visible=1 the computer then uses the position saved in the agent.
    if (input.placement) form.append('placement', JSON.stringify(input.placement));
    for (const file of input.files) {
      // The order here must match the order of the hashes sealed with the PIN.
      form.append('files[]', { uri: file.uri, name: file.name, type: 'application/pdf' } as any);
      // React Native percent-encodes the name in the multipart header, so it also goes here.
      form.append('names[]', file.name);
    }
    // Goes through the shared client so the Authorization, X-Organization and X-Company
    // headers and the token refresh apply as everywhere else.
    return client.post<SignRequest>('/v1/remote-signing/requests', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};
