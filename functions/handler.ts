const BACKEND_ORIGIN = (globalThis as { Deno?: { env: { get(name: string): string | undefined } } }).Deno?.env.get('BACKEND_ORIGIN') || 'https://jull.top';
const LOGICAL_PREFIX = '/functions/v1/app';

/** 网关可能保留完整逻辑路径，也可能只保留上游名称段；两种情况都还原出业务后缀。 */
export function apiSuffix(pathname: string): string {
  if (pathname === LOGICAL_PREFIX || pathname === '/app') return '/';
  if (pathname.startsWith(`${LOGICAL_PREFIX}/`)) return pathname.slice(LOGICAL_PREFIX.length);
  if (pathname.startsWith('/app/')) return pathname.slice(4);
  return pathname;
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function handler(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const suffix = apiSuffix(url.pathname);
  const target = `${BACKEND_ORIGIN}/api${suffix === '/' ? '' : suffix}${url.search}`;

  // 仅透传业务必需头；不转发 Origin/Referer（后端拒绝不受信任的跨站 Origin）。
  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  const cookie = request.headers.get('cookie');
  if (cookie) headers.set('cookie', cookie);

  const init: RequestInit = { method: request.method, headers };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = await request.arrayBuffer();
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, init);
  } catch {
    return jsonResponse({ error: '素心阁服务暂时不可达，请稍后重试。' }, 502);
  }

  const responseHeaders = new Headers();
  responseHeaders.set('cache-control', 'no-store');
  const upstreamContentType = upstream.headers.get('content-type');
  if (upstreamContentType) responseHeaders.set('content-type', upstreamContentType);
  const disposition = upstream.headers.get('content-disposition');
  if (disposition) responseHeaders.set('content-disposition', disposition);

  // 会话 Cookie 原本限定 Path=/api，需改写为本站 Function 入口路径才能被浏览器回传。
  const setCookies = typeof upstream.headers.getSetCookie === 'function'
    ? upstream.headers.getSetCookie()
    : (() => { const value = upstream.headers.get('set-cookie'); return value ? [value] : []; })();
  for (const value of setCookies) {
    responseHeaders.append('set-cookie', value.replace(/Path=\/api(?=[;]|$)/gi, `Path=${LOGICAL_PREFIX}`));
  }

  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: responseHeaders });
}
