<script setup lang="ts">
import StudioHeading from './StudioHeading.vue';
import { aboutPrinciples, journeySteps, projectMembers } from '@/data/mock';
const emit = defineEmits<{ home: [] }>();
</script>
<template>
  <section class="studio-page about-page" aria-label="关于素心阁">
    <StudioHeading title="关于素心阁" subtitle="让故事朝向你此刻需要的地方" />
    <figure class="about-book"><img src="/reference-studio/about-book.webp" alt="素心兔在花窗旁读书。我们相信，每个人都值得拥有一个可以慢慢说话的地方。" /></figure>
    <div class="about-lower">
      <section class="about-principles" aria-label="我们的理念"><article v-for="item in aboutPrinciples" :key="item.title" class="principle-card paper-surface"><img :src="`/reference-studio/${item.image}.webp`" alt="" /><div><h2>{{ item.title }}</h2><p>{{ item.text }}</p></div><img class="principle-flower decoration" src="/reference-studio/r3-flower.webp" alt="" /></article></section>
      <aside class="project-members paper-surface"><h2>项目成员</h2><h3>— 素心阁小组 —</h3><div class="members-row"><figure v-for="member in projectMembers" :key="member.name"><img :src="`/reference-studio/${member.image}.webp`" :alt="member.name" /><figcaption>{{ member.name }}<span aria-hidden="true">♥</span></figcaption></figure></div></aside>
      <section class="about-journey paper-surface" aria-label="陪伴的旅程"><h2>从一句话开始 · 到一座可以回来的小小屋</h2><ol><li v-for="(step,index) in journeySteps" :key="step.title"><img v-if="index === 3" src="/reference-studio/house.webp" alt="" /><span v-else class="journey-symbol" aria-hidden="true">{{ ['···','✿','⌁'][index] }}</span><p>{{ step.title }}<br />{{ step.text }}</p></li></ol></section>
    </div>
    <button class="studio-primary about-return" type="button" @click="emit('home')"><span aria-hidden="true">⌂</span> 回到素心阁</button>
  </section>
</template>
