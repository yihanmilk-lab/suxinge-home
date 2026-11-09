<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";

import { createMockReply, type MockConversationMessage } from "@/data/mock";
import { sendChat } from "@/api/ai";
import { apiUrl } from "@/api/base";
import {
  clearDeviceData, deleteConversation, getConversationMessages, getConversations,
  type ConversationSummary
} from '@/api/persistence';
import { useCompanionRoles } from '@/composables/useCompanionRoles';
import { useConversationHistory } from '@/composables/useConversationHistory';
import { useAccount } from '@/composables/useAccount';
import suxinRabbit from "@/assets/suxin-rabbit-transparent.png";

const referenceSize = { width: 1672, height: 941 };

const props = defineProps<{
  conversationContext?: { mode: string; prompt: string } | null;
}>();

const emit = defineEmits<{
  messageSubmit: [message: string];
  navigate: [key: string];
  account: [];
  drawing: [file: File];
  storyContext: [text: string];
}>();

type RecognitionResultEvent = Event & { resultIndex: number; results: ArrayLike<{ isFinal: boolean; [index: number]: { transcript: string } }> };
type RecognitionErrorEvent = Event & { error: string };
type RecognitionInstance = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: RecognitionResultEvent) => void) | null; onerror: ((event: RecognitionErrorEvent) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void; abort: () => void };
type RecognitionConstructor = new () => RecognitionInstance;
const voiceWindow = window as typeof window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
const Recognition = voiceWindow.SpeechRecognition || voiceWindow.webkitSpeechRecognition;
const voiceSupported = !!Recognition;
const speechSupported = typeof Audio !== 'undefined';
const listening = ref(false);
const voiceEnabled = ref(speechSupported);
const voiceNotice = ref('');
const voiceAwaitingGesture = ref(false);
const welcomeText = '你好呀，我是素心兔。很高兴见到你！今天，你想和我说说话，还是一起看看你的画呢？别着急，我会在这里陪着你。';
let recognition: RecognitionInstance | null = null;
let voiceBase = '';
let voiceFinal = '';
let voiceRequest: AbortController | null = null;
let voiceAudio: HTMLAudioElement | null = null;
let voiceObjectUrl: string | null = null;
let voiceRevision = 0;
let retryWelcome: (() => void) | null = null;
function clearWelcomeRetry() {
  if (retryWelcome) window.removeEventListener('pointerdown', retryWelcome, true);
  retryWelcome = null;
  voiceAwaitingGesture.value = false;
}
function stopSpeaking() {
  clearWelcomeRetry();
  voiceRevision += 1;
  voiceRequest?.abort(); voiceRequest = null;
  if (voiceAudio) { voiceAudio.pause(); voiceAudio.src = ''; voiceAudio = null; }
  if (voiceObjectUrl) { URL.revokeObjectURL(voiceObjectUrl); voiceObjectUrl = null; }
}
async function speak(text: string) {
  if (!voiceEnabled.value || !speechSupported || !text.trim()) return;
  stopSpeaking();
  const revision = voiceRevision;
  const request = new AbortController(); voiceRequest = request;
  try {
    const response = await fetch(apiUrl('/api/rabbit/voice'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.trim().slice(0, 1000) }), signal: request.signal,
    });
    if (!response.ok) throw new Error('voice unavailable');
    const blob = await response.blob();
    if (revision !== voiceRevision || !voiceEnabled.value) return;
    voiceObjectUrl = URL.createObjectURL(blob);
    const audio = new Audio(voiceObjectUrl); voiceAudio = audio;
    audio.onended = () => { if (revision === voiceRevision) stopSpeaking(); };
    try {
      await audio.play();
    } catch (error) {
      if (error instanceof Error && error.name === 'NotAllowedError' && revision === voiceRevision) {
        voiceNotice.value = '点一下页面，听兔兔和你打招呼。';
        voiceAwaitingGesture.value = true;
        retryWelcome = () => {
          clearWelcomeRetry();
          if (revision !== voiceRevision || !voiceEnabled.value) return;
          void audio.play().then(() => { voiceNotice.value = ''; }).catch(() => {
            voiceNotice.value = '兔兔的声音暂时播放不了，可以继续看文字。';
            stopSpeaking();
          });
        };
        window.addEventListener('pointerdown', retryWelcome, true);
        return;
      }
      throw error;
    }
  } catch (error) {
    if (!request.signal.aborted && revision === voiceRevision) {
      voiceNotice.value = '兔兔的声音暂时播放不了，可以继续看文字。';
      stopSpeaking();
    }
  } finally { if (voiceRequest === request) voiceRequest = null; }
}
function toggleVoice() {
  voiceEnabled.value = !voiceEnabled.value;
  voiceNotice.value = voiceEnabled.value ? '兔兔会读出接下来的回复。' : '兔兔的声音已关闭。';
  if (!voiceEnabled.value) stopSpeaking();
  else speak(welcomeText);
}
function toggleListening() {
  if (listening.value) { recognition?.stop(); return; }
  if (!Recognition) { voiceNotice.value = '这个浏览器暂不支持语音输入，请使用文字。'; return; }
  stopSpeaking(); voiceNotice.value = ''; voiceBase = message.value.trim(); voiceFinal = '';
  const current = new Recognition(); recognition = current;
  current.lang = 'zh-CN'; current.continuous = false; current.interimResults = true;
  current.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) voiceFinal += result[0].transcript;
      else interim += result[0].transcript;
    }
    message.value = [voiceBase, voiceFinal + interim].filter(Boolean).join(' ');
  };
  current.onerror = (event) => {
    const errors: Record<string,string> = { 'not-allowed': '麦克风权限未开启，请在浏览器设置中允许麦克风。', 'service-not-allowed': '浏览器的语音识别服务不可用，请使用文字输入。', 'network': '语音识别暂时无法连接网络，请重试或输入文字。', 'no-speech': '没有听清楚，再说一次好吗？', 'audio-capture': '没有找到可用的麦克风。' };
    voiceNotice.value = errors[event.error] || '语音识别暂时不可用，请重试或输入文字。';
  };
  current.onend = () => {
    if (recognition !== current) return;
    listening.value = false; recognition = null;
    message.value = [voiceBase, voiceFinal].filter(Boolean).join(' ');
    if (voiceFinal) voiceNotice.value = '听到啦，检查一下文字，再发送给兔兔。';
  };
  try { current.start(); listening.value = true; voiceNotice.value = '兔兔在听，说完后请检查文字。'; }
  catch { recognition = null; listening.value = false; voiceNotice.value = '麦克风暂时无法启动，请检查浏览器权限。'; }
}
const message = ref("");
const drawingInput = ref<HTMLInputElement | null>(null);
const rabbitMotion = ref(false);
function greetRabbit() {
  rabbitMotion.value = false;
  requestAnimationFrame(() => { rabbitMotion.value = true; });
  const greeting = '你好呀，我是素心兔！你想和我说说话，还是给我看一幅画？';
  messages.value.push({ id: crypto.randomUUID(), role: 'assistant', content: greeting });
  speak(greeting);
  void scrollTranscript();
}
function chooseDrawing(event: Event) {
  const target = event.target as HTMLInputElement; const file = target.files?.[0];
  if (file) emit('drawing', file);
  target.value = '';
}
const { profile } = useAccount();
const inputRef = ref<HTMLInputElement | null>(null);
const messages = ref<MockConversationMessage[]>([]);
const isSending = ref(false);
const pendingSends = ref(0);
const connectionNotice = ref("");
const sceneMetrics = ref({ scale: 1, left: 0, top: 0 });
const { roles, refreshRoles, forgetServerRoles } = useCompanionRoles();
const { preferences, checkingPreferences, persistenceNotice, loadPreferences, savePreferences } = useConversationHistory();
const roleId = ref('suxin-rabbit');
const activeRole = computed(() => roles.value.find(role => role.id === roleId.value));
const roleName = computed(() => activeRole.value?.name || '陪伴角色');
const conversationId = ref<string>();
const conversationList = ref<ConversationSummary[]>([]);
const panelOpen = ref(false);
const panelBusy = ref(false);
const historyLoading = ref(false);
const historyLoadingMore = ref(false);
const conversationListHasMore = ref(false);
const loadingConversation = ref(false);
const historyHasMore = ref(false);
const panelNotice = ref('');
const retentionDays = ref(30);
const transcriptRef = ref<HTMLDivElement | null>(null);
let conversationRevision = 0;
let sendRevision = 0;
let historyRevision = 0;
let memoryStartIndex = 0;
let disposed = false;

