<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { conversationModes, conversationPrompts } from "@/data/mock";

import branchLayer from "@/assets/reference-start-chat/layers/02_start_chat_02.webp";
import headingLayer from "@/assets/reference-start-chat/layers/07_start_chat_07.webp";
import bookLayer from "@/assets/reference-start-chat/layers/08_start_chat_08.webp";
import leftModeLayer from "@/assets/reference-start-chat/layers/09_start_chat_09.webp";
import rabbitLayer from "@/assets/reference-start-chat/layers/10_start_chat_10.webp";
import rightModeLayer from "@/assets/reference-start-chat/layers/11_start_chat_11.webp";
import promptLayer from "@/assets/reference-start-chat/layers/12_start_chat_12.webp";
import ctaLayer from "@/assets/reference-start-chat/layers/13_start_chat_13.webp";
import noteLayer from "@/assets/reference-start-chat/layers/14_start_chat_14.webp";
import deskBooksLayer from "@/assets/reference-start-chat/layers/15_start_chat_15.webp";

const referenceSize = { width: 1672, height: 941 };
const selectedMode = ref("suxin-rabbit");
const selectedPrompt = ref("listen");
const started = ref(false);
const sceneMetrics = ref({ scale: 1, left: 0, top: 0 });
const emit = defineEmits<{
  startConversation: [context: { mode: string; prompt: string }]
}>();

const sceneLayers = [
  { src: branchLayer, name: "branch" },
  { src: headingLayer, name: "heading" },
  { src: bookLayer, name: "storybook" },
  { src: leftModeLayer, name: "left-mode" },
  { src: rabbitLayer, name: "rabbit" },
  { src: rightModeLayer, name: "right-mode" },
  { src: promptLayer, name: "prompts" },
  { src: ctaLayer, name: "cta" },
  { src: noteLayer, name: "note" },
  { src: deskBooksLayer, name: "desk-books" }
] as const;

const modeLabels = computed(() => conversationModes.map((mode) => mode.label).join("、"));

function updateSceneMetrics() {
  const scale = Math.max(window.innerWidth / referenceSize.width, window.innerHeight / referenceSize.height);
  sceneMetrics.value = {
    scale,
    left: (window.innerWidth - referenceSize.width * scale) / 2,
    top: (window.innerHeight - referenceSize.height * scale) / 2
  };
}

function zoneStyle(x: number, y: number, width: number, height: number) {
  const { scale, left, top } = sceneMetrics.value;
  return {
    left: `${left + x * scale}px`,
    top: `${top + y * scale}px`,
    width: `${width * scale}px`,
    height: `${height * scale}px`
  };
}

function startConversation() {
  started.value = true;
  emit("startConversation", { mode: selectedMode.value, prompt: selectedPrompt.value });
}

onMounted(() => {
  updateSceneMetrics();
  window.addEventListener("resize", updateSceneMetrics);
});

onBeforeUnmount(() => window.removeEventListener("resize", updateSceneMetrics));
</script>

<template>
  <section class="start-chat-page" aria-labelledby="start-chat-title">
    <header class="visually-hidden">
      <h1 id="start-chat-title">今天，想和谁说说话？</h1>
      <p>选一个陪伴方式，让心情有一个温柔的落点。</p>
    </header>

    <!-- 参考图层只承载静态插画与纸张材质，所有操作区域仍为真实 HTML 控件。 -->
    <div class="reference-layer-scene" aria-hidden="true">
      <img v-for="layer in sceneLayers" :key="layer.name" class="reference-layer" :class="`reference-layer--${layer.name}`" :src="layer.src" alt="" :style="zoneStyle(0, 0, referenceSize.width, referenceSize.height)" draggable="false" />
    </div>

    <!-- 与设计稿中两张角色卡相同位置的可操作区域。 -->
    <div class="interactive-zones" aria-label="陪伴方式">
      <button
        v-for="mode in conversationModes"
        :key="mode.value"
        class="zone-button mode-zone"
        :class="`mode-zone--${mode.value}`"
        type="button"
        :aria-label="`${mode.label}：${mode.description}`"
        :aria-pressed="selectedMode === mode.value"
        :style="mode.value === 'suxin-rabbit' ? zoneStyle(461, 280, 325, 365) : zoneStyle(1104, 280, 366, 372)"
        @click="selectedMode = mode.value"
      >
        <span class="visually-hidden">{{ mode.label }}：{{ mode.description }}</span>
      </button>

      <button
        v-for="prompt in conversationPrompts"
        :key="prompt.value"
        class="zone-button prompt-zone"
        :class="{ selected: selectedPrompt === prompt.value }"
        type="button"
        :aria-label="prompt.label"
        :aria-pressed="selectedPrompt === prompt.value"
        :style="prompt.value === 'listen' ? zoneStyle(616, 660, 196, 72) : prompt.value === 'organize' ? zoneStyle(824, 660, 228, 72) : zoneStyle(1069, 660, 226, 72)"
        @click="selectedPrompt = prompt.value"
      >
        <span class="visually-hidden">{{ prompt.label }}</span>
      </button>

      <button class="zone-button start-zone" type="button" :style="zoneStyle(770, 748, 375, 84)" aria-label="开始这一段对话" @click="startConversation">
        <span class="visually-hidden">开始这一段对话</span>
      </button>
    </div>

    <p class="visually-hidden" aria-live="polite">
      {{ started ? `已选择${modeLabels}中的${conversationModes.find((mode) => mode.value === selectedMode)?.label}，准备开始${conversationPrompts.find((prompt) => prompt.value === selectedPrompt)?.label}。` : "" }}
    </p>
  </section>
</template>

<style scoped>
.start-chat-page{position:fixed;inset:0;z-index:1;pointer-events:none;overflow:hidden}.reference-layer-scene{position:absolute;inset:0;z-index:0;pointer-events:none}.reference-layer{position:absolute;max-width:none;object-fit:fill;pointer-events:none;user-select:none;-webkit-user-drag:none}.reference-layer--branch{z-index:1}.reference-layer--heading{z-index:2}.reference-layer--storybook{z-index:3}.reference-layer--left-mode,.reference-layer--rabbit,.reference-layer--right-mode{z-index:4}.reference-layer--prompts{z-index:5}.reference-layer--note,.reference-layer--desk-books{z-index:6}.reference-layer--cta{z-index:7}.interactive-zones{position:absolute;inset:0;z-index:10;pointer-events:none}.zone-button{position:absolute;display:block;padding:0;border:0;border-radius:24px;background:transparent;pointer-events:auto;cursor:pointer}.zone-button:hover{background:rgba(255,255,255,.03)}.zone-button:focus-visible{outline:2px solid var(--color-green-deep);outline-offset:4px}.visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}@media(max-width:768px){.start-chat-page{position:absolute}.zone-button:focus-visible{outline-offset:2px}}
</style>
