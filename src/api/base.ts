// Qoder Sites 保留 /api 命名空间：生产构建用 VITE_API_BASE 指向 Function 入口，
// VITE_MEDIA_BASE 指向大体积媒体的外部源；本地开发仍走 Vite 代理的 /api。
export const API_BASE: string = import.meta.env.VITE_API_BASE ?? '/api';
export const MEDIA_BASE: string = import.meta.env.VITE_MEDIA_BASE ?? '';

export function apiUrl(path: string): string {
  return path.startsWith('/api/') ? `${API_BASE}${path.slice(4)}` : path;
}
