<script setup lang="ts">
import { computed, onActivated, onBeforeUnmount, onDeactivated, ref, watch } from 'vue';
import rabbit from '@/assets/suxin-rabbit.png';
import StoryTools from '@/components/StoryTools.vue';
import VoiceInput from '@/components/VoiceInput.vue';
import { describeDrawing, generateChildStory, generateStoryImage, generateStoryWish, createStoryVideo, getStoryVideo, type ChildStoryScene } from '@/api/ai';
import { apiUrl, MEDIA_BASE } from '@/api/base';
import { useCreations } from '@/composables/useCreations';
const props=defineProps<{incomingDrawing?: {file: File; id: number} | null; incomingStoryText?: {text: string; id: number} | null}>();
const emit=defineEmits<{ exit:[]; records:[]; roles:[]; create:[context:string] }>();
const { save: saveCreation, storageNotice } = useCreations();
const savedId=ref<string>();
const stage=ref(-1); const source=ref(''); const image=ref(''); const description=ref(''); const topic=ref('一起认识画里的角色');
const busy=ref(false); const notice=ref(''); const safety=ref('');
const video=ref<HTMLVideoElement>(); const storyVideo=ref<HTMLVideoElement>();
const sourceVideoSuitable=ref(false); const mediaView=ref<'image' | 'video'>('image');
const videoBusy=ref(false); const videoStatus=ref(''); const videoTaskId=ref(''); const videoSceneIndex=ref(-1); const sceneVideos=ref<Record<number,string>>({});
const requestText=ref('');
watch(() => props.incomingStoryText, value => { if(value) { requestText.value = value.text; } }, {immediate:true}); const secondAction=ref('');
const reflection=ref(''); const wish=ref(''); const wishBusy=ref(false);
const storyListening=ref(false);
const watchedScenes=ref<Record<number,boolean>>({}); const pendingAction=ref('');
const ownActionOpen=ref(false); let voiceController: AbortController | undefined; let voicePlayer: HTMLAudioElement | undefined; let voiceUrl = '';
function stopRabbitVoice(){voiceController?.abort();voiceController=undefined;if(voicePlayer){voicePlayer.pause();voicePlayer.src='';voicePlayer=undefined;}if(voiceUrl){URL.revokeObjectURL(voiceUrl);voiceUrl='';}}
async function hearRabbit(){
 const text=scene.value?.rabbitPrompt || '接下来，你想和我一起做什么呢？';stopRabbitVoice();const controller=new AbortController();voiceController=controller;
 try{const response=await fetch(apiUrl('/api/rabbit/voice'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text}),signal:controller.signal});if(!response.ok)throw new Error();const audio=await response.blob();if(controller.signal.aborted)return;voiceUrl=URL.createObjectURL(audio);voicePlayer=new Audio(voiceUrl);voicePlayer.onended=stopRabbitVoice;await voicePlayer.play();}catch{if(!controller.signal.aborted){notice.value='兔兔的声音暂时没有响起来，可以先看气泡里的话。';stopRabbitVoice();}}
}
const interactionReady=computed(()=>!sceneVideos.value[current.value] || !!watchedScenes.value[current.value]);

const storyChoiceOpen=ref(false); const addStoryIdea=ref(false);
function showStoryChoices(){storyChoiceOpen.value=true;notice.value='';}

function useChatIdea(text:string){requestText.value = [requestText.value.trim(), text.trim()].filter(Boolean).join('；').slice(0,180);}
const toolsOpen=ref(false); const selectedAction=ref(''); const ownAction=ref('');
const title=ref(''); const scenes=ref<ChildStoryScene[]>([]); const current=ref(0); const pictures=ref<Record<number,string>>({}); const pictureBusy=ref(false); const saved=ref(false);
let version=0; let storyVisible=true; const scene=computed(()=>scenes.value[current.value]);
watch(current,()=>{stopRabbitVoice(); ownActionOpen.value=false; pendingAction.value=''; mediaView.value=sceneVideos.value[current.value] ? 'video' : 'image';});