const recentStoryText = computed(() => [...messages.value.slice(memoryStartIndex)].reverse().find(item => item.role === 'user')?.content || '');

const placeholder = computed(
  () => props.conversationContext?.prompt || `和${roleName.value}说说你的想法……`,
);

function startNewConversation() {
  conversationRevision += 1;
  sendRevision += 1;
  isSending.value = false;
  loadingConversation.value = false;
  conversationId.value = undefined;
  historyHasMore.value = false;
  memoryStartIndex = 0;
  messages.value = [];
  connectionNotice.value = '';
}

function changeRole() {
  startNewConversation();
}

async function scrollTranscript() {
  await nextTick();
  if (transcriptRef.value) transcriptRef.value.scrollTop = transcriptRef.value.scrollHeight;
}

async function refreshHistory() {
  const revision = ++historyRevision;
  historyLoading.value = true;
  historyLoadingMore.value = false;
  try {
    const result = await getConversations();
    if (revision === historyRevision) {
      conversationList.value = result.conversations;
      conversationListHasMore.value = result.hasMore;
    }
  } catch (error) {
    if (revision === historyRevision) panelNotice.value = error instanceof Error ? error.message : '对话记录加载失败。';
  } finally {
    if (revision === historyRevision) historyLoading.value = false;
  }
}

async function loadMoreConversations() {
  const lastId = conversationList.value[conversationList.value.length - 1]?.id;
  if (!lastId || !conversationListHasMore.value || historyLoadingMore.value || historyLoading.value || panelBusy.value) return;
  const revision = historyRevision;
  historyLoadingMore.value = true;
  try {
    const result = await getConversations(lastId);
    if (revision !== historyRevision) return;
    const existing = new Set(conversationList.value.map(item => item.id));
    conversationList.value.push(...result.conversations.filter(item => !existing.has(item.id)));
    conversationListHasMore.value = result.hasMore;
  } catch (error) {
    if (revision === historyRevision) panelNotice.value = error instanceof Error ? error.message : '更多对话加载失败。';
  } finally { if (revision === historyRevision) historyLoadingMore.value = false; }
}

async function openRecords() {
  panelOpen.value = true;
  panelNotice.value = '';
  await loadPreferences();
  if (disposed) return;
  retentionDays.value = preferences.value?.retentionDays || 30;
  if (preferences.value) await refreshHistory();
}

async function changeHistoryPreference(event: Event) {
  const input = event.target as HTMLInputElement;
  const enable = input.checked;
  input.checked = preferences.value?.saveHistory || false;
  if (panelBusy.value || pendingSends.value > 0 || !preferences.value) return;
  if (!enable && !window.confirm('关闭保存后，已有服务端对话与安全分类记录会一并删除。确定关闭？')) return;
  panelBusy.value = true;
  panelNotice.value = '';
  try {
    await savePreferences(enable, retentionDays.value);
    // Opt-in starts a fresh thread so earlier unsaved messages are never uploaded.
    startNewConversation();
    if (!enable) {
      historyRevision += 1;
      conversationList.value = [];
      conversationListHasMore.value = false;
      historyLoading.value = false;
      historyLoadingMore.value = false;
    }
    panelNotice.value = enable ? '已开启。从新对话开始保存，之前的本机消息不会上传。' : '已关闭，已有服务端对话已删除。';
  } catch (error) { panelNotice.value = error instanceof Error ? error.message : '设置保存失败。'; }
  finally { panelBusy.value = false; }
}

async function changeRetention() {
  if (!preferences.value || panelBusy.value || pendingSends.value > 0) return;
  panelBusy.value = true;
  panelNotice.value = '';
  try {
    await savePreferences(preferences.value.saveHistory, retentionDays.value);
    panelNotice.value = '保存期限已更新。';
    await refreshHistory();
  } catch (error) {
    retentionDays.value = preferences.value.retentionDays;
    panelNotice.value = error instanceof Error ? error.message : '设置保存失败。';
  } finally { panelBusy.value = false; }
}

