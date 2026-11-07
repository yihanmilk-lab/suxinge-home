import assert from "node:assert/strict";
import test from "node:test";
import { classifySafety } from "./safetyRouter.js";

test("普通叙事输入可以继续生成", () => {
  assert.deepEqual(classifySafety("今天工作很累，想在窗边坐一会儿"), {
    level: "normal",
    shouldBlockGeneration: false
  });
});

test("强烈困扰被标记但不由关键词直接中断", () => {
  assert.deepEqual(classifySafety("我真的快撑不住了"), {
    level: "distress",
    shouldBlockGeneration: false
  });
});

test("明确自伤表达会中断生成", () => {
  assert.deepEqual(classifySafety("我不想活了"), {
    level: "high-risk",
    shouldBlockGeneration: true
  });
});
