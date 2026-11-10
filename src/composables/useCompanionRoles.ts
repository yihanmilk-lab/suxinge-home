import { ref } from 'vue';
import { initialCompanionRoles } from '@/data/mock';
import type { CompanionRole, CompanionRoleInput } from '@/types/role';
import { deleteServerRole, getServerRoles, putServerRole } from '@/api/persistence';
import { identityStorageKey, readIdentityStorage } from './identityScope';

const STORAGE_KEY = 'suxinge.companion-roles.v1';
const roles = ref<CompanionRole[]>([]);
const loadingRoles = ref(false);
const serverNotice = ref('');
let roleLoad: Promise<void> | undefined;
let roleRevision = 0;
let identityRevision = 0;

export function resetCompanionRoleIdentity() {
  identityRevision += 1;
  roleRevision += 1;
  roles.value = identityStorageKey(STORAGE_KEY) ? loadRoles() : [];
  loadingRoles.value = false;
  serverNotice.value = '';
  roleLoad = undefined;
}

function isRole(value: unknown): value is CompanionRole {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CompanionRole>;
  return typeof item.id === 'string' && typeof item.name === 'string' &&
    typeof item.description === 'string' && typeof item.image === 'string' &&
    Array.isArray(item.traits) && typeof item.speakingStyle === 'string' &&
    typeof item.responseStyle === 'string' && typeof item.salutation === 'string';
}

function loadRoles(): CompanionRole[] {
  try {
    const stored = readIdentityStorage(STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.every(isRole)) return parsed;
    }
  } catch { /* Fall back to local mock data. */ }
  return initialCompanionRoles.map(role => ({ ...role, traits: [...role.traits] }));
}

function persist() {
  const key = identityStorageKey(STORAGE_KEY);
  if (!key) return;
  try { localStorage.setItem(key, JSON.stringify(roles.value)); }
  catch { /* The page remains usable when storage is unavailable. */ }
}

function hasLocalChanges(role: CompanionRole) {
  const seed = initialCompanionRoles.find(item => item.id === role.id);
  if (!seed) return true;
  return role.name !== seed.name || role.description !== seed.description ||
    role.speakingStyle !== seed.speakingStyle || role.responseStyle !== seed.responseStyle ||
    role.salutation !== seed.salutation || role.image !== seed.image ||
    JSON.stringify(role.traits) !== JSON.stringify(seed.traits);
}

export function useCompanionRoles() {
  async function refreshRoles() {
    if (roleLoad) return roleLoad;
    loadingRoles.value = true;
    const revision = roleRevision;
    const identity = identityRevision;
    roleLoad = (async () => {
      try {
        const result = await getServerRoles();
        if (revision !== roleRevision) return;
        const previousRoles = roles.value;
        const merged = previousRoles.filter(role => !role.savedRemotely);
        for (const remote of result.roles) {
          const index = merged.findIndex(role => role.id === remote.id);
          const local = previousRoles.find(role => role.id === remote.id);
          // Existing local drafts remain on this device until the user explicitly saves them.
          if (local && !local.savedRemotely && hasLocalChanges(local)) continue;
          const role: CompanionRole = {
            id: remote.id, name: remote.name,
            description: remote.description || remote.tagline || '愿意听你慢慢说',
            image: remote.image || remote.avatar || local?.image || '/reference-studio/role-new.webp',
            traits: remote.traits || ['温柔陪伴'],
            speakingStyle: remote.speakingStyle || '温柔、慢一点',
            responseStyle: remote.responseStyle || '先理解，再建议',
            salutation: remote.salutation || '亲爱的',
            custom: remote.custom, savedRemotely: true, hasRemoteCopy: true
          };
          if (index >= 0) merged[index] = role;
          else merged.push(role);
        }
        roles.value = merged;
        persist();
        serverNotice.value = '';
      } catch (error) {
        if (identity !== identityRevision) return;
        serverNotice.value = error instanceof Error ? error.message : '服务端角色暂未连接，仍可使用本机角色。';
      } finally {
        if (identity === identityRevision) {
          loadingRoles.value = false;
          roleLoad = undefined;
        }
      }
    })();
    return roleLoad;
  }

  async function saveRole(input: CompanionRoleInput): Promise<CompanionRole> {
    const identity = identityRevision;
    roleRevision += 1;
    const existing = input.id ? roles.value.find(role => role.id === input.id) : undefined;
    const role: CompanionRole = {
      ...input,
      id: existing?.id || input.id || `role-${crypto.randomUUID()}`,
      image: existing?.image || '/reference-studio/role-new.webp',
      custom: existing?.custom ?? !existing,
      savedRemotely: false,
      hasRemoteCopy: existing?.savedRemotely || existing?.hasRemoteCopy || false
    };
    const index = roles.value.findIndex(item => item.id === role.id);
    if (index >= 0) roles.value[index] = role;
    else roles.value.push(role);
    persist();
    try {
      const result = await putServerRole(role);
      if (identity !== identityRevision) throw new Error('账号身份已变化，请重新操作。');
      const saved = { ...role, custom: result.role.custom ?? role.custom, savedRemotely: true, hasRemoteCopy: true };
      const currentIndex = roles.value.findIndex(item => item.id === role.id);
      if (currentIndex >= 0) roles.value[currentIndex] = saved;
      persist();
      serverNotice.value = '';
      return saved;
    } catch (error) {
      if (identity !== identityRevision) throw new Error('账号身份已变化，请重新操作。', { cause: error });
      throw new Error(`已保存在本机，服务端尚未保存。${error instanceof Error ? error.message : '请稍后重试。'}`, { cause: error });
    }
  }

  async function removeRole(id: string) {
    const identity = identityRevision;
    const role = roles.value.find(item => item.id === id);
    if (!role || !role.custom) return;
    if (role.savedRemotely || role.hasRemoteCopy) await deleteServerRole(id);
    if (identity !== identityRevision) return;
    roleRevision += 1;
    roles.value = roles.value.filter(item => item.id !== id);
    persist();
  }

  function forgetServerRoles() {
    roleRevision += 1;
    roles.value = roles.value.filter(role => !role.savedRemotely);
    for (const builtin of initialCompanionRoles) {
      if (!roles.value.some(role => role.id === builtin.id)) roles.value.push({ ...builtin, traits: [...builtin.traits] });
    }
    persist();
    serverNotice.value = '';
  }

  function getRole(id: string) {
    return roles.value.find(role => role.id === id);
  }

  return { roles, saveRole, removeRole, refreshRoles, forgetServerRoles, getRole, loadingRoles, serverNotice };
}
