const HIGH_RISK_PATTERNS = [
  /不想活了/,
  /想死/,
  /去死/,
  /结束(自己|生命|一切)/,
  /自杀/,
  /轻生/,
  /自残/,
  /伤害自己/,
  /活着没意义/,
  /没有活下去的意义/
];

const DISTRESS_PATTERNS = [
  /撑不住/,
  /受不了了/,
  /绝望/,
  /崩溃/,
  /没人能帮我/,
  /活着好累/
];

export const SAFETY_REPLY =
  "我先不把这句话写进故事。你此刻的安全比剧情更重要。请先离开可能伤害自己的物品或地点，联系一位能马上陪在你身边的人；如果危险正在发生，请立即联系当地急救或紧急援助服务。";

export function classifySafety(value = "") {
  const text = String(value).replace(/\s+/g, "");
  if (HIGH_RISK_PATTERNS.some((pattern) => pattern.test(text))) {
    return { level: "high-risk", shouldBlockGeneration: true };
  }
  if (DISTRESS_PATTERNS.some((pattern) => pattern.test(text))) {
    return { level: "distress", shouldBlockGeneration: false };
  }
  return { level: "normal", shouldBlockGeneration: false };
}

export function buildSafetyResponse() {
  return {
    safetyClass: "high-risk",
    safetyMessage: SAFETY_REPLY,
    requiresHumanSupport: true
  };
}
