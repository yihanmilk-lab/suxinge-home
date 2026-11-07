// ==========================================================
// 素心阁 · 本地 Node 网关（零依赖 http）
// ----------------------------------------------------------
// 来源：ciling-creation/server/index.js（改造约 30%）
// 保留：http 骨架、静态托管、错误兜底、unhandledRejection 处理
// 删除：创作 API（research/refinement/ip-gen/video/sticker）与情绪代理路由
// 新增：/api/roles（人格列表）、/api/roles/custom（自建角色校验）
// 绑定 127.0.0.1，不对外暴露 —— API Key 只存在于本进程。
// ==========================================================
// 已停用：NestJS（server/main.ts）是唯一后端入口。
// 保留本文件仅用于迁移期核对旧接口；请使用 `npm start`。
throw new Error("旧 Node 网关已停用，请使用 npm start 启动 NestJS 后端");

import { createReadStream, existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { createServer } from "node:http";
import { loadLocalEnv } from "./env.js";
import { generateAiReply, getProviderHealth } from "./replyChain.js";
import { generateText } from "./generate.js";
import { buildSafetyResponse, classifySafety } from "./safetyRouter.js";
import { qwenImage } from "./aiClients.js";

loadLocalEnv();
loadLocalEnv({ fileName: ".env" });

const PORT = Number(process.env.API_PORT || process.env.PORT || 5190);
const ROOT = resolve(process.cwd(), process.env.STATIC_DIR || "dist");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".webm": "audio/webm"
};

// ---------- 工具 ----------

/** 前端通过 Vite 代理或静态托管同源访问；不开放任意网页跨域调用本机模型。 */
const CORS_HEADERS = {
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...CORS_HEADERS
  });
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request, maxBytes = 256 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw new Error("请求体过大");
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function methodNotAllowed(response) {
  sendJson(response, 405, { error: "Method not allowed" });
}

// ---------- 路由处理 ----------

/** POST /api/chat —— 主对话端点 */
async function handleApiChat(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response);

  let payload;
  try {
    payload = await readJsonBody(request);
  } catch {
    sendJson(response, 400, { error: "请求体不是合法 JSON" });
    return;
  }

  const message = String(payload?.message ?? "").trim();
  if (!message) {
    sendJson(response, 400, { error: "message 不能为空" });
    return;
  }
  if (message.length > 500) {
    sendJson(response, 400, { error: "message 过长（上限 500 字）" });
    return;
  }

  const normalized = {
    message,
    roleId: String(payload?.roleId || "niangqin"),
    customRole: payload?.customRole && typeof payload.customRole === "object" ? payload.customRole : undefined,
    memory: Array.isArray(payload?.memory) ? payload.memory.slice(0, 5) : []
  };

  const safety = classifySafety(message);
  if (safety.shouldBlockGeneration) {
    const roleId = normalized.roleId;
    sendJson(response, 200, {
      reply: buildSafetyResponse().safetyMessage,
      roleId,
      roleName: "安全支持",
      source: "safety-router",
      model: "local",
      latency: 0,
      degraded: false,
      ...buildSafetyResponse()
    });
    return;
  }

  try {
    const result = await generateAiReply({ payload: normalized });
    sendJson(response, 200, result);
  } catch (error) {
    // 极端情况：链路 + 兜底都炸了，也要给出人格化回话而不是 500 空白
    sendJson(response, 200, {
      reply: "娘亲在的，只是这句话一时没接住，再说一次好不好。",
      roleId: normalized.roleId,
      source: "local-fallback",
      model: "local",
      latency: 0,
      degraded: true,
      error: error instanceof Error ? error.message : "unknown error"
    });
  }
}

/** GET /api/health —— provider 健康状态，便于排查降级 */
function handleApiHealth(request, response) {
  if (request.method !== "GET") return methodNotAllowed(response);
  sendJson(response, 200, { ok: true, ...getProviderHealth() });
}

/** GET /api/roles —— 人格列表（内置 + 请求里带的自建角色） */
async function handleApiRoles(request, response) {
  if (request.method !== "GET") return methodNotAllowed(response);
  const { listRoles } = await import("./persona/roles.js");
  sendJson(response, 200, { roles: listRoles() });
}

