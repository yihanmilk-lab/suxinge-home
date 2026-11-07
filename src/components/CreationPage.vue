<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import StudioHeading from './StudioHeading.vue';
import StudioDialog from './StudioDialog.vue';
import { creationTools, writingEmotions, writingPrompts } from '@/data/mock';
import type { CreationInput, CreationKind, CreationRecord } from '@/types/creation';
import { generateLetter, generateStoryImage } from '@/api/ai';

const props = defineProps<{ editing?: CreationRecord; initialKind?: CreationKind; initialContext?: string }>();
const emit = defineEmits<{ save: [input: CreationInput] }>();
const kind = ref<CreationKind>('letter');
const content = ref('');
const image = ref<string>();
const notice = ref('');
const panel = ref<'emotion' | 'prompt' | null>(null);
const editor = ref<HTMLTextAreaElement>();
const fileInput = ref<HTMLInputElement>();
const readingImage = ref(false);
const generatingImage = ref(false);
const generatedImageUrl = ref('');
const zoomedImage = ref<string>();
const generatingLetter = ref(false);
const currentTool = computed(() => creationTools.find(tool => tool.kind === kind.value)!);

// Restores the exact local draft when opened from the records page.
watch(() => props.editing, record => {
  kind.value = record?.kind || props.initialKind || 'letter'; content.value = record?.content || props.initialContext || '';
  image.value = record?.image; generatedImageUrl.value = ''; notice.value = ''; panel.value = null;
}, { immediate: true });
function chooseTool(value: CreationKind) { kind.value = value; generatedImageUrl.value = ''; notice.value = ''; nextTick(() => editor.value?.focus()); }
function insert(text: string) {
  const start = editor.value?.selectionStart ?? content.value.length;
  const end = editor.value?.selectionEnd ?? start;
  content.value = content.value.slice(0,start) + text + content.value.slice(end);
  panel.value = null;
  nextTick(() => { editor.value?.focus(); editor.value?.setSelectionRange(start+text.length,start+text.length); });
}
async function attachImage(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)) { notice.value = '请选择 PNG、JPG、WebP 或 GIF 图片。'; input.value = ''; return; }
  if (file.size > 3 * 1024 * 1024) { notice.value = '请选择 3MB 以内的图片，以便保存在浏览器中。'; input.value = ''; return; }
  readingImage.value = true;
  try {
    image.value = await new Promise<string>((resolve,reject) => {
      const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(); reader.readAsDataURL(file);
    });
    notice.value = '图片已加入作品。';
  } catch { notice.value = '图片读取失败，请重新选择。'; }
  finally { readingImage.value = false; input.value = ''; }
}
async function generateImage() {
  if (generatingImage.value || readingImage.value) return;
  const prompt = content.value.trim();
  if (!prompt) {
    notice.value = '请先描述你想画的画面。';
    editor.value?.focus();
    return;
  }

  generatingImage.value = true;
  generatedImageUrl.value = '';
  notice.value = '素心兔正在绘制小画，请稍候……';
  try {
    const result = await generateStoryImage(prompt);
    if (typeof result.imageUrl !== 'string' || !result.imageUrl.startsWith('https://')) {
      throw new Error('千问未返回有效的图片地址。');
    }
    generatedImageUrl.value = result.imageUrl;
    notice.value = '小画生成完成！这是一张临时预览，不会保存到创作记录。';
  } catch (error) {
    notice.value = error instanceof Error ? error.message : '生成失败，请稍后重试。';
  } finally {
    generatingImage.value = false;
  }
}
async function aiWriteLetter() {
  if (generatingLetter.value) return;
  const prompt = content.value.trim();
  if (!prompt) {
    notice.value = '先写下你想写给谁、想说些什么。';
    editor.value?.focus();
    return;
  }
  generatingLetter.value = true;
  notice.value = '素心兔正在帮你把这份心意写成信……';
  try {
    const result = await generateLetter({ prompt });
    if (!result.letter) throw new Error('没有生成结果');
    content.value = result.letter;
    notice.value = '信已写好，你可以再改一改。';
  } catch (error) {
    notice.value = error instanceof Error ? error.message : '写信失败，请稍后再试';
  } finally {
    generatingLetter.value = false;
  }
}
function save(draft = false) {
  const savedImage = image.value || (kind.value === 'picture' ? generatedImageUrl.value || undefined : undefined);
  if (!content.value.trim() && !savedImage) { notice.value = '先写下此刻的想法，或加入一张图片吧。'; editor.value?.focus(); return; }
  const isDraft = draft || (kind.value === 'picture' && !savedImage);
  emit('save', { id: props.editing?.id, kind: kind.value, title: props.editing?.title || content.value.trim().split('\n')[0]?.slice(0,24) || '我的小画', content: content.value.trim(), image: savedImage, status: isDraft ? 'draft' : 'finished' });
}
</script>

