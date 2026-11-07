<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from "vue";
import rabbit from "@/assets/suxin-rabbit.png";
import StoryTools from "@/components/StoryTools.vue";
import { generateLetter, generateStoryImage, rewriteStory } from "@/api/ai";
import { MEDIA_BASE } from "@/api/base";
import { identityStorageKey, readIdentityStorage } from '@/composables/identityScope';
import { useCreations } from '@/composables/useCreations';

const storyStorageBase = 'suxinge-story-session';
const storyStorageKey = identityStorageKey(storyStorageBase);
let disposed = false;

type StateKey = "安心度" | "表达度" | "勇气值";
type StoryChoice = { label: string; description: string; next: string; changes: Partial<Record<StateKey, number>> };
type StoryNode = { id: string; video: string; title: string; scene: string; function: string; emotion: string; next?: string; choices?: StoryChoice[]; isEnding?: boolean; endingType?: string; description?: string; closing?: string };
type StorySnapshot = { nodeId: string; state: Record<StateKey, number> };

const emit = defineEmits<{ navigate: [key: string]; childStory: []; create: [context: string] }>();
const toolsOpen = ref(false);
const storyTopic = ref("先听木屋的故事");
function openStoryTools() { videoRef.value?.pause(); stopBackgroundAudio(); toolsOpen.value = true; }
const { records: creationRecords, save: saveCreation } = useCreations();

const storyNodes: StoryNode[] = [
  { id: "video_01", video: "视频节点 1.mp4", title: "木屋亮起一盏灯", scene: "林间木屋外", function: "抵达素心阁，认识月光、花朵与素心兔。", emotion: "微微疲惫，逐渐安静", next: "video_02" },
  { id: "video_02", video: "视频节点 2.mp4", title: "两种靠近", scene: "木屋门廊", function: "决定以停留或回应开始这段陪伴。", emotion: "犹豫，带着安全感", choices: [
    { label: "先坐在门边喝茶", description: "让呼吸先慢下来。", next: "video_03", changes: { 安心度: 60 } },
    { label: "轻敲木门", description: "把回应交给一扇温柔的门。", next: "video_04", changes: { 表达度: 32, 勇气值: 39 } }
  ] },
  { id: "video_03", video: "视频节点 3.mp4", title: "茶面上的月亮", scene: "门廊小桌", function: "用喝茶和观察，让空间变得可信。", emotion: "松开一点，呼吸变缓", next: "video_04" },
  { id: "video_04", video: "视频节点 4.mp4", title: "话与花", scene: "木屋内室", function: "让感受通过声音出现，或通过折花得到形状。", emotion: "被温柔接住，仍有一点羞怯", choices: [
    { label: "把话说给素心兔", description: "半句也可以先放在这里。", next: "video_05", changes: { 表达度: 55, 勇气值: 50 } },
    { label: "把纸折成一朵小花", description: "让未说完的话有一个轻盈的形状。", next: "video_06", changes: { 安心度: 68, 表达度: 40 } }
  ] },
  { id: "video_05", video: "视频节点 5.mp4", title: "说到一半的春天", scene: "木屋书桌前", function: "让一句不完整的话被听见，而不要求解释完整。", emotion: "轻微酸涩，渐渐有了空间", next: "video_06" },
  { id: "video_06", video: "视频节点 6.mp4", title: "窗外有一条路", scene: "木屋窗边", function: "选择向花香行动，或留在窗边听雨。", emotion: "平静中生出一点好奇", choices: [
    { label: "跟着花香去小径", description: "向前走一小段，也保留回来的方向。", next: "video_07", changes: { 勇气值: 65, 安心度: 60 } },
    { label: "留在窗边听雨", description: "不急着走远，先和这一刻待在一起。", next: "video_08", changes: { 安心度: 75, 表达度: 58 } }
  ] },
  { id: "video_07", video: "视频节点 7.mp4", title: "花坡尽头", scene: "月光小径", function: "用短暂的行走让选择拥有身体上的回响。", emotion: "柔和的勇敢，开阔", next: "video_08" },
  { id: "video_08", video: "视频节点 8.mp4", title: "窗边的三种答案", scene: "木屋窗边", function: "回看陪伴所得，决定如何把它带回日常。", emotion: "安稳、清明，允许不同答案并存", choices: [
    { label: "把这盏灯带回生活", description: "为自己留一小块可以呼吸的位置。", next: "video_09", changes: { 安心度: 86, 勇气值: 80 } },
    { label: "把未说完的话留在花笺", description: "让表达拥有自己的节奏。", next: "video_10", changes: { 表达度: 82, 安心度: 70 } },
    { label: "让月光替你保留沉默", description: "不急着解释，也为沉默留一席位置。", next: "video_11", changes: { 安心度: 78, 勇气值: 58 } }
  ] },
  { id: "video_09", video: "视频节点 9.mp4", title: "带灯回家", scene: "归途", function: "把素心阁的微光带回生活。", emotion: "温暖、踏实、向外展开", isEnding: true, endingType: "并列结局", description: "你没有把素心阁留在梦里，而是把一盏小灯、一枚花种和一段可重复的安静带回了生活。", closing: "灯光很小，但今晚足够照见脚下。" },
  { id: "video_10", video: "视频节点 10.mp4", title: "花笺留声", scene: "木屋书桌", function: "让表达停留在不必立即交出的花笺上。", emotion: "柔软、清澈、被允许", isEnding: true, endingType: "分支结局", description: "你选择不急着把未说完的话变成结论。它被写在花笺上，成为日后仍可回到的温柔入口。", closing: "没有说完，也是一种诚实的留下。" },
  { id: "video_11", video: "视频节点 11.mp4", title: "月光知晓", scene: "木屋窗边的月光", function: "承认沉默也有价值，让这一晚安静收束。", emotion: "宁静、含蓄、留有余韵", isEnding: true, endingType: "普通结局", description: "你把沉默留在月光里，没有强迫它变成答案。素心阁没有要求你改变，只陪你把这一晚安静地走完。", closing: "有些夜晚，能和自己安静地待在一起，就已经很好。" }
];

const stateKeys: StateKey[] = ["安心度", "表达度", "勇气值"];
const initialState: Record<StateKey, number> = { 安心度: 42, 表达度: 18, 勇气值: 28 };
const currentNodeId = ref("video_01");
const history = ref<StorySnapshot[]>([]);
const state = ref<Record<StateKey, number>>({ ...initialState });
const videoRef = ref<HTMLVideoElement | null>(null);
const audioRef = ref<HTMLAudioElement | null>(null);
const videoSurfaceRef = ref<HTMLElement | null>(null);
const showPlaybackPrompt = ref(true);
const showNext = ref(false);
const isMuted = ref(false);
const backgroundMuted = ref(true);
const pendingAutoplay = ref(false);
const isFullscreen = ref(false);
const rewriteOpen = ref(false);
const rewriteDirection = ref<"release" | "reflect" | "conflict" | "reconcile">("release");
const rewriteInput = ref("");
const rewriting = ref(false);
const rewriteResult = ref("");
const rewriteNotice = ref("");
const rewriteSafetyMessage = ref("");
const acceptedRewrites = ref<Record<string, string>>({});
const generatedImages = ref<Record<string, string>>({});
const imageGenerating = ref(false);
const imageNotice = ref("");
const aiConsent = ref(false);
const imageConsent = ref(false);
const mood = ref("说不清");
const supportNeed = ref("只想被听见");
const intensity = ref(3);
const isPlaying = ref(false);
const resumeAfterRewrite = ref(false);
const takeawayOpen = ref(false);
const takeawayNotice = ref("");
const letterConsent = ref(false);
const letterGenerating = ref(false);
const letterText = ref("");
const letterNotice = ref("");

