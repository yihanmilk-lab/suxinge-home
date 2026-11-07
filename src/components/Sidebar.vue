<script setup lang="ts">
import avatar from "@/assets/suxin-avatar.png";
defineProps<{ activeItem: string; open: boolean; collapsed: boolean; username?: string | null; identityReady?: boolean; accountAvailable?: boolean }>();
const emit = defineEmits<{ navigate: [key: string]; account: [] }>();
const items = [
  ["home","⌂","首页"],["story","▣","叙事疗愈"],["classroom","✎","共创工作坊"],["about","ⓘ","关于项目"]
];
</script>
<template>
  <aside class="sidebar" :class="{ open, 'is-collapsed': collapsed }">
    <div class="brand-area"><img :src="avatar" alt="素心兔" /><h1>素心阁</h1></div>
    <nav aria-label="主导航">
      <button v-for="[key,icon,label] in items" :key="key" class="nav-item" :class="{ active: activeItem === key }" @click="emit('navigate',key)"><span class="nav-icon" aria-hidden="true">{{ icon }}</span><span>{{ label }}</span></button>
    </nav>
    <button type="button" class="profile" aria-haspopup="dialog" @click="emit('account')"><span class="profile-avatar" aria-hidden="true">●</span><span><b>{{ username || (identityReady ? '访客' : '正在连接…') }}</b><small>{{ username ? '管理账号 / 退出' : accountAvailable ? '登录 / 注册 · 保存记录' : identityReady ? '账号服务暂不可用' : '正在确认账号身份' }}</small></span></button>
  </aside>
</template>
<style scoped>
.sidebar{position:relative;z-index:30;display:flex;flex:none;width:236px;height:calc(100dvh - 28px);flex-direction:column;padding:25px 18px 18px;border:1px solid var(--color-border);border-radius:22px;background:rgba(255,253,246,.92);box-shadow:0 14px 36px -18px rgba(112,70,42,.28)}.brand-area{display:flex;align-items:center;flex-direction:column;gap:10px;padding:26px 0 32px}.brand-area img{width:76px;height:auto;filter:drop-shadow(0 5px 10px rgba(120,90,60,.18))}.brand-area h1{font-family:var(--font-serif);font-size:30px;letter-spacing:6px}.sidebar nav{display:flex;flex-direction:column;gap:9px;flex:1}.nav-item{position:relative;display:flex;align-items:center;gap:14px;width:100%;padding:13px 15px;border:0;border-radius:999px;background:transparent;color:var(--color-text-secondary);font-size:16px;text-align:left;cursor:pointer;transition:.18s ease}.nav-item:hover{background:#f0f3dd}.nav-item.active{background:linear-gradient(100deg,#91aa61,#c5d28d);color:white;box-shadow:0 9px 16px -9px rgba(113,137,70,.65)}.nav-item.active:before{content:"";position:absolute;left:-10px;width:4px;height:24px;border-radius:5px;background:#9db96f}.nav-icon{display:grid;place-items:center;width:20px;font-size:23px;line-height:1}.profile{display:flex;align-items:center;gap:10px;padding:10px 11px;border:1px solid var(--color-border);border-radius:16px;background:#fbf8ec}.profile-avatar{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#f1e6d0;color:#88634c}.profile b,.profile small{display:block}.profile b{font-size:15px}.profile small{margin-top:2px;color:var(--color-text-muted);font-size:11px}.settings{margin-left:auto;border:0;background:transparent;color:#92755e;font-size:19px;cursor:pointer}@media(max-width:768px){.sidebar{position:fixed;inset:10px auto 10px 10px;width:238px;height:auto;transform:translateX(-115%);transition:transform .25s ease;box-shadow:12px 0 40px rgba(80,50,30,.25)}.sidebar.open{transform:none}}
.profile small{white-space:nowrap}
.profile{width:100%;text-align:left;color:inherit;font:inherit;cursor:pointer}.profile>span:last-child{min-width:0}.profile b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.profile:focus-visible{outline:3px solid #91aa61;outline-offset:3px}
.settings{min-width:32px;padding:0;font-size:13px;white-space:nowrap}
.sidebar{transition:transform .28s ease}.sidebar.is-collapsed{transform:translateX(-115%)}@media(max-width:768px){.sidebar.is-collapsed{transform:translateX(-115%)}}
</style>
