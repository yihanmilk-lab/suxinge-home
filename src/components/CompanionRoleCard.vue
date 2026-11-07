<script setup lang="ts">
import type { CompanionRole } from '@/types/role';

defineProps<{ role: CompanionRole; selected: boolean }>();
const emit = defineEmits<{ select: [id: string] }>();
</script>

<template>
  <button
    type="button"
    class="companion-card paper-surface"
    :class="{ selected }"
    :aria-pressed="selected"
    @click="emit('select', role.id)"
  >
    <span v-if="selected" class="companion-check" aria-hidden="true">✓</span>
    <img :src="role.image" alt="" draggable="false" />
    <strong>{{ role.name }}</strong>
    <span>{{ role.description }}</span>
    <i aria-hidden="true">•••</i>
  </button>
</template>
