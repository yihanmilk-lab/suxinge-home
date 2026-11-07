import { ref } from 'vue';
import { getDevicePreferences, updateDevicePreferences, type DevicePreferences } from '@/api/persistence';

const preferences = ref<DevicePreferences | null>(null);
const checkingPreferences = ref(false);
const persistenceNotice = ref('');
let preferenceRequest: Promise<void> | undefined;
let preferenceRevision = 0;

export function resetConversationIdentity() {
  preferenceRevision += 1;
  preferences.value = null;
  checkingPreferences.value = false;
  persistenceNotice.value = '';
  preferenceRequest = undefined;
}

export function useConversationHistory() {
  async function loadPreferences() {
    if (preferenceRequest) return preferenceRequest;
    const revision = preferenceRevision;
    checkingPreferences.value = true;
    preferenceRequest = (async () => {
      try {
        const result = await getDevicePreferences();
        if (revision !== preferenceRevision) return;
        preferences.value = result;
        persistenceNotice.value = '';
      } catch (error) {
        if (revision !== preferenceRevision) return;
        preferences.value = null;
        persistenceNotice.value = error instanceof Error ? error.message : '记录服务暂未连接，仍可继续对话。';
      } finally {
        if (revision === preferenceRevision) {
          checkingPreferences.value = false;
          preferenceRequest = undefined;
        }
      }
    })();
    return preferenceRequest;
  }

  async function savePreferences(saveHistory: boolean, retentionDays: number) {
    const revision = preferenceRevision;
    const saved = await updateDevicePreferences(saveHistory, retentionDays);
    if (revision !== preferenceRevision) throw new Error('账号身份已变化，请重新操作。');
    preferences.value = saved;
    persistenceNotice.value = '';
  }

  return { preferences, checkingPreferences, persistenceNotice, loadPreferences, savePreferences };
}