<template>
  <section class="studio-page creation-page" aria-label="素心创作">
    <StudioHeading title="素心创作" subtitle="把此刻的心情，变成可以带走的作品" />
    <div class="creation-layout">
      <section class="creation-workspace" aria-label="创作编辑区">
        <article class="writing-board">
          <div class="writing-paper">
            <h2><img src="/reference-studio/sprout.webp" alt="" />今天想留下些什么？</h2>
            <label class="studio-sr" for="creation-content">创作内容</label>
            <textarea id="creation-content" ref="editor" v-model="content" :placeholder="currentTool.placeholder" @keydown.esc="panel = null" />
            <div v-if="image" class="attachment-preview"><button class="preview-image-button" type="button" aria-label="放大已添加的图片" @click="zoomedImage = image"><img :src="image" alt="已添加的图片" /></button><button type="button" aria-label="移除图片" @click="image = undefined">×</button></div>
            <div v-if="kind === 'picture' && generatedImageUrl" class="attachment-preview"><button class="preview-image-button" type="button" aria-label="放大千问生成的图片" @click="zoomedImage = generatedImageUrl"><img :src="generatedImageUrl" alt="千问 AI 生成的小画" /></button><button type="button" aria-label="关闭生成图片预览" @click="generatedImageUrl = ''">×</button></div>
            <footer class="editor-toolbar">
              <input ref="fileInput" class="studio-sr" type="file" accept="image/png,image/jpeg,image/webp,image/gif" tabindex="-1" @change="attachImage" />
              <button type="button" aria-label="添加图片" :disabled="readingImage" @click="fileInput?.click()"><span aria-hidden="true">▧</span></button>
              <button type="button" aria-label="加入心情" :aria-expanded="panel === 'emotion'" @click="panel = panel === 'emotion' ? null : 'emotion'">☺</button>
              <button type="button" aria-label="选择写作灵感" :aria-expanded="panel === 'prompt'" @click="panel = panel === 'prompt' ? null : 'prompt'"><img src="/reference-studio/sprout.webp" alt="" /></button>
              <button v-if="kind !== 'picture'" class="save-draft" type="button" :disabled="readingImage || generatingImage" @click="save(true)">存为草稿</button>
              <div v-if="panel" class="writing-popover" @keydown.esc="panel = null">
                <template v-if="panel === 'emotion'"><button v-for="emotion in writingEmotions" :key="emotion" type="button" :aria-label="`插入 ${emotion}`" @click="insert(emotion)">{{ emotion }}</button></template>
                <template v-else><button v-for="prompt in writingPrompts" :key="prompt" type="button" @click="insert(prompt)">{{ prompt }}</button></template>
              </div>
            </footer>
          </div>
        </article>
        <img class="writing-rabbit decoration" src="/reference-studio/writing-rabbit.webp" alt="" />
        <div v-if="kind === 'picture'" class="picture-actions">
          <button class="studio-primary creation-submit" type="button" :disabled="readingImage || generatingImage" @click="generateImage"><span aria-hidden="true">✧</span> {{ generatingImage ? '素心兔正在绘画……' : generatedImageUrl ? '重新生成小画' : 'AI 生成小画' }}</button>
          <button v-if="generatedImageUrl" class="studio-secondary save-generated" type="button" :disabled="generatingImage" @click="save()">保存到创作记录</button>
        </div>
        <div v-else class="text-actions">
          <button v-if="kind === 'letter'" class="studio-secondary ai-letter" type="button" :disabled="generatingLetter" @click="aiWriteLetter">{{ generatingLetter ? '素心兔正在写信……' : '✎ AI 帮我写' }}</button>
          <button class="studio-primary creation-submit" type="button" :disabled="readingImage || generatingImage" @click="save()"><span aria-hidden="true">✧</span> 开始创作</button>
        </div>
        <p class="editor-notice" role="status">{{ notice }}</p>
      </section>
      <aside class="creation-tools" aria-label="创作工具">
        <section class="creation-tool-panel paper-surface">
          <h2>创作工具</h2>
          <div class="tool-list" role="group" aria-label="创作类型">
            <button v-for="tool in creationTools" :key="tool.kind" type="button" :aria-pressed="kind === tool.kind" :class="{ selected: kind === tool.kind }" @click="chooseTool(tool.kind)">
              <img :src="`/reference-studio/${tool.image}.webp`" alt="" /><span>{{ tool.label }}</span><span class="tool-chevron" aria-hidden="true">›</span>
            </button>
          </div>
        </section>
        <button class="letter-template paper-surface" type="button" aria-label="使用未来的自己信件模板" @click="chooseTool('letter'); insert('亲爱的未来的我：\n希望那时的你，依然温柔，\n依然勇敢，依然热爱生活……')">
          <img class="letter-stamp" src="/reference-studio/stamp.webp" alt="兔子邮票" />
          <h3>未来的自己</h3><p>亲爱的未来的我：<br />希望那时的你，依然温柔，<br />依然勇敢，依然热爱生活……</p>
        </button>
      </aside>
    </div>
    <StudioDialog :open="!!zoomedImage" title="图片预览" @close="zoomedImage = undefined">
      <img v-if="zoomedImage" class="zoomed-image" :src="zoomedImage" alt="放大的创作图片" />
    </StudioDialog>
  </section>
</template>
