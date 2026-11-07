// ==========================================================
import { withIdentityRequest } from './identityRequests';
import { apiUrl } from './base';
// 素心阁 · 前端 AI 调用层
// 统一走本地网关（127.0.0.1:5190），由 Vite dev server 代理 /api。
// Key 只存在于网关进程，前端永远碰不到。
// ==========================================================

export interface ChatResult {
  reply: string;
  roleId: string;
  roleName: string;
  source: string;
  model: string;
  latency: number;
  degraded?: boolean;
  safetyClass?: "normal" | "distress" | "high-risk";
  safetyMessage?: string;
  requiresHumanSupport?: boolean;
  conversationId?: string;
  persisted?: boolean;
  persistenceError?: string;
}

export interface RewriteResult {
  rewrite: string;
  source?: string;
  latency?: number;
  safetyClass?: "normal" | "distress" | "high-risk";
  safetyMessage?: string;
  requiresHumanSupport?: boolean;
}

export interface ImageGenerationResult {
  imageUrl: string;
  source?: string;
  model?: string;
}

export interface LetterResult {
  letter: string;
  source?: string;
  latency?: number;
  safetyClass?: "normal" | "distress" | "high-risk";
  safetyMessage?: string;
  requiresHumanSupport?: boolean;
}

export interface RegeneratedRole {
  name?: string;
  description?: string;
  traits?: string[];
  speakingStyle?: string;
  responseStyle?: string;
  salutation?: string;
}

export interface RegenerateRoleResult {
  role?: RegeneratedRole;
  source?: string;
  latency?: number;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  return withIdentityRequest(async signal => {
  const response = await fetch(apiUrl(path), {
    signal,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    if (response.status === 404 && path === "/api/story/video") {
      throw new Error("视频接口尚未加载，请重启素心阁后端后重试。");
    }
    throw new Error(typeof data.error === "string" ? data.error : "服务暂时不可用，请确认网关已启动");
  }
  return data as T;
  });
}

/** 对话：角色驱动 + 三级降级。history 供网关拼「最近记得的事」。 */
export function sendChat(payload: {
  message: string;
  roleId: string;
  history?: Array<{ from: string; text: string }>;
  conversationId?: string;
  customRole?: { id?: string; name: string; tagline: string; speakingStyle: string; relation: string };
}) {
  return post<ChatResult>("/api/chat", {
    message: payload.message,
    roleId: payload.roleId,
    conversationId: payload.conversationId,
    customRole: payload.customRole,
    memory: (payload.history || []).slice(-5).map((item) => ({ summary: item.text }))
  });
}

/** 叙事分支自由改写。 */
export function rewriteStory(payload: {
  node: unknown;
  direction: string;
  userInput: string;
  state: unknown;
}) {
  return post<RewriteResult>("/api/story/rewrite", payload);
}

export function generateStoryImage(prompt: string) {
  return post<ImageGenerationResult>("/api/image", { prompt });
}

/** 素心信件 AI 生成。传 messages（对话记录）或 prompt（一句话主题）均可。 */
export function generateLetter(payload: { messages?: Array<{ from: string; text: string }>; prompt?: string; roleName?: string }) {
  return post<LetterResult>("/api/letter", payload);
}

/** 陪伴角色 AI 重生成。 */
export function regenerateRole(payload: { role: unknown; aspect: string }) {
  return post<RegenerateRoleResult>("/api/role/regenerate", payload);
}

export interface ChildStoryScene { title: string; text: string; imagePrompt: string; rabbitPrompt?: string; choices?: string[] }
export function describeDrawing(image: string) { return post<{description: string; safetyClass?: string; safetyMessage?: string}>("/api/story/drawing", { image }); }
export function generateChildStory(description: string, topic: string) { return post<{title: string; scenes: ChildStoryScene[]; safetyClass?: string; safetyMessage?: string}>("/api/story/children", {description, topic}); }

export type StoryVideoStatus = { status: 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELED' | 'UNKNOWN' | 'BLOCKED'; taskId?: string; videoUrl?: string; error?: string; safetyMessage?: string };
export function createStoryVideo(image: string, prompt: string) { return post<StoryVideoStatus>("/api/story/video", { image, prompt }); }
export async function getStoryVideo(taskId: string) {
  return withIdentityRequest(async signal => {
    const response = await fetch(apiUrl(`/api/story/video/${encodeURIComponent(taskId)}`), { signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : '视频状态查询失败');
    return data as StoryVideoStatus;
  });
}

export function generateStoryWish(context: string) { return post<{wish: string; safetyClass?: string; safetyMessage?: string}>("/api/story/wish", {context}); }

export interface ClassroomBranchResult {
  continuation: string;
  source?: string;
  safetyMessage?: string;
  requiresHumanSupport?: boolean;
}
/** Classroom text only: artwork, teacher notes and account details are never sent here. */
export function classroomBranch(payload: { story: string; action: string; consent: true }) {
  return post<ClassroomBranchResult>('/api/classroom/branch', payload);
}