async function openConversation(conversation: ConversationSummary) {
  if (panelBusy.value) return;
  startNewConversation();
  const revision = conversationRevision;
  loadingConversation.value = true;
  panelNotice.value = '';
  try {
    const result = await getConversationMessages(conversation.id);
    if (revision !== conversationRevision) return;
    roleId.value = conversation.roleId;
    conversationId.value = conversation.id;
    messages.value = result.messages.map(item => ({
      id: item.id, role: item.from === 'me' ? 'user' : 'assistant', content: item.text
    }));
    historyHasMore.value = result.hasMore;
    panelOpen.value = false;
    await scrollTranscript();
  } catch (error) {
    if (revision === conversationRevision) panelNotice.value = error instanceof Error ? error.message : '对话加载失败。';
  } finally { if (revision === conversationRevision) loadingConversation.value = false; }
}

async function loadEarlierMessages() {
  const id = conversationId.value;
  const first = messages.value[0]?.id;
  if (!id || !first || loadingConversation.value || isSending.value) return;
  const revision = conversationRevision;
  loadingConversation.value = true;
  try {
    const result = await getConversationMessages(id, first);
    if (revision !== conversationRevision) return;
    const earlierMessages = result.messages.map(item => ({
      id: item.id, role: item.from === 'me' ? 'user' as const : 'assistant' as const, content: item.text
    }));
    if (memoryStartIndex > 0) memoryStartIndex += earlierMessages.length;
    messages.value.unshift(...earlierMessages);
    historyHasMore.value = result.hasMore;
  } catch (error) {
    if (revision === conversationRevision) connectionNotice.value = error instanceof Error ? error.message : '较早消息加载失败。';
  } finally { if (revision === conversationRevision) loadingConversation.value = false; }
}

async function removeConversation(conversation: ConversationSummary) {
  if (panelBusy.value || pendingSends.value > 0 || !window.confirm(`删除对话「${conversation.title}」及其中全部消息？`)) return;
  panelBusy.value = true;
  panelNotice.value = '';
  try {
    await deleteConversation(conversation.id);
    if (conversationId.value === conversation.id) startNewConversation();
    await refreshHistory();
    panelNotice.value = '对话已删除。';
  } catch (error) { panelNotice.value = error instanceof Error ? error.message : '删除失败。'; }
  finally { panelBusy.value = false; }
}

async function clearAllRecords() {
  if (panelBusy.value || pendingSends.value > 0 || !window.confirm('删除当前身份对应的全部服务端角色、对话和安全分类记录，并关闭历史保存？本机草稿与作品会保留。此操作无法撤销。')) return;
  panelBusy.value = true;
  panelNotice.value = '';
  try {
    await clearDeviceData();
    historyRevision += 1;
    conversationList.value = [];
    conversationListHasMore.value = false;
    historyLoading.value = false;
    historyLoadingMore.value = false;
    startNewConversation();
    forgetServerRoles();
    roleId.value = 'suxin-rabbit';
    await loadPreferences();
    retentionDays.value = preferences.value?.retentionDays || 30;
    panelNotice.value = '服务端记录已全部删除，历史保存已关闭。';
  } catch (error) { panelNotice.value = error instanceof Error ? error.message : '清除失败，请重试。'; }
  finally { panelBusy.value = false; }
}

