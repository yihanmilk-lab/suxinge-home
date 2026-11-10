import { ref } from 'vue';
import { resumeIdentityRequests, suspendIdentityRequests } from '@/api/identityRequests';
import { apiUrl } from '@/api/base';
import { setIdentityStorageScope } from './identityScope';
import { resetCompanionRoleIdentity } from './useCompanionRoles';
import { resetConversationIdentity } from './useConversationHistory';
import { resetCreationIdentity } from './useCreations';

export interface AccountProfile {
  id: string;
  authenticated: boolean;
  username: string | null;
  saveHistory: boolean;
  retentionDays: number;
  expiresAt: string | null;
}

const profile = ref<AccountProfile | null>(null);
const identityReady = ref(false);
const identityRevision = ref(0);
const accountAvailable = ref(false);
const accountBusy = ref(false);
const accountError = ref('');
let requestRevision = 0;
let initialized = false;
let channel: BroadcastChannel | undefined;
let externalRefresh: ReturnType<typeof setTimeout> | undefined;
const eventKey = 'suxinge.account-change.v1';

function resetIdentity() {
  identityReady.value = false;
  identityRevision.value += 1;
  profile.value = null;
  suspendIdentityRequests();
  setIdentityStorageScope(null);
  resetCompanionRoleIdentity();
  resetConversationIdentity();
  resetCreationIdentity();
}

function acceptIdentity(value: AccountProfile | null) {
  profile.value = value;
  accountAvailable.value = value !== null;
  setIdentityStorageScope(value?.id || 'offline', value !== null && !value.authenticated);
  resetCompanionRoleIdentity();
  resetConversationIdentity();
  resetCreationIdentity();
  resumeIdentityRequests();
  identityReady.value = true;
}

async function authRequest(path: string, body?: unknown): Promise<AccountProfile> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
  const response = await fetch(apiUrl(`/api/auth/${path}`), {
    signal: controller.signal,
    method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    if (response.status === 503) throw new Error('账号服务暂不可用，请确认后端和数据库已启动。仍可继续临时对话。');
    throw new Error(typeof data.error === 'string' ? data.error : typeof data.message === 'string' ? data.message : '账号操作失败，请稍后重试。');
  }
  if (path !== 'logout' && (typeof data.id !== 'string' || typeof data.authenticated !== 'boolean' ||
    typeof data.saveHistory !== 'boolean' || typeof data.retentionDays !== 'number')) {
    throw new Error('账号服务返回了无效状态，请确认后端已更新。');
  }
  return data as unknown as AccountProfile;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('账号服务连接超时，仍可继续临时对话。请稍后重试。', { cause: error });
    throw error;
  } finally { clearTimeout(timeout); }
}

function notifyTabs(phase: 'changing' | 'changed') {
  const event = { phase, nonce: crypto.randomUUID() };
  channel?.postMessage(event);
  try { localStorage.setItem(eventKey, JSON.stringify(event)); } catch { /* BroadcastChannel still works without storage. */ }
}

async function refreshIdentity() {
  const revision = ++requestRevision;
  resetIdentity();
  try {
    const value = await authRequest('me');
    if (revision !== requestRevision) return;
    accountError.value = '';
    acceptIdentity(value);
  } catch (error) {
    if (revision !== requestRevision) return;
    accountError.value = error instanceof Error ? error.message : '账号服务暂不可用。';
    acceptIdentity(null);
  }
}

async function checkIdentity() {
  if (!identityReady.value || accountBusy.value) return;
  const revision = requestRevision;
  try {
    const current = await authRequest('me');
    if (revision !== requestRevision || accountBusy.value) return;
    if (current.id !== profile.value?.id || current.authenticated !== profile.value?.authenticated) {
      requestRevision += 1;
      resetIdentity();
      acceptIdentity(current);
    } else {
      profile.value = current;
    }
  } catch { /* A transient outage must not erase the currently displayed session. */ }
}

function receivedAccountChange(event: unknown) {
  if (!event || typeof event !== 'object' || !('phase' in event)) return;
  if (externalRefresh) clearTimeout(externalRefresh);
  if (event.phase === 'changing') {
    requestRevision += 1;
    resetIdentity();
    // Recover if the other tab closes before it sends the completion event.
    externalRefresh = setTimeout(() => { void refreshIdentity(); }, 12000);
  } else if (event.phase === 'changed') {
    // Coalesce the BroadcastChannel and storage notifications.
    externalRefresh = setTimeout(() => { void refreshIdentity(); }, 50);
  }
}

function initializeAccount() {
  if (initialized) return;
  initialized = true;
  if ('BroadcastChannel' in window) {
    try {
      channel = new BroadcastChannel('suxinge.account');
      channel.onmessage = event => receivedAccountChange(event.data);
    } catch { /* The storage event remains available if channels are restricted. */ }
  }
  window.addEventListener('storage', event => {
    if (event.key !== eventKey || !event.newValue) return;
    try { receivedAccountChange(JSON.parse(event.newValue)); } catch { /* Ignore unrelated invalid storage. */ }
  });
  window.addEventListener('pageshow', event => { if (event.persisted) void refreshIdentity(); });
  window.addEventListener('focus', () => { void checkIdentity(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void checkIdentity(); });
  void refreshIdentity();
}

async function changeAccount(action: 'login' | 'register' | 'logout', credentials?: { username: string; password: string }) {
  if (accountBusy.value) return;
  accountBusy.value = true;
  accountError.value = '';
  const revision = ++requestRevision;
  resetIdentity();
  notifyTabs('changing');
  try {
    const value = await authRequest(action, credentials || {});
    const next = action === 'logout' ? await authRequest('me') : value;
    if (revision !== requestRevision) throw new Error('另一个标签页已切换身份，请在身份确认后重试。');
    acceptIdentity(next);
  } catch (error) {
    const failure = error instanceof Error ? error.message : '账号操作失败，请重试。';
    if (revision === requestRevision) {
      // The cookie may already have rotated even if the response was interrupted.
      try {
        const restored = await authRequest('me');
        if (revision === requestRevision) acceptIdentity(restored);
      } catch { if (revision === requestRevision) acceptIdentity(null); }
      if (revision === requestRevision) accountError.value = failure;
    }
    throw new Error(failure, { cause: error });
  } finally {
    accountBusy.value = false;
    notifyTabs('changed');
  }
}

export function useAccount() {
  return { profile, identityReady, identityRevision, accountAvailable, accountBusy, accountError,
    initializeAccount, refreshIdentity, changeAccount };
}
