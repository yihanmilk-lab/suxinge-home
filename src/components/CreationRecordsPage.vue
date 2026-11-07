<script setup lang="ts">
import { computed, ref } from 'vue';
import StudioHeading from './StudioHeading.vue';
import StudioDialog from './StudioDialog.vue';
import CreationRecordCard from './CreationRecordCard.vue';
import { creationFilters } from '@/data/mock';
import type { CreationKind, CreationRecord } from '@/types/creation';
const props = defineProps<{ records: CreationRecord[]; notice?: string }>();
const emit = defineEmits<{ create: []; edit: [id: string]; favorite: [id: string] }>();
const filter = ref<'all' | CreationKind>('all');
const detailId = ref<string>();
const detail = computed(() => props.records.find(record => record.id === detailId.value));
const filtered = computed(() => props.records.filter(record => filter.value === 'all' || record.kind === filter.value));
const currentMonth = computed(() => props.records.map(r => r.date.slice(0,7)).sort().slice(-1)[0]);
const monthRecords = computed(() => props.records.filter(record => record.date.startsWith(currentMonth.value || '')));
const stats = computed(() => [monthRecords.value.length, ...(['letter','picture','story'] as const).map(kind => monthRecords.value.filter(record => record.kind === kind).length)]);
// Export the user's actual local content, not a generated placeholder.
function download(id: string) {
  const record = props.records.find(item => item.id === id);
  if (!record) return;
  const image = record.kind === 'picture' && record.image;
  const url = image || URL.createObjectURL(new Blob([record.title+'\n\n'+record.content], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  const extension = image ? (image.startsWith('data:') ? image.split(';')[0].split('/')[1].replace('jpeg','jpg') : 'webp') : 'txt';
  link.download = record.title.replace(/[<>:"/\\|?*]/g,'_')+'.'+extension;
  link.click();
  if (!image) setTimeout(() => URL.revokeObjectURL(url),1000);
}
</script>
<template>
  <section class="studio-page records-page" aria-label="创作记录">
    <StudioHeading title="创作记录" subtitle="每一次落笔，都是和自己见面" />
    <p class="records-local-notice">作品仅保存在本浏览器，并按当前身份分开存放；不会随账号跨设备同步。重要作品请及时导出。</p>
    <img class="records-rabbit decoration" src="/reference-studio/records-rabbit.webp" alt="" />
    <div class="records-toolbar paper-surface">
      <div class="record-filters" role="group" aria-label="作品类型筛选"><button v-for="item in creationFilters" :key="item.value" type="button" :aria-pressed="filter === item.value" :class="{ selected: filter === item.value }" @click="filter = item.value">{{ item.label }}</button></div>
      <button class="studio-primary" type="button" @click="emit('create')">＋ 新建创作</button>
    </div>
    <p v-if="notice" class="records-notice" role="status">{{ notice }}</p>
    <section class="records-board" aria-label="作品列表">
      <div class="records-grid">
        <CreationRecordCard v-for="(record,index) in filtered" :key="record.id" :record="record" :variant="index" :compact="filter === 'all' && index > 2" @open="detailId = $event" @favorite="emit('favorite',$event)" @edit="emit('edit',$event)" @download="download" />
        <p v-if="!filtered.length" class="records-empty paper-surface">这一页还空着，写下你的第一份创作吧。<button type="button" @click="emit('create')">新建创作</button></p>
        <article class="creation-stats paper-surface" aria-label="本月创作统计">
          <img class="record-flower record-flower--stats" src="/reference-studio/record-flower-stats.webp" alt="" />
          <h2>本月创作</h2><dl><div v-for="(label,index) in ['总创作','信件','小画','故事']" :key="label"><dd>{{ stats[index] }}</dd><dt>{{ label }}</dt></div></dl>
          <div class="activity-dots" aria-hidden="true"><i v-for="day in 24" :key="day" :class="{ active: monthRecords.some(record => Number(record.date.slice(-2)) === day) }" /></div>
        </article>
      </div>
    </section>
    <p class="records-signoff paper-surface">慢慢来，作品会等你 <span>♡</span></p>
    <StudioDialog :open="!!detail" :title="detail?.title || '作品详情'" @close="detailId = undefined">
      <template v-if="detail"><p class="detail-meta">{{ detail.date.replace(/-/g,'.') }} · {{ detail.status === 'draft' ? '草稿' : '已保存' }}</p><img v-if="detail.image" class="detail-image" :src="detail.image" :alt="detail.title" /><p class="detail-content">{{ detail.content || '这份心情还没有写完，随时可以继续。' }}</p></template>
      <template #actions><template v-if="detail"><button class="studio-secondary" type="button" :aria-pressed="detail.favorite" @click="emit('favorite',detail.id)">{{ detail.favorite ? '♥ 已收藏' : '♡ 收藏' }}</button><button class="studio-secondary" type="button" @click="download(detail.id)">导出</button><button class="studio-primary" type="button" @click="emit('edit',detail.id)">继续编辑</button></template></template>
    </StudioDialog>
  </section>
</template>
<style scoped>
.records-local-notice{position:relative;z-index:1;margin:0 3% 14px;color:#84684e;font-size:13px;line-height:1.7;text-align:center}
</style>