const currentNode = computed(() => storyNodes.find((node) => node.id === currentNodeId.value) ?? storyNodes[0]);
const videoSrc = computed(() => `${MEDIA_BASE}/videos/${encodeURIComponent(currentNode.value.video)}`);
const generatedImage = computed(() => generatedImages.value[currentNode.value.id] || "");
const currentChoices = computed(() => currentNode.value.choices ?? []);
const isChoiceNode = computed(() => currentChoices.value.length > 0);
const totalState = computed(() => Math.round(stateKeys.reduce((sum, key) => sum + state.value[key], 0) / stateKeys.length));
const progress = computed(() => Math.round((Number(currentNode.value.id.replace("video_", "")) / 11) * 100));
const acceptedRewriteText = computed(() => acceptedRewrites.value[currentNode.value.id] || "");
// Choice nodes keep their inline rewrite panel; this modal serves every other node.
const inlineRewriteVisible = computed(() => showNext.value && isChoiceNode.value);
const rewriteModalOpen = computed(() => (rewriteOpen.value || Boolean(rewriteResult.value) || Boolean(rewriteSafetyMessage.value)) && !inlineRewriteVisible.value);
const endingTitle = computed(() => `今晚的素心阁 · ${currentNode.value.title}`);
const endingContent = computed(() => {
  const node = currentNode.value;
  const chunks: string[] = [];
  if (node.description) chunks.push(node.description);
  if (node.closing) chunks.push(`“${node.closing}”`);
  chunks.push(`结局：${node.endingType || "普通结局"} · 故事氛围：${node.emotion}`);
  chunks.push(`安心度 ${state.value.安心度} · 表达度 ${state.value.表达度} · 勇气值 ${state.value.勇气值} · 内在水位 ${totalState.value}`);
  chunks.push(`此刻更接近：${mood.value}；更需要：${supportNeed.value}（感受强度 ${intensity.value}/5）`);
  if (acceptedRewriteText.value) chunks.push(`我在这一段写下的改写：\n${acceptedRewriteText.value}`);
  return chunks.join("\n\n");
});
const endingSaved = computed(() => creationRecords.value.some(record => record.kind === "story" && record.title === endingTitle.value));
const letterPrompt = computed(() => [
  `我在素心阁的互动叙事里走到了结局「${currentNode.value.title}」（${currentNode.value.endingType || "普通结局"}）。`,
  currentNode.value.description ? `结局这样收束：${currentNode.value.description}` : "",
  currentNode.value.closing ? `最后留下一句：${currentNode.value.closing}` : "",
  `此刻的安心度 ${state.value.安心度}、表达度 ${state.value.表达度}、勇气值 ${state.value.勇气值}，内在水位 ${totalState.value}。`,
  `我此刻更接近「${mood.value}」，更需要「${supportNeed.value}」，感受强度 ${intensity.value}/5。`,
  acceptedRewriteText.value ? `我在故事里自己写下的一段：${acceptedRewriteText.value}` : "",
  "请替我写一封 150–260 字、写给今晚自己的短信，保留故事里的具体画面，不做心理诊断，不承诺疗效，不要用「深呼吸」「慢慢来」这类套话。"
].filter(Boolean).join("\n"));

function clampState(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : fallback;
}
function snapshot(): StorySnapshot { return { nodeId: currentNodeId.value, state: { ...state.value } }; }
function saveSession() {
  if (disposed || !storyStorageKey || storyStorageKey !== identityStorageKey(storyStorageBase)) return;
  try { localStorage.setItem(storyStorageKey, JSON.stringify({
    currentNodeId: currentNodeId.value,
    state: state.value,
    history: history.value,
    acceptedRewrites: acceptedRewrites.value,
    selfReport: { mood: mood.value, supportNeed: supportNeed.value, intensity: intensity.value }
  })); } catch { /* Private-mode storage restrictions must not interrupt the story. */ }
}
function resetVideoState(autoplay = false) {
  showPlaybackPrompt.value = !autoplay;
  showNext.value = false;
  pendingAutoplay.value = autoplay;
  nextTick(() => {
    videoRef.value?.load();
    if (autoplay && videoRef.value?.readyState && videoRef.value.readyState >= 1) handleVideoLoaded();
  });
}
function applyChanges(changes: Partial<Record<StateKey, number>>) { Object.entries(changes).forEach(([key, value]) => { if (value !== undefined) state.value[key as StateKey] = clampState(value, state.value[key as StateKey]); }); }
function resolveEndingNode() { if (state.value.安心度 >= 82 && state.value.勇气值 >= 70) return "video_09"; if (state.value.表达度 >= 70) return "video_10"; return "video_11"; }
function goTo(nextId: string, autoplay = true, previous = snapshot()) { history.value.push(previous); currentNodeId.value = nextId; resetRewrite(); saveSession(); resetVideoState(autoplay); }
function chooseChoice(choice: StoryChoice) { const previous = snapshot(); applyChanges(choice.changes); goTo(currentNode.value.id === "video_08" ? resolveEndingNode() : choice.next, true, previous); }
function continueStory() { if (currentNode.value.next) goTo(currentNode.value.next); }
function playVideo() { showPlaybackPrompt.value = false; startBackgroundAudio(); videoRef.value?.play().catch(() => { showPlaybackPrompt.value = true; }); }
function handleVideoLoaded() {
  if (!pendingAutoplay.value || !videoRef.value) return;
  pendingAutoplay.value = false;
  showPlaybackPrompt.value = false;
  startBackgroundAudio();
  videoRef.value.play().catch(() => { showPlaybackPrompt.value = true; });
}
function handleVideoEnded() {
  stopBackgroundAudio();
  // Pause at every node: the reader gets a breath, a Continue, and a chance to rewrite this scene.
  showNext.value = true;
}
function goBack() { const previous = history.value.pop(); if (!previous) return; currentNodeId.value = previous.nodeId; state.value = { ...previous.state }; resetRewrite(); saveSession(); resetVideoState(true); }
function restartStory(autoplay = true) { currentNodeId.value = "video_01"; history.value = []; state.value = { ...initialState }; acceptedRewrites.value = {}; generatedImages.value = {}; if (storyStorageKey) { try { localStorage.removeItem(storyStorageKey); } catch { /* Storage is optional. */ } } takeawayOpen.value = false; takeawayNotice.value = ""; letterText.value = ""; letterNotice.value = ""; letterConsent.value = false; resumeAfterRewrite.value = false; resetRewrite(); resetVideoState(autoplay); }
function clearPrivateData() { restartStory(false); aiConsent.value = false; imageConsent.value = false; mood.value = "说不清"; supportNeed.value = "只想被听见"; intensity.value = 3; }
function startBackgroundAudio() {
  if (isMuted.value || !audioRef.value) return;
  backgroundMuted.value = false;
  audioRef.value.play().catch(() => { backgroundMuted.value = true; });
}
function stopBackgroundAudio() { backgroundMuted.value = true; }
function toggleMute() {
  isMuted.value = !isMuted.value;
  if (videoRef.value) videoRef.value.muted = isMuted.value;
  if (isMuted.value) stopBackgroundAudio();
  else if (videoRef.value && !videoRef.value.paused) startBackgroundAudio();
}
async function toggleFullscreen() {
  const target = videoSurfaceRef.value;
  if (!target) return;
  try {
    if (isFullscreen.value) {
      if (document.fullscreenElement) await document.exitFullscreen();
      isFullscreen.value = false;
      return;
    }
    await target.requestFullscreen();
    isFullscreen.value = true;
  } catch {
    isFullscreen.value = true;
  }
}
function handleFullscreenChange() { if (document.fullscreenElement === videoSurfaceRef.value) isFullscreen.value = true; else if (!document.fullscreenElement) isFullscreen.value = false; }

