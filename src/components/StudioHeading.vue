<script setup lang="ts">
defineProps<{ title: string; subtitle: string }>();
</script>
<template>
  <header class="studio-heading">
    <div class="studio-kicker"><i /> <span>NARRATIVE HEALING · 素心阁</span> <i /></div>
    <h1>{{ title }}</h1>
    <p>{{ subtitle }}</p>
  </header>
</template>