const steps=['上传画作','看看画面','一起编故事','故事小剧场'];
function reset(){mediaView.value='image';stopRabbitVoice();watchedScenes.value={};pendingAction.value='';ownActionOpen.value=false;storyChoiceOpen.value=false;addStoryIdea.value=false;topic.value='一起认识画里的角色';savedId.value=undefined;requestText.value='';secondAction.value='';reflection.value='';wish.value='';wishBusy.value=false;version++;stage.value=-1;ownAction.value='';selectedAction.value='';toolsOpen.value=false;videoBusy.value=false;videoStatus.value='';videoTaskId.value='';videoSceneIndex.value=-1;sceneVideos.value={};source.value='';image.value='';sourceVideoSuitable.value=false;description.value='';title.value='';scenes.value=[];current.value=0;pictures.value={};notice.value='';safety.value='';busy.value=false;pictureBusy.value=false;saved.value=false;}
onDeactivated(()=>{storyVisible=false;video.value?.pause();storyVideo.value?.pause();stopRabbitVoice();stopVideoPolling();});
onActivated(()=>{storyVisible=true;});
onBeforeUnmount(()=>{storyVisible=false;version++;stopRabbitVoice();stopVideoPolling();});
async function readImage(event:Event){const el=event.target as HTMLInputElement; const file=el.files?.[0]; if(file) await loadDrawing(file); el.value='';}
watch(() => props.incomingDrawing, value => { if(value) void loadDrawing(value.file); }, {immediate:true});
async function loadDrawing(file:File){const v=++version;notice.value='';safety.value=''; if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){notice.value='请选择 5MB 以内的 JPG、PNG 或 WebP 图片。';return;} const url=URL.createObjectURL(file);try {const img=new Image();img.src=url;await img.decode();if(v!==version)return;if(img.naturalWidth>8000||img.naturalHeight>8000)throw new Error('图片尺寸过大');const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('图片无法处理');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);let q=.8;let data=canvas.toDataURL('image/jpeg',q);while(data.length>215000&&q>.25){q-=.1;data=canvas.toDataURL('image/jpeg',q);}if(data.length>215000)throw new Error('画作过于复杂，请先缩小图片再试');image.value=data;source.value=data;sourceVideoSuitable.value=Math.min(canvas.width,canvas.height)>=240 && Math.max(canvas.width,canvas.height)/Math.min(canvas.width,canvas.height)<=8;description.value='';savedId.value=undefined;scenes.value=[];pictures.value={};stage.value=0;}catch(e){if(v===version)notice.value=e instanceof Error?e.message:'无法读取图片，请换一张。';}finally{URL.revokeObjectURL(url);}}
async function analyze(){if(!image.value||busy.value)return;const v=version;busy.value=true;notice.value='';safety.value='';try{const result=await describeDrawing(image.value);if(v!==version)return;if(result.safetyClass==='high-risk'){safety.value=result.safetyMessage||'请先找身边信任的大人陪伴。';return;}description.value=result.description;stage.value=1;}catch(e){if(v===version)notice.value=e instanceof Error?e.message:'暂时无法看画，请重试。';}finally{if(v===version)busy.value=false;}}
async function makeStory(){if(!description.value.trim()||busy.value)return;const v=version;busy.value=true;notice.value='';safety.value='';try{const result=await generateChildStory(`${description.value.trim().slice(0,450)}${requestText.value.trim() ? `\n我希望故事：${requestText.value.trim().slice(0,180)}` : ''}`,topic.value);if(v!==version)return;if(result.safetyClass==='high-risk'){safety.value=result.safetyMessage||'请先找身边信任的大人陪伴。';return;}if(!Array.isArray(result.scenes)||result.scenes.length!==3)throw new Error('故事暂时没有生成完整，请重试。');title.value=result.title;scenes.value=result.scenes;current.value=0;pictures.value={};saved.value=false;stage.value=3;}catch(e){if(v===version)notice.value=e instanceof Error?e.message:'故事暂时没有生成成功。';}finally{if(v===version)busy.value=false;}}
async function choosePath(action:string, from=0){
 if(busy.value||videoBusy.value||!scenes.value[0])return;
 const v=version;busy.value=true;pendingAction.value=action;stopRabbitVoice();notice.value='';safety.value='';
 try {const context=`${description.value.slice(0,200)}\n我的愿望：${requestText.value.slice(0,80)}\n故事前情：${scenes.value.slice(0,from+1).map(s=>s.text.slice(0,100)).join('；')}\n之前的选择：${selectedAction.value}\n我现在选择：${action}。请让后续行动体现该选择。`;
 const result=await generateChildStory(context,topic.value);if(v!==version)return;
 if(result.safetyClass==='high-risk'){safety.value=result.safetyMessage||'请先找身边信任的大人陪伴。';return;}
 if(!Array.isArray(result.scenes)||result.scenes.length!==3)throw new Error('后续故事暂未生成完整，请重试。');
 scenes.value=from===0?[scenes.value[0],result.scenes[1],result.scenes[2]]:[scenes.value[0],scenes.value[1],result.scenes[2]];if(from===0){selectedAction.value=action;secondAction.value='';}else secondAction.value=action;pictures.value=Object.fromEntries(Object.entries(pictures.value).filter(([key])=>Number(key)<=from));sceneVideos.value=Object.fromEntries(Object.entries(sceneVideos.value).filter(([key])=>Number(key)<=from));wish.value='';ownAction.value='';saved.value=false;current.value=from+1;
 }catch(e){if(v===version)notice.value=e instanceof Error?e.message:'后续故事暂时没有生成成功。';}finally{if(v===version){busy.value=false;pendingAction.value='';}}
}
async function makePicture(){if(!scene.value||pictureBusy.value)return;const v=version;const index=current.value;pictureBusy.value=true;notice.value='';try{const result=await generateStoryImage(`儿童绘本插画，第一人称视角，画面从我的眼睛看出去，素心兔面向镜头陪伴，温馨柔和，人物和场景保持一致，不要文字。画作经孩子确认的描述：${description.value.slice(0,500)}。本幕场景：${scenes.value[index].imagePrompt.slice(0,500)}。`);if(v!==version)return;if(!result.imageUrl)throw new Error('画面暂时没有生成成功');pictures.value[index]=result.imageUrl; if(current.value===index)mediaView.value='image';}catch(e){if(v===version)notice.value=e instanceof Error?e.message:'画面生成失败，可以继续读故事。';}finally{if(v===version)pictureBusy.value=false;}}
const videoPollPaused='已离开故事页，视频暂停查询。回来后可点击继续查询；不要重复提交。';
let pollGeneration=0; let cancelPollWait:(()=>void)|undefined;
function stopVideoPolling(){pollGeneration+=1;cancelPollWait?.();if(!videoTaskId.value)return;videoBusy.value=false;videoStatus.value=videoPollPaused;}
function waitPollInterval(ms:number){return new Promise<boolean>((resolve)=>{let settled=false;const finish=(stopped:boolean)=>{if(settled)return;settled=true;clearTimeout(timer);if(cancelPollWait===stop)cancelPollWait=undefined;resolve(stopped);};const timer=setTimeout(()=>finish(false),ms);const stop=()=>finish(true);cancelPollWait=stop;});}
async function pollSceneVideo(v:number){
  const pollId=pollGeneration; if(!storyVisible||v!==version)return;
  for(let count=0;count<40;count++){
    const stopped=await waitPollInterval(15000); if(stopped||!storyVisible||v!==version||pollId!==pollGeneration)return;
    try {const result=await getStoryVideo(videoTaskId.value);if(v!==version)return;
      if(result.status==='SUCCEEDED' && result.videoUrl){sceneVideos.value[videoSceneIndex.value]=result.videoUrl;watchedScenes.value[videoSceneIndex.value]=false;if(current.value===videoSceneIndex.value)mediaView.value='video';videoStatus.value='视频已生成，可在本幕播放。';videoTaskId.value='';videoBusy.value=false;return;}
      if(['FAILED','CANCELED','UNKNOWN','BLOCKED'].includes(result.status)){videoStatus.value=result.error||result.safetyMessage||'视频生成失败，请稍后重试。';videoTaskId.value='';videoBusy.value=false;return;}
      if(!storyVisible||pollId!==pollGeneration)return;
      videoStatus.value=result.status==='PENDING'?'正在排队，通常需要几分钟……':'正在生成视频，通常需要几分钟……';
    } catch {if(v!==version||!storyVisible||pollId!==pollGeneration)return;videoStatus.value='暂时无法查询状态，可点击继续查询；不要重复提交。';videoBusy.value=false;return;}
  }
  if(v!==version||pollId!==pollGeneration)return;
  videoBusy.value=false;videoStatus.value='仍在生成，可点击继续查询；不要重复提交。';
}
async function makeVideo(){
  if(!scene.value||videoBusy.value||pictureBusy.value||busy.value)return;
  if(!pictures.value[current.value] && !sourceVideoSuitable.value){videoStatus.value='原画尺寸不适合生成视频，请使用每边至少 240 像素、长宽比不超过 8:1 的画，或先生成本幕图片。';return;}
  const v=version;videoBusy.value=true;videoStatus.value='正在提交视频任务……';videoSceneIndex.value=current.value;
  try {const visual=pictures.value[current.value]||source.value;
    const result=await createStoryVideo(visual, `温馨儿童绘本风格，保留首帧画面中的角色与场景，动作轻柔自然，不出现字幕。第一人称视角，镜头即我的眼睛，素心兔面向镜头陪伴，故事画面：${scene.value.imagePrompt.slice(0,350)}。剧情：${scene.value.text.slice(0,350)}`);
    if(v!==version)return;
    if(result.status==='BLOCKED'){videoStatus.value=result.safetyMessage||'请先找可信任的大人陪伴。';videoBusy.value=false;return;}
    if(!result.taskId)throw new Error('没有收到任务编号');videoTaskId.value=result.taskId;if(v!==version)return;if(!storyVisible){videoBusy.value=false;videoStatus.value=videoPollPaused;return;}videoStatus.value='任务已提交，正在等待生成……';await pollSceneVideo(v);
  }catch(e){if(v===version){videoStatus.value=e instanceof Error?e.message:'提交结果未知，请稍后再试。';videoBusy.value=false;}}
}
function resumeVideo(){if(!videoTaskId.value||videoBusy.value)return;videoBusy.value=true;videoStatus.value='正在查询视频状态……';void pollSceneVideo(version);}
async function makeWish(){if(wishBusy.value)return;const v=version;wishBusy.value=true;notice.value='';try{const result=await generateStoryWish(`故事：${title.value}；我的选择：${selectedAction.value}、${secondAction.value}；结尾：${scenes.value[scenes.value.length-1]?.text || ''}；我想说：${reflection.value || '没有填写'}。`);if(v!==version)return;if(result.safetyClass==='high-risk'){safety.value=result.safetyMessage||'请先找可信任的大人陪伴。';return;}wish.value=result.wish||'';saved.value=false;}catch(e){notice.value=e instanceof Error?e.message:'寄语暂时没有写好，请重试。';}finally{if(v===version)wishBusy.value=false;}}
function saveStory(){if(!scenes.value.length||saved.value)return;const record=saveCreation({id:savedId.value,kind:'story',title:title.value||'我的画中故事',content:`画面描述：${description.value}\n故事主题：${topic.value}\n选择的行动：${selectedAction.value || "未选择"}${secondAction.value ? `；${secondAction.value}` : ""}\n\n`+scenes.value.map((s,i)=>`${i+1}. ${s.title}\n${s.text}`).join('\n\n')+`${reflection.value.trim() ? `\n\n我的感想：${reflection.value.trim()}` : ''}${wish.value.trim() ? `\n\n故事寄语：${wish.value.trim()}` : ''}`,status:'finished'});savedId.value=record.id;saved.value=true;if(storageNotice.value)notice.value=storageNotice.value;}
</script>
<template>
<header class="journey-head"><div class="kicker">✿ &nbsp; NARRATIVE HEALING · 素心阁 &nbsp; ✿</div><h1>叙事疗愈</h1><p>从你的一幅画出发，和素心兔一起讲故事</p><button class="legacy" @click="emit('exit')">‹ 返回首页</button></header>
<main class="journey" :class="{'journey--intro':stage===-1}"><nav v-if="stage>=0 && stage<4" class="steps" aria-label="故事步骤"><span v-for="(item,i) in steps" :key="item" :class="{current:stage===i}"><b>{{ i+1 }}</b>{{ item }}</span></nav><div class="grid" :class="{'conversation-grid': stage===2 || stage===3}"><section class="paper">
 <template v-if="stage===-1"><small>素心阁 · 故事的开始</small><h2>欢迎来到素心阁</h2><p class="lead">素心兔看着我说：“欢迎来到素心阁！你愿意带着一幅画，和我一起探索吗？”</p><video ref="video" class="cabin-video" :src="MEDIA_BASE + '/videos/%E8%A7%86%E9%A2%91%E8%8A%82%E7%82%B9%201.mp4'" controls playsinline preload="metadata" aria-label="木屋迎接视频" /><div class="actions"><button class="primary" @click="stage=0">带着画走进故事 ›</button><span/><button @click="stage=0">跳过视频</button></div></template>
 <template v-else-if="stage===0"><small>第一步 · 上传画作</small><h2>让我们看看你的画</h2><p class="lead">素心兔：“把你的画给我看看吧。我会告诉你我看见了什么，你也可以纠正我。”</p><p v-if="requestText" class="scene-note">我从对话带来的想法：{{ requestText }}。进入故事前可以修改。</p><div class="upload"><img v-if="source" :src="source" alt="上传的画作预览" /><span v-else>✎<br/>你的画会出现在这里</span></div><label class="upload-button">{{ source?'重新选择画作':'选择画作' }}<input type="file" accept="image/jpeg,image/png,image/webp" @change="readImage" /></label><p class="hint">支持 JPG、PNG、WebP，最大 5MB。请先遮住姓名、学校等个人信息；图片会在本机压缩。</p><p class="hint">看画时会将画作发送至智谱视觉服务；画作不会自动保存。</p><button class="primary" :disabled="!image||busy" @click="analyze">{{ busy?'正在看画……':'请素心兔看看' }}</button><button v-if="source" @click="description='';stage=1">我自己介绍这幅画</button></template>
 <template v-else-if="stage===1"><small>第二步 · 由你决定画的意思</small><h2>我看到了这些，对吗？</h2><div class="preview"><img :src="source" alt="上传的画作"/><div><p class="lead">AI 只是在描述可能看到的东西，有不对的地方请直接修改。</p><textarea v-model="description" maxlength="700" aria-label="修改画面描述" /><VoiceInput v-model="description" :max-length="700" @listening="storyListening=$event" /><p class="hint">画作的意思由创作者决定；这里不会根据画面判断孩子的心理状态。</p></div></div><div class="actions"><button @click="stage=0">‹ 返回画作</button><button class="primary" :disabled="!description.trim()||storyListening" @click="stage=2">这是我想讲的 ›</button></div></template>
 <template v-else-if="stage===2">
  <div class="rabbit-conversation">
   <div class="rabbit-turn">
    <img :src="rabbit" alt="" class="rabbit-avatar" />
    <div class="rabbit-bubble"><span>素心兔</span><p>我看见你的画啦！接下来，你想和我做什么呀？</p></div>
   </div>
   <div class="child-choices" aria-label="选择想做的事">
    <button @click="emit('create', `我想根据这幅画创作：${description}`)"><span aria-hidden="true">🎨</span><strong>画一张新画</strong><small>让画里的想象长大</small></button>
    <button @click="toolsOpen=true"><span aria-hidden="true">💬</span><strong>和你聊聊天</strong><small>说说画里的心情</small></button>
    <button :class="{chosen:storyChoiceOpen}" @click="showStoryChoices"><span aria-hidden="true">📖</span><strong>一起编故事</strong><small>走进画里的世界</small></button>
   </div>
   <div v-if="storyChoiceOpen" class="story-conversation">
    <div class="rabbit-turn"><img :src="rabbit" alt="" class="rabbit-avatar" /><div class="rabbit-bubble"><span>素心兔</span><p>好呀！你想让画里的朋友遇见什么事呢？</p><small>选一个你喜欢的，也可以直接开始。</small></div></div>
    <div class="pills child-topics" aria-label="选择故事里发生的事"><button v-for="item in ['画作被笑话','和朋友闹别扭','游戏时被排除','东西被争抢','一起认识画里的角色']" :key="item" :class="{selected:topic===item}" :aria-pressed="topic===item" @click="topic=item">{{ item }}</button></div>
    <div class="idea-box"><button v-if="!addStoryIdea && !requestText" class="idea-toggle" @click="addStoryIdea=true">✎ 我还有话想说</button><template v-else><label class="reflection">想告诉素心兔什么？<textarea v-model="requestText" maxlength="180" placeholder="我想让故事里的朋友……" /></label><VoiceInput v-model="requestText" :max-length="180" @listening="storyListening=$event" /></template></div>
    <p class="hint story-privacy">编故事时会把画面描述、选中的事情和你的想法发送给 AI。</p>
    <div class="actions"><button @click="stage=1">‹ 回去看看我的画</button><button class="primary" :disabled="busy||storyListening" @click="makeStory">{{ busy?'素心兔正在编故事……':'和兔兔开始讲故事 ›' }}</button></div>
   </div>
   <div v-else class="actions"><button @click="stage=1">‹ 回去看看我的画</button></div>
  </div>
 </template>
 <template v-else-if="stage===3">
  <div class="theatre-heading"><div><small>我和素心兔的故事 · {{ current + 1 }} / {{ scenes.length }}</small><h2>{{ title }} · {{ scene?.title }}</h2></div><button @click="toolsOpen=true">💬 和兔兔聊聊</button></div>
  <div class="theatre-stage">
   <div class="story-image theatre-screen">
    <video v-if="sceneVideos[current] && mediaView==='video'" :key="sceneVideos[current]" ref="storyVideo" :src="sceneVideos[current]" controls playsinline class="cabin-video" aria-label="本幕生成的视频" @ended="watchedScenes[current]=true" />
    <img v-else :src="pictures[current] || source" :alt="pictures[current]?'AI 生成的故事画面':'孩子上传的原画'" />
    <small>{{ sceneVideos[current] && mediaView==='video'?'故事里的视频':pictures[current]?'故事里的静态画面':'你的画 · 故事的开始' }}</small>
   </div>
   <div class="theatre-narration"><span>✿ 故事正在发生</span><p class="story-text">{{ scene?.text }}</p>
    <div class="media-tools" aria-label="选择故事画面或视频">
     <p class="media-question">想怎么看这一幕？</p>
     <div class="media-actions">
      <button :disabled="pictureBusy||videoBusy||!!videoTaskId" @click="pictures[current] ? mediaView='image' : makePicture()">{{ pictureBusy?'兔兔正在画画……':pictures[current]?'🖼 看看静态画面':'🖼 画出静态画面' }}</button>
      <button v-if="!videoTaskId && !sceneVideos[current]" class="primary" :disabled="videoBusy||pictureBusy||busy" @click="makeVideo">{{ videoBusy?'正在生成视频……':'▶ 让画面动起来' }}</button>
      <button v-else-if="videoTaskId" :disabled="videoBusy" @click="resumeVideo">{{ videoBusy?'视频生成中……':'继续查询视频' }}</button>
      <button v-else class="primary" @click="mediaView='video'">▶ 看看故事视频</button>
     </div>
     <p v-if="videoStatus" class="hint" role="status">{{ videoStatus }}</p>
     <p class="hint">静态画面由 AI 绘制；生成视频会发送本幕画面和剧情，可能消耗额度或产生费用。</p>
     <details><summary>更多画面选项</summary>
      <button v-if="pictures[current]" :disabled="pictureBusy||videoBusy||!!videoTaskId" @click="makePicture">重新画静态画面</button>
      <button v-if="sceneVideos[current] && !videoTaskId" :disabled="videoBusy||pictureBusy||busy" @click="makeVideo">重新生成本幕视频</button>
      <button v-if="videoTaskId && !videoBusy" @click="videoTaskId='';videoStatus='已停止追踪原任务；原任务可能仍在生成并消耗额度。'">停止追踪此任务</button>
      <p class="hint">画面生成会发送画面描述和本幕内容，不会发送原画。视频为 480P、2 秒，生成通常需几分钟，链接约 24 小时有效；画面和视频不会自动保存。</p>
      <a v-if="sceneVideos[current]" :href="sceneVideos[current]" target="_blank" rel="noopener noreferrer">打开原视频</a>
     </details>
    </div>
   </div>
  </div>
  <div v-if="sceneVideos[current] && !interactionReady" class="video-invitation"><p>先看看这一幕，兔兔在等你哦。</p><button @click="watchedScenes[current]=true">我看过啦，继续 ›</button></div>
  <div v-else class="story-play" aria-live="polite">
   <div class="rabbit-turn"><img :src="rabbit" alt="" class="rabbit-avatar" /><div class="rabbit-bubble"><span>素心兔</span><p v-if="pendingAction">好呀，我们一起试试“{{ pendingAction }}”！</p><p v-else-if="current < scenes.length-1">{{ scene?.rabbitPrompt || '接下来，你想和我一起做什么呢？' }}</p><p v-else>我们的故事先讲到这里啦。我们一起回家，聊聊刚才的故事吧！</p><button v-if="!pendingAction && current < scenes.length-1" class="listen-rabbit" @click="hearRabbit">♪ 听兔兔说</button></div></div>
   <div v-if="current<scenes.length-1" class="play-choices">
    <p class="hint">选一个，或者告诉兔兔你的想法。</p>
    <div class="pills"><button v-for="action in (scene?.choices?.length ? scene.choices : ['问问故事里的朋友','和素心兔一起看看','请信任的大人陪我'])" :key="action" :disabled="busy||pictureBusy||videoBusy||!!videoTaskId" @click="choosePath(action,current)">{{ action }}</button></div>
    <button v-if="!ownActionOpen" class="idea-toggle" @click="ownActionOpen=true">✎ 我有自己的想法</button>
    <div v-else><label class="reflection">我想告诉兔兔<input v-model="ownAction" maxlength="80" placeholder="我想……" /></label><VoiceInput v-model="ownAction" :max-length="80" @listening="storyListening=$event" /><button :disabled="!ownAction.trim()||storyListening||busy||pictureBusy||videoBusy||!!videoTaskId" @click="choosePath(ownAction.trim(),current)">让故事继续 ›</button></div>
    <p v-if="busy" role="status">素心兔正在想接下来的故事……</p>
   </div>
   <div v-else class="play-choices"><button class="primary" :disabled="pictureBusy||busy||videoBusy||!!videoTaskId" @click="stage=4">和兔兔一起回家 ›</button></div>
  </div>
  <div class="actions"><button :disabled="current===0||pictureBusy||busy||videoBusy||!!videoTaskId" @click="current--">‹ 上一幕</button><button v-if="current===0 && selectedAction" :disabled="pictureBusy||busy||videoBusy||!!videoTaskId" @click="current=1">继续已选的故事 ›</button><button v-if="current===1 && secondAction" :disabled="pictureBusy||busy||videoBusy||!!videoTaskId" @click="current=2">继续已选的故事 ›</button><span/><button :disabled="saved" @click="saveStory">{{ saved?'故事已保存':'保存故事文字' }}</button><button v-if="saved" @click="emit('records')">查看记录</button><button class="text-button" :disabled="videoBusy||!!videoTaskId" @click="reset">重新开始</button></div>
  <p class="hint">保存只包括画面描述和故事文字，保存在本机浏览器，不包括原画或 AI 图片。</p>
 </template>
 <template v-else><small>故事的收尾 · 回到素心阁</small><h2>把故事带回木屋</h2><p class="lead">{{ title }}的故事暂时讲到这里。素心兔在木屋等你，可以留下想法，也可以安静结束。</p><video ref="video" class="cabin-video" :src="MEDIA_BASE + '/videos/%E8%A7%86%E9%A2%91%E8%8A%82%E7%82%B9%2010.mp4'" controls playsinline preload="metadata" aria-label="回到木屋视频"/><div class="scene-note">你选择了：{{ selectedAction || "随故事一起走" }}。{{ scenes[scenes.length-1]?.text }}</div><label class="reflection">素心兔：“哪一幕让你想停下来？有什么想对自己或故事里的朋友说的吗？”（可以不写）<textarea v-model="reflection" maxlength="300" placeholder="我想说……" @input="saved=false;wish=''" /></label><VoiceInput v-model="reflection" :max-length="300" @listening="storyListening=$event" @update:model-value="saved=false; wish=''" /><button :disabled="wishBusy||storyListening" @click="makeWish">{{ wishBusy ? "素心兔正在写寄语……" : "请素心兔写一段寄语" }}</button><div v-if="wish" class="scene-note"><strong>素心兔的故事寄语</strong><p>{{ wish }}</p></div><div class="actions"><button @click="stage=3">‹ 回到故事</button><button @click="toolsOpen=true">和素心兔聊聊</button><button class="primary" :disabled="saved" @click="saveStory">{{ saved ? "故事已保存" : "保存故事文字" }}</button><button v-if="saved" @click="emit('records')">查看记录</button><button @click="reset">开始新故事</button></div><p class="hint">保存包含画面描述和故事文字，不含原画和生成图片。</p></template>
 <p v-if="notice" class="notice" role="status">{{ notice }}</p><div v-if="safety" class="safety" role="alert">{{ safety }}</div>
