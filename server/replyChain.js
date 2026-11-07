// ==========================================================
// 素心阁 · 三级降级链编排
// ----------------------------------------------------------
// 来源：ciling-creation/server/aiReply.js 的 providerChain()
// 链路：deepseek → 智谱GLM → 本地模板兜底
// 单级超时 18s 自动切换；全链失败也必须给出人格化回复。
// 说明：网关卡保持纯 JS（零依赖、免编译），类型约束由前端 src/ 承担。
// ==========================================================

import {
  buildDeepSeekRequest,
  buildZhipuRequest,
  buildSystemInstructions,
  generateFallbackReply,
  resolveRole
} from "./persona/aiReply.js";
import { clampLength, refineTone } from "./persona/refineTone.js";
import { deepseekChat, zhipuChat } from "./aiClients.js";

/** 降级顺序：首选 DeepSeek，次选智谱 GLM，兜底本地模板 */
const CHAINS = {
  deepseek: ["deepseek", "zhipu"],
  zhipu: ["zhipu", "deepseek"],
  auto: ["deepseek", "zhipu"],
  local: []
};

export function providerChain(provider) {
  const selected = String(provider || "deepseek").toLowerCase();
  return CHAINS[selected] || CHAINS.deepseek;
}

const PROVIDER_TIMEOUT_MS = () => ({
  deepseek: Number(process.env.DEEPSEEK_TIMEOUT_MS || 18000),
  zhipu: Number(process.env.ZHIPU_TIMEOUT_MS || 18000)
});

/** 把云端返回的文本过一遍古风清洗 + 长度收敛 */
function polish(rawText, payload) {
  return clampLength(refineTone(rawText, { message: payload.message }), 90, 3);
}

async function generateDeepSeekReply(payload, env, fetchImpl) {
  const model = env.DEEPSEEK_MODEL || "deepseek-chat";
  const request = buildDeepSeekRequest(payload, model);
  const result = await deepseekChat({
    systemPrompt: request.messages[0].content,
    userMessage: request.messages[1].content,
    maxTokens: request.max_tokens,
    temperature: request.temperature,
    env,
    fetchImpl,
    timeoutMs: PROVIDER_TIMEOUT_MS().deepseek
  });
  const reply = polish(result.text, payload);
  if (!reply) throw new Error("DeepSeek 清洗后为空");
  return { reply, source: "deepseek", model: result.model };
}

async function generateZhipuReply(payload, env, fetchImpl) {
  const model = env.TEXT_MODEL || "glm-4-flash";
  const request = buildZhipuRequest(payload, model);
  const result = await zhipuChat({
    systemPrompt: request.messages[0].content,
    userMessage: request.messages[1].content,
    maxTokens: request.max_tokens,
    temperature: request.temperature,
    env,
    fetchImpl,
    timeoutMs: PROVIDER_TIMEOUT_MS().zhipu
  });
  const reply = polish(result.text, payload);
  if (!reply) throw new Error("智谱清洗后为空");
  return { reply, source: "zhipu", model: result.model };
}

/** provider 健康检查，供 /api/health 使用 */
export function getProviderHealth(env = process.env) {
  const selected = String(env.AI_PROVIDER || "deepseek").toLowerCase();
  return {
    selected,
    chain: [...providerChain(selected), "local-fallback"],
    configured: {
      deepseek: Boolean(env.DEEPSEEK_API_KEY),
      zhipu: Boolean(env.VIDEO_API_KEY || env.ZHIPU_API_KEY)
    },
    models: {
      deepseek: env.DEEPSEEK_MODEL || "deepseek-chat",
      zhipu: env.TEXT_MODEL || "glm-4-flash"
    },
    baseUrls: {
      deepseek: String(env.DEEPSEEK_BASE_URL || "https://api.deepseek.com/v1").replace(/\/+$/, ""),
      zhipu: String(env.VIDEO_BASE_URL || "https://open.bigmodel.cn/api/paas/v4").replace(/\/+$/, "")
    }
  };
}

/**
 * 主入口：按降级链依次尝试，任何一步成功即返回。
 * 全部失败 → 本地模板兜底（演示永不哑火）。
 */
export async function generateAiReply({ payload, env = process.env, fetchImpl = fetch }) {
  const started = Date.now();
  const provider = String(env.AI_PROVIDER || "deepseek").toLowerCase();
  const errors = [];
  const role = resolveRole(payload);

  for (const candidate of providerChain(provider)) {
    try {
      let result;
      if (candidate === "deepseek") {
        result = await generateDeepSeekReply(payload, env, fetchImpl);
      } else if (candidate === "zhipu") {
        result = await generateZhipuReply(payload, env, fetchImpl);
      } else {
        continue;
      }

      return {
        ...result,
        roleId: role.id,
        roleName: role.name,
        latency: Date.now() - started,
        degraded: candidate !== providerChain(provider)[0]
      };
    } catch (error) {
      errors.push(`${candidate}: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  // ── 兜底层 ──
  return {
    reply: generateFallbackReply(payload),
    roleId: role.id,
    roleName: role.name,
    source: "local-fallback",
    model: "local",
    latency: Date.now() - started,
    degraded: true,
    error: errors.join("; ") || "No cloud AI provider was available"
  };
}

export { buildSystemInstructions, generateFallbackReply, resolveRole };
