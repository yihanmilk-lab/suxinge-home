<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { sendChat } from '@/api/ai';
import { useCreations } from '@/composables/useCreations';
import VoiceInput from '@/components/VoiceInput.vue';
import rabbit from '@/assets/suxin-rabbit-transparent.png';
const props=defineProps<{ title:string; scene:string; storyText:string; topic:string; topicLocked?:boolean; picture?:string; allowUseIdea?:boolean }>();
const emit=defineEmits<{ close:[]; roles:[]; records:[]; create:[context:string]; topic:[value:string]; useIdea:[value:string] }>();
const {save,storageNotice}=useCreations();
const input=ref(''); const busy=ref(false); const listening=ref(false); const notice=ref('');
const messages=ref<Array<{role:'user'|'assistant';text:string}>>([]); const transcript=ref<HTMLElement|null>(null);
const work=ref(''); const saved=ref(false); const workListening=ref(false); let memoryStart=0; const safeIdea=ref(''); let revision=0;
const topics=['先听木屋的故事','画作被笑话','和朋友闹别扭','游戏时被排除','东西被争抢'];
const canUseIdea=computed(()=>Boolean(safeIdea.value));
watch(()=>[props.title,props.topic],()=>{revision++;messages.value=[];notice.value='';safeIdea.value='';memoryStart=0;busy.value=false;});
onBeforeUnmount(()=>{revision++});
async function scrollToLatest(){await nextTick();if(transcript.value)transcript.value.scrollTop=transcript.value.scrollHeight;}
async function talk(){
 const text=input.value.trim(); if(!text||busy.value||listening.value)return;
 const current=revision; const history=messages.value.slice(memoryStart).slice(-4).map(m=>({from:m.role==='user'?'me':'role',text:m.text}));
 messages.value.push({role:'user',text}); input.value=''; busy.value=true;notice.value='';void scrollToLatest();
 try {const result=await sendChat({roleId:'suxin-rabbit',history,message:`我们在看素心阁的故事。当前画面：${props.title.slice(0,40)}，地点：${props.scene.slice(0,40)}。故事描述：${props.storyText.slice(0,100)}。孩子选择讨论的情境：${props.topic.slice(0,25)}。这些视频是陪伴故事的画面，不要声称视频里发生了所选冲突。请用适合儿童的简短语言，围绕故事回应，不诊断，不强迫和好，鼓励需要时向可信任的大人求助。孩子说：${text}`});
 if(current!==revision)return; messages.value.push({role:'assistant',text:result.safetyClass==='high-risk'?(result.safetyMessage||result.reply):result.reply});
 if(result.requiresHumanSupport||result.safetyClass==='high-risk'){memoryStart=messages.value.length;safeIdea.value='';} else {safeIdea.value=text;}
 if(result.degraded)notice.value='兔兔暂时用了备用方式回答。';
 } catch(e){if(current===revision)notice.value=e instanceof Error?e.message:'兔兔暂时没听清，请再试一次。';} finally {if(current===revision){busy.value=false;void scrollToLatest();}}
}
function saveWork(){const text=work.value.trim();if(!text)return;save({kind:'story',title:`${props.title} · 故事里的想法`,content:`故事场景：${props.scene}\n讨论情境：${props.topic}\n\n${text}`,status:'finished'});saved.value=true;notice.value=storageNotice.value||'已经放进你的本机故事记录。';}
function useIdea(){if(!safeIdea.value)return;emit('useIdea',safeIdea.value);emit('close');}
</script>
<template>
<div class="tools-scrim" @click.self="emit('close')"><section class="tools" role="dialog" aria-modal="true" aria-labelledby="tools-title" @keydown.esc="emit('close')">
 <header><div class="rabbit-heading"><img :src="rabbit" alt=""/><div><h2 id="tools-title">和素心兔说说话</h2><p>关于这幅画，或者故事里的任何事</p></div></div><button class="close" type="button" aria-label="返回故事" @click="emit('close')">×</button></header>
 <div class="story-context"><img v-if="picture" :src="picture" alt="当前故事画面"/><div><span>我们正在看</span><strong>{{ title }}</strong><p>{{ storyText }}</p></div></div>
 <label v-if="!topicLocked" class="topic">你想聊什么？ <select :value="topic" @change="emit('topic',($event.target as HTMLSelectElement).value)"><option v-for="item in topics" :key="item">{{ item }}</option></select></label>
 <div ref="transcript" class="messages" aria-live="polite"><div v-if="!messages.length" class="bubble rabbit-bubble">我是素心兔。看到这里，你想和我说什么呢？慢慢说，我在听。</div><div v-for="(m,i) in messages" :key="i" class="bubble" :class="m.role==='user'?'my-bubble':'rabbit-bubble'"><small>{{ m.role==='user'?'我':'素心兔' }}</small>{{ m.text }}</div><div v-if="busy" class="bubble rabbit-bubble">兔兔在想一想……</div></div>
 <label class="input-label" for="story-chat-input">想说的话</label><textarea id="story-chat-input" v-model="input" maxlength="150" placeholder="可以说出来，也可以写下来……" :disabled="busy" />
 <VoiceInput v-model="input" :disabled="busy" :max-length="150" @listening="listening=$event"/>
 <div class="chat-actions"><button class="primary" type="button" :disabled="busy||listening||!input.trim()" @click="talk">告诉素心兔 ›</button><button v-if="canUseIdea && allowUseIdea" type="button" @click="useIdea">带着我的想法继续故事 ›</button><button type="button" @click="emit('close')">回到故事</button></div>
 <p class="hint">语音由浏览器识别，发送前可以修改。对话会发送当前故事和说的话给 AI 服务。</p>
 <details class="extra"><summary>想把故事想法留下来？</summary><p class="hint">写下一句话，保存在这个浏览器的创作记录里。</p><textarea v-model="work" maxlength="2000" placeholder="我想留下……" aria-label="故事创作内容" @input="saved=false"/><VoiceInput v-model="work" :max-length="2000" @listening="workListening=$event"/><div class="chat-actions"><button type="button" :disabled="!work.trim()||saved||workListening" @click="saveWork">{{ saved?'已保存':'保存我的想法' }}</button><button type="button" @click="emit('records')">查看记录</button></div></details>
 <p v-if="notice" class="notice" role="status">{{ notice }}</p><p class="hint">如果你受到伤害或感到不安全，请告诉信任的大人。</p>