<StoryTools v-if="toolsOpen" :title="scene ? `${title} · ${scene.title}` : '我的画'" :scene="topic" :story-text="scene?.text || description" :topic="topic" :topic-locked="true" :picture="pictures[current] || source" :allow-use-idea="stage===2" @use-idea="useChatIdea" @topic="topic=$event" @close="toolsOpen=false" @roles="emit('roles')" @records="emit('records')" @create="emit('create', $event)" />
</section><aside v-if="stage!==2 && stage!==3" class="paper companion"><img :src="rabbit" alt="素心兔"/><h2>素心兔陪着你</h2><p>你画里的故事，由你来决定。看错了可以改，不想继续时可以停下。</p><div class="scene-note">✿ 画作和故事都不能用来诊断心理状况。</div><p class="hint">如果你正受到伤害或感到不安全，请尽快告诉身边信任的大人。</p></aside></div></main>
</template>
<style scoped>
.theatre-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}.theatre-heading h2{font-size:clamp(22px,2.5vw,30px)}.theatre-stage{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:20px;align-items:start}.theatre-screen{min-height:220px;display:flex;align-items:center;justify-content:center;flex-direction:column}.theatre-screen img{max-height:300px;max-width:100%;object-fit:contain}.theatre-screen .cabin-video{max-height:360px}.theatre-narration{padding:8px 4px}.theatre-narration>span{color:#8da25f;font-size:13px}.media-tools{margin-top:16px;padding:12px;border:1px solid #eadfcd;border-radius:14px}.media-tools summary{cursor:pointer;color:#789052;font-size:13px}.media-question{margin:0 0 6px;color:#765847;font-weight:700}.media-actions{display:flex;flex-wrap:wrap;gap:6px}.media-tools button{margin:4px 6px 4px 0}.video-invitation{padding:14px 0;text-align:center}.story-play{padding:26px 0 0}.play-choices{margin-left:114px}.play-choices .pills button{background:#f6f9ed;border-color:#c7d5ae}.play-choices .idea-toggle{margin-top:16px}.journey .listen-rabbit{padding:3px 10px;font-size:12px;border:0;background:#eef4e4;color:#789052}.theatre-heading+div{margin-top:8px}@media(max-width:700px){.theatre-stage{grid-template-columns:1fr}.theatre-heading{align-items:flex-start}.play-choices{margin-left:0}.theatre-screen{min-height:160px}}

.grid.conversation-grid{grid-template-columns:minmax(0,1fr);max-width:980px;margin:auto}.rabbit-conversation{max-width:780px;margin:0 auto}.rabbit-turn{display:flex;align-items:flex-end;gap:18px}.rabbit-avatar{width:96px;height:100px;object-fit:contain;flex:none}.rabbit-bubble{position:relative;max-width:600px;padding:17px 22px;border:1px solid #e7d8bf;border-radius:24px 24px 24px 6px;background:#fffefa;box-shadow:0 5px 18px #7753360b}.rabbit-bubble span{font-size:13px;font-weight:700;color:#8ca35f}.rabbit-bubble p{margin:4px 0;font:700 21px/1.6 var(--font-serif);color:#66412e}.rabbit-bubble small{letter-spacing:0;color:#9a806a}.child-choices{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:20px 0 26px 114px}.journey .child-choices button{display:flex;min-height:130px;align-items:center;justify-content:center;flex-direction:column;gap:5px;border-radius:20px;background:#fffcf5}.child-choices button span{font-size:28px}.child-choices button strong{font-size:17px}.child-choices button small{font-size:12px;letter-spacing:0}.journey .child-choices button.chosen{border-color:#9bb474;background:#eef4e4}.story-conversation{animation:appear .25s ease}.child-topics,.idea-box,.story-privacy{margin-left:114px}.child-topics{margin-top:17px}.idea-box{margin-top:16px}.idea-box .reflection{margin:10px 0}.idea-box textarea{min-height:90px}.journey .idea-toggle{border-style:dashed;color:#789052}.story-privacy{margin-top:16px}.rabbit-conversation .actions{margin-left:114px}@keyframes appear{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}@media(max-width:600px){.rabbit-avatar{width:64px;height:70px}.rabbit-turn{gap:10px}.rabbit-bubble{padding:12px 15px}.rabbit-bubble p{font-size:18px}.child-choices{margin-left:0;gap:7px}.journey .child-choices button{min-height:112px;padding:8px 4px}.child-choices button strong{font-size:14px}.child-choices button small{font-size:11px}.child-topics,.idea-box,.story-privacy,.rabbit-conversation .actions{margin-left:0}}

.reflection input{box-sizing:border-box;width:100%;padding:10px 12px;border:1px solid #decfb9;border-radius:12px;background:#fffefa;color:#634a3b;font:inherit}.reflection{display:grid;gap:8px;margin:18px 0;color:#765847;line-height:1.7}.cabin-video{display:block;width:100%;max-height:300px;border-radius:15px;background:#31271f}.branch{padding:12px 0}.journey-head{position:relative;text-align:center;padding:34px 0 22px;color:#6a4938}.kicker{color:#9a765e;font:600 11px Georgia,serif;letter-spacing:2px}.journey-head h1{margin:10px 0;color:#593323;font:900 clamp(38px,4vw,58px) var(--font-serif);letter-spacing:6px}.journey-head p{color:#8b6b58;font:17px var(--font-serif)}.legacy{position:absolute;right:0;bottom:20px}.journey button,.legacy,.upload-button{border:1px solid #d9cbb5;border-radius:999px;background:#fffaf0;color:#73513b;padding:10px 17px;font:inherit;cursor:pointer}.journey button:hover,.legacy:hover,.upload-button:hover{background:#f2f5e5;border-color:#a7b989}.journey button:focus-visible,.legacy:focus-visible,input:focus-visible,textarea:focus-visible,.upload-button:focus-within{outline:3px solid #8da668;outline-offset:2px}.journey button:disabled{opacity:.55;cursor:default}.journey{width:100%;max-width:1400px;margin:0 auto;flex:1;min-height:0;overflow:auto;padding:0 2px 18px;color:#634a3b}.steps{display:flex;justify-content:center;gap:clamp(8px,2vw,30px);padding:8px 0 20px;color:#a28e7a;font-size:13px}.steps span{display:flex;align-items:center;gap:6px;white-space:nowrap}.steps b{display:grid;place-items:center;width:25px;height:25px;border:1px solid #d9cbb5;border-radius:50%;font-size:12px}.steps .current{color:#738d51;font-weight:700}.steps .current b{background:#91aa61;color:white}.grid{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:20px;align-items:start}.paper{border:1px solid #e4d7bf;border-radius:20px;background:rgba(255,251,242,.94);box-shadow:0 12px 35px #77533619;padding:clamp(22px,3vw,40px)}.paper small{color:#a58b70;letter-spacing:1px}.paper h2{margin:12px 0 18px;font:700 30px var(--font-serif);color:#66412e}.paper p{line-height:1.8}.lead{color:#806451}.hint{color:#99816e;font-size:12px;line-height:1.7}.upload{display:grid;place-items:center;height:220px;margin:20px 0;border:1px dashed #d8c9ad;border-radius:16px;background:#f9f4e9;color:#ab9276;text-align:center}.upload img,.preview img{max-width:100%;max-height:220px;object-fit:contain}.upload-button{display:inline-block}.upload-button input{position:absolute;width:1px;height:1px;opacity:0}.consent{display:flex;align-items:flex-start;gap:8px;margin:16px 0;color:#806451;font-size:12px;line-height:1.6}.consent input{flex:none;margin-top:4px;accent-color:#91aa61}.journey .primary{background:#91aa61;border-color:#91aa61;color:white}.preview{display:grid;grid-template-columns:minmax(150px,1fr) minmax(0,1.3fr);gap:20px;align-items:start}.preview img{display:block;margin:auto}.story-image{text-align:center;padding:10px;background:#f6f0e3;border-radius:14px}.story-image small{display:block;margin-top:8px}.story-text{font:18px/1.9 var(--font-serif)}textarea{box-sizing:border-box;width:100%;min-height:130px;padding:12px;border:1px solid #decfb9;border-radius:12px;background:#fffefa;color:#634a3b;font:inherit;resize:vertical}.pills,.actions{display:flex;flex-wrap:wrap;gap:8px}.pills .selected{background:#eaf1db;border-color:#97ae72;color:#5c763c}.scene-note{margin:20px 0;padding:15px;border-radius:12px;background:#eff2e3;color:#778d58;font-size:13px;line-height:1.7}.actions{align-items:center;margin-top:24px;padding-top:18px;border-top:1px solid #eadfcd}.actions span{flex:1}.companion{text-align:center}.companion img{width:115px;height:120px;object-fit:contain}.companion h2{font-size:23px}.companion p{font-size:14px}.notice,.safety{margin-top:14px;padding:12px;border-radius:10px;background:#fff0e4;color:#8d523c}.text-button{margin-top:12px}@media(max-width:900px){.grid{grid-template-columns:1fr}.companion{display:none}.steps{justify-content:flex-start;overflow:auto}.legacy{position:static;margin-top:12px}.journey-head{padding-top:25px}.paper{padding:20px}.preview{grid-template-columns:1fr}.journey{overflow:visible}}
.journey--intro .grid{grid-template-columns:minmax(0,1fr) 210px;gap:14px}
.journey--intro .paper{padding:18px 22px}
.journey--intro .paper h2{margin:6px 0 8px;font-size:24px}
.journey--intro .lead{margin:0 0 8px;font-size:14px;line-height:1.5}
.journey--intro .cabin-video{max-height:none;aspect-ratio:16/9;object-fit:contain}
.journey--intro .actions{margin-top:12px;padding-top:12px}
.journey--intro .actions button{padding:8px 13px;font-size:13px}
.journey--intro .companion{padding:18px 14px}
.journey--intro .companion img{width:82px;height:86px}
.journey--intro .companion h2{margin:6px 0;font-size:18px}
.journey--intro .companion p{font-size:12px;line-height:1.5}
.journey--intro .companion .scene-note{margin:10px 0;padding:9px;font-size:11px}
@media(max-width:1100px){.journey--intro .grid{grid-template-columns:minmax(0,1fr)}.journey--intro .companion{display:none}.journey-head{padding:16px 0 12px}.journey-head h1{margin:4px 0;font-size:36px}.journey-head p{font-size:14px}.legacy{bottom:10px;padding:7px 12px;font-size:13px}}
</style>

