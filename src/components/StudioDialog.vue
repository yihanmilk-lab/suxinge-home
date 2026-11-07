<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';
const props = defineProps<{ open: boolean; title: string; panelClass?: string }>();
const emit = defineEmits<{ close: [] }>();
const dialog = ref<HTMLDialogElement>();
function sync() { if (props.open) { if (!dialog.value?.open) dialog.value?.showModal(); } else dialog.value?.close(); }
onMounted(sync);
watch(() => props.open, () => nextTick(sync));
</script>
<template>
  <Teleport to="body">
    <dialog ref="dialog" :class="['studio-dialog', panelClass]" :aria-label="title" @cancel.prevent="emit('close')" @click="(event) => { if (event.target === dialog) emit('close'); }">
      <article class="studio-dialog__paper">
        <header><h2>{{ title }}</h2><button type="button" class="dialog-close" aria-label="关闭详情" @click="emit('close')">×</button></header>
        <slot />
        <footer><slot name="actions" /></footer>
      </article>
    </dialog>
  </Teleport>
</template>
