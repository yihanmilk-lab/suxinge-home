<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import Sidebar from "@/components/Sidebar.vue";
import AccountDialog from '@/components/AccountDialog.vue';
import { useAccount } from '@/composables/useAccount';
import { useCreations } from '@/composables/useCreations';
import { isPageKey } from '@/router';
import type { CreationInput } from '@/types/creation';
import '@/styles/studio.scss';
import referenceBackground from "@/assets/reference-background.webp";
import homeReferenceBackground from "@/assets/reference-home/home-background-clean.webp";
import narrativeBackground from "@/assets/reference-narrative-background.webp";
import startChatBackground from "@/assets/reference-start-chat/background.webp";

const route = useRoute();
const router = useRouter();
const activeItem = computed(() => (typeof route.name === "string" && isPageKey(route.name) ? route.name : "home"));
const storyReturn = ref(false);
const incomingStoryText = ref<{text: string; id: number} | null>(null);
function openStoryFromChat(text: string) { incomingStoryText.value = { text: text.slice(0, 180), id: Date.now() }; navigate('story'); }
const incomingDrawing = ref<{file: File; id: number} | null>(null);
function openDrawing(file: File) { incomingDrawing.value = { file, id: Date.now() }; navigate('story'); }
const drawerOpen = ref(false);
const accountOpen = ref(false);
const accountNotice = ref('');
const { profile, identityReady, identityRevision, accountAvailable, initializeAccount, refreshIdentity } = useAccount();
const reconnecting = ref(false);
const sidebarCollapsed = ref(activeItem.value === "story");
const { records, storageNotice, save, toggleFavorite } = useCreations();
const editingId = ref<string>();
const creationKind = ref<CreationInput['kind']>('letter');
const creationNotice = ref('');
const creationContext = ref('');
const editingRecord = computed(() => records.value.find(record => record.id === editingId.value));
const isStudioPage = computed(() => ['roles','create','records','about'].includes(activeItem.value));
const conversationContext = ref<{ mode: string; prompt: string } | null>(null);
const activeBackground = computed(() => isStudioPage.value ? `/reference-studio/${activeItem.value}-background.webp` : activeItem.value === "story" ? narrativeBackground : activeItem.value === "chat" ? startChatBackground : activeItem.value === "home" ? homeReferenceBackground : referenceBackground);
function leavesStory(key: string) { return key === 'roles' || key === 'records' || key === 'create'; }
function navigate(key: string) {
  if (!isPageKey(key)) return;
  if (activeItem.value === 'story' && leavesStory(key)) storyReturn.value = true;
  else if (key === 'home') storyReturn.value = false;
  drawerOpen.value = false;
  sidebarCollapsed.value = key === 'story';
  if (route.name !== key) void router.push({ name: key });
}
function handleShellMouseMove(event: MouseEvent) {
  if (activeItem.value !== 'story' || window.innerWidth <= 768) return;
  if (event.clientX <= 48) sidebarCollapsed.value = false;
  else if (event.clientX > 280) sidebarCollapsed.value = true;
}
function createWork(id?: string, kind: CreationInput['kind'] = 'letter') {
  editingId.value = id;
  creationContext.value = '';
  creationKind.value = kind;
  creationNotice.value = '';
  navigate('create');
}
function createFromStory(context: string) { editingId.value = undefined; creationKind.value = 'picture'; creationContext.value = context; navigate('create'); }
function saveWork(input: CreationInput) {
  const record = save(input);
  editingId.value = undefined;
  creationNotice.value = record.status === 'draft' ? '草稿已保存，可在作品详情中继续编辑。' : '作品已保存。';
  navigate('records');
}
function openNewConversation(context: { mode: string; prompt: string }) {
  conversationContext.value = context;
  drawerOpen.value = false;
  void router.push({ name: 'home' }).then(() => nextTick(() => document.querySelector<HTMLInputElement>("#message-input")?.focus()));
}
function handleHomeNavigate(key: string) {
  if (key === 'create') {
    createWork(undefined, 'picture');
    return;
  }
  navigate(key);
}
async function retryConnection() {
  if (reconnecting.value) return;
  reconnecting.value = true;
  try { await refreshIdentity(); }
  finally { reconnecting.value = false; }
}
const pageBindings = computed(() => {
  switch (activeItem.value) {
    case "story":
      return { incomingDrawing: incomingDrawing.value, incomingStoryText: incomingStoryText.value };
    case "home":
      return { conversationContext: conversationContext.value };
    case "create":
      return { editing: editingRecord.value, initialKind: creationKind.value, initialContext: creationContext.value };
    case "records":
      return { records: records.value, notice: storageNotice.value || creationNotice.value };
    default:
      return {};
  }
});
const pageListeners = computed(() => {
  switch (activeItem.value) {
    case "story":
      return { exit: () => navigate("home"), records: () => navigate("records"), roles: () => navigate("roles"), create: createFromStory };
    case "home":
      return { navigate: handleHomeNavigate, drawing: openDrawing, storyContext: openStoryFromChat, account: () => { accountOpen.value = true; } };
    case "create":
      return { save: saveWork };
    case "records":
      return { create: () => createWork(), edit: (id: string) => createWork(id), favorite: toggleFavorite };
    case "about":
      return { home: () => navigate("home") };
    case "chat":
      return { startConversation: openNewConversation };
    default:
      return {};
  }
});
// The first revision is account bootstrap. Forcing home there would drop a refreshed or pasted URL.
let identityBootstrapped = false;
watch(identityRevision, () => {
  const accountSwitch = identityBootstrapped;
  identityBootstrapped = true;
  drawerOpen.value = false;
  editingId.value = undefined; incomingDrawing.value = null; incomingStoryText.value = null; conversationContext.value = null; creationNotice.value = ''; accountNotice.value = '';
  if (!accountSwitch) return;
  sidebarCollapsed.value = false;
  if (route.name !== "home") void router.replace({ name: "home" });
});
watch(() => route.name, (name, previous) => {
  if (typeof name !== "string" || typeof previous !== "string" || name === previous) return;
  if (previous === "story" && leavesStory(name)) storyReturn.value = true;
  else if (name === "home") storyReturn.value = false;
  drawerOpen.value = false;
  sidebarCollapsed.value = name === "story";
});
initializeAccount();
</script>
<template>
  <div class="app-shell" :class="{ 'home-shell': activeItem === 'home', 'narrative-shell': activeItem === 'story', 'narrative-shell--collapsed': activeItem === 'story' && sidebarCollapsed, 'chat-shell': activeItem === 'chat', 'studio-shell': isStudioPage, 'classroom-shell': activeItem === 'classroom' }" :style="{ backgroundImage: `url(${activeBackground})` }" @mousemove="handleShellMouseMove">
    <Sidebar :active-item="activeItem" :open="drawerOpen" :collapsed="sidebarCollapsed" :username="profile?.username" :identity-ready="identityReady" :account-available="accountAvailable" @navigate="navigate" @account="accountOpen = true; drawerOpen = false" />
    <button v-if="activeItem === 'home'" class="home-menu" type="button" aria-label="打开菜单" @click="drawerOpen = true">☰</button>
    <button v-if="drawerOpen" class="scrim" aria-label="关闭菜单" @click="drawerOpen = false" />
    <main class="main-stage">
      <header class="mobile-header">
        <button class="menu-button" aria-label="打开导航" @click="drawerOpen = true"><span/><span/><span/></button>
        <span>素心阁</span>
        <button type="button" class="mobile-account" aria-haspopup="dialog" @click="accountOpen = true">{{ profile?.username || '登录 / 注册' }}</button>
      </header>
      <p v-if="accountNotice" class="account-banner" role="status">{{ accountNotice }}<button type="button" aria-label="收起账号提示" @click="accountNotice = ''">×</button></p>
      <div v-if="identityReady && !accountAvailable" class="service-unavailable" role="alert">
        <span>服务暂不可用，暂时无法同步账号和记录。本机内容仍可查看。</span>
        <button type="button" :disabled="reconnecting" @click="retryConnection">{{ reconnecting ? '正在重试…' : '重试连接' }}</button>
      </div>
      <div v-if="!identityReady" class="identity-loading" role="status">正在确认账号身份，稍候就好……</div>
      <template v-else>
      <button v-if="storyReturn && ['roles', 'records', 'create'].includes(activeItem)" class="return-journey" type="button" @click="navigate('story'); storyReturn = false">‹ 返回当前故事</button>
      <div class="page-host" :key="identityRevision">
        <router-view v-slot="{ Component, route: pageRoute }">
          <KeepAlive>
            <component :is="Component" v-if="pageRoute.meta.keepAlive" :key="String(pageRoute.name)" v-bind="pageBindings" v-on="pageListeners" />
          </KeepAlive>
          <component :is="Component" v-if="Component && !pageRoute.meta.keepAlive" v-bind="pageBindings" v-on="pageListeners" />
        </router-view>
      </div>
      </template>
    </main>
    <AccountDialog :open="accountOpen" @close="accountOpen = false" @completed="accountNotice = $event" />
  </div>
