let revision = 0;
let suspended = true;
const requests = new Set<AbortController>();

/** Identity transitions must not let an old response update a new account's screen. */
export function suspendIdentityRequests() {
  revision += 1;
  suspended = true;
  for (const request of requests) request.abort();
  requests.clear();
}

export function resumeIdentityRequests() { suspended = false; }

export async function withIdentityRequest<T>(request: (signal: AbortSignal) => Promise<T>): Promise<T> {
  if (suspended) throw new Error('正在确认账号身份，请稍后重试。');
  const current = revision;
  const controller = new AbortController();
  requests.add(controller);
  try {
    const result = await request(controller.signal);
    if (current !== revision) throw new DOMException('账号身份已变化', 'AbortError');
    return result;
  } finally { requests.delete(controller); }
}
