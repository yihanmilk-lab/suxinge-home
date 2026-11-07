import assert from "node:assert/strict";
import test from "node:test";
import { qwenImage } from "./aiClients.js";

test("千问图片客户端使用服务端密钥并返回图片地址", async () => {
  let request;
  const result = await qwenImage({
    prompt: "春日木屋窗边的小白兔",
    env: {
      DASHSCOPE_API_KEY: "test-key",
      QWEN_IMAGE_MODEL: "qwen-image-test",
      QWEN_IMAGE_BASE_URL: "https://example.test/v1"
    },
    fetchImpl: async (url, options) => {
      request = { url, options };
      return new Response(JSON.stringify({ data: [{ url: "https://images.example.test/story.png" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }
  });
  assert.equal(request.url, "https://example.test/v1/images/generations");
  assert.equal(request.options.headers.Authorization, "Bearer test-key");
  assert.deepEqual(JSON.parse(request.options.body), {
    model: "qwen-image-test",
    prompt: "春日木屋窗边的小白兔",
    n: 1
  });
  assert.equal(result.imageUrl, "https://images.example.test/story.png");
});

test("千问没有返回 https 图片时拒绝结果", async () => {
  await assert.rejects(
    qwenImage({
      prompt: "测试",
      env: { DASHSCOPE_API_KEY: "test-key", QWEN_IMAGE_BASE_URL: "https://example.test/v1" },
      fetchImpl: async () => new Response(JSON.stringify({ data: [{ url: "http://unsafe.test/image.png" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    }),
    /有效的图片地址/
  );
});
