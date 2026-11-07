import { ref } from 'vue';
import { initialCreations } from '@/data/mock';
import type { CreationInput, CreationRecord } from '@/types/creation';
import { identityStorageKey, readIdentityStorage } from './identityScope';

const storageKey = 'suxinge.creations.v1';
const records = ref<CreationRecord[]>([]);
const storageNotice = ref('');
function isRecord(value: unknown): value is CreationRecord {
  if (!value || typeof value !== 'object') return false;
  const r = value as CreationRecord;
  return typeof r.id === 'string' && typeof r.title === 'string' && typeof r.content === 'string'
    && ['letter', 'picture', 'story'].includes(r.kind) && ['draft', 'finished'].includes(r.status)
    && typeof r.date === 'string' && typeof r.favorite === 'boolean'
    && (r.image === undefined || typeof r.image === 'string');
}

export function resetCreationIdentity() {
  if (!identityStorageKey(storageKey)) { records.value = []; storageNotice.value = ''; return; }
  let seed = initialCreations.map(record => ({ ...record }));
  try {
    const saved = JSON.parse(readIdentityStorage(storageKey) || 'null');
    if (Array.isArray(saved) && saved.every(isRecord)) seed = saved;
  } catch { /* Corrupt or unavailable storage must not prevent opening the page. */ }
  records.value = seed;
  storageNotice.value = '';
}

/** Works remain browser-local, partitioned by the confirmed server identity. */
export function useCreations() {
  function persist() {
    const key = identityStorageKey(storageKey);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(records.value));
      storageNotice.value = '';
    } catch {
      storageNotice.value = '浏览器空间不足，作品暂存于本次页面中，请先导出保存。';
    }
  }
  function save(input: CreationInput) {
    const previous = records.value.find(item => item.id === input.id);
    const now = new Date();
    const date = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    const record: CreationRecord = { ...input, id: previous?.id || crypto.randomUUID(), date, favorite: previous?.favorite || false };
    records.value = previous ? records.value.map(item => item.id === record.id ? record : item) : [record, ...records.value];
    persist();
    return record;
  }
  function toggleFavorite(id: string) {
    records.value = records.value.map(item => item.id === id ? { ...item, favorite: !item.favorite } : item);
    persist();
  }
  return { records, storageNotice, save, toggleFavorite };
}
