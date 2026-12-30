import client from './client';

export interface TeamMemberUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  lastConnectedAt: string | null;
}

export interface TeamMember {
  id: string;
  user: TeamMemberUser;
  role: string;
  isActive: boolean;
  joinedAt: string;
  allowedCompanies: { id: string; name: string; cif: number }[];
  companyAccessRestricted?: boolean;
  isCurrentUser: boolean;
  isSuperAdmin: boolean;
  permissions: string[];
  hasCustomPermissions: boolean;
}

export interface PermissionsReference {
  permissions: Record<string, string[]>;
  roleDefaults: Record<string, string[]>;
}

export interface TeamMeta {
  canManage: boolean;
  maxUsers: number;
  currentCount: number;
}

export interface Invitation {
  id: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
  expiresAt: string;
  invitedBy: {
    id: string;
    firstName: string;
    lastName: string;
  };
}

export const teamApi = {
  // Members
  listMembers: () =>
    client.get<{ data: TeamMember[]; meta: TeamMeta }>('/v1/members'),

  getPermissionsReference: () =>
    client.get<PermissionsReference>('/v1/members/permissions-reference'),

  updateMember: (id: string, data: { role?: string; isActive?: boolean; allowedCompanies?: string[]; permissions?: string[] | null }) =>
    client.patch<TeamMember>(`/v1/members/${id}`, data),

  removeMember: (id: string) =>
    client.delete(`/v1/members/${id}`),

  // Invitations
  listInvitations: () =>
    client.get<{ data: Invitation[] }>('/v1/invitations'),

  createInvitation: (data: { email: string; role: string; allowedCompanies?: string[] }) =>
    client.post<Invitation>('/v1/invitations', data),

  cancelInvitation: (id: string) =>
    client.delete(`/v1/invitations/${id}`),

  resendInvitation: (id: string) =>
    client.post<Invitation>(`/v1/invitations/${id}/resend`),
};