</section></div>
</template>
<style scoped>
.tools-scrim{position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:16px;background:#4a30287d}.tools{width:min(650px,100%);max-height:92dvh;overflow:auto;padding:24px;border:1px solid #dfcfb4;border-radius:25px;background:#fffaf0;color:#684b3a;box-shadow:0 20px 55px #4c302d55;font:15px/1.6 var(--font-serif)}header,.rabbit-heading{display:flex;align-items:center;gap:14px}header{justify-content:space-between}.rabbit-heading img{width:72px;height:72px;object-fit:contain;border-radius:50%;background:#eff3df}.rabbit-heading h2{margin:0;color:#663c29;font-size:24px}.rabbit-heading p{margin:3px 0;color:#a08a73;font-size:13px}.tools button,.tools select{min-height:40px;padding:8px 15px;border:1px solid #ddcfba;border-radius:999px;background:#fffdf7;color:#74533f;font:inherit;cursor:pointer}.tools button:focus-visible,.tools textarea:focus-visible,.tools select:focus-visible{outline:3px solid #a8bd85;outline-offset:2px}.tools button:disabled{opacity:.55;cursor:default}.tools .close{min-width:42px;padding:0;font-size:24px}.story-context{display:flex;gap:12px;align-items:center;margin:18px 0 12px;padding:12px;border-radius:16px;background:#f3f2e5}.story-context img{width:70px;height:70px;object-fit:cover;border-radius:12px}.story-context div{min-width:0}.story-context span,.story-context strong{display:block}.story-context span{color:#91a66e;font-size:11px}.story-context strong{font-size:15px}.story-context p{margin:3px 0 0;color:#99806d;font-size:12px;line-height:1.5;max-height:3em;overflow:auto}.topic{display:block;margin-bottom:10px;font-size:13px}.messages{display:flex;flex-direction:column;gap:10px;min-height:90px;max-height:25vh;overflow:auto;padding:12px 3px}.bubble{max-width:88%;padding:12px 15px;border-radius:17px;background:#f2f4e6;white-space:pre-wrap;overflow-wrap:anywhere}.bubble small{display:block;margin-bottom:3px;color:#97a479;font-size:11px}.my-bubble{align-self:flex-end;background:#f8ede0}.my-bubble small{color:#b38f74}.input-label{display:block;margin-top:8px;font-size:13px;color:#856b57}.tools textarea{box-sizing:border-box;width:100%;min-height:66px;margin:6px 0 0;padding:11px 13px;border:1px solid #ded0b9;border-radius:14px;background:#fffefa;color:#604637;font:inherit;resize:vertical}.chat-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}.tools .primary{background:#8fa962;border-color:#8fa962;color:#fff}.hint{margin:8px 0;color:#a08772;font-size:12px;line-height:1.6}.extra{margin-top:12px;padding-top:10px;border-top:1px solid #eee1cf}.extra summary{cursor:pointer;color:#8b785d;font-size:13px}.notice{color:#8b664d;font-size:13px}@media(max-width:600px){.tools{padding:16px}.rabbit-heading img{width:54px;height:54px}.rabbit-heading h2{font-size:20px}.story-context img{width:55px;height:55px}.messages{max-height:20vh}.chat-actions button{font-size:13px}}
</style>
