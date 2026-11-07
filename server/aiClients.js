// ==========================================================
// 素心阁 · 云端模型客户端
// DeepSeek 客户端基本复用 ciling-creation/server/deepseekClient.js
// 智谱 GLM 客户端为素心阁新增（复用同一把 VIDEO_API_KEY）
// ==========================================================

function withTimeoutSignal(timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

/** DeepSeek —— OpenAI 兼容的 /chat/completions */
export async function deepseekChat({
  systemPrompt,
  userMessage,
  maxTokens = 180,
  temperature = 0.85,
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = 18000
}) {
  const apiKey = env.DEEPSEEK_API_KEY;
  const model = env.DEEPSEEK_MODEL || "deepseek-chat";
  const baseUrl = String(env.DEEPSEEK_BASE_URL || "https://api.deepseek.com/v1").replace(/\/+$/, "");

  if (!apiKey) {
    throw new Error("DEEPSEEK_API_KEY 未配置");
  }

  const { signal, clear } = withTimeoutSignal(timeoutMs);
  try {
    const response = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage }
        ],
        stream: false,
        max_tokens: maxTokens,
        temperature
      }),
      signal
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new Error(`DeepSeek 请求失败 (${response.status}): ${errorText.slice(0, 200)}`);
    }

    const result = await response.json();
    const text = String(result.choices?.[0]?.message?.content || "").trim();
    if (!text) throw new Error("DeepSeek 返回内容为空");

    return { text, model: result.model || model, provider: "deepseek" };
  } finally {
    clear();
  }
}

/** 智谱 GLM —— 同一把 Key 顺带跑文本，少维护一套凭证 */
export async function zhipuChat({
  systemPrompt,
  userMessage,
  maxTokens = 180,
  temperature = 0.85,
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = 18000
}) {
  const apiKey = env.VIDEO_API_KEY || env.ZHIPU_API_KEY;
  const model = env.TEXT_MODEL || "glm-4-flash";
  const baseUrl = String(env.VIDEO_BASE_URL || "https://open.bigmodel.cn/api/paas/v4").replace(/\/+$/, "");

  if (!apiKey) {
    throw new Error("VIDEO_API_KEY（智谱）未配置");
  }

  const { signal, clear } = withTimeoutSignal(timeoutMs);
  try {
    const response = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage }
        ],
        stream: false,
        max_tokens: maxTokens,
        temperature
      }),
      signal
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new Error(`智谱请求失败 (${response.status}): ${errorText.slice(0, 200)}`);
    }

    const result = await response.json();
    const text = String(result.choices?.[0]?.message?.content || "").trim();
    if (!text) throw new Error("智谱返回内容为空");

    return { text, model: result.model || model, provider: "zhipu" };
  } finally {
    clear();
  }
}

/** 千问图片生成 —— OpenAI 兼容的 /images/generations。 */
export async function qwenImage({
  prompt,
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = 180000
}) {
  const apiKey = env.DASHSCOPE_API_KEY;
  const model = env.QWEN_IMAGE_MODEL || "qwen-image-3.0";
  const baseUrl = String(env.QWEN_IMAGE_BASE_URL || "").replace(/\/+$/, "");
  if (!apiKey || !baseUrl) throw new Error("千问图像 API Key 或接口地址未配置");

  const { signal, clear } = withTimeoutSignal(timeoutMs);
  try {
    const response = await fetchImpl(`${baseUrl}/images/generations`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ model, prompt: String(prompt).trim(), n: 1 }),
      signal
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error?.message || result.message || `千问接口请求失败 (${response.status})`);
    }
    const imageUrl = result.data?.[0]?.url;
    if (typeof imageUrl !== "string" || !imageUrl.startsWith("https://")) {
      throw new Error("千问没有返回有效的图片地址");
    }
    return { imageUrl, model, provider: "qwen" };
  } finally {
    clear();
  }
}
