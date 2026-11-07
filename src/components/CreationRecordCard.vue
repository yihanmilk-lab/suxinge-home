<script setup lang="ts">
import { ref } from 'vue';
import type { CreationRecord } from '@/types/creation';
defineProps<{ record: CreationRecord; compact?: boolean; variant?: number }>();
const emit = defineEmits<{ open: [id: string]; favorite: [id: string]; edit: [id: string]; download: [id: string] }>();
const menu = ref(false);
</script>
<template>
  <article class="record-card paper-surface" :class="{ 'record-card--letter': record.kind === 'letter', 'record-card--draft': record.status === 'draft', 'record-card--compact': compact }" @keydown.esc="menu = false" @focusout="(e: FocusEvent) => { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) menu = false; }">
    <img v-if="variant === 0" class="record-flower record-flower--left" src="/reference-studio/record-flower-left.webp" alt="" />
    <img v-else-if="variant === 2" class="record-flower record-flower--right" src="/reference-studio/record-flower-right.webp" alt="" />
    <span class="record-pin" aria-hidden="true" />
    <button class="record-open" type="button" :aria-label="`查看${record.title}`" @click="emit('open',record.id)">
      <template v-if="record.kind === 'letter'">
        <img v-if="record.status !== 'draft'" class="record-stamp" src="/reference-studio/stamp.webp" alt="" />
        <h2>{{ record.title }}</h2>
        <p v-if="record.status !== 'draft'" class="record-excerpt">{{ record.content }}</p>
        <img v-else class="draft-sketch" src="/reference-studio/draft-sketch.webp" alt="" />
      </template>
      <template v-else>
        <img v-if="record.image" class="record-image" :src="record.image" :alt="record.title" />
        <p v-else class="record-excerpt">{{ record.content }}</p>
        <h2>{{ record.title }}</h2>
      </template>
    </button>
    <footer class="record-footer">
      <time :datetime="record.date">{{ record.date.replace(/-/g,'.') }}</time>
      <span v-if="record.status === 'draft'" class="draft-badge">草稿</span>
      <button v-else-if="record.kind === 'letter' || record.favorite" class="favorite-button" type="button" :aria-pressed="record.favorite" :aria-label="`${record.favorite ? '取消收藏' : '收藏'}${record.title}`" @click="emit('favorite',record.id)">{{ record.favorite ? '♥ 已收藏' : '♡ 收藏' }}</button>
      <div class="record-menu-wrap">
        <button class="more-button" type="button" :aria-label="`${record.title}的更多操作`" :aria-expanded="menu" @click="menu = !menu">···</button>
        <div v-if="menu" class="record-menu">
          <button type="button" @click="emit('open',record.id); menu = false">查看作品</button>
          <button type="button" @click="emit('favorite',record.id); menu = false">{{ record.favorite ? '取消收藏' : '收藏作品' }}</button>
          <button type="button" @click="emit('edit',record.id); menu = false">继续编辑</button>
          <button type="button" @click="emit('download',record.id); menu = false">导出作品</button>
        </div>
      </div>
    </footer>
  </article>
</template>
