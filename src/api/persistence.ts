import type { CompanionRole } from '@/types/role';
import { withIdentityRequest } from './identityRequests';
import { apiUrl } from './base';

export interface DevicePreferences {
  id: string;
  authenticated?: boolean;
  username?: string | null;
  saveHistory: boolean;
  retentionDays: number;
  expiresAt?: string | null;
}

export interface ConversationSummary {
  id: string;
  roleId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export interface StoredMessage {
  id: string;
  from: 'me' | 'rabbit';
  text: string;
  createdAt: string;
}

export async function persistenceRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  return withIdentityRequest(async signal => {
  const response = await fetch(apiUrl(path), {
    ...options,
    signal,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...options.headers }
  });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const detail = typeof data.message === 'string' ? data.message : typeof data.error === 'string' ? data.error : '';
    throw new Error(response.status === 503 ? '记录服务暂未连接，仍可继续对话。' : detail || '记录操作失败，请稍后重试。');
  }
  return data as T;
  });
}

export const getDevicePreferences = () => persistenceRequest<DevicePreferences>('/api/me');
export const updateDevicePreferences = (saveHistory: boolean, retentionDays: number) =>
  persistenceRequest<DevicePreferences>('/api/me/preferences', {
    method: 'PATCH', body: JSON.stringify({ saveHistory, retentionDays })
  });
export const clearDeviceData = () => persistenceRequest<{ ok: true }>('/api/me/data', { method: 'DELETE' });
export const getConversations = (before?: string) =>
  persistenceRequest<{ conversations: ConversationSummary[]; hasMore: boolean }>(
    `/api/conversations?limit=50${before ? `&before=${encodeURIComponent(before)}` : ''}`
  );
export const getConversationMessages = (id: string, before?: string) =>
  persistenceRequest<{ messages: StoredMessage[]; hasMore: boolean }>(
    `/api/conversations/${encodeURIComponent(id)}/messages?limit=50${before ? `&before=${encodeURIComponent(before)}` : ''}`
  );
export const deleteConversation = (id: string) =>
  persistenceRequest<{ ok: true }>(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' });

export interface ServerRole extends Partial<CompanionRole> {
  id: string;
  name: string;
  tagline?: string;
  avatar?: string;
}

export const getServerRoles = () => persistenceRequest<{ roles: ServerRole[] }>('/api/roles');
export const putServerRole = (role: CompanionRole) =>
  persistenceRequest<{ role: ServerRole }>(`/api/roles/${encodeURIComponent(role.id)}`, {
    method: 'PUT',
    body: JSON.stringify({
      name: role.name, description: role.description, traits: role.traits,
      speakingStyle: role.speakingStyle, responseStyle: role.responseStyle,
      salutation: role.salutation, image: role.image
    })
  });
export const deleteServerRole = (id: string) =>
  persistenceRequest<{ ok: true }>(`/api/roles/${encodeURIComponent(id)}`, { method: 'DELETE' });
