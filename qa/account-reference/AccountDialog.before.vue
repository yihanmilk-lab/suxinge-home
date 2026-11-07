<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import StudioDialog from './StudioDialog.vue';
import { useAccount } from '@/composables/useAccount';
import rabbitPortrait from '@/assets/suxin-rabbit.png';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: []; completed: [message: string] }>();
const { profile, accountAvailable, accountBusy, accountError, identityReady, identityRevision, changeAccount, refreshIdentity } = useAccount();
const mode = ref<'login' | 'register'>('login');
const username = ref('');
const password = ref('');
const confirmation = ref('');
const notice = ref('');
const logoutConfirmation = ref(false);
const title = computed(() => profile.value?.authenticated ? '我的账号' : '登录与注册');

function resetPasswords() { password.value = ''; confirmation.value = ''; }
function close() { if (!accountBusy.value) { resetPasswords(); emit('close'); } }
function switchMode(value: 'login' | 'register') { mode.value = value; notice.value = ''; resetPasswords(); }
watch(() => props.open, () => { notice.value = ''; logoutConfirmation.value = false; resetPasswords(); });
watch(identityRevision, () => { resetPasswords(); logoutConfirmation.value = false; });

async function submit() {
  if (accountBusy.value || !accountAvailable.value) return;
  const name = username.value.trim();
  if (!/^[A-Za-z0-9_]{3,32}$/.test(name)) { notice.value = '用户名需为 3–32 位英文字母、数字或下划线。'; return; }
  if (password.value.length < 10 || password.value.length > 128) { notice.value = '密码需为 10–128 个字符，空格也会作为密码的一部分。'; return; }
  if (mode.value === 'register' && password.value !== confirmation.value) { notice.value = '两次输入的密码不一致，请重新确认。'; return; }
  notice.value = '';
  try {
    await changeAccount(mode.value, { username: name, password: password.value });
    resetPasswords();
    emit('completed', mode.value === 'register' ? '注册成功，已保存的访客聊天与角色已归入账号。请在“记录与隐私”中开启聊天保存。' : '登录成功，可在“记录与隐私”中查看这个账号已保存的对话。');
    emit('close');
  } catch (error) {
    resetPasswords();
    notice.value = error instanceof Error ? error.message : '暂时未能完成，请重试。';
  }
}

async function logout() {
  if (accountBusy.value) return;
  notice.value = '';
  try {
    await changeAccount('logout');
    resetPasswords();
    emit('completed', '已退出账号，当前为新的访客身份。账号已保存的记录不会删除，重新登录后可查看。');
    emit('close');
  } catch (error) { notice.value = error instanceof Error ? error.message : '退出失败，请重试。'; }
}
</script>

