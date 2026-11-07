let scope: string | null = null;
let guest = false;

export function setIdentityStorageScope(id: string | null, isGuest = false) {
  scope = id;
  guest = isGuest;
}

export function identityStorageKey(base: string) {
  return scope ? `${base}.identity.${encodeURIComponent(scope)}` : null;
}

/** Bind legacy unscoped drafts to one confirmed guest only, never to a login. */
export function readIdentityStorage(base: string): string | null {
  const key = identityStorageKey(base);
  if (!key) return null;
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null || !guest) return saved;
    const ownerKey = 'suxinge.legacy-guest-owner.v1';
    let owner = localStorage.getItem(ownerKey);
    if (!owner) { localStorage.setItem(ownerKey, scope!); owner = scope; }
    if (owner !== scope) return null;
    const legacy = localStorage.getItem(base);
    if (legacy !== null) localStorage.setItem(key, legacy);
    return legacy;
  } catch { return null; }
}
