// ==========================================================
// 素心阁 · 通用文本生成（叙事改写 / 素心信件 / 角色重生成）
// ----------------------------------------------------------
// 与 replyChain.js 的区别：这里不套「角色对话」的人格约束，
// 由调用方传入 systemPrompt / userPrompt，走同一套降级链。
// 链路顺序跟随 AI_PROVIDER：zhipu → deepseek（DeepSeek 余额不足时
// 仍能靠智谱出内容）。
// ==========================================================

import { deepseekChat, zhipuChat } from "./aiClients.js";

const GENERATE_TIMEOUT_MS = Number(process.env.GENERATE_TIMEOUT_MS || 24000);

/** 按 AI_PROVIDER 决定首选 provider 的降级顺序 */
function chainFor(env) {
  const selected = String(env.AI_PROVIDER || "zhipu").toLowerCase();
  return selected === "deepseek" ? ["deepseek", "zhipu"] : ["zhipu", "deepseek"];
}

/**
 * 通用生成主入口。任一 provider 成功即返回；全失败抛错，由调用方兜底。
 * @returns {{ text: string, source: string, model: string, latency: number }}
 */
export async function generateText({
  systemPrompt,
  userPrompt,
  env = process.env,
  fetchImpl = fetch,
  maxTokens = Number(process.env.GENERATE_MAX_TOKENS || 420),
  temperature = 0.8
}) {
  const started = Date.now();
  const errors = [];

  for (const candidate of chainFor(env)) {
    try {
      let result;
      if (candidate === "deepseek") {
        result = await deepseekChat({
          systemPrompt,
          userMessage: userPrompt,
          maxTokens,
          temperature,
          env,
          fetchImpl,
          timeoutMs: GENERATE_TIMEOUT_MS
        });
      } else {
        result = await zhipuChat({
          systemPrompt,
          userMessage: userPrompt,
          maxTokens,
          temperature,
          env,
          fetchImpl,
          timeoutMs: GENERATE_TIMEOUT_MS
        });
      }
      return { text: result.text, source: candidate, model: result.model, latency: Date.now() - started };
    } catch (error) {
      errors.push(`${candidate}: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  const err = new Error(`内容生成失败：${errors.join("；")}`);
  err.cause = { errors };
  throw err;
}