<template>
  <StudioDialog :open="open" :title="title" panel-class="account-dialog" @close="close">
    <div class="account-content" :aria-busy="accountBusy">
      <template v-if="profile?.authenticated && !accountBusy">
        <p class="account-welcome">你好，{{ profile.username }}</p>
        <p>账号已保存的聊天和角色，可在其他设备登录后查看。聊天仍需在首页“记录与隐私”中主动开启保存，超过保存期限的记录会清理。</p>
        <p class="account-note">创作作品、故事进度和未上传的角色草稿仅保存在本浏览器，不会随账号跨设备同步。共用设备请使用独立浏览器资料或私密窗口。</p>
        <div v-if="logoutConfirmation" class="account-warning">
          <p>退出后将切换为新的访客，并清空当前页面的账号内容。账号服务端记录会保留。</p>
          <button type="button" class="studio-secondary" @click="logoutConfirmation = false">暂不退出</button>
          <button type="button" class="studio-primary" @click="logout">确认退出</button>
        </div>
        <button v-else type="button" class="studio-secondary" @click="logoutConfirmation = true">退出登录</button>
      </template>
      <template v-else-if="accountBusy">
        <p role="status">正在安全地切换身份，请稍候……</p>
      </template>
      <template v-else-if="!identityReady || !accountAvailable">
        <p role="status">{{ identityReady ? accountError || '账号服务暂不可用，仍可继续临时对话。' : '正在连接账号服务……' }}</p>
        <button type="button" class="studio-secondary" :disabled="!identityReady" @click="refreshIdentity">重新连接</button>
      </template>
      <template v-else>
        <aside class="account-intro" aria-hidden="true">
          <div class="account-sun"></div>
          <p class="account-brand">素心阁</p>
          <h3>{{ mode === 'login' ? '欢迎回来，\n故事仍在这里。' : '从今天起，\n把故事好好收藏。' }}</h3>
          <p>{{ mode === 'login' ? '登录后，继续与你熟悉的角色相逢。' : '创建账号，让保存过的聊天与角色陪你去往不同设备。' }}</p>
          <img :src="rabbitPortrait" alt="" />
          <span class="account-sprig account-sprig--one"></span>
          <span class="account-sprig account-sprig--two"></span>
        </aside>
        <section class="account-panel">
          <div class="account-heading">
            <p>{{ mode === 'login' ? '登录账号' : '创建账号' }}</p>
            <span>{{ mode === 'login' ? '回到你的故事花园' : '为故事留一处长久的家' }}</span>
          </div>
          <div class="account-tabs" role="group" aria-label="选择登录或注册">
            <button type="button" :aria-pressed="mode === 'login'" :class="{ selected: mode === 'login' }" @click="switchMode('login')">登录</button>
            <button type="button" :aria-pressed="mode === 'register'" :class="{ selected: mode === 'register' }" @click="switchMode('register')">注册</button>
          </div>
          <p v-if="mode === 'register'" class="account-note">注册后会保留这位访客已保存的聊天与角色；聊天保存仍需由你主动开启。</p>
          <p v-else class="account-note">已有账号可直接登录。若想保留当前访客记录，请先选择注册。</p>
          <form id="account-form" class="account-form" @submit.prevent="submit">
            <label for="account-username"><span>用户名</span><small>3–32 位字母、数字或下划线</small></label>
            <div class="account-input-wrap">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7 8a7 7 0 0 0-14 0"/></svg>
              <input id="account-username" v-model="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" minlength="3" maxlength="32" pattern="[A-Za-z0-9_]{3,32}" placeholder="输入用户名" aria-describedby="account-username-help" required />
            </div>
            <small id="account-username-help" class="studio-sr">3–32 位英文字母、数字或下划线，不区分大小写。</small>
            <label for="account-password"><span>密码</span><small>至少 10 个字符</small></label>
            <div class="account-input-wrap">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
              <input id="account-password" v-model="password" type="password" name="password" :autocomplete="mode === 'register' ? 'new-password' : 'current-password'" minlength="10" maxlength="128" placeholder="输入密码" aria-describedby="account-password-help" required />
            </div>
            <small id="account-password-help" class="studio-sr">10–128 个字符；空格会保留。请勿使用其他网站的密码。</small>
            <template v-if="mode === 'register'">
              <label for="account-confirmation"><span>确认密码</span><small>请再次输入</small></label>
              <div class="account-input-wrap">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
                <input id="account-confirmation" v-model="confirmation" type="password" name="password-confirmation" autocomplete="new-password" placeholder="再次输入密码" minlength="10" maxlength="128" required />
              </div>
            </template>
            <button type="submit" class="account-submit">{{ mode === 'register' ? '创建账号并登录' : '回到素心阁' }}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
          </form>
          <p v-if="mode === 'register'" class="account-footnote">暂不支持找回密码，请妥善保存登录信息。</p>
        </section>
      </template>
      <p v-if="notice" class="account-error" role="alert">{{ notice }}</p>
    </div>
  </StudioDialog>
</template>