function formatDate(date: string) {
  return new Date(date).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function updateSceneMetrics() {
  const scale = Math.max(
    window.innerWidth / referenceSize.width,
    window.innerHeight / referenceSize.height,
  );

  sceneMetrics.value = {
    scale,
    left: (window.innerWidth - referenceSize.width * scale) / 2,
    top: (window.innerHeight - referenceSize.height * scale) / 2,
  };
}

function zoneStyle(x: number, y: number, width: number, height: number) {
  const { scale, left, top } = sceneMetrics.value;
  return {
    left: `${left + x * scale}px`,
    top: `${top + y * scale}px`,
    width: `${width * scale}px`,
    height: `${height * scale}px`,
  };
}

async function chooseAction(label: string) {
  if (label === "开始故事") {
    emit("navigate", "story");
    return;
  }
  if (label === "上传我的画") {
    drawingInput.value?.click();
    return;
  }
  if (label === "和小兔聊聊") { inputRef.value?.focus(); return; }
  message.value = label;
  await nextTick();
  inputRef.value?.focus();
}

async function submitMessage() {
  const value = message.value.trim();
  if (!value || listening.value || isSending.value || loadingConversation.value || checkingPreferences.value || panelBusy.value) {
    inputRef.value?.focus();
    return;
  }

  messages.value.push({ id: `${Date.now()}-user`, role: "user", content: value });
  emit("messageSubmit", value);
  message.value = "";

  isSending.value = true;
  pendingSends.value += 1;
  const revision = conversationRevision;
  const turn = ++sendRevision;
  const selectedRole = activeRole.value;
  connectionNotice.value = "";
  void scrollTranscript();
  try {
    const result = await sendChat({
      message: value,
      roleId: roleId.value,
      conversationId: conversationId.value,
      customRole: selectedRole && !selectedRole.savedRemotely ? {
        id: selectedRole.id, name: selectedRole.name, tagline: selectedRole.description,
        speakingStyle: selectedRole.speakingStyle, relation: selectedRole.salutation
      } : undefined,
      history: messages.value.slice(memoryStartIndex).map((item) => ({
        from: item.role === "user" ? "me" : "role",
        text: item.content
      }))
    });
    if (revision !== conversationRevision) return;
    if (result.conversationId) conversationId.value = result.conversationId;
    messages.value.push({
      id: `${Date.now()}-assistant`,
      role: "assistant",
      content: result.reply
    });
    speak(result.reply);
    if (result.requiresHumanSupport || result.safetyClass === 'high-risk') {
      // Keep the response visible without passing the blocked input into later AI memory.
      memoryStartIndex = messages.value.length;
      connectionNotice.value = result.safetyMessage || '安全支持回复已显示，这段内容不会保存到历史记录。';
    } else if (preferences.value?.saveHistory && !result.persisted) {
      connectionNotice.value = '本次回复已收到，但对话未能保存。请检查记录服务后重试。';
    }
    if (result.persisted && panelOpen.value) void refreshHistory();
  } catch {
    if (revision !== conversationRevision) return;
    connectionNotice.value = `${roleName.value}暂时没接上，先显示本地陪伴回复。本次消息未保存。`;
    messages.value.push({
      id: `${Date.now()}-assistant-mock`,
      role: "assistant",
      content: createMockReply(value, props.conversationContext?.mode),
    });
  } finally {
    pendingSends.value -= 1;
    if (turn === sendRevision) {
      isSending.value = false;
      void scrollTranscript();
    }
  }
}

onMounted(async () => {
  updateSceneMetrics();
  window.addEventListener("resize", updateSceneMetrics);
  if (voiceEnabled.value) void speak(welcomeText);
  await loadPreferences();
  if (disposed) return;
  retentionDays.value = preferences.value?.retentionDays || 30;
  await refreshRoles();
});

onBeforeUnmount(() => {
  disposed = true;
  recognition?.abort(); recognition = null; stopSpeaking();
  conversationRevision += 1;
  historyRevision += 1;
  sendRevision += 1;
  window.removeEventListener("resize", updateSceneMetrics);
});
</script>

<template>
  <section class="home-page immersive-home" aria-label="素心兔的家">
    <div class="welcome-light" aria-hidden="true"></div>
    <header class="scene-brand"><span>✿</span><div><strong>素心阁</strong><small>和素心兔一起，把想象变成故事</small></div></header>
    <button v-if="speechSupported" class="scene-voice-toggle" type="button" :aria-pressed="voiceEnabled" @click="toggleVoice">{{ voiceEnabled ? "♪ 兔兔声音：开" : "♪ 开启兔兔声音" }}</button>
    <button class="scene-records" type="button" :disabled="checkingPreferences" @click="openRecords">☼ &nbsp;记录与设置</button>
    <div class="scene-sparkles" aria-hidden="true"><i>✦</i><i>✧</i><i>✿</i></div>
    <div class="rabbit-stage">
      <div class="rabbit-shadow"></div>
      <img class="immersive-rabbit" :class="{ 'is-waving': rabbitMotion, 'is-thinking': isSending }" role="button" tabindex="0" aria-label="点击和素心兔打招呼" @click="greetRabbit" @keydown.enter.prevent="greetRabbit" @keydown.space.prevent="greetRabbit" @animationend="rabbitMotion = false" :src="suxinRabbit" alt="" draggable="false" />
      <span class="rabbit-hint">轻轻点我一下 ✨</span>
    </div>
    <div class="story-greeting" aria-live="polite">
      <span class="speaker-name">✿ 素心兔</span>
      <div ref="transcriptRef" class="scene-transcript" aria-label="对话内容">
        <p v-if="!messages.length">你好呀，我是素心兔。很高兴见到你！<br>今天，你想和我说说话，还是一起看看你的画呢？</p>
        <button v-if="historyHasMore" type="button" class="earlier-messages" :disabled="loadingConversation || isSending" @click="loadEarlierMessages">查看更早消息</button>
        <p v-for="item in messages" :key="item.id" :class="{ 'my-message': item.role === 'user' }"><small>{{ item.role === 'user' ? '我' : '素心兔' }}</small>{{ item.content }}</p>
        <p v-if="isSending" class="thinking-copy">让我想一想……</p>
      </div>
      <p v-if="connectionNotice || persistenceNotice" class="scene-status" role="status">{{ connectionNotice || persistenceNotice }}</p>
      <button v-if="recentStoryText && !isSending" class="continue-story" type="button" @click="emit('storyContext', recentStoryText)">把这句话变成故事 →</button>
    </div>
    <aside v-if="panelOpen" class="history-panel" aria-labelledby="history-panel-title">
      <header class="history-panel-heading">
        <h2 id="history-panel-title">记录与隐私</h2>
        <button type="button" aria-label="关闭记录面板" @click="panelOpen = false">×</button>
      </header>
      <p v-if="profile?.authenticated" class="history-explanation">已登录 {{ profile.username }}。开启保存后，聊天与角色会关联此账号，可在其他设备登录后查看。创作作品仍仅保存在本机。</p>
      <p v-else class="history-explanation">当前为访客。记录仅关联此浏览器身份，清除 Cookie 后无法找回。注册账号可保留已保存的访客聊天与角色。<button type="button" @click="emit('account')">登录 / 注册</button></p>
      <div v-if="preferences" class="history-preferences">
        <label class="history-toggle">
          <span>保存之后的对话</span>
          <input type="checkbox" :checked="preferences.saveHistory" :disabled="panelBusy || checkingPreferences || pendingSends > 0" @change="changeHistoryPreference" />
        </label>
        <p>默认关闭。开启时会开始一段新对话，不会上传之前的本机消息。关闭后删除已有服务端对话。</p>
        <label class="retention-select">保存期限
          <select v-model.number="retentionDays" :disabled="panelBusy || checkingPreferences || pendingSends > 0" @change="changeRetention">
            <option :value="7">7 天</option>
            <option :value="30">30 天</option>
            <option :value="90">90 天</option>
            <option :value="365">365 天</option>
            <option v-if="![7, 30, 90, 365].includes(retentionDays)" :value="retentionDays">{{ retentionDays }} 天</option>
          </select>
        </label>
      </div>
      <p v-else class="history-empty">{{ persistenceNotice || '正在连接记录服务……' }}</p>
      <p v-if="panelNotice" class="history-notice" role="status">{{ panelNotice }}</p>
      <div class="history-list-heading">
        <h3>已保存的对话</h3>
        <button type="button" :disabled="historyLoading || panelBusy || !preferences" @click="refreshHistory">刷新</button>
      </div>
      <p v-if="historyLoading" class="history-empty" role="status">正在加载记录……</p>
      <ul v-else-if="conversationList.length" class="history-list">
        <li v-for="conversation in conversationList" :key="conversation.id" :class="{ 'history-active': conversation.id === conversationId }">
          <button class="history-open" type="button" :disabled="panelBusy || loadingConversation" @click="openConversation(conversation)">
            <strong>{{ conversation.title || '一段新的对话' }}</strong>
            <span>{{ formatDate(conversation.updatedAt) }}</span>
          </button>
          <button class="history-delete" type="button" :disabled="panelBusy || loadingConversation || pendingSends > 0" :aria-label="`删除对话 ${conversation.title}`" @click="removeConversation(conversation)">删除</button>
        </li>
      </ul>
      <p v-else class="history-empty">{{ preferences?.saveHistory ? '还没有保存的对话。和陪伴角色说句话吧。' : '尚未开启对话保存。当前对话仅在本页显示。' }}</p>
      <button v-if="conversationListHasMore" type="button" :disabled="historyLoading || historyLoadingMore || panelBusy" @click="loadMoreConversations">{{ historyLoadingMore ? '正在加载……' : '加载更多对话' }}</button>
      <button type="button" class="clear-records-button" :disabled="!preferences || panelBusy || pendingSends > 0 || loadingConversation" @click="clearAllRecords">{{ panelBusy ? '正在处理……' : '清除全部服务端记录' }}</button>
      <p class="history-footnote">清除包括已上传的角色、对话、作品和安全分类记录。仅在本机的旧角色和作品会保留。</p>
    </aside>


    <input ref="drawingInput" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="chooseDrawing" />
    <div class="scene-dock">
      <div class="scene-actions" aria-label="和素心兔一起">
        <button class="scene-action scene-action--primary" type="button" @click="chooseAction('上传我的画')"><span>✎</span><div><strong>给你看我的画</strong><small>让画里的故事动起来</small></div></button>
        <button class="scene-action" type="button" @click="chooseAction('开始故事')"><span>✧</span><div><strong>一起听故事</strong><small>走进我们的故事世界</small></div></button>
      </div>
      <form class="scene-composer" aria-label="发送消息" @submit.prevent="submitMessage">
        <button class="mic-button" type="button" :aria-label="listening ? '停止语音输入' : '开始语音输入'" :aria-pressed="listening" :disabled="isSending" @click="toggleListening">{{ listening ? "■" : "🎙" }}</button><input id="message-input" ref="inputRef" v-model="message" type="text" :placeholder="placeholder" aria-label="对话内容" />
        <button type="submit" aria-label="发送消息" :disabled="listening || isSending || checkingPreferences || loadingConversation || panelBusy">➜</button>
      </form>
      <p class="scene-footer" role="status">{{ voiceNotice || (voiceSupported ? "点麦克风说话，语音由浏览器识别；检查文字后发送 ✿" : "此浏览器暂不支持语音输入，你可以打字告诉兔兔 ✿") }} <button v-if="voiceAwaitingGesture" type="button" @click="retryWelcome?.()">▶ 听兔兔打招呼</button></p>
    </div>
  </section>
</template>

<style scoped lang="scss">
.home-page {
  position: fixed;
  z-index: 1;
  inset: 0;
  overflow: hidden;
  color: var(--home-ink);
  pointer-events: none;
}

.reference-scene {
  position: absolute;
  z-index: 0;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.paper-panel {
  position: absolute;
  max-width: none;
  pointer-events: none;
  user-select: none;
}

.paper-panel {
  z-index: 1;
  border: 1px solid rgba(201, 160, 106, 0.28);
  border-radius: 7px 8px 12px 10px;
  background:
    radial-gradient(circle at 19% 17%, rgba(226, 205, 166, 0.16) 0 1px, transparent 1.5px),
    radial-gradient(circle at 71% 63%, rgba(199, 172, 126, 0.11) 0 1px, transparent 1.5px),
    linear-gradient(115deg, rgba(255, 253, 245, 0.96), rgba(252, 245, 229, 0.93));
  background-size: 22px 22px, 27px 27px, auto;
  box-shadow:
    0 10px 26px rgba(91, 59, 25, 0.12),
    inset 0 0 0 2px rgba(255, 255, 255, 0.48);
}

.desktop-heading {
  position: absolute;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #442015;
  font-family: var(--font-serif);
  text-align: center;
}

.desktop-heading p {
  display: flex;
  align-items: center;
  gap: 13px;
  margin: 0 0 10px;
  font-size: clamp(8px, 0.74vw, 13px);
  letter-spacing: 0.18em;
}

.desktop-heading p span {
  width: 52px;
  height: 1px;
  background: #e58c68;
}

.desktop-heading h2 {
  margin: 0;
  font-size: clamp(36px, 3.65vw, 64px);
  font-weight: 700;
  letter-spacing: 0.06em;
  line-height: 1.12;
}

.desktop-heading small {
  margin-top: 10px;
  color: #8c6656;
  font-size: clamp(14px, 1.35vw, 23px);
  letter-spacing: 0.08em;
}

.conversation-transcript {
  position: absolute;
  z-index: 6;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow: auto;
  padding: 8px 14px;
  scrollbar-width: thin;
  pointer-events: auto;
}

.conversation-bubble {
  max-width: 70%;
  margin: 0;
  padding: 10px 16px;
  border: 1px solid rgba(196, 157, 111, 0.28);
  border-radius: 18px;
  background: rgba(255, 252, 246, 0.92);
  box-shadow: 0 3px 10px rgba(99, 64, 31, 0.07);
  color: #5c2a1d;
  font-family: var(--font-serif);
  font-size: clamp(13px, 1vw, 17px);
  line-height: 1.55;
}

.conversation-bubble span {
  display: block;
  margin-bottom: 2px;
  color: #9a684b;
  font-size: 0.8em;
}

.conversation-bubble--user {
  align-self: flex-end;
  border-color: rgba(144, 172, 94, 0.32);
  background: rgba(242, 247, 224, 0.94);
  text-align: right;
}

.conversation-bubble--assistant {
  align-self: flex-start;
}

.chat-status {
  position: absolute;
  z-index: 6;
  margin: 0;
  color: rgba(111, 78, 61, 0.72);
  font-family: var(--font-serif);
  font-size: 12px;
  text-align: center;
  pointer-events: none;
}

.conversation-toolbar {
  position: absolute;
  z-index: 12;
  display: flex;
  align-items: center;
  gap: 10px;
  color: #74513e;
  font-family: var(--font-serif);
  font-size: 12px;
  pointer-events: auto;
}

.conversation-toolbar button,
.conversation-toolbar select,
.history-panel button,
.history-panel select,
.earlier-messages {
  border: 1px solid rgba(176, 137, 93, 0.4);
  border-radius: 10px;
  padding: 6px 10px;
  background: #fffbf2;
  color: #642f20;
  font: inherit;
  cursor: pointer;
}

.conversation-toolbar button:disabled,
.conversation-toolbar select:disabled,
.history-panel button:disabled,
.history-panel select:disabled {
  cursor: wait;
  opacity: 0.55;
}

.companion-select {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 7px;
}

.companion-select select {
  max-width: 140px;
  min-width: 80px;
}

.earlier-messages {
  align-self: center;
  font-size: 12px;
}

.history-panel {
  position: fixed;
  z-index: 40;
  top: 24px;
  right: 24px;
  bottom: 24px;
  width: min(380px, calc(100vw - 32px));
  overflow: auto;
  padding: 23px;
  border: 1px solid rgba(176, 137, 93, 0.48);
  border-radius: 18px;
  background: #fffaf0;
  box-shadow: 0 16px 50px rgba(87, 51, 24, 0.22);
  color: #5f3624;
  font-family: var(--font-serif);
  font-size: 14px;
  line-height: 1.6;
  pointer-events: auto;
}

.history-panel-heading,
.history-list-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.history-panel-heading h2 {
  margin: 0;
  font-size: 23px;
}

.history-panel-heading > button {
  width: 34px;
  height: 34px;
  padding: 0;
  font: 24px Arial, sans-serif;
}

.history-explanation,
.history-preferences p,
.history-footnote {
  color: #8a6b55;
  font-size: 12px;
}

.history-preferences {
  margin: 20px 0;
  padding: 16px;
  border: 1px solid #e8d9be;
  border-radius: 12px;
  background: #f8f5e9;
}

.history-toggle,
.retention-select {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.history-toggle input {
  width: 19px;
  height: 19px;
  accent-color: #7f9f4b;
}

.history-list-heading h3 {
  font-size: 16px;
}

.history-notice {
  padding: 10px 12px;
  border-radius: 9px;
  background: #f0ead8;
  font-size: 13px;
}

.history-list {
  display: grid;
  gap: 9px;
  margin: 0 0 24px;
  padding: 0;
  list-style: none;
}

.history-list li {
  display: flex;
  align-items: center;
  border: 1px solid #eadcc7;
  border-radius: 11px;
  background: #fffdf8;
}

.history-list .history-active {
  border-color: #a3b77d;
  background: #f6f7eb;
}

.history-list .history-open {
  display: grid;
  min-width: 0;
  flex: 1;
  padding: 12px;
  border: 0;
  background: transparent;
  text-align: left;
}

.history-open strong {
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-open span {
  color: #96775f;
  font-size: 11px;
}

.history-list .history-delete {
  margin-right: 7px;
  border: 0;
  background: transparent;
  color: #956248;
  font-size: 12px;
}

.history-empty {
  margin: 15px 0 24px;
  color: #8a6b55;
  font-size: 13px;
}

.history-panel .clear-records-button {
  width: 100%;
  margin-top: 10px;
  color: #9a4934;
}

.rabbit-illustration {
  position: absolute;
  z-index: 5;
  max-width: none;
  object-fit: cover;
  object-position: center;
  mix-blend-mode: multiply;
  pointer-events: auto;
  cursor: pointer;
  user-select: none;
  -webkit-mask-image: radial-gradient(ellipse 67% 78% at 50% 51%, #000 62%, transparent 100%);
  mask-image: radial-gradient(ellipse 67% 78% at 50% 51%, #000 62%, transparent 100%);
  -webkit-user-drag: none;
}

.rabbit-illustration--wave { animation: rabbit-wave .65s ease; }
.rabbit-illustration--thinking { animation: rabbit-breathe 1.4s ease-in-out infinite; }
@keyframes rabbit-wave { 25% { transform: rotate(-5deg) translateY(-6px); } 60% { transform: rotate(5deg) translateY(-4px); } }
@keyframes rabbit-breathe { 50% { transform: translateY(-5px); } }
@media (prefers-reduced-motion: reduce) { .rabbit-illustration--wave, .rabbit-illustration--thinking { animation: none; } }
.gentle-note {
  position: absolute;
  z-index: 3;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 28px 28px 22px 36px;
  border: 1px solid rgba(190, 145, 88, 0.3);
  background:
    radial-gradient(circle at 20% 20%, rgba(206, 173, 119, 0.16) 0 1px, transparent 1.5px),
    linear-gradient(135deg, rgba(255, 247, 225, 0.97), rgba(249, 232, 197, 0.96));
  background-size: 19px 19px, auto;
  box-shadow: 0 9px 20px rgba(90, 55, 21, 0.15);
  color: #8b361e;
  font-family: var(--font-serif);
  letter-spacing: 0.08em;
  line-height: 1.7;
  pointer-events: none;
  transform: rotate(-4deg);
  transform-origin: top center;
}

.gentle-note::before {
  position: absolute;
  top: -12px;
  right: 48px;
  width: 10px;
  height: 28px;
  border-radius: 6px;
  background: linear-gradient(90deg, #b9783d, #e2ad66 55%, #95602f);
  box-shadow: 0 2px 4px rgba(76, 46, 20, 0.25);
  content: "";
}

.gentle-note strong {
  font-size: clamp(15px, 1.2vw, 22px);
  font-weight: 600;
}

.gentle-note__sun {
  position: absolute;
  top: 25px;
  left: 28px;
  color: #ee6f35;
  font-family: Arial, sans-serif;
  font-size: clamp(24px, 2vw, 36px);
}

.mobile-copy {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
}

.home-actions {
  position: absolute;
  z-index: 10;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  pointer-events: auto;
}

.home-action-button {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 0 14px;
  border: 1px solid rgba(176, 137, 93, 0.42);
  border-radius: 999px;
  background: rgba(255, 250, 241, 0.98);
  box-shadow:
    0 6px 14px rgba(107, 71, 37, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.95);
  color: #642918;
  cursor: pointer;
  font-family: var(--font-serif);
  font-size: clamp(14px, 1.15vw, 20px);
  letter-spacing: 0.04em;
  transition: transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
}

.home-action-button:hover,
.home-action-button:focus-visible {
  border-color: rgba(126, 157, 78, 0.82);
  outline: none;
  box-shadow:
    0 8px 18px rgba(92, 113, 54, 0.16),
    inset 0 0 0 2px rgba(154, 182, 100, 0.12);
  transform: translateY(-2px);
}

.home-action-button:active {
  transform: scale(0.985);
}

.home-action-icon {
  color: #7d321e;
  font-family: var(--font-sans);
  font-size: 1.4em;
  line-height: 1;
}

.home-composer {
  position: absolute;
  z-index: 11;
  display: flex;
  align-items: center;
  padding: 7px 8px 7px 38px;
  border: 1px solid rgba(210, 180, 141, 0.82);
  border-radius: 999px;
  background: #fff;
  box-shadow:
    0 10px 25px rgba(98, 59, 29, 0.14),
    inset 0 1px 0 rgba(255, 255, 255, 0.98);
  pointer-events: auto;
}

.home-composer input {
  min-width: 0;
  flex: 1;
  border: 0;
  outline: 0;
  background: transparent;
  color: #512417;
  font-family: var(--font-serif);
  font-size: clamp(15px, 1.15vw, 19px);
  letter-spacing: 0.04em;
}

.home-composer input::placeholder {
  color: rgba(110, 80, 70, 0.62);
  opacity: 1;
}

.home-composer button {
  display: grid;
  height: 100%;
  aspect-ratio: 1;
  place-items: center;
  border: 0;
  border-radius: 50%;
  background: linear-gradient(145deg, #a9c66d, #7f9f4b);
  box-shadow:
    0 5px 14px rgba(85, 112, 50, 0.29),
    inset 0 1px 1px rgba(255, 255, 255, 0.44);
  color: #fff;
  cursor: pointer;
  font-family: Arial, sans-serif;
  font-size: clamp(36px, 3.1vw, 52px);
  font-weight: 300;
  line-height: 0;
  transition: transform 150ms ease, filter 150ms ease;
}

.home-composer button span {
  display: block;
  margin-top: -5px;
}

.home-composer button:hover,
.home-composer button:focus-visible {
  outline: 3px solid rgba(255, 255, 255, 0.88);
  outline-offset: -5px;
  filter: brightness(1.04);
  transform: scale(1.035);
}

.home-composer button:active {
  transform: scale(0.97);
}

.home-composer button:disabled {
  cursor: wait;
  filter: saturate(0.72);
  opacity: 0.78;
}

@media (max-width: 768px) {
  .home-page {
    position: absolute;
    inset: 52px 0 0;
    min-height: calc(100dvh - 52px);
    overflow: hidden;
  }

  .desktop-heading,
  .rabbit-illustration,
  .gentle-note,
  .paper-panel {
    display: none;
  }

  .conversation-toolbar {
    top: 168px !important;
    right: 18px !important;
    left: 18px !important;
    width: auto !important;
    height: 36px !important;
    gap: 6px;
    font-size: 11px;
  }

  .companion-select {
    gap: 4px;
    font-size: 0;
  }

  .companion-select select {
    max-width: 120px;
    min-width: 72px;
    padding: 6px;
    font-size: 12px;
  }

  .conversation-transcript {
    top: 218px !important;
    right: 16px !important;
    bottom: 182px;
    left: 16px !important;
    width: auto !important;
    height: auto !important;
  }

  .chat-status {
    top: auto !important;
    right: 18px !important;
    bottom: 152px;
    left: 18px !important;
    width: auto !important;
    height: auto !important;
    font-size: 11px;
  }

  .history-panel {
    top: 62px;
    right: 12px;
    bottom: 12px;
    width: calc(100vw - 24px);
    padding: 18px;
  }

  .mobile-copy {
    position: absolute;
    z-index: 5;
    top: 28px;
    right: 18px;
    left: 18px;
    width: auto;
    height: auto;
    overflow: visible;
    clip: auto;
    clip-path: none;
    color: #4e2116;
    text-align: center;
    white-space: normal;
  }

  .mobile-copy p {
    margin: 0 0 8px;
    font-family: var(--font-serif);
    font-size: 10px;
    letter-spacing: 0.18em;
  }

  .mobile-copy h1 {
    margin: 0;
    font-family: var(--font-serif);
    font-size: clamp(31px, 9vw, 44px);
    letter-spacing: 0.08em;
  }

  .mobile-copy span {
    display: block;
    margin-top: 8px;
    font-family: var(--font-serif);
    font-size: 13px;
  }

  .home-actions,
  .home-composer {
    right: 18px !important;
    left: 18px !important;
    width: auto !important;
  }

  .home-actions {
    top: auto !important;
    bottom: 96px;
    height: 48px !important;
    gap: 8px;
  }

  .home-action-button {
    gap: 5px;
    padding: 0 7px;
    font-size: 13px;
  }

  .home-composer {
    top: auto !important;
    bottom: 22px;
    height: 62px !important;
    padding: 6px 7px 6px 20px;
  }

  .home-composer input {
    font-size: 14px;
  }

  .home-composer button {
    width: 48px;
    height: 48px;
    font-size: 36px;
  }
}

@media (max-width: 420px) {
  .conversation-transcript {
    top: 210px !important;
    bottom: 266px;
  }

  .chat-status {
    bottom: 232px;
  }

  .home-actions {
    bottom: 94px;
    height: 132px !important;
    grid-template-columns: 1fr;
  }
}
</style>

<style scoped>
.immersive-home{pointer-events:auto;position:fixed;inset:0;z-index:3;overflow:hidden;background:transparent;color:#573b2b;animation:scene-arrive 1.1s ease both}
.welcome-light{position:absolute;inset:0;background:linear-gradient(90deg,rgba(255,248,231,.10),transparent 35%,rgba(255,250,236,.14)),linear-gradient(0deg,rgba(79,52,25,.18),transparent 30%);pointer-events:none}
.scene-brand{position:absolute;top:4%;left:5%;display:flex;align-items:center;gap:10px;color:#67452d;text-shadow:0 1px 12px #fff8dc}.scene-brand>span{font-size:32px;color:#91a76b}.scene-brand strong,.scene-brand small{display:block}.scene-brand strong{font-family:var(--font-serif);font-size:28px;letter-spacing:.18em}.scene-brand small{margin-top:4px;font-size:12px;letter-spacing:.08em}
.scene-records{position:absolute;top:5%;right:5%;padding:10px 17px;border:1px solid #e1d1b4;border-radius:100px;background:#fffcf1d9;color:#765c43;cursor:pointer;box-shadow:0 5px 18px #70552b1a}
.rabbit-stage{position:absolute;left:48%;bottom:23%;width:min(32vw,440px);height:min(51vh,480px);transform:translateX(-50%);display:flex;align-items:flex-end;justify-content:center}.immersive-rabbit{position:relative;height:100%;max-width:100%;object-fit:contain;cursor:pointer;filter:drop-shadow(0 18px 15px #5b482a39);animation:rabbit-breathe 4s ease-in-out infinite;transform-origin:bottom center}.immersive-rabbit.is-waving{animation:rabbit-wave .6s ease}.immersive-rabbit.is-thinking{animation:rabbit-breathe 1.4s ease-in-out infinite}.rabbit-shadow{position:absolute;bottom:0;width:70%;height:8%;background:#60462c38;filter:blur(14px);border-radius:50%}.rabbit-hint{position:absolute;right:-12%;bottom:29%;padding:8px 13px;border-radius:20px;background:#fff9e8cf;color:#82664c;font-size:12px;white-space:nowrap}
.story-greeting{position:absolute;left:8%;top:25%;width:min(29vw,390px);padding:23px 25px;border:1px solid #fffdf4;border-radius:24px 24px 24px 7px;background:#fffaf0e8;box-shadow:0 15px 40px #6c4e2824;animation:bubble-arrive .7s .4s ease both}.speaker-name{display:block;margin-bottom:12px;color:#829958;font-size:14px;font-weight:bold}.scene-transcript{max-height:25vh;overflow:auto;line-height:1.8;font-size:17px}.scene-transcript p+p{margin-top:12px}.scene-transcript small{display:block;color:#9c886e;font-size:11px}.my-message{color:#8a735a}.thinking-copy{color:#8f9d71}.scene-status{font-size:12px;color:#966b50;margin-top:8px}.continue-story{margin-top:12px;border:0;background:none;color:#789647;cursor:pointer;font-weight:bold}.earlier-messages{border:0;background:none;color:#829958;cursor:pointer}
.scene-dock{position:absolute;bottom:3%;left:50%;transform:translateX(-50%);width:min(740px,90vw)}.scene-actions{display:flex;justify-content:center;gap:12px;margin-bottom:12px}.scene-action{display:flex;align-items:center;gap:12px;min-width:215px;padding:11px 20px;border:1px solid #e5d8be;border-radius:18px;background:#fffaf0ed;color:#70533b;text-align:left;cursor:pointer;box-shadow:0 7px 20px #6d4f2d20;transition:transform .2s}.scene-action:hover{transform:translateY(-4px)}.scene-action>span{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#eef1db;color:#7d9850;font-size:24px}.scene-action strong,.scene-action small{display:block}.scene-action strong{font-size:15px}.scene-action small{margin-top:3px;font-size:11px;color:#a18a70}.scene-action--primary{background:#f9fbecea;border-color:#c8d7a6}.scene-composer{display:flex;align-items:center;gap:12px;height:58px;padding:7px 8px 7px 20px;border:1px solid #fdf6e8;border-radius:50px;background:#fffcf4f5;box-shadow:0 10px 30px #674a2929}.scene-composer>span{color:#a3b782;font-size:24px}.scene-composer input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:#5c4837}.scene-composer button{width:44px;height:44px;border:0;border-radius:50%;background:#94ad68;color:white;font-size:22px;cursor:pointer}.scene-composer button:disabled{opacity:.55}.scene-footer{text-align:center;margin-top:8px;color:#fffdf1;font-size:12px;text-shadow:0 1px 4px #634b2c}
.scene-sparkles i{position:absolute;font-style:normal;color:#fffad6;text-shadow:0 0 12px #fff;animation:sparkle 3s ease-in-out infinite}.scene-sparkles i:nth-child(1){left:34%;top:28%;font-size:25px}.scene-sparkles i:nth-child(2){right:27%;top:23%;font-size:32px;animation-delay:1s}.scene-sparkles i:nth-child(3){right:18%;top:55%;font-size:18px;animation-delay:2s}.history-panel{z-index:20}
@keyframes scene-arrive{from{opacity:0;transform:scale(1.03)}to{opacity:1;transform:scale(1)}}@keyframes bubble-arrive{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}@keyframes rabbit-breathe{50%{transform:scale(1.025) translateY(-4px)}}@keyframes rabbit-wave{25%{transform:rotate(-5deg)}75%{transform:rotate(5deg)}}@keyframes sparkle{50%{opacity:.3;transform:translateY(-10px) scale(.7)}}
@media(max-width:768px){.immersive-home{inset:0;min-height:100dvh}.scene-brand{top:3%;left:5%}.scene-brand strong{font-size:23px}.scene-brand small{font-size:10px}.scene-records{top:3%;right:4%;font-size:11px}.rabbit-stage{display:flex;left:50%;bottom:30%;width:65vw;height:38vh}.immersive-rabbit{display:block}.rabbit-hint{right:-5%;bottom:17%;font-size:10px}.story-greeting{top:15%;left:7%;width:86%;padding:15px 19px}.scene-transcript{max-height:16vh;font-size:15px}.scene-dock{bottom:3%;width:92vw}.scene-action{min-width:0;flex:1;padding:9px 10px;gap:7px}.scene-action>span{width:32px;height:32px;font-size:20px}.scene-action strong{font-size:13px}.scene-action small{font-size:10px}.scene-composer{height:54px}.scene-footer{font-size:10px}}
</style>



<style scoped>
.scene-voice-toggle{position:absolute;top:5%;right:calc(5% + 145px);padding:10px 17px;border:1px solid #e1d1b4;border-radius:100px;background:#fffcf1e8;color:#765c43;cursor:pointer;box-shadow:0 5px 18px #70552b1a}.scene-voice-toggle[aria-pressed="true"]{background:#eef3dc;color:#708848}.scene-composer .mic-button{flex:none;width:40px;height:40px;background:#edf1e1;color:#708a4c;font-size:18px}.scene-composer .mic-button[aria-pressed="true"]{background:#eab5a2;color:#fff;animation:mic-pulse 1.2s ease-in-out infinite}@keyframes mic-pulse{50%{box-shadow:0 0 0 7px #eab5a255}}@media(max-width:768px){.scene-voice-toggle{top:9%;right:4%;font-size:11px;padding:8px 12px}.scene-footer{min-height:25px}}
@media(max-width:768px){
  .immersive-home{position:relative;inset:auto;width:100%;min-height:max(100dvh,760px);overflow:hidden}
  .scene-dock{bottom:max(24px,env(safe-area-inset-bottom))}
}
</style>
