// ==========================================================
// 素心阁 · 古风语气清洗（refineTone）
// ----------------------------------------------------------
// 来源：ciling-creation/server/aiReply.js 的 refineComfortCliches()
// 结构照抄，词表换掉：ciling 洗的是「疗愈套话」，
// 素心阁洗的是让古风场景出戏的「现代翻译腔 / 三段式 AI 味」。
// ==========================================================

/** 话题信号词：带这些词的分句更可能是「用户真正在说的事」 */
const TOPIC_SIGNALS = [
  "娘亲",
  "小乖",
  "今天",
  "明天",
  "昨天",
  "院子",
  "花",
  "画",
  "故事",
  "睡不着",
  "累",
  "想",
  "怕",
  "不会",
  "不知道",
  "工作",
  "作业",
  "考试",
  "朋友",
  "家里"
];

/** 情绪关键词 */
const EMOTION_KEYWORDS = [
  "开心",
  "高兴",
  "难过",
  "委屈",
  "焦虑",
  "担心",
  "害怕",
  "生气",
  "烦",
  "累",
  "疲惫",
  "孤独",
  "想家",
  "失眠",
  "睡不着",
  "压力",
  "迷茫",
  "说不清"
];

function compact(value = "", maxLength = 16) {
  const text = String(value)
    .replace(/\s+/g, "")
    .replace(/^[，。！？；,.!?;\s]+|[，。！？；,.!?;\s]+$/g, "");
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

function splitClauses(message = "") {
  return String(message)
    .split(/[，。！？；,.!?;\n]+/)
    .map((item) => compact(item, 24))
    .filter((item) => item.length >= 2);
}

export function extractKeywords(message = "") {
  return EMOTION_KEYWORDS.filter((keyword) => String(message).includes(keyword)).slice(0, 4);
}

/**
 * 按打分从用户消息抽出最关键的分句 —— 兜底层「说人话」的关键。
 * 分数 = 话题信号命中数×3 + 情绪关键词命中数 + 长度权重
 */
export function extractFocus(message = "") {
  const clauses = splitClauses(message);
  const keywords = extractKeywords(message);

  const scored = clauses
    .map((clause, index) => ({
      clause,
      index,
      score:
        TOPIC_SIGNALS.filter((signal) => clause.includes(signal)).length * 3 +
        keywords.filter((keyword) => clause.includes(keyword)).length +
        Math.min(clause.length, 12) / 12
    }))
    .sort((left, right) => right.score - left.score || left.index - right.index);

  const primary = scored[0]?.clause || keywords[0] || "这份感受";
  const secondary = scored.find((item) => item.clause !== primary)?.clause || "";

  return {
    primary: compact(primary, 16),
    secondary: compact(secondary, 16),
    keywords
  };
}

/**
 * 古风语气清洗
 * 逐条替换会让古风出戏的现代表达，再收敛标点。
 */
export function refineTone(reply, payload = {}) {
  const focus = extractFocus(payload.message || "");
  const anchor = focus.primary === "这份感受" ? "你刚说的这一句" : `“${focus.primary}”`;

  let text = String(reply || "").trim();

  // 去掉可能包裹整段的引号（模型偶尔会加）
  text = text.replace(/^["“”']+|["“”']+$/g, "").trim();

  const replacements = [
    // —— 现代翻译腔（含「作为AI，我…」这类开场的整段移除） ——
    [/我(很)?理解你的(感受|心情)/g, "娘亲都懂"],
    [/我能(够)?理解你/g, "娘亲都懂"],
    [/^(作为(一个)?\s*(AI|人工智能|语言模型|智能助手|智能体)|我是(一个)?(AI|人工智能|语言模型))[，,]?\s*/gi, ""],
    [/作为(一个)?\s*(AI|人工智能|语言模型|智能助手|智能体)[，,]?/gi, ""],
    [/我是(一个)?(AI|人工智能|语言模型)[，,]?/gi, ""],
    [/希望(能|可以)?帮到你/g, "娘亲陪着你"],
    [/希望(我|我的回答|这些)(能|可以)?(帮|帮助)到你/g, "娘亲陪着你"],
    [/希望(我的回答|这些)(对你有帮助)/g, "娘亲陪着你"],
    [/有什么(可以|我能)(帮|为)你/g, "想说什么"],

    // —— 三段式 / 报告体套话 ——
    [/首先[，,]?/g, ""],
    [/其次[，,]?/g, ""],
    [/最后[，,]?/g, ""],
    [/总的来说[，,]?/g, ""],
    [/综上所述[，,]?/g, ""],
    [/总而言之[，,]?/g, ""],
    [/需要(注意|强调)的是[，,]?/g, ""],
    [/值得(一提|注意的是)[，,]?/g, ""],
    [/综上[，,]?/g, ""],

    // —— 把「你的问题」这种诊断口吻转成角色口吻 ——
    [/你的问题(是|在于)/g, "小乖是不是"],
    [/你的情况(是|属于)/g, "你这会儿"],
    [/建议你(可以)?/g, "要不要"],
    [/你需要[，,]?/g, "要不要"],
    [/你应该[，,]?/g, ""],

    // —— 沿用 ciling 的反套话清单（这些在古风里同样刺） ——
    // 原则：这条清单只做「删除」，不做「替换成锚点」——
    // 替换成锚点会在长短句组合时把同一句话叠两次，读起来更假。
    [/慢慢深呼吸[，,]?/g, ""],
    [/深呼吸[，,]?/g, ""],
    [/(别急|不急)[，,]?先放松[。！!？?]?/g, ""],
    [/别急[，,]?/g, ""],
    [/先放松[，,]?/g, ""],
    [/慢慢来[，,]?/g, ""],
    [/放松一下[，,]?/g, ""],

    // —— 客服腔 ——
    [/系统(繁忙|异常)[，,]?请?稍(后|候)?再试/g, ""],
    [/请稍等[，,]?/g, ""],
    [/很抱歉[，,]?/g, ""],
    [/抱歉[，,]?/g, ""]
  ];

  for (const [pattern, replacement] of replacements) {
    text = text.replace(pattern, replacement);
  }

  // 收敛被替换后留下的空标点与多余空格
  text = text
    .replace(/([，、]){2,}/g, "$1")
    .replace(/([。！？!?]){2,}/g, "$1")
    .replace(/[，、]+(?=[。！？!?])/g, "")
    // 移除套话后可能留下悬空的残留主语（如「作为AI，我希望能帮到你」→「我娘亲陪着你」的「我」）
    .replace(/^我(?=娘亲|小乖|素心)/, "")
    .replace(/^[，、。！？；\s]+|[，、；\s]+$/g, "")
    .replace(/\s{2,}/g, "")
    .trim();

  // 清洗过头（整句被掏空）时，用锚点补一句，避免出现空回复
  if (text.length < 6) {
    text = `娘亲都懂，${anchor === "你刚说的这一句" ? "你刚说的" : anchor}这话，娘亲记下了。`;
  }

  return text;
}

/**
 * 长度收敛：规范要求气泡 2–3 行（约 80–120 字），提示词里写死 ≤60 字更稳。
 * 模型偶尔超长时，按句截断到 3 句且不超过 90 字。
 */
export function clampLength(reply, maxChars = 90, maxSentences = 3) {
  let text = String(reply || "").trim();
  if (!text) return text;

  const sentences = text.split(/(?<=[。！？!?～~])/).filter((item) => item.trim());
  if (sentences.length > maxSentences) {
    text = sentences.slice(0, maxSentences).join("");
  }

  if (text.length > maxChars) {
    const cut = text.slice(0, maxChars);
    const lastPunct = Math.max(
      cut.lastIndexOf("。"),
      cut.lastIndexOf("！"),
      cut.lastIndexOf("？"),
      cut.lastIndexOf("～")
    );
    text = lastPunct >= 20 ? cut.slice(0, lastPunct + 1) : `${cut}…`;
  }

  return text.trim();
}