<style scoped>
:global(.studio-dialog.account-dialog){width:min(820px,calc(100vw - 32px));border:0;border-radius:28px;overflow:hidden;background:#fffdf7;box-shadow:0 30px 90px #2f21178a}
:global(.studio-dialog.account-dialog .studio-dialog__paper){position:relative;padding:0;background:#fffdf7}
:global(.studio-dialog.account-dialog header){position:absolute;z-index:4;top:18px;right:18px}
:global(.studio-dialog.account-dialog header h2){position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
:global(.studio-dialog.account-dialog .dialog-close){width:40px;height:40px;border-color:#d8cdbd;background:#fffdf7cc;backdrop-filter:blur(6px);font-family:var(--font-ui);font-weight:300;line-height:1}
.account-content{position:relative;display:grid;grid-template-columns:42% 58%;min-height:560px;color:#654b3a;font-size:14px;line-height:1.65}.account-content p{margin:0}.account-content>button{justify-self:start}.account-intro{position:relative;overflow:hidden;padding:54px 38px;background:linear-gradient(155deg,#eff1df 0%,#e2e9ca 58%,#d7e0b9 100%);color:#4f5e38}.account-intro::after{content:"";position:absolute;inset:auto -45px -90px -35px;height:240px;border-radius:50%;background:#cbd8a6;transform:rotate(-8deg)}.account-brand{position:relative;z-index:2;width:max-content;padding-bottom:8px;border-bottom:1px solid #8d9c68;font-size:14px;letter-spacing:.26em}.account-intro h3{position:relative;z-index:2;margin:45px 0 16px;color:#4f3728;font-family:var(--font-serif);font-size:32px;line-height:1.45;letter-spacing:.04em;white-space:pre-line}.account-intro>p:not(.account-brand){position:relative;z-index:2;max-width:230px;color:#68744f;line-height:1.8}.account-intro img{position:absolute;z-index:2;right:-20px;bottom:-4px;width:245px;height:245px;object-fit:contain;filter:drop-shadow(0 12px 18px #6570442c)}.account-sun{position:absolute;right:40px;top:55px;width:54px;height:54px;border-radius:50%;background:#f3b68f;box-shadow:0 0 0 12px #f3b68f22}.account-sprig{position:absolute;z-index:1;width:80px;height:160px;border-left:2px solid #8fa06b;border-radius:50%;transform:rotate(34deg)}.account-sprig::before,.account-sprig::after{content:"";position:absolute;width:26px;height:12px;border-radius:100% 0;background:#9dac74}.account-sprig::before{left:-5px;top:42px;transform:rotate(28deg)}.account-sprig::after{left:-19px;top:82px;transform:scaleX(-1) rotate(20deg)}.account-sprig--one{left:22px;bottom:-38px}.account-sprig--two{right:40px;bottom:104px;transform:scale(.72) rotate(-35deg)}.account-panel{align-self:center;padding:52px 54px 42px}.account-heading>p{color:#4f3728;font-family:var(--font-serif);font-size:28px;font-weight:700;letter-spacing:.08em}.account-heading>span{display:block;margin-top:5px;color:#9a806c}.account-tabs{display:flex;margin:27px 0 20px;padding:4px;border-radius:14px;background:#f1ede4}.account-tabs button{position:relative;flex:1;padding:9px;border:0;border-radius:11px;background:transparent;color:#8b7462;cursor:pointer;font:600 14px var(--font-ui);transition:background .18s,color .18s,box-shadow .18s}.account-tabs button.selected{background:#fffdf7;color:#586842;box-shadow:0 3px 10px #5b493018}.account-note{padding:11px 13px;border-left:3px solid #a6b57a;background:#f7f6ed;color:#7c6a59;font-size:12px;line-height:1.65}.account-form{display:grid;gap:9px;margin-top:18px}.account-form label{display:flex;align-items:baseline;justify-content:space-between;margin-top:5px;color:#584232;font-weight:700}.account-form label small{color:#a38d7b;font-size:11px;font-weight:400}.account-input-wrap{position:relative}.account-input-wrap svg{position:absolute;left:14px;top:50%;width:18px;height:18px;transform:translateY(-50%);fill:none;stroke:#9a8b78;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.account-form input{box-sizing:border-box;width:100%;min-height:48px;padding:10px 14px 10px 43px;border:1px solid #ddd2c2;border-radius:13px;background:#fffdf9;color:#4f3728;font:15px var(--font-ui);transition:border-color .16s,box-shadow .16s}.account-form input::placeholder{color:#b8aa9e}.account-form input:focus-visible{outline:0;border-color:#8ea165;box-shadow:0 0 0 3px #94a76b26}.account-submit{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;min-height:50px;margin-top:13px;border:0;border-radius:14px;background:#768a50;color:white;font:700 16px var(--font-serif);letter-spacing:.08em;box-shadow:0 8px 18px #5d70362e;transition:transform .16s,background .16s,box-shadow .16s}.account-submit svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.account-submit:hover{background:#687b44;box-shadow:0 10px 22px #5d703640;transform:translateY(-1px)}.account-footnote{margin-top:13px!important;text-align:center;color:#9c8573;font-size:11px}.account-welcome{font-size:21px;font-family:var(--font-serif);overflow-wrap:anywhere}.account-error{position:absolute;z-index:5;right:54px;bottom:18px;width:calc(58% - 108px);box-sizing:border-box;color:#9a392a;background:#fff0e6;border:1px solid #efc8b7;border-radius:10px;padding:8px 11px;overflow-wrap:anywhere;font-size:12px}.account-warning{padding:14px;border:1px solid #d6b59b;border-radius:12px;background:#fff5e9}.account-warning button{margin:12px 8px 0 0}.account-content button:disabled{opacity:.55;cursor:wait}
@media(max-width:680px){:global(.studio-dialog.account-dialog){width:min(440px,calc(100vw - 20px));max-height:92dvh;border-radius:22px}:global(.studio-dialog.account-dialog header){top:12px;right:12px}.account-content{display:block;min-height:0}.account-intro{min-height:148px;padding:28px 26px}.account-intro h3{z-index:3;width:205px;margin:20px 0 5px;font-size:22px;line-height:1.35;letter-spacing:0}.account-intro>p:not(.account-brand){display:none}.account-intro img{right:2px;bottom:-4px;width:114px;height:114px}.account-sun{right:42px;top:24px;width:38px;height:38px}.account-sprig{display:none}.account-panel{padding:28px 24px 30px}.account-heading>p{font-size:24px}.account-tabs{margin:18px 0 15px}.account-form{margin-top:13px}.account-form input{min-height:46px}.account-error{position:static;width:auto;margin:0 24px 22px}.account-footnote{margin-bottom:-8px!important}}
</style>