</template>
<style scoped>
.home-shell:before{content:"";position:absolute;z-index:1;top:14px;bottom:14px;left:14px;width:236px;border-radius:22px;background:#fffdf6}
.app-shell{display:flex;min-height:100dvh;padding:14px;background-color:#f6ead5;background-position:center;background-size:cover;background-repeat:no-repeat;position:relative;overflow:hidden}.main-stage{position:relative;z-index:2;display:flex;flex:1;min-width:0;flex-direction:column;padding:0 clamp(28px,5vw,92px) 12px clamp(34px,7vw,128px)}.narrative-shell .main-stage{padding-left:64px;padding-right:78px}.chat-shell .main-stage{padding:0}.scrim{position:fixed;inset:0;z-index:20;border:0;background:rgba(65,38,25,.25)}.mobile-header{display:none}@media(max-width:1200px){.narrative-shell .main-stage{padding-left:32px;padding-right:32px}}@media(max-width:768px){body{overflow:auto}.app-shell{display:block;padding:0;min-height:100dvh}.main-stage,.narrative-shell .main-stage{padding:58px 12px 12px}.chat-shell .main-stage{padding:58px 0 0}.mobile-header{position:absolute;top:0;left:0;right:0;z-index:15;display:flex;align-items:center;gap:12px;height:52px;padding:0 14px;background:rgba(255,250,240,.85);font-family:var(--font-serif);font-size:20px;font-weight:700}.menu-button{display:grid;gap:4px;width:36px;height:36px;padding:8px;border:0;background:transparent}.menu-button span{height:2px;width:20px;background:var(--color-text-secondary)}}
.narrative-shell--collapsed .sidebar{position:fixed;transform:translateX(-115%)}.narrative-shell--collapsed .main-stage{padding-left:clamp(32px,7vw,118px);padding-right:clamp(32px,7vw,118px)}@media(max-width:1200px){.narrative-shell--collapsed .main-stage{padding-left:32px;padding-right:32px}}@media(max-width:768px){.narrative-shell--collapsed .main-stage{padding-left:12px;padding-right:12px}.home-shell:before{display:none}}
.classroom-shell .main-stage{padding-left:clamp(24px,3vw,56px);padding-right:clamp(24px,3vw,56px)}.classroom-shell{background-image:none!important;background-color:#f3eddc;background-size:auto}.classroom-shell .sidebar{position:sticky;top:14px}@media(max-width:768px){.classroom-shell .main-stage{padding:64px 12px 12px}.classroom-shell .sidebar{position:fixed;top:10px}}@media print{.classroom-shell .sidebar,.classroom-shell .mobile-header,.classroom-shell .service-unavailable,.classroom-shell .account-banner{display:none!important}.classroom-shell .main-stage{padding:0}.classroom-shell{padding:0;background:white}}
</style>
<style scoped>
.identity-loading{position:relative;margin:auto;padding:24px 30px;border:1px solid #e0d1b6;border-radius:20px;background:#fffbefed;color:#80634b;text-align:center}.account-banner{position:fixed;z-index:45;bottom:18px;left:50%;transform:translateX(-50%);width:min(650px,calc(100vw - 32px));box-sizing:border-box;margin:0;padding:12px 42px 12px 16px;border:1px solid #c8d0a5;border-radius:14px;background:#f8fae8;color:#5d6a41;font-size:13px;line-height:1.65;box-shadow:0 5px 20px #59442b20}.account-banner button{position:absolute;top:8px;right:10px;border:0;background:transparent;color:inherit;font-size:22px;cursor:pointer}.mobile-account{margin-left:auto;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:6px 10px;border:1px solid #d8caaa;border-radius:999px;background:#fffaf0;color:#775a43;font-size:12px}
.service-unavailable{position:relative;z-index:4;display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;width:min(800px,100%);margin:16px auto 0;padding:10px 16px;border:1px solid #d8b8a2;border-radius:14px;background:#fff9f0ed;color:#744d3d;text-align:center;font-size:14px;box-shadow:0 5px 18px #59442b18}.service-unavailable button{padding:5px 14px;border:1px solid #a77d5d;border-radius:999px;background:#fff;color:#744d3d;cursor:pointer;font:inherit;font-weight:700}.service-unavailable button:disabled{opacity:.6;cursor:wait}@media(max-width:768px){.service-unavailable{margin:8px auto 0;padding:10px 12px;font-size:13px}}
</style>

<style scoped>
.return-journey{align-self:flex-start;margin:12px 0 -25px;z-index:4;padding:8px 15px;border:1px solid #dccdb8;border-radius:999px;background:#fffaf0;color:#795b47;cursor:pointer}
.page-host{display:contents}
</style>

<style scoped>
.home-shell{padding:0}.home-shell:before{display:none}.home-shell .main-stage{padding:0}.home-shell :deep(.sidebar){position:fixed;top:14px;left:14px;transform:translateX(-120%);transition:transform .25s ease}.home-shell :deep(.sidebar.open){transform:translateX(0)}.home-shell .mobile-header{display:none}.home-menu{position:fixed;z-index:10;right:20px;bottom:20px;width:42px;height:42px;border:1px solid #ffffffb0;border-radius:50%;background:#fffaf0d9;color:#786448;cursor:pointer;box-shadow:0 3px 15px #654a2922}
@media(max-width:768px){.home-shell{overflow:visible}.home-shell .home-menu{bottom:max(190px,calc(166px + env(safe-area-inset-bottom)));right:12px}}
</style>
