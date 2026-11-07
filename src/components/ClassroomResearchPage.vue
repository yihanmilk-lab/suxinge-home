<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { classroomChoices, classroomCsv, classroomSteps, describeClassroomStory, initialClassroomStory, type ClassroomAttempt, type ClassroomEvent, type ClassroomRecord } from '@/data/classroom';
import { classroomBranch } from '@/api/ai';
import rabbit from '@/assets/suxin-avatar.png';

defineOptions({ name: 'ClassroomResearchPage' });
const startedAt = ref(new Date().toISOString());
const sessionId = ref(crypto.randomUUID());
const sessionCode = ref('活动01');
const step = ref(0);
const heading = ref<HTMLElement>();
const teacherOpen = ref(false);
const story = reactive(initialClassroomStory());
const artworkSource = ref<'none' | 'demo' | 'upload'>('none');
const artworkUrl = ref('');
const artworkError = ref('');
const fileInput = ref<HTMLInputElement>();
let uploadVersion = 0;
let requestVersion = 0;
let alive = true;
const confirmedStory = ref('');
const storyConfirmed = ref(false);
const attempts = ref<ClassroomAttempt[]>([]);
const selected = ref(-1);
const choiceReason = ref('');
const customAction = ref('');
const aiConsent = ref(false);
const aiBusy = ref(false);
const aiSuggestion = ref('');
const aiSource = ref('');
const aiNotice = ref('');
const perspectives = reactive({ first: '', second: '', question: '' });
const roleplay = reactive({ firstLine: '', secondLine: '', agreement: '', transfer: '' });
const observations = reactive<Record<string, string>>({ expression: '尚未观察', perspective: '尚未观察', negotiation: '尚未观察', transfer: '尚未观察' });
const teacherNotes = ref('');
const exportConsent = ref(false);
const completedAt = ref<string | null>(null);
const status = ref('');
const resetOpen = ref(false);
const events = ref<ClassroomEvent[]>([]);
const choices = computed(() => classroomChoices(story));
const currentAttempt = computed(() => attempts.value[selected.value]);
const distinctChoices = computed(() => new Set(attempts.value.map(attempt => attempt.id)).size);
const canContinue = computed(() => {
  if (step.value === 0) return artworkSource.value !== 'none';
  if (step.value === 1) return Object.values(story).every(value => value.trim());
  if (step.value === 2) return storyConfirmed.value && Boolean(confirmedStory.value.trim());
  if (step.value === 3) return distinctChoices.value >= 2;
  if (step.value === 4) return Boolean(perspectives.first.trim() && perspectives.second.trim());
  return false;
});
const continueHint = computed(() => ['请选择示范画作或导入自己的画作。', '把人物、事件和两个人的感受与需要补充完整。', '请读一读、改一改，并确认这是你想讲的故事。', '先探索两种不同办法，再比较它们。', '试着分别站在两个人的位置说一句话。'][step.value] || '');
const observationItems = [
  { key: 'expression', label: '表达自己的需要', prompt: '是否说出感受与具体需要？记录孩子的原话。' },
  { key: 'perspective', label: '理解另一个人的观点', prompt: '是否提出另一种解释，或向对方提问求证？' },
  { key: 'negotiation', label: '提出与协商办法', prompt: '是否提出可讨论的办法，并听取同伴回应？' },
  { key: 'transfer', label: '在新情境中尝试', prompt: '只记录新角色扮演中实际出现的行为。' },
];
function log(type: string, detail: string) { events.value.push({ at: new Date().toISOString(), type, detail }); }
log('activity_started', '共享物品情境；记录只保留在当前页面内存中');
function releaseArtwork() { if (artworkUrl.value) URL.revokeObjectURL(artworkUrl.value); artworkUrl.value = ''; }
function invalidateStory() {
  if (attempts.value.length) log('story_context_changed', '故事修改，后续探索与观察已重置');
  aiConsent.value = false; storyConfirmed.value = false; completedAt.value = null; attempts.value = []; selected.value = -1; choiceReason.value = '';
  Object.assign(perspectives, { first: '', second: '', question: '' });
  Object.assign(roleplay, { firstLine: '', secondLine: '', agreement: '', transfer: '' });
  Object.keys(observations).forEach(key => observations[key] = '尚未观察'); teacherNotes.value = '';
  requestVersion++; aiSuggestion.value = ''; aiNotice.value = ''; aiBusy.value = false;
}
watch(story, () => { invalidateStory(); confirmedStory.value = describeClassroomStory(story); });
function useDemo() {
  uploadVersion++; releaseArtwork(); artworkSource.value = 'demo'; artworkError.value = ''; invalidateStory();
  if (fileInput.value) fileInput.value.value = '';
  log('artwork_selected', '使用共享彩笔示范画作');
}
async function importArtwork(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0]; if (!file) return;
  const version = ++uploadVersion; artworkError.value = '';
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    artworkError.value = '请选择不超过5MB的PNG、JPEG或WebP图片。'; input.value = ''; return;
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image(); image.src = url; await image.decode();
    if (!alive || version !== uploadVersion) { URL.revokeObjectURL(url); return; }
    if (image.naturalWidth > 8000 || image.naturalHeight > 8000) throw new Error('图片边长请控制在8000像素以内。');
    releaseArtwork(); artworkUrl.value = url; artworkSource.value = 'upload'; invalidateStory();
    log('artwork_selected', '导入本机画作；图片未上传且不写入导出记录');
  } catch (error) {
    URL.revokeObjectURL(url);
    if (version === uploadVersion) { artworkError.value = error instanceof Error && error.message.includes('8000') ? error.message : '这张图片无法读取，请换一张完整的图片。'; input.value = ''; }
  }
}
async function moveTo(target: number) {
  if (aiBusy.value) return;
  commitReason();
  if (target > step.value && !canContinue.value) { status.value = continueHint.value; return; }
  if (step.value === 1 && target === 2 && !confirmedStory.value.trim()) confirmedStory.value = describeClassroomStory(story);
  step.value = Math.max(0, Math.min(5, target)); status.value = '';
  if (step.value === 3) log('story_confirmed', confirmedStory.value);
  log('step_opened', classroomSteps[step.value]);
  await nextTick(); heading.value?.focus(); heading.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function commitReason() {
  const attempt = currentAttempt.value;
  if (attempt && attempt.reason !== choiceReason.value) { attempt.reason = choiceReason.value; log('choice_reason', `${attempt.label}：${choiceReason.value}`); }
}
function addAttempt(input: Omit<ClassroomAttempt, 'reason' | 'at'>) {
  commitReason(); completedAt.value = null;
  attempts.value.push({ ...input, reason: '', at: new Date().toISOString() }); selected.value = attempts.value.length - 1; choiceReason.value = '';
  log('branch_explored', `${input.source}｜${input.label}｜${input.action}｜${input.outcome}`);
}
function tryPreset(choice: ReturnType<typeof classroomChoices>[number]) { addAttempt({ ...choice, source: 'preset' }); }
function tryOwnIdea() {
  if (!customAction.value.trim()) return;
  addAttempt({ id: `own:${customAction.value.trim()}`, label: '我自己的办法', action: customAction.value.trim(), source: 'child', outcome: '这是你提出的新办法。先请同伴扮演另一个角色，回应这一做法；也可以请老师一起想想可能的后续。对方是否愿意、还需要怎样商量，要听过回应再判断。' });
}
async function askAi() {
  if (!aiConsent.value || aiBusy.value || !customAction.value.trim()) return;
  const version = ++requestVersion;
  const action = customAction.value.trim();
  aiBusy.value = true; aiSuggestion.value = ''; aiNotice.value = '';
  log('ai_requested', '经勾选同意，仅发送已确认故事文字和自创办法；不发送画作、账号编号或教师观察');
  try {
    const result = await classroomBranch({ story: confirmedStory.value, action, consent: true });
    if (!alive || version !== requestVersion) return;
    if (result.requiresHumanSupport || result.safetyMessage) { aiNotice.value = result.safetyMessage || '请先邀请老师一起讨论这段内容。'; return; }
    if (!result.continuation?.trim()) throw new Error('这次没有生成后续，仍然可以使用自己的办法。');
    aiSuggestion.value = result.continuation; aiSource.value = result.source || 'AI';
    log('ai_suggested', result.continuation);
  } catch { if (alive && version === requestVersion) aiNotice.value = 'AI暂时没有连上。你的办法还在，可以继续探索和角色扮演。'; }
  finally { if (alive && version === requestVersion) aiBusy.value = false; }
}
function acceptAi() {
  if (!aiSuggestion.value) return;
  addAttempt({ id: `ai:${customAction.value.trim()}`, label: '我采纳的AI建议', action: customAction.value.trim(), outcome: aiSuggestion.value, source: 'ai' });
  log('ai_accepted', aiSource.value); aiSuggestion.value = '';
}
watch(customAction, () => { requestVersion++; aiBusy.value = false; aiSuggestion.value = ''; aiNotice.value = ''; });
watch(aiConsent, value => { if (!value) { requestVersion++; aiBusy.value = false; aiSuggestion.value = ''; } });
function finish() {
  if (!roleplay.firstLine.trim() || !roleplay.secondLine.trim() || !roleplay.agreement.trim()) { status.value = '先记下两个人的话和共同约定，再完成活动。'; return; }
  if (!completedAt.value) { completedAt.value = new Date().toISOString(); log('activity_completed', '完成两方角色扮演与共同约定；不据此自动判断学习效果'); }
  status.value = '本次活动已完成。可以继续填写观察，或导出文字记录。';
}
watch([perspectives, roleplay], () => { completedAt.value = null; });
function buildRecord(): ClassroomRecord {
  commitReason();
  return JSON.parse(JSON.stringify({ schemaVersion: 1, sessionId: sessionId.value, sessionCode: sessionCode.value, startedAt: startedAt.value, completedAt: completedAt.value, artwork: artworkSource.value,
    story: { ...story }, confirmedStory: confirmedStory.value, storyConfirmed: storyConfirmed.value, attempts: attempts.value,
    perspectives: { ...perspectives }, roleplay: { ...roleplay }, observations: { ...observations }, teacherNotes: teacherNotes.value, events: events.value })) as ClassroomRecord;
}
function exportRecord(format: 'json' | 'csv') {
  if (!exportConsent.value) { status.value = '请先确认可以导出本次文字记录。'; return; }
  const record = buildRecord();
  const blob = new Blob([format === 'json' ? JSON.stringify(record, null, 2) : classroomCsv(record)], { type: format === 'json' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob); const link = document.createElement('a');
  link.href = url; link.download = `素心阁课堂-${sessionCode.value.replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 24) || '活动'}-${sessionId.value.slice(0, 8)}.${format}`;
  document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  status.value = `已导出${format.toUpperCase()}文字记录，不含画作图片。`;
}
function resetActivity() {
  requestVersion++; uploadVersion++; releaseArtwork();
  Object.assign(story, initialClassroomStory()); invalidateStory();
  artworkSource.value = 'none'; artworkError.value = ''; customAction.value = ''; confirmedStory.value = ''; step.value = 0;
  aiConsent.value = false; exportConsent.value = false; resetOpen.value = false; status.value = ''; sessionCode.value = '活动01';
  sessionId.value = crypto.randomUUID(); startedAt.value = new Date().toISOString(); events.value = [];
  if (fileInput.value) fileInput.value.value = '';
  log('activity_started', '开始一份新的课堂活动');
}
function printCards() { log('rolecards_printed', '打开打印预览'); window.print(); }
onBeforeUnmount(() => { alive = false; uploadVersion++; requestVersion++; releaseArtwork(); });
</script>

<template>
  <section class="classroom-page" aria-label="课堂共创研究体验">
    <header class="classroom-heading">
      <div><p class="context-line">素心阁的美术小课堂</p><h1>把我的画，讲成我们的故事</h1><p>一盒彩笔，两种心情。和素心兔一起，试试不一样的办法。</p></div>
      <div class="header-actions"><button type="button" :aria-expanded="teacherOpen" @click="teacherOpen = !teacherOpen">{{ teacherOpen ? '收起教师观察' : '教师观察与导出' }}</button><button type="button" @click="resetOpen = true">新活动</button></div>
    </header>
    <nav class="activity-steps" aria-label="课堂活动步骤"><button v-for="(label, index) in classroomSteps" :key="label" type="button" :class="{ current: step === index, passed: step > index }" :aria-current="step === index ? 'step' : undefined" :disabled="index > step || aiBusy" @click="moveTo(index)"><span>{{ index + 1 }}</span><b>{{ label }}</b></button></nav>
    <div class="classroom-layout" :class="{ 'with-teacher': teacherOpen }">
      <article class="activity-paper">
        <div class="step-heading"><div><small>第 {{ step + 1 }} 步 / 共 6 步</small><h2 ref="heading" tabindex="-1">{{ classroomSteps[step] }}</h2></div><span class="paper-leaf" aria-hidden="true">❧</span></div>
        <details v-if="artworkSource === 'upload' && step > 0" class="source-art"><summary>对照我的原画</summary><img :src="artworkUrl" alt="我导入的原画，仅在当前浏览器展示" /></details>
        <template v-if="step === 0">
          <p class="lead">先选一张画。可以用这张示范画，也可以放进自己画的共享物品故事。</p>
          <div class="art-intake">
            <div class="art-preview" :class="{ chosen: artworkSource !== 'none' }">
              <img v-if="artworkUrl" :src="artworkUrl" alt="我导入的原画，仅在当前浏览器展示" />
              <svg v-else viewBox="0 0 620 390" role="img" aria-label="示范画：两个孩子围坐桌边，都想使用同一盒彩笔">
                <rect x="8" y="8" width="604" height="374" rx="10" fill="#fffdf2" stroke="#dccfa9" stroke-width="2"/><path d="M35 316Q158 298 303 318T589 315" fill="none" stroke="#adc194" stroke-width="6" stroke-linecap="round"/>
                <path d="M125 192L146 128M174 190L154 128M440 191L463 129M490 192L470 129" stroke="#cf9b70" stroke-width="13" stroke-linecap="round"/>
                <circle cx="150" cy="102" r="34" fill="#efd0a5"/><path d="M117 96Q123 56 158 66Q185 70 185 99" fill="#705743"/><circle cx="139" cy="104" r="3" fill="#705743"/><circle cx="161" cy="104" r="3" fill="#705743"/><path d="M142 118q10 5 17-1" fill="none" stroke="#a97051" stroke-width="3"/>
                <circle cx="467" cy="102" r="34" fill="#efd0a5"/><path d="M433 96Q433 61 471 66Q504 68 501 101" fill="#705743"/><circle cx="457" cy="104" r="3" fill="#705743"/><circle cx="478" cy="104" r="3" fill="#705743"/><path d="M459 120q9-5 17 0" fill="none" stroke="#a97051" stroke-width="3"/>
                <path d="M115 150Q152 131 183 152L192 239H106Z" fill="#aabc88"/><path d="M430 151Q468 131 500 153L508 239H423Z" fill="#e2b480"/>
                <path d="M179 166L277 191M431 166L348 191" stroke="#d7ad84" stroke-width="14" stroke-linecap="round"/><rect x="77" y="226" width="468" height="28" rx="8" fill="#c1a078"/><path d="M103 254L97 314M516 254L523 314" stroke="#b5946c" stroke-width="13"/>
                <path d="M254 218l10-59 9 1-5 59M278 219l7-66 9 2-2 64M304 219l-1-73 10 0 5 73M330 219l4-61 9 1 1 60" fill="none" stroke="#91a76c" stroke-width="8"/><path d="M278 219l7-66M330 219l4-61" stroke="#d5987d" stroke-width="8"/>
                <rect x="244" y="194" width="110" height="29" rx="4" fill="#e6d6ad" stroke="#b49d70" stroke-width="2"/><path d="M111 209l83-13 18 26h-99M411 216l78-14 29 21h-102" fill="#fffdf6" stroke="#d4c3a3" stroke-width="2"/>
                <text x="150" y="355" text-anchor="middle" fill="#755d43" font-size="23">小禾</text><text x="467" y="355" text-anchor="middle" fill="#755d43" font-size="23">小雨</text><text x="309" y="55" text-anchor="middle" fill="#8a7656" font-size="19">我们都想先用这盒彩笔……</text>
              </svg>
              <span class="art-caption">{{ artworkSource === 'upload' ? '我的原画 · 不上传、不改动画面' : '共享彩笔 · 素心阁示范画作' }}</span>
            </div>
            <div class="intake-actions"><h3>让故事从你的表达开始</h3><p>这次先一起探索：当两个人都需要同一件东西时，可以怎么办？</p><button type="button" class="primary" :aria-pressed="artworkSource === 'demo'" @click="useDemo">{{ artworkSource === 'demo' ? '已选择示范画作 ✓' : '使用示范画作' }}</button><label class="upload-button">导入我的画作<input ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp" aria-label="导入我的画作" @change="importArtwork" /></label><small>PNG、JPEG、WebP，不超过5MB。请避免在画面中写真实姓名。</small><p v-if="artworkError" class="error" role="alert">{{ artworkError }}</p></div>
          </div>
        </template>
        <template v-else-if="step === 1">
          <p class="lead">素心兔只提问，画里发生什么，由你来告诉我们。可以用角色昵称。</p>
          <div class="field-grid"><label>第一个角色叫什么？<input v-model="story.first" maxlength="12" /></label><label>另一个角色叫什么？<input v-model="story.second" maxlength="12" /></label></div>
          <label>他们都想用什么？<input v-model="story.item" maxlength="24" /></label>
          <label>画里发生了什么？<textarea v-model="story.event" maxlength="400" rows="3" /></label>
          <div class="character-columns"><div><h3>{{ story.first || '第一个角色' }}这样说</h3><label>我现在的感受<input v-model="story.firstFeeling" maxlength="80" /></label><label>因为我需要<input v-model="story.firstNeed" maxlength="120" /></label></div><div><h3>{{ story.second || '另一个角色' }}这样说</h3><label>我现在的感受<input v-model="story.secondFeeling" maxlength="80" /></label><label>因为我需要<input v-model="story.secondNeed" maxlength="120" /></label></div></div>
          <p class="gentle-note">不知道也可以写“不确定，想问问对方”。角色的感受不会由系统替你判定。</p>
        </template>
        <template v-else-if="step === 2">
          <p class="lead">这是按你的讲述整理的草稿。读一读，不合适的地方可以直接改。人物和共享物品若有变化，请返回上一步修改。</p>
          <label>我想讲的故事<textarea v-model="confirmedStory" maxlength="1800" rows="8" class="story-editor" @input="invalidateStory" /></label>
          <label class="check-line"><input v-model="storyConfirmed" type="checkbox" />这就是我想讲的故事，我已经看过并确认。</label>
          <p class="gentle-note">修改故事后，需要重新确认。返回修改人物或事件，会清空后面的探索和观察，避免把旧结果记到新故事里。</p>
        </template>
        <template v-else-if="step === 3">
          <p class="lead">先试一种，再换一种。这里呈现的是可能发生的后续，不是唯一答案。</p>
          <details class="story-fold"><summary>看看我确认的故事</summary><p>{{ confirmedStory }}</p></details>
          <div class="branch-choices"><button v-for="choice in choices" :key="choice.id" type="button" :disabled="aiBusy" :class="{ explored: attempts.some(item => item.id === choice.id) }" @click="tryPreset(choice)"><span>{{ choice.label }}</span><small>{{ attempts.some(item => item.id === choice.id) ? '已经探索过，再看一次' : choice.action }}</small></button></div>
          <div v-if="currentAttempt" class="branch-result" aria-live="polite"><small>{{ currentAttempt.source === 'preset' ? '预设故事的一种可能走向' : currentAttempt.source === 'child' ? '孩子自创办法 · 等待同伴回应' : '孩子已采纳的AI建议' }}</small><h3>{{ currentAttempt.action }}</h3><p>{{ currentAttempt.outcome }}</p><label>我为什么这样选？<textarea v-model="choiceReason" maxlength="400" rows="2" @blur="commitReason" /></label></div>
          <details class="own-idea"><summary>我有别的办法</summary><label>我想这样做<textarea v-model="customAction" maxlength="300" rows="3" :disabled="aiBusy" placeholder="写下你自己的办法，也可以请老师代为记录。" /></label><button type="button" class="secondary" :disabled="!customAction.trim() || aiBusy" @click="tryOwnIdea">先用我的办法探索</button><label class="check-line"><input v-model="aiConsent" type="checkbox" />我已获得本次活动所需同意，允许将已确认的故事文字和这个办法发给当前配置的AI服务；不发送画作和教师观察。</label><button type="button" :disabled="!aiConsent || !customAction.trim() || aiBusy" @click="askAi">{{ aiBusy ? '素心兔正在想一种可能……' : '请AI提供一种可能的后续' }}</button><p v-if="aiNotice" class="gentle-note" role="status">{{ aiNotice }}</p><div v-if="aiSuggestion" class="ai-proposal"><small>AI建议，尚未加入我的探索</small><p>{{ aiSuggestion }}</p><div class="inline-actions"><button type="button" @click="acceptAi">采纳这条建议</button><button type="button" @click="log('ai_rejected', aiSuggestion); aiSuggestion = ''">不用这条建议</button></div></div></details>
          <div v-if="attempts.length" class="comparison"><h3>我走过的故事</h3><p>已探索 {{ distinctChoices }} 种不同办法。哪种变化是你没想到的？</p><ol><li v-for="(attempt, index) in attempts" :key="index"><strong>{{ attempt.label }}</strong><span>{{ attempt.action }}</span><p>{{ attempt.reason || '还没有写下选择理由' }}</p></li></ol></div>
        </template>
        <template v-else-if="step === 4">
          <p class="lead">换一个位置，答案会不会不一样？先尝试理解，再向对方求证。</p>
          <div class="character-columns perspective-cards"><div><span class="role-badge">A</span><h3>现在我是{{ story.first }}</h3><p>“我{{ story.firstNeed }}，也想听听你的需要。”</p><label>如果我是{{ story.first }}，我想说<textarea v-model="perspectives.first" maxlength="400" rows="4" /></label></div><div><span class="role-badge">B</span><h3>现在我是{{ story.second }}</h3><p>“我{{ story.secondNeed }}，我希望你知道……”</p><label>如果我是{{ story.second }}，我想说<textarea v-model="perspectives.second" maxlength="400" rows="4" /></label></div></div>
          <label>有一件不确定的事，我想问问对方<textarea v-model="perspectives.question" maxlength="300" rows="2" placeholder="例如：你最着急的是哪一部分？" /></label>
          <p class="gentle-note">“他可能这样想”是一种猜测，听见同伴怎么说同样重要。</p>
        </template>
        <template v-else>
          <p class="lead">两个人分别拿一张角色卡。先演一遍，再交换角色，试着形成共同约定。</p>
          <div class="roleplay-print"><h3 class="print-title">素心阁 · 共享物品角色卡</h3><div class="character-columns role-cards"><div><span class="role-badge">A</span><h3>你来扮演{{ story.first }}</h3><p>你需要：{{ story.firstNeed }}。</p><p>可以这样开头：“我现在……因为我需要……我想和你商量……”</p><label>第一位角色实际说的话<textarea v-model="roleplay.firstLine" maxlength="400" rows="3" /></label></div><div><span class="role-badge">B</span><h3>你来扮演{{ story.second }}</h3><p>你需要：{{ story.secondNeed }}。</p><p>先听对方说完，再说：“我听到你想……我也需要……我们可以……”</p><label>另一位角色实际回应的话<textarea v-model="roleplay.secondLine" maxlength="400" rows="3" /></label></div></div></div>
          <label>我们共同商量出的约定<textarea v-model="roleplay.agreement" maxlength="400" rows="2" placeholder="把谁先做、等多久、遇到变化怎么办说具体。" /></label>
          <div class="transfer-task"><h3>把办法带到一个新情境</h3><p>你们一起画的海报，被同伴不小心碰皱了。你有些难过，对方也不知道怎么办。</p><label>这一次，我们会怎样开口、怎样协商？<textarea v-model="roleplay.transfer" maxlength="500" rows="3" placeholder="先演一演，再记录实际说的话。还没有尝试，也可以留空。" /></label><small>这是新的观察机会；一次活动不能直接证明学习迁移。</small></div>
          <div class="inline-actions"><button type="button" @click="printCards">打印角色卡</button><button type="button" class="primary" @click="finish">{{ completedAt ? '本次活动已完成 ✓' : '完成本次活动' }}</button><button type="button" @click="teacherOpen = true">填写教师观察与导出</button></div>
        </template>
        <p v-if="status" class="activity-status" role="status">{{ status }}</p>
        <footer class="step-actions"><button v-if="step > 0" type="button" :disabled="aiBusy" @click="moveTo(step - 1)">返回上一步</button><span v-if="step < 5">{{ canContinue ? '准备好了，就往下走一小步。' : continueHint }}</span><button v-if="step < 5" type="button" class="primary" :disabled="!canContinue || aiBusy" @click="moveTo(step + 1)">下一步：{{ classroomSteps[step + 1] }}</button></footer>
      </article>
      <aside v-if="teacherOpen" class="teacher-paper" aria-label="教师观察与研究记录"><h2>教师观察</h2><p>请使用活动编号，区分孩子的原话与自己的观察。不生成总分或能力诊断。</p><label>活动编号<input v-model="sessionCode" maxlength="32" placeholder="例如：A组-01，不填真实姓名" /></label><details><summary>本次活动怎么带领？</summary><ol><li>让孩子先讲画，再确认人物和情节。</li><li>先问理由，再比较两个分支的变化。</li><li>请孩子分别扮演双方，不替孩子说出感受。</li><li>交换角色；在新情境中观察实际说法。</li></ol><p>当前是互动原型，不含随机分组或已验证的学习效果量表。</p></details><div v-for="item in observationItems" :key="item.key" class="observation-item"><label>{{ item.label }}<select v-model="observations[item.key]"><option>尚未观察</option><option>在提示下出现</option><option>独立表现</option><option>需要进一步了解</option></select></label><small>{{ item.prompt }}</small></div><label>观察摘记<textarea v-model="teacherNotes" maxlength="2000" rows="5" placeholder="记录原话、提示方式和实际行为；请勿填写可识别儿童身份的信息。" /></label><div class="record-summary"><span>{{ attempts.length }} 次探索</span><span>{{ events.length }} 条过程事件</span><span>{{ completedAt ? '已完成' : '进行中' }}</span></div><label class="check-line"><input v-model="exportConsent" type="checkbox" />我已确认获得所需同意，可以导出本次活动的文字记录。</label><div class="inline-actions"><button type="button" :disabled="!exportConsent" @click="exportRecord('json')">导出JSON</button><button type="button" :disabled="!exportConsent" @click="exportRecord('csv')">导出CSV</button></div><p class="privacy-copy">记录只在本页面会话内存中保留。切换菜单会暂存，刷新、关闭网页或切换账号会清空。图片不上传、不存入导出文件；需要保留文字时请主动导出。</p></aside>
      <aside v-else class="rabbit-guide"><img :src="rabbit" alt="素心兔" /><h3>你的故事，你来决定</h3><p>可以修改，可以换一种，也可以先停一停。不同选择带来的变化，值得一起聊聊。</p><div><b>本次观察</b><span>表达需要</span><span>理解对方</span><span>共同协商</span></div><small>画作留在浏览器中。AI功能需要另外勾选同意，完整流程也可以不使用AI。</small></aside>
    </div>
    <div v-if="resetOpen" class="classroom-modal" @click.self="resetOpen = false"><section role="dialog" aria-modal="true" aria-labelledby="reset-title"><h2 id="reset-title">开始一份新活动？</h2><p>当前画作和未导出的文字记录会清空。需要保留时，请先取消并导出。</p><div class="inline-actions"><button type="button" autofocus @click="resetOpen = false">取消，继续当前活动</button><button type="button" @click="resetActivity">清空并开始新活动</button></div></section></div>
  </section>
</template>

<style scoped src="../styles/classroom.css"></style>