const directionOptions = [
  { value: "release", label: "释怀" },
  { value: "reflect", label: "反思" },
  { value: "conflict", label: "冲突" },
  { value: "reconcile", label: "和解" }
] as const;

async function submitRewrite() {
  const input = rewriteInput.value.trim();
  if (!input || rewriting.value) return;
  rewriting.value = true;
  rewriteResult.value = "";
  rewriteNotice.value = "";
  rewriteSafetyMessage.value = "";
  imageNotice.value = "";
  try {
    const result = await rewriteStory({
      node: {
        title: currentNode.value.title,
        scene: currentNode.value.scene,
        function: currentNode.value.function
      },
      direction: rewriteDirection.value,
      userInput: storyTopic.value === "先听木屋的故事" ? input : `围绕儿童同伴冲突“${storyTopic.value}”探索故事。原视频是陪伴画面，不代表实际发生了这件事。${input}`,
      state: { ...state.value, mood: mood.value, supportNeed: supportNeed.value, intensity: intensity.value }
    });
    if (result.safetyClass === "high-risk") {
      rewriteSafetyMessage.value = result.safetyMessage || "这段内容暂时不进入故事。请先联系一位能够立即陪伴你的人；若危险正在发生，请联系当地紧急援助服务。";
      return;
    }
    rewriteResult.value = result.rewrite || "（素心兔一时没写出来，再说一次好吗。）";
    rewriteOpen.value = false;
    if (!imageConsent.value) {
      imageNotice.value = "剧情已经改写；你没有授权发送给图像服务，因此保留原画面。";
      return;
    }
    imageGenerating.value = true;
    imageNotice.value = "正在根据新剧情绘制画面……";
    const visualPrompt = [
      "16:9 横向构图，温柔治愈系东方幻想绘本，电影感柔光，细腻自然，不出现文字、字幕、水印或界面元素。",
      "保持素心阁世界观：春日林间木屋、花枝、暖色木质空间；若出现陪伴角色，应是一只圆脸短耳、佩戴白兰花的小白兔，形象友善一致。",
      `当前场景：${currentNode.value.scene}。`,
      `新剧情画面：${rewriteResult.value}`,
      `情绪氛围：${currentNode.value.emotion}；叙事方向：${directionOptions.find((item) => item.value === rewriteDirection.value)?.label || "自然"}。`,
      "只表现一个清晰的叙事瞬间，人物与物体结构自然，画面适合作为互动故事的新场景。"
    ].join("\n");
    try {
      const image = await generateStoryImage(visualPrompt);
      generatedImages.value[currentNode.value.id] = image.imageUrl;
      imageNotice.value = "新画面已经绘制完成。";
    } catch (imageError) {
      imageNotice.value = imageError instanceof Error ? `剧情已改写，但新画面生成失败：${imageError.message}` : "剧情已改写，但新画面生成失败。";
    } finally {
      imageGenerating.value = false;
    }
  } catch (error) {
    rewriteNotice.value = error instanceof Error ? error.message : "改写失败，请稍后再试";
  } finally {
    rewriting.value = false;
  }
}

function acceptRewrite() {
  if (!rewriteResult.value) return;
  acceptedRewrites.value[currentNode.value.id] = rewriteResult.value;
  const deltaByDirection: Record<typeof rewriteDirection.value, Partial<Record<StateKey, number>>> = {
    release: { 安心度: state.value.安心度 + 5 },
    reflect: { 表达度: state.value.表达度 + 5 },
    conflict: { 勇气值: state.value.勇气值 + 5 },
    reconcile: { 安心度: state.value.安心度 + 3, 表达度: state.value.表达度 + 3 }
  };
  applyChanges(deltaByDirection[rewriteDirection.value]);
  resetRewrite();
  saveSession();
  if (resumeAfterRewrite.value) { void videoRef.value?.play().catch(() => { showPlaybackPrompt.value = true; }); }
  resumeAfterRewrite.value = false;
}

function openRewrite() {
  if (rewriting.value) return;
  resetRewrite();
  rewriteOpen.value = true;
  resumeAfterRewrite.value = isPlaying.value;
  videoRef.value?.pause();
}
function closeRewrite() {
  resetRewrite();
  if (resumeAfterRewrite.value) { void videoRef.value?.play().catch(() => { showPlaybackPrompt.value = true; }); }
  resumeAfterRewrite.value = false;
}
function togglePlay() {
  const video = videoRef.value;
  if (!video) return;
  if (video.paused) {
    showPlaybackPrompt.value = false;
    startBackgroundAudio();
    void video.play().catch(() => { showPlaybackPrompt.value = true; });
  } else {
    video.pause();
  }
}
function clearAcceptedRewrite() {
  const next = { ...acceptedRewrites.value };
  delete next[currentNode.value.id];
  acceptedRewrites.value = next;
  saveSession();
}
function clearGeneratedImage() {
  const next = { ...generatedImages.value };
  delete next[currentNode.value.id];
  generatedImages.value = next;
  imageNotice.value = "";
}
function openTakeaway() { takeawayOpen.value = true; takeawayNotice.value = ""; letterNotice.value = ""; }
function closeTakeaway() { takeawayOpen.value = false; }
function saveEndingRecord() {
  if (endingSaved.value) return;
  saveCreation({ kind: "story", title: endingTitle.value, content: endingContent.value, status: "finished" });
  takeawayNotice.value = "已存进创作记录，随时可以回来读。";
}
async function copyEnding() {
  try {
    await navigator.clipboard.writeText(endingContent.value);
    takeawayNotice.value = "已复制，可以粘贴到自己的日记里。";
  } catch { takeawayNotice.value = "浏览器没允许复制，请手动选中文字。"; }
}
async function writeEndingLetter() {
  if (letterGenerating.value || !letterConsent.value) return;
  letterGenerating.value = true;
  letterNotice.value = "";
  try {
    const result = await generateLetter({ prompt: letterPrompt.value });
    if (result.safetyClass === "high-risk") { letterNotice.value = result.safetyMessage || "这段内容暂时不生成信件。"; return; }
    if (!result.letter) throw new Error("这封信没有生成出来，再试一次好吗。");
    letterText.value = result.letter;
    letterNotice.value = "写好了。可以改一改，再存成信件。";
  } catch (error) {
    letterNotice.value = error instanceof Error ? error.message : "写信失败，请稍后重试。";
  } finally { letterGenerating.value = false; }
}
function saveLetterRecord() {
  saveCreation({ kind: "letter", title: `写给今晚的自己 · ${currentNode.value.title}`, content: letterText.value, status: "finished" });
  letterNotice.value = "已存成信件，可在创作记录里找到。";
}
function handleStoryKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  if (takeawayOpen.value) closeTakeaway();
  else if (rewriteOpen.value || rewriteResult.value) closeRewrite();
}

function resetRewrite() {
  rewriteResult.value = "";
  rewriteOpen.value = false;
  rewriteInput.value = "";
  rewriteNotice.value = "";
  rewriteSafetyMessage.value = "";
  imageNotice.value = "";
}