/** POST /api/roles/custom —— 校验并生成自建角色 */
async function handleApiCustomRole(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response);

  let body;
  try {
    body = await readJsonBody(request);
  } catch {
    sendJson(response, 400, { error: "请求体不是合法 JSON" });
    return;
  }

  const { createCustomRole } = await import("./persona/roles.js");
  const result = createCustomRole({
    name: body?.name,
    tagline: body?.tagline,
    speakingStyle: body?.speakingStyle,
    relation: body?.relation
  });

  sendJson(response, result.ok ? 200 : 422, result);
}

// ----------------------------------------------------------
// 叙事改写 / 素心信件 / 角色重生成（走 generate.js 通用降级链）
// ----------------------------------------------------------

const DIRECTION_LABELS = {
  release: "释怀（让这一段轻轻地放下）",
  reflect: "反思（向内看看自己）",
  conflict: "冲突（保留一点温和的张力）",
  reconcile: "和解（让心慢慢靠拢）"
};

const ROLE_ASPECTS = {
  appearance: "外貌与形象",
  personality: "性格与特质",
  tone: "说话方式与语气"
};

/** 从模型输出里安全解析角色 JSON，去掉可能的 ```json 包裹 */
function parseRoleJson(text) {
  const cleaned = String(text || "").replace(/```(?:json)?/gi, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error("角色生成结果无法解析");
  }
}

/** POST /api/story/rewrite —— 叙事分支自由改写 */
async function handleStoryRewrite(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response);

  let body;
  try {
    body = await readJsonBody(request);
  } catch {
    sendJson(response, 400, { error: "请求体不是合法 JSON" });
    return;
  }

  const userInput = String(body?.userInput || "").trim();
  if (!userInput) {
    sendJson(response, 400, { error: "请先写下想让故事怎么走" });
    return;
  }
  if (userInput.length > 200) {
    sendJson(response, 400, { error: "改写描述不超过 200 字" });
    return;
  }

  const safety = classifySafety(userInput);
  if (safety.shouldBlockGeneration) {
    sendJson(response, 200, {
      rewrite: "",
      source: "safety-router",
      latency: 0,
      ...buildSafetyResponse()
    });
    return;
  }

  const node = body?.node && typeof body.node === "object" ? body.node : {};
  const direction = DIRECTION_LABELS[body?.direction] || DIRECTION_LABELS.release;
  const state = body?.state && typeof body.state === "object" ? body.state : {};

  const systemPrompt = [
    "你是「素心阁」的叙事共创者，帮对方把一段疗愈故事的分支，改写成更贴合他此刻心境的样子。",
    "要求：",
    "1. 用古风、温婉、安静不冷清的中文写，语气克制，不堆砌辞藻。",
    "2. 输出一段 40–90 字的叙事旁白，可以包含一句素心兔的对白。",
    "3. 不进行心理诊断，不承诺疗效，不出现「我理解你」「深呼吸」「慢慢来」这类套话。",
    "4. 直接输出正文，不要标题、不要 Markdown、不要 emoji、不要列表符号。"
  ].join("\n");

  const userPrompt = [
    `故事节点：《${node.title || "未命名"}》`,
    `场景：${node.scene || "素心阁"}`,
    `剧情：${node.function || ""}`,
    `此刻状态：安心度${state["安心度"] ?? "—"}、表达度${state["表达度"] ?? "—"}、勇气值${state["勇气值"] ?? "—"}`,
    "",
    `对方希望故事朝「${direction}」的方向走，他这样写：`,
    userInput,
    "",
    "请把这个节点改写成一个新的、更贴合上面走向的段落。"
  ].filter(Boolean).join("\n");

  try {
    const result = await generateText({ systemPrompt, userPrompt });
    sendJson(response, 200, {
      rewrite: result.text,
      source: result.source,
      latency: result.latency,
      safetyClass: safety.level
    });
  } catch (error) {
    sendJson(response, 502, { error: error instanceof Error ? error.message : "改写失败" });
  }
}

/** POST /api/image —— 图片生成；开发与生产使用同一份请求格式。 */
async function handleImageGeneration(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response);
  let body;
  try {
    body = await readJsonBody(request);
  } catch {
    sendJson(response, 400, { error: "请求体不是合法 JSON" });
    return;
  }
  const prompt = String(body?.prompt || "").trim();
  if (!prompt || prompt.length > 2000) {
    sendJson(response, 400, { error: "请输入 1 至 2000 字的绘画描述" });
    return;
  }
  const safety = classifySafety(prompt);
  if (safety.shouldBlockGeneration) {
    sendJson(response, 422, { error: "这段内容暂不生成画面，请先关注此刻的安全。", ...buildSafetyResponse() });
    return;
  }
  try {
    const result = await qwenImage({ prompt });
    sendJson(response, 200, { imageUrl: result.imageUrl, source: result.provider, model: result.model });
  } catch (error) {
    sendJson(response, 502, { error: error instanceof Error ? error.message : "图片生成服务暂时不可用" });
  }
}

/** POST /api/letter —— 素心信件 AI 生成 */
async function handleLetter(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response);

  let body;
  try {
    body = await readJsonBody(request);
  } catch {
    sendJson(response, 400, { error: "请求体不是合法 JSON" });
    return;
  }

  const messages = Array.isArray(body?.messages) ? body.messages : [];
  const prompt = String(body?.prompt || "").trim();
  const roleName = String(body?.roleName || "素心兔");

  let userPrompt = "";
  if (messages.length) {
    const transcript = messages
      .slice(-12)
      .map((item) => {
        const who = item?.from === "me" ? "我" : roleName;
        const text = String(item?.text || "").trim();
        return text ? `${who}：${text}` : "";
      })
      .filter(Boolean)
      .join("\n");
    if (!transcript) {
      sendJson(response, 400, { error: "还没有可用的对话内容" });
      return;
    }
    userPrompt = `请根据下面这段对话，写一封给未来自己的信：\n\n${transcript}`;
  } else if (prompt) {
    userPrompt = `对方想写这样一封信，请你帮他把这份心意写成完整、温柔的一封信：\n\n${prompt}`;
  } else {
    sendJson(response, 400, { error: "请先写一点想说的内容，或提供对话记录" });
    return;
  }

  const letterSafety = classifySafety(userPrompt);
  if (letterSafety.shouldBlockGeneration) {
    sendJson(response, 200, {
      letter: "",
      source: "safety-router",
      latency: 0,
      ...buildSafetyResponse()
    });
    return;
  }

  const systemPrompt = [
    "你是「素心阁」的执笔人，替对方把一段对话整理成一封温柔、真诚的信，写给未来的自己。",
    "要求：",
    "1. 古风、温婉、克制，不堆砌辞藻，不空喊口号。",
    "2. 150–260 字，可以分行，但不要标题、不要 Markdown、不要 emoji。",
    "3. 抓住对话里真实发生过的片段，不要泛泛而谈。",
    "4. 结尾落款「—— 记于素心阁」。"
  ].join("\n");

  try {
    const result = await generateText({ systemPrompt, userPrompt, maxTokens: 500, temperature: 0.85 });
    sendJson(response, 200, { letter: result.text, source: result.source, latency: result.latency });
  } catch (error) {
    sendJson(response, 502, { error: error instanceof Error ? error.message : "写信失败" });
  }
}

/** POST /api/role/regenerate —— 陪伴角色 AI 重生成 */
async function handleRoleRegenerate(request, response) {
  if (request.method !== "POST") return methodNotAllowed(response);

  let body;
  try {
    body = await readJsonBody(request);
  } catch {
    sendJson(response, 400, { error: "请求体不是合法 JSON" });
    return;
  }

  const role = body?.role && typeof body.role === "object" ? body.role : {};
  const aspect = ROLE_ASPECTS[body?.aspect] || ROLE_ASPECTS.personality;

  const systemPrompt = [
    "你是「素心阁」的角色设计师，负责重新塑造一个陪伴角色。",
    "要求：",
    "1. 只输出一个严格的 JSON 对象，不要任何额外文字、不要 Markdown 代码块。",
    '2. 字段：name（角色名，2–6 字）、description（陪伴说明，20 字内）、traits（3 个特质，各 2–6 字）、speakingStyle（说话方式，10 字内）、responseStyle（回应倾向，10 字内）、salutation（专属称呼，4 字内）。',
    "3. 古风、温婉，符合素心阁气质，不出现现代网络语。"
  ].join("\n");

  const userPrompt = [
    `现有角色：${role.name || "未命名"}`,
    role.description ? `陪伴说明：${role.description}` : "",
    Array.isArray(role.traits) && role.traits.length ? `特质：${role.traits.join("、")}` : "",
    `需要重点重塑的方面：${aspect}`,
    "",
    "请给出重生成后的角色 JSON。"
  ].filter(Boolean).join("\n");

  try {
    const result = await generateText({ systemPrompt, userPrompt, maxTokens: 400, temperature: 0.9 });
    const parsed = parseRoleJson(result.text);
    sendJson(response, 200, { role: parsed, source: result.source, latency: result.latency });
  } catch (error) {
    sendJson(response, 502, { error: error instanceof Error ? error.message : "角色生成失败" });
  }
}

/** 静态托管 dist/，未命中回退 index.html（SPA 路由） */
async function serveStatic(request, response) {
  const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
  const requestedPath = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const filePath = resolve(join(ROOT, requestedPath));

  const isInsideRoot = filePath === ROOT || filePath.startsWith(ROOT + "\\") || filePath.startsWith(ROOT + "/");

  if (!isInsideRoot || !existsSync(filePath) || !statSync(filePath).isFile()) {
    const fallback = join(ROOT, "index.html");
    if (existsSync(fallback)) {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(await readFile(fallback, "utf8"));
      return;
    }
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found. 先执行 npm run build，或直接用 npm run dev 走 Vite。");
    return;
  }

  response.writeHead(200, {
    "Content-Type": MIME_TYPES[extname(filePath).toLowerCase()] || "application/octet-stream",
    "Cache-Control": extname(filePath) === ".html" ? "no-store" : "public, max-age=3600"
  });
  createReadStream(filePath).pipe(response);
}

// ---------- 服务 ----------

const server = createServer((request, response) => {
  const url = request.url || "/";

  // 预检
  if (request.method === "OPTIONS") {
    response.writeHead(204, CORS_HEADERS);
    response.end();
    return;
  }

  // 路由分发（同步判断，避免异步抛错漏兜）
  if (url.startsWith("/api/chat")) {
    handleApiChat(request, response);
    return;
  }
  if (url.startsWith("/api/story/rewrite")) {
    handleStoryRewrite(request, response);
    return;
  }
  if (url.startsWith("/api/image")) {
    handleImageGeneration(request, response);
    return;
  }
  if (url.startsWith("/api/letter")) {
    handleLetter(request, response);
    return;
  }
  if (url.startsWith("/api/role/regenerate")) {
    handleRoleRegenerate(request, response);
    return;
  }
  if (url.startsWith("/api/roles/custom")) {
    handleApiCustomRole(request, response);
    return;
  }
  if (url.startsWith("/api/roles")) {
    handleApiRoles(request, response);
    return;
  }
  if (url.startsWith("/api/health")) {
    handleApiHealth(request, response);
    return;
  }
  if (url.startsWith("/api/")) {
    sendJson(response, 404, { error: "Unknown API endpoint" });
    return;
  }

  serveStatic(request, response).catch(() => {
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Internal error");
  });
});

// 兜底：任何未捕获的 rejection 都不许杀掉进程（演示保命）
process.on("unhandledRejection", (reason) => {
  console.error("[unhandledRejection]", reason);
});
process.on("uncaughtException", (error) => {
  console.error("[uncaughtException]", error);
});

// 监听失败（如端口被占用）给出人话提示并退出，不抛堆栈
server.on("error", (error) => {
  if (error && error.code === "EADDRINUSE") {
    console.error(`[素心阁] 端口 ${PORT} 已被占用 —— 很可能已有一个网关窗口在运行。`);
    console.error("        直接用旧窗口即可；要重启请先关掉旧窗口，或在 .env.local 改 API_PORT。");
  } else {
    console.error("[素心阁] 网关启动失败：", error);
  }
  process.exit(1);
});

server.listen(PORT, "127.0.0.1", () => {
  const health = getProviderHealth();
  console.log(`素心阁网关已启动 → http://127.0.0.1:${PORT}`);
  console.log(`  静态目录：${ROOT}`);
  console.log(`  当前 provider：${health.selected}`);
  console.log(`  降级链：${health.chain.join(" → ")}`);
  console.log(`  已配置：DeepSeek=${health.configured.deepseek} 智谱=${health.configured.zhipu}`);
});
