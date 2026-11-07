// ==========================================================
// 素心阁 · 环境变量加载器
// 直接复用 ciling-creation/server/env.js（无业务耦合）
// ==========================================================
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function parseEnvLine(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;

  const separator = trimmed.indexOf("=");
  if (separator === -1) return null;

  const key = trimmed.slice(0, separator).trim();
  let value = trimmed.slice(separator + 1).trim();
  if (!key) return null;

  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }

  return [key, value];
}

export function loadLocalEnv({ cwd = process.cwd(), env = process.env, fileName = ".env.local" } = {}) {
  const envPath = resolve(cwd, fileName);
  if (!existsSync(envPath)) {
    return { loaded: false, path: envPath, keys: [] };
  }

  const keys = [];
  const lines = readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const parsed = parseEnvLine(line);
    if (!parsed) continue;

    const [key, value] = parsed;
    // 已存在的系统环境变量优先，不被文件覆盖
    if (env[key] === undefined) {
      env[key] = value;
      keys.push(key);
    }
  }

  return { loaded: true, path: envPath, keys };
}