watch(currentNodeId, () => saveSession());
watch([mood, supportNeed, intensity], () => saveSession());
onMounted(() => {
  document.addEventListener("fullscreenchange", handleFullscreenChange);
  document.addEventListener("keydown", handleStoryKeydown);
  const saved = readIdentityStorage(storyStorageBase);
  if (!saved) return;
  try {
    const session = JSON.parse(saved) as { currentNodeId?: string; state?: Record<StateKey, number>; history?: StorySnapshot[]; acceptedRewrites?: Record<string, string>; selfReport?: { mood?: string; supportNeed?: string; intensity?: number } };
    if (session.currentNodeId && storyNodes.some((node) => node.id === session.currentNodeId)) currentNodeId.value = session.currentNodeId;
    if (session.state) state.value = Object.fromEntries(stateKeys.map((key) => [key, clampState(session.state?.[key], initialState[key])])) as Record<StateKey, number>;
    if (Array.isArray(session.history)) history.value = session.history.filter((item) => item && storyNodes.some((node) => node.id === item.nodeId)).map((item) => ({ nodeId: item.nodeId, state: Object.fromEntries(stateKeys.map((key) => [key, clampState(item.state?.[key], initialState[key])])) as Record<StateKey, number> }));
    if (session.acceptedRewrites && typeof session.acceptedRewrites === "object") acceptedRewrites.value = session.acceptedRewrites;
    if (session.selfReport?.mood) mood.value = session.selfReport.mood;
    if (session.selfReport?.supportNeed) supportNeed.value = session.selfReport.supportNeed;
    if (session.selfReport?.intensity) intensity.value = Math.min(5, Math.max(1, Number(session.selfReport.intensity)));
  } catch { if (storyStorageKey) { try { localStorage.removeItem(storyStorageKey); } catch { /* Storage is optional. */ } } }
});
onDeactivated(() => { videoRef.value?.pause(); stopBackgroundAudio(); });
onBeforeUnmount(() => { disposed = true; document.removeEventListener("fullscreenchange", handleFullscreenChange); document.removeEventListener("keydown", handleStoryKeydown); });
</script>

<template>
  <header class="narrative-head">
    <div class="narrative-kicker" aria-label="品牌标识"><span /><b /><em>NARRATIVE HEALING · 素心阁</em><b /><span /></div>
    <h1>叙事疗愈</h1>
    <p>让故事朝向你此刻需要的地方</p>
    <div class="story-actions"><button class="story-action story-action--secondary" type="button" :disabled="!history.length" @click="goBack">‹ 返回上一节点</button><button class="story-action" type="button" @click="emit('childStory')">画里的故事</button><button class="story-action" type="button" @click="restartStory(true)">↻ 重新开始</button></div>
  </header>

  <main class="narrative-layout" aria-label="素心阁疗愈互动故事">
    <section class="narrative-left" aria-label="视频故事">
      <article class="video-card">
        <div ref="videoSurfaceRef" class="video-surface" :class="{ 'is-ending': currentNode.isEnding, 'is-browser-fullscreen': isFullscreen }">
          <audio ref="audioRef" src="/audio/%E9%9F%B3%E9%A2%91%E8%8A%82%E7%82%B9%201.mp3" loop preload="auto" :muted="isMuted || backgroundMuted" aria-label="素心阁背景音乐" />
          <Transition name="video-fade" mode="out-in"><div :key="currentNode.id" class="video-scene">
            <img v-if="generatedImage" class="generated-scene" :src="generatedImage" :alt="`${currentNode.title}的 AI 改写场景`" />
            <video v-else ref="videoRef" class="video-element" :src="videoSrc" playsinline :muted="isMuted" preload="metadata" @play="isPlaying = true" @pause="isPlaying = false" @loadedmetadata="handleVideoLoaded" @ended="handleVideoEnded" />
            <div v-if="showPlaybackPrompt && !generatedImage" class="video-overlay video-overlay--start"><button class="play-button" type="button" aria-label="播放当前视频" @click="playVideo">▶</button><strong>{{ currentNode.title }}</strong><span>视频节点 {{ currentNode.id.replace('video_', '') }} · {{ currentNode.scene }}</span><button class="soft-button" type="button" @click="playVideo">开始播放</button></div>
            <div v-if="showNext && (isChoiceNode || currentNode.isEnding)" class="video-overlay video-overlay--next"><template v-if="isChoiceNode"><div v-if="!rewriteOpen && !rewriteResult" class="choice-grid" role="group" aria-label="故事选择"><button v-for="choice in currentChoices" :key="choice.label" class="story-choice" type="button" @click="chooseChoice(choice)"><span><b>{{ choice.label }}</b><small>{{ choice.description }}</small></span><i>›</i></button></div><button v-if="!rewriteOpen && !rewriteResult" class="rewrite-toggle" type="button" @click="rewriteOpen = true">✎ 想自己改写这一段</button><div v-else-if="rewriteOpen" class="rewrite-panel"><div class="direction-pills" role="group" aria-label="叙事方向"><button v-for="d in directionOptions" :key="d.value" type="button" :class="{ active: rewriteDirection === d.value }" @click="rewriteDirection = d.value">{{ d.label }}</button></div><textarea v-model="rewriteInput" maxlength="200" placeholder="想让故事朝哪个方向走？写下你的想法……" aria-label="改写想法" /><label class="consent-check"><input v-model="aiConsent" type="checkbox" />我同意将本次输入发送给所配置的文本 AI 服务；不会自动附带更早的完整对话。</label><label class="consent-check"><input v-model="imageConsent" type="checkbox" />我同意将改写后的剧情、当前场景和情绪氛围发送给千问图像服务生成新画面；其中可能包含我输入的敏感内容。</label><div class="rewrite-actions"><button type="button" class="soft-button" @click="resetRewrite">返回选择</button><button type="button" class="soft-button" :disabled="rewriting || !rewriteInput.trim() || !aiConsent" @click="submitRewrite">{{ rewriting ? "素心兔正在创作……" : "让故事这样走" }}</button></div><p v-if="rewriteNotice" class="rewrite-notice">{{ rewriteNotice }}</p><div v-if="rewriteSafetyMessage" class="safety-message" role="alert"><strong>先照顾此刻的安全</strong><p>{{ rewriteSafetyMessage }}</p></div></div><div v-else class="rewrite-result"><p>{{ rewriteResult }}</p><span v-if="imageNotice" class="image-notice" aria-live="polite">{{ imageNotice }}</span><div class="rewrite-actions"><button type="button" class="soft-button" :disabled="imageGenerating" @click="resetRewrite">放弃改写</button><button type="button" class="soft-button" :disabled="imageGenerating" @click="acceptRewrite">{{ imageGenerating ? "正在绘制新画面……" : "采用改写并继续选择" }}</button></div></div></template><div v-else-if="currentNode.isEnding" class="ending-copy"><small>{{ currentNode.endingType }}</small><strong>{{ currentNode.title }}</strong><p>{{ currentNode.description }}</p><em>{{ currentNode.closing }}</em><button class="soft-button" type="button" @click="restartStory(true)">再走一次这条路　↻</button></div></div>
            <p v-if="acceptedRewriteText && !showPlaybackPrompt && !showNext" class="scene-narration">{{ acceptedRewriteText }}</p>
            <div v-if="showNext && !isChoiceNode && !currentNode.isEnding" class="video-overlay video-overlay--next">
              <div class="linear-actions">
                <button class="soft-button" type="button" @click="continueStory">继续 ›</button>
                <button class="rewrite-toggle" type="button" @click="openRewrite">✎ 改写这一段</button>
              </div>
            </div>
            <div class="video-topline"><span>{{ currentNode.scene }}</span><span>{{ generatedImage ? 'AI 新画面' : `节点 ${currentNode.id.replace('video_', '')} / 11` }}</span></div>
          </div></Transition><button class="fullscreen-button" type="button" :aria-label="isFullscreen ? '退出全屏' : '全屏播放'" @click="toggleFullscreen">{{ isFullscreen ? '⤢' : '⛶' }}</button><button v-if="!generatedImage" class="play-toggle" type="button" :aria-label="isPlaying ? '暂停' : '播放'" @click="togglePlay">{{ isPlaying ? '❚❚' : '▶' }}</button><button v-if="!generatedImage" class="mute-button" type="button" :aria-label="isMuted ? '打开声音' : '静音'" @click="toggleMute">{{ isMuted ? '♩' : '♪' }}</button>
        </div>
      </article>
      <article class="response-card paper-card story-caption">
        <div class="story-caption__heading"><span class="leaf-icon" aria-hidden="true">⌁</span><div><h2>{{ currentNode.title }}</h2><p>{{ acceptedRewriteText || currentNode.function }}</p></div><span class="flower-mark" aria-hidden="true">✽</span></div>
        <div class="story-meta"><span>故事氛围：{{ currentNode.emotion }}</span><span>进度：{{ progress }}%</span></div>
        <div class="story-caption__actions">
          <button class="caption-action caption-action--primary" type="button" @click="openStoryTools">✿ 故事里的陪伴与创作</button><button class="caption-action" type="button" @click="openRewrite">✎ 改写这一段</button>
          <button v-if="acceptedRewriteText" class="caption-action" type="button" @click="clearAcceptedRewrite">恢复原文</button>
          <button v-if="generatedImage" class="caption-action" type="button" @click="clearGeneratedImage">↺ 用回原视频</button>
          <button v-if="currentNode.isEnding" class="caption-action caption-action--primary" type="button" @click="openTakeaway">把这一晚带走 ·</button>
        </div>
      </article>
    </section>

    <aside class="control-stack" aria-label="故事状态与控制">
      <article class="paper-card state-card"><div class="card-heading"><span class="leaf-icon" aria-hidden="true">⌁</span><h2>故事里的状态</h2><span class="flower-mark" aria-hidden="true">✽</span></div><p class="state-hint">这些数值只反映故事设定，不代表你的真实感受。</p><div class="state-list"><div v-for="key in stateKeys" :key="key" class="state-row"><div class="state-row__label"><span>{{ key }}</span><b>{{ state[key] }}</b></div><div class="state-track"><i :style="{ width: `${state[key]}%` }" /></div></div></div><div class="state-total"><span>故事水位</span><b>{{ totalState }}</b></div></article>
      <article class="paper-card character-card"><div class="card-heading"><span class="person-icon" aria-hidden="true">♙</span><h2>陪伴角色</h2><span class="petal-mark" aria-hidden="true">⌁</span></div><div class="character-content"><div class="character-portrait"><img :src="rabbit" alt="素心兔" /></div><div class="character-copy"><h3>素心兔</h3><p>温柔、耐心、善于倾听，<br />陪你在每一段视频之间，<br />留出一点可以呼吸的空白。</p></div></div></article>
      <article class="paper-card checkin-card"><div class="card-heading"><span class="leaf-icon" aria-hidden="true">⌁</span><h2>由你来定义此刻</h2><span class="flower-mark" aria-hidden="true">✽</span></div><label>我现在更接近<select v-model="mood"><option>说不清</option><option>疲惫</option><option>低落</option><option>焦虑</option><option>平静</option><option>有一点期待</option></select></label><label>我更需要<select v-model="supportNeed"><option>只想被听见</option><option>整理思绪</option><option>换个角度看看</option><option>先安静待一会儿</option></select></label><label>感受强度 <b>{{ intensity }}/5</b><input v-model.number="intensity" type="range" min="1" max="5" /></label><p>这里是支持性叙事体验，不替代心理咨询，也不会把系统推断当作你的真实感受。</p><button type="button" @click="clearPrivateData">清除本次记录</button></article>
    </aside>
  </main>

  <StoryTools v-if="toolsOpen" :title="currentNode.title" :scene="currentNode.scene" :story-text="currentNode.function" :topic="storyTopic" @topic="storyTopic = $event" @close="toolsOpen = false" @roles="emit('navigate', 'roles')" @create="emit('create', $event)" @records="emit('navigate', 'records')" />
  <Teleport to="body">
    <div v-if="rewriteModalOpen" class="story-modal-scrim" @click.self="closeRewrite">
      <section class="story-modal" role="dialog" aria-modal="true" aria-labelledby="rewrite-title">
        <button class="modal-close" type="button" aria-label="关闭改写" @click="closeRewrite">×</button>
        <h2 id="rewrite-title">改写这一段</h2>
        <p class="modal-sub">{{ currentNode.title }} · {{ currentNode.scene }}</p>
        <template v-if="!rewriteResult">
          <div class="direction-pills" role="group" aria-label="叙事方向">
            <button v-for="d in directionOptions" :key="d.value" type="button" :class="{ active: rewriteDirection === d.value }" @click="rewriteDirection = d.value">{{ d.label }}</button>
          </div>
          <textarea v-model="rewriteInput" maxlength="200" placeholder="想让故事朝哪个方向走？写下你的想法……" aria-label="改写想法" />
          <label class="consent-check"><input v-model="aiConsent" type="checkbox" />我同意将本次输入发送给所配置的文本 AI 服务；不会自动附带更早的完整对话。</label>
          <label class="consent-check"><input v-model="imageConsent" type="checkbox" />我同意将改写后的剧情、当前场景和情绪氛围发送给千问图像服务生成新画面；其中可能包含我输入的敏感内容。</label>
          <p v-if="rewriteNotice" class="rewrite-notice">{{ rewriteNotice }}</p>
          <div v-if="rewriteSafetyMessage" class="safety-message" role="alert"><strong>先照顾此刻的安全</strong><p>{{ rewriteSafetyMessage }}</p></div>
          <div class="modal-actions">
            <button class="soft-button" type="button" @click="closeRewrite">先不改</button>
            <button class="soft-button" type="button" :disabled="rewriting || !rewriteInput.trim() || !aiConsent" @click="submitRewrite">{{ rewriting ? '素心兔正在创作……' : '让故事这样走' }}</button>
          </div>
        </template>
        <div v-else class="modal-result">
          <p>{{ rewriteResult }}</p>
          <span v-if="imageNotice" class="image-notice" aria-live="polite">{{ imageNotice }}</span>
          <div class="modal-actions">
            <button class="soft-button" type="button" :disabled="imageGenerating" @click="closeRewrite">放弃改写</button>
            <button class="soft-button" type="button" :disabled="imageGenerating" @click="acceptRewrite">{{ imageGenerating ? '正在绘制新画面……' : '采用改写并继续' }}</button>
          </div>
        </div>
      </section>
    </div>

    <div v-if="takeawayOpen" class="story-modal-scrim" @click.self="closeTakeaway">
      <section class="story-modal story-modal--wide" role="dialog" aria-modal="true" aria-labelledby="takeaway-title">
        <button class="modal-close" type="button" aria-label="关闭" @click="closeTakeaway">×</button>
        <p class="takeaway-type">{{ currentNode.endingType }}</p>
        <h2 id="takeaway-title">{{ endingTitle }}</h2>
        <p class="takeaway-desc">{{ currentNode.description }}</p>
        <p class="takeaway-closing">“{{ currentNode.closing }}”</p>
        <dl class="takeaway-state">
          <div v-for="key in stateKeys" :key="key"><dt>{{ key }}</dt><dd>{{ state[key] }}</dd></div>
          <div><dt>内在水位</dt><dd>{{ totalState }}</dd></div>
        </dl>
        <p class="takeaway-self">此刻更接近「{{ mood }}」，更需要「{{ supportNeed }}」。</p>
        <div class="takeaway-actions">
          <button class="studio-primary" type="button" :disabled="endingSaved" @click="saveEndingRecord">{{ endingSaved ? '已存进创作记录' : '存进创作记录' }}</button>
          <button class="studio-secondary" type="button" @click="copyEnding">复制这段文字</button>
          <button class="studio-secondary" type="button" @click="emit('navigate', 'records')">去创作记录</button>
        </div>
        <p v-if="takeawayNotice" class="takeaway-notice" role="status">{{ takeawayNotice }}</p>
        <div class="takeaway-letter">
          <h3>写给今晚的自己</h3>
          <label class="consent-check"><input v-model="letterConsent" type="checkbox" />我同意把这次结局、状态和自述发送给文本 AI，生成一封短信。</label>
          <button class="story-action" type="button" :disabled="letterGenerating || !letterConsent" @click="writeEndingLetter">{{ letterGenerating ? '素心兔正在写……' : '让素心兔替我写下来' }}</button>
          <textarea v-if="letterText" v-model="letterText" class="letter-text" rows="8" aria-label="生成的信" />
          <div v-if="letterText" class="takeaway-actions">
            <button class="studio-primary" type="button" @click="saveLetterRecord">存成信件</button>
          </div>
          <p v-if="letterNotice" class="takeaway-notice" role="status">{{ letterNotice }}</p>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.narrative-head{position:relative;z-index:2;flex:none;padding:49px 0 25px;text-align:center}.narrative-kicker{display:flex;align-items:center;justify-content:center;gap:10px;color:#8a6854;font:600 11px Georgia,var(--font-serif);letter-spacing:2.6px}.narrative-kicker span{width:38px;height:1px;background:#ef9b7a}.narrative-kicker b{width:7px;height:7px;border-radius:50%;background:#f18b67}.narrative-kicker em{font-style:normal}.narrative-head h1{margin-top:13px;color:var(--color-text-primary);font:900 clamp(42px,4.6vw,62px)/1.12 var(--font-serif);letter-spacing:7px}.narrative-head p{margin-top:11px;color:var(--color-text-secondary);font:clamp(16px,1.6vw,23px) var(--font-serif);letter-spacing:2px}.story-actions{position:absolute;right:0;bottom:21px;display:flex;gap:8px}.story-action{height:42px;padding:0 16px;border:1px solid var(--color-border);border-radius:999px;background:rgba(255,253,247,.88);color:var(--color-text-primary);font:700 13px var(--font-serif);box-shadow:var(--shadow-soft);cursor:pointer;transition:.18s ease}.story-action:hover:not(:disabled){border-color:#c5d69a;background:#fffdf5;transform:translateY(-2px)}.story-action:disabled{cursor:not-allowed;opacity:.45}.story-action--secondary{color:#7f8f61}
.narrative-layout{display:grid;grid-template-columns:minmax(0,1.63fr) minmax(360px,.93fr);gap:var(--layout-grid-gap);flex:1;min-height:0;max-width:var(--layout-content-max);width:100%;margin:0 auto}.narrative-left{display:grid;grid-template-rows:minmax(0,2.47fr) minmax(154px,1fr);gap:var(--layout-grid-gap);min-height:0}.control-stack{display:grid;grid-template-rows:minmax(150px,.85fr) minmax(176px,.95fr) minmax(238px,1.28fr);gap:var(--layout-grid-gap);min-height:0}.paper-card,.video-card{border:1px solid var(--color-border);border-radius:var(--radius-card);background:rgba(255,251,242,.91);box-shadow:var(--shadow-paper)}.paper-card{position:relative;overflow:hidden;padding:18px}.video-card{padding:8px;min-height:0}.video-surface{position:relative;height:100%;min-height:250px;overflow:hidden;border:1px solid #d9cbb7;border-radius:var(--video-radius);background:#2a211c}.video-surface audio{display:none}.video-scene{position:absolute;inset:0}.video-element{display:block;width:100%;height:100%;min-height:250px;object-fit:contain;background:#2a211c}.video-overlay{position:absolute;inset:0;z-index:2;display:grid;place-items:center;align-content:center;gap:10px;background:linear-gradient(180deg,rgba(35,26,19,.12),rgba(35,26,19,.76));color:#fffaf0;text-align:center}.video-overlay strong{font:800 24px var(--font-serif);letter-spacing:1px;text-shadow:0 1px 12px rgba(34,22,12,.35)}.video-overlay>span{color:#f2e7d6;font-size:13px}.video-overlay--next{align-content:end;padding:24px;background:linear-gradient(180deg,transparent 25%,rgba(35,26,19,.86) 100%)}.rewrite-toggle{justify-self:center;margin-top:8px;padding:8px 16px;border:1px solid rgba(255,247,229,.5);border-radius:999px;background:rgba(255,247,229,.1);color:#f2e7d6;font-size:13px;cursor:pointer;transition:.18s ease}.rewrite-toggle:hover{background:rgba(255,247,229,.24);border-color:rgba(255,247,229,.78)}.rewrite-panel{display:grid;gap:10px;width:100%;max-width:560px;margin:0 auto;align-content:end;justify-items:center}.direction-pills{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}.direction-pills button{padding:6px 14px;border:1px solid rgba(255,247,229,.45);border-radius:999px;background:transparent;color:#f2e7d6;font-size:12px;cursor:pointer;transition:.18s ease}.direction-pills button.active{background:#e9c5a3;border-color:#e9c5a3;color:#5a2b16}.rewrite-panel textarea{width:100%;min-height:64px;padding:12px 14px;border:1px solid rgba(255,247,229,.5);border-radius:12px;background:rgba(255,250,240,.96);color:#4a2d1c;font:14px/1.6 var(--font-serif);resize:none;outline:none}.rewrite-panel textarea::placeholder{color:#b59a83}.rewrite-actions{display:flex;gap:10px;justify-content:center}.rewrite-notice{color:#f4c9a8;font-size:12px}.rewrite-result{display:grid;gap:14px;width:100%;max-width:620px;margin:0 auto;align-content:end;justify-items:center;text-align:center}.rewrite-result p{max-width:560px;color:#f5eadc;font:15px/1.7 var(--font-serif)}.play-button{display:grid;place-items:center;width:74px;height:74px;padding-left:5px;border:1px solid rgba(255,247,229,.7);border-radius:50%;background:rgba(252,239,214,.16);color:#fff8e8;font-size:25px;cursor:pointer;transition:.2s ease}.play-button:hover{transform:scale(1.06);background:rgba(252,239,214,.3)}.soft-button{min-height:42px;padding:0 22px;border:1px solid #e9c5a3;border-radius:999px;background:#fff9ee;color:#a96345;font:700 14px var(--font-serif);cursor:pointer;transition:.18s ease}.soft-button:hover{background:#fffdf7;transform:translateY(-1px)}.video-topline{position:absolute;top:14px;left:16px;right:16px;z-index:3;display:flex;justify-content:space-between;color:rgba(255,247,229,.82);font-size:11px;letter-spacing:.4px}.mute-button{position:absolute;right:14px;bottom:13px;z-index:3;width:30px;height:30px;border:1px solid rgba(255,247,229,.45);border-radius:50%;background:rgba(45,30,20,.36);color:#fff8e8;cursor:pointer}.next-note{margin-bottom:8px;color:#f5eadc;font:15px var(--font-serif)}.choice-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:min(740px,94%);gap:8px}.story-choice{display:flex;align-items:center;gap:10px;min-height:52px;padding:9px 12px;border:1px solid rgba(255,242,220,.48);border-radius:15px;background:rgba(255,250,239,.9);color:#6d4e3d;text-align:left;cursor:pointer;transition:.18s ease}.story-choice:hover{border-color:#bed08f;background:#f5f6e6;transform:translateY(-2px)}.story-choice span{display:grid;gap:3px;min-width:0}.story-choice b{font:700 14px var(--font-serif)}.story-choice small{font-size:10px;color:#987964;line-height:1.35}.story-choice i{margin-left:auto;color:#bd7c5e;font:24px Georgia;font-style:normal}.video-fade-enter-active,.video-fade-leave-active{transition:opacity .34s ease,transform .34s ease}.video-fade-enter-from,.video-fade-leave-to{opacity:0;transform:scale(.985)}
.generated-scene{display:block;width:100%;height:100%;min-height:250px;object-fit:cover;background:#2a211c}.consent-check{display:flex;align-items:flex-start;gap:7px;max-width:540px;color:#f5eadc;font-size:11px;line-height:1.45;text-align:left}.consent-check input{flex:none;margin-top:2px}.image-notice{max-width:560px;color:#f5caa8;font-size:12px;line-height:1.45}.safety-message{max-width:540px;padding:12px 14px;border:1px solid #ffd0c1;border-radius:12px;background:#fff4ed;color:#6b2e22;text-align:left}.safety-message strong{font:700 14px var(--font-serif);text-shadow:none}.safety-message p{margin-top:5px;font-size:12px;line-height:1.55}.checkin-card{display:grid;align-content:start;gap:9px}.checkin-card label{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:8px;color:#765847;font-size:12px}.checkin-card select{min-width:0;padding:5px 7px;border:1px solid #dbcbb7;border-radius:8px;background:#fffdf8;color:#604536;font:12px var(--font-serif)}.checkin-card input[type=range]{grid-column:1/-1;width:100%;accent-color:#8ca56a}.checkin-card p{color:#927766;font-size:10px;line-height:1.45}.checkin-card>button{justify-self:start;padding:5px 10px;border:1px solid #d9c7b1;border-radius:999px;background:transparent;color:#8a6854;font-size:10px;cursor:pointer}
.card-heading{position:relative;display:flex;align-items:center;gap:12px}.card-heading h2{color:var(--color-text-primary);font:800 24px/1.2 var(--font-serif);letter-spacing:1px}.leaf-icon,.book-icon,.person-icon{display:grid;place-items:center;width:25px;color:var(--color-green-deep);font-size:28px;line-height:1}.book-icon{color:#8a6752;font-size:22px}.person-icon{color:#8ba45d;font-size:25px}.flower-mark,.petal-mark{margin-left:auto;color:#d9c695;font-size:29px;line-height:1}.petal-mark{color:#ef9473;font-size:25px}.story-caption{padding:20px 28px}.story-caption__heading{display:flex;align-items:flex-start;gap:12px}.story-caption__heading h2{color:var(--color-text-primary);font:800 23px/1.25 var(--font-serif)}.story-caption__heading p{margin-top:6px;color:var(--color-text-muted);font:14px/1.45 var(--font-serif)}.story-caption__heading .leaf-icon{margin-top:2px}.story-meta{display:flex;gap:18px;margin:16px 0 0 37px;color:#997966;font-size:12px}.state-card{padding:18px 18px 16px}.state-hint{margin:10px 0 12px;color:var(--color-text-muted);font:13px/1.4 var(--font-serif)}.state-list{display:grid;gap:10px}.state-row__label{display:flex;justify-content:space-between;color:var(--color-text-secondary);font:13px var(--font-serif)}.state-row__label b{color:#778c50;font-size:12px}.state-track{height:6px;margin-top:6px;overflow:hidden;border-radius:99px;background:#ece4d1}.state-track i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#d2dfab,#9dbd6f);transition:width .45s ease}.state-row:nth-child(2) .state-track i{background:linear-gradient(90deg,#f2c99f,#dc9974)}.state-row:nth-child(3) .state-track i{background:linear-gradient(90deg,#cbb9dd,#8e9cc9)}.state-total{display:flex;justify-content:space-between;margin-top:13px;padding-top:10px;border-top:1px solid #eee3d2;color:#997966;font-size:11px}.state-total b{color:var(--color-text-primary);font:800 18px var(--font-serif)}.story-control-card{padding:20px 18px}.story-control-card>p{margin:13px 0 14px;color:var(--color-text-muted);font:15px/1.5 var(--font-serif)}.control-buttons{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.control-buttons button{min-height:52px;border:1px solid #ebdfce;border-radius:18px;background:rgba(255,254,249,.82);color:var(--color-text-secondary);font:15px var(--font-serif);cursor:pointer;transition:.18s ease}.control-buttons button:hover,.control-buttons button.selected{border-color:#bed08f;background:#f0f4dc;color:#5d7a3e}.chapter-line{display:flex;align-items:center;gap:8px;margin-top:14px;color:#8c705e;font-size:11px}.chapter-line small{margin-left:auto;color:#a88f7e}.chapter-dot{width:8px;height:8px;border-radius:50%;background:#e7a17a;box-shadow:0 0 0 4px rgba(231,161,122,.16)}.character-card{padding:18px 20px}.character-content{display:flex;align-items:center;gap:20px;height:calc(100% - 38px);padding:6px 5px 0}.character-portrait{display:grid;flex:none;place-items:center;width:178px;height:178px;border-radius:50%;background:rgba(223,231,199,.52)}.character-portrait img{width:168px;height:auto;mix-blend-mode:multiply}.character-copy{min-width:0}.character-copy h3{color:var(--color-text-primary);font:800 21px var(--font-serif)}.character-copy p{margin-top:11px;color:var(--color-text-muted);font:15px/1.75 var(--font-serif)}.narrative-layout{flex:none;height:min(628px,calc(100dvh - 252px))}
@media(max-width:1200px){.narrative-layout{grid-template-columns:minmax(0,1.5fr) minmax(310px,1fr)}.character-content{gap:10px}.character-portrait{width:145px;height:145px}.character-portrait img{width:138px}.character-copy p{font-size:13px}}
@media(max-width:768px){.narrative-head{padding:13px 0 18px}.narrative-kicker{font-size:9px;letter-spacing:1.5px;gap:6px}.narrative-kicker span{width:20px}.narrative-head h1{font-size:36px;letter-spacing:4px}.narrative-head p{font-size:14px;letter-spacing:1px}.story-actions{position:static;justify-content:center;margin:15px auto 0}.story-action{height:38px;padding:0 13px;font-size:12px}.narrative-layout{display:flex;flex-direction:column;gap:12px;overflow:visible;height:auto}.narrative-left{display:flex;flex-direction:column;gap:12px}.video-card{min-height:310px}.video-surface,.video-element{min-height:292px}.video-overlay strong{font-size:20px}.video-overlay--next{padding:18px 10px}.choice-grid{grid-template-columns:1fr;width:100%}.story-choice{min-height:47px}.story-choice b{font-size:13px}.story-caption{padding:18px 14px}.story-caption__heading h2{font-size:18px}.story-caption__heading p{font-size:12px}.story-meta{margin-left:37px;font-size:11px}.control-stack{display:flex;flex-direction:column;gap:12px}.state-card,.story-control-card,.character-card{min-height:190px}.character-card{min-height:250px}.character-content{justify-content:center}.character-portrait{width:140px;height:140px}.character-portrait img{width:132px}.character-copy p{font-size:13px}}
.narrative-layout{grid-template-columns:minmax(0,1.9fr) minmax(310px,.86fr);max-width:1320px;height:min(680px,calc(100dvh - 252px))}.narrative-left{grid-template-rows:minmax(0,3.5fr) minmax(126px,.72fr)}.control-stack{grid-template-rows:minmax(190px,.88fr) minmax(300px,1.12fr)}.video-element{object-fit:cover}.video-surface:fullscreen,.video-surface.is-browser-fullscreen{width:100vw;height:100vh;min-height:100vh;border:0;border-radius:0;background:#211a15}.video-surface.is-browser-fullscreen{position:fixed;inset:0;z-index:9999}.video-surface:fullscreen .video-element,.video-surface.is-browser-fullscreen .video-element{width:100%;height:100%;min-height:100vh;object-fit:contain}.fullscreen-button{position:absolute;right:50px;bottom:13px;z-index:3;width:30px;height:30px;border:1px solid rgba(255,247,229,.45);border-radius:50%;background:rgba(45,30,20,.36);color:#fff8e8;cursor:pointer}.fullscreen-button:hover,.mute-button:hover{background:rgba(100,68,42,.72);border-color:rgba(255,247,229,.78)}.ending-copy{display:grid;justify-items:center;gap:8px;max-width:620px;padding:0 18px;text-align:center}.ending-copy small{color:#f5caa8;font-size:11px;letter-spacing:1px}.ending-copy strong{font:800 24px var(--font-serif)}.ending-copy p{max-width:560px;color:#f5eadc;font:14px/1.55 var(--font-serif)}.ending-copy em{color:#f4c9a8;font:italic 14px var(--font-serif)}
@media(max-width:1200px){.narrative-layout{grid-template-columns:minmax(0,1.55fr) minmax(290px,.95fr)}}
@media(max-width:768px){.narrative-layout{display:flex;height:auto}.control-stack{display:flex}.state-card,.character-card{min-height:190px}}

/* ── 结局带走 & 任意节点改写 ── */
.story-caption__actions{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0 37px}
.caption-action{padding:6px 14px;border:1px solid #e2d2b8;border-radius:999px;background:rgba(255,253,247,.92);color:#7d6449;font:12px var(--font-serif);cursor:pointer;transition:.18s ease}
.caption-action:hover{border-color:#c5d69a;background:#fffdf5;transform:translateY(-1px)}
.caption-action--primary{border-color:#e9b79b;background:#fff2e7;color:#8a4f33;font-weight:700}
.scene-narration{position:absolute;left:22px;right:22px;bottom:56px;z-index:2;margin:0;padding:10px 16px;border-radius:14px;background:rgba(38,27,20,.6);color:#f7ecdc;font:14px/1.65 var(--font-serif);text-align:center}
.play-toggle{position:absolute;left:13px;bottom:13px;z-index:3;width:30px;height:30px;padding:0;border:1px solid rgba(255,247,229,.45);border-radius:50%;background:rgba(45,30,20,.36);color:#fff8e8;font-size:11px;line-height:1;cursor:pointer}
.play-toggle:hover{background:rgba(100,68,42,.72);border-color:rgba(255,247,229,.78)}
.linear-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
.story-modal-scrim{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:clamp(12px,3vw,32px);background:rgba(43,29,20,.56)}
.story-modal{position:relative;width:min(620px,100%);max-height:min(88dvh,780px);overflow:auto;padding:clamp(22px,3vw,32px);border:1px solid #e6d3b6;border-radius:26px;background:#fffaf0;box-shadow:0 30px 80px -32px rgba(62,38,22,.55);color:#5e4636}
.story-modal--wide{width:min(700px,100%)}
.story-modal h2{margin:0 0 6px;color:#43271a;font:800 clamp(22px,3vw,28px)/1.3 var(--font-serif);letter-spacing:1px}
.modal-sub{margin:0 0 16px;color:#a1846c;font:13px var(--font-serif)}
.modal-close{position:absolute;top:12px;right:14px;width:32px;height:32px;border:0;border-radius:50%;background:transparent;color:#a1846c;font-size:24px;line-height:1;cursor:pointer}
.modal-close:hover{background:#f4ead8;color:#7c5a43}
.story-modal .direction-pills{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}
.story-modal .direction-pills button{padding:6px 16px;border:1px solid #e2d2b8;border-radius:999px;background:#fffdf7;color:#7d6449;font:13px var(--font-serif);cursor:pointer}
.story-modal .direction-pills button.active{border-color:#9dbd6f;background:#eef4de;color:#5c7440;font-weight:700}
.story-modal textarea{box-sizing:border-box;width:100%;min-height:104px;margin-bottom:12px;padding:12px 14px;border:1px solid #e2d2b8;border-radius:14px;background:#fffdf7;color:#5e4636;font:14px/1.7 var(--font-serif);resize:vertical}
.story-modal .consent-check{color:#7b6350;font-size:12px;margin-bottom:9px}
.story-modal .image-notice,.story-modal .rewrite-notice{display:block;margin:0 0 10px;color:#8a6a4e}
.story-modal .safety-message{max-width:none;margin:12px 0 0}
.modal-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:10px;margin-top:6px}
.story-modal .soft-button{padding:8px 18px;border:1px solid #dfcbae;border-radius:999px;background:#fffdf7;color:#6f5440;font:700 13px var(--font-serif);cursor:pointer}
.story-modal .soft-button:hover:not(:disabled){border-color:#c5d69a;background:#fdfbe9}
.story-modal .soft-button:disabled{opacity:.5;cursor:not-allowed}.story-modal .studio-primary:disabled{opacity:.62;cursor:default;filter:saturate(.75)}
.modal-result p{margin:0 0 12px;padding:14px 16px;border:1px solid #eadcc4;border-radius:14px;background:#fffdf6;color:#4d3627;font:15px/1.85 var(--font-serif)}
.takeaway-type{margin:0 0 4px;color:#b07a55;font:600 12px var(--font-serif);letter-spacing:2px}
.takeaway-desc{margin:14px 0 8px;color:#5f4738;font:15px/1.8 var(--font-serif)}
.takeaway-closing{margin:0 0 16px;color:#a1653f;font:italic 15px/1.8 var(--font-serif)}
.takeaway-state{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 14px;padding:14px;border:1px solid #ecdfc9;border-radius:16px;background:#fffdf6}
.takeaway-state div{display:grid;gap:4px;justify-items:center}
.takeaway-state dt{color:#9a7f68;font:12px var(--font-serif)}
.takeaway-state dd{margin:0;color:#4f6b33;font:800 20px var(--font-serif)}
.takeaway-self{margin:0 0 16px;color:#8a6a4e;font-size:13px}
.takeaway-actions{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 12px}
.takeaway-notice{margin:0 0 12px;padding:9px 13px;border:1px solid #d9e3bb;border-radius:12px;background:#f6f9e9;color:#5f7143;font-size:13px}
.takeaway-letter{margin-top:18px;padding-top:16px;border-top:1px dashed #e4d4bb}
.takeaway-letter h3{margin:0 0 10px;color:#6f4d37;font:700 17px var(--font-serif)}
.takeaway-letter .story-action{height:38px;margin-bottom:12px;background:#fffdf7}
.letter-text{margin-top:4px;font:14px/1.9 var(--font-serif)!important;background:#fffdf4!important}
@media(max-width:768px){.story-caption__actions{margin-left:0}.takeaway-state{grid-template-columns:repeat(2,minmax(0,1fr))}.story-modal{max-height:92dvh;border-radius:22px}.modal-actions{justify-content:stretch}.modal-actions .soft-button{flex:1}.scene-narration{left:12px;right:12px;bottom:52px;font-size:12px}}
</style>

