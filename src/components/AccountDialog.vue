<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import StudioDialog from './StudioDialog.vue';
import { useAccount } from '@/composables/useAccount';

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
    <div class="account-content" :class="{ 'account-content--form': !profile?.authenticated && !accountBusy && identityReady && accountAvailable, 'account-content--register': mode === 'register' }" :aria-busy="accountBusy">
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
          <img class="account-garden" :src="mode === 'login' ? '/reference-account/left-welcome.png' : '/reference-account/garden-clean.png'" alt="" draggable="false" />
          <p class="account-brand">素心阁</p>
          <h3>{{ mode === 'login' ? '欢迎回来，\n故事仍在这里。' : '从今天起，\n把故事好好收藏。' }}</h3>
          <p>{{ mode === 'login' ? '登录后，继续与你熟悉的角色相逢。' : '创建账号，让保存过的聊天与角色陪你去往不同设备。' }}</p>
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
              <img src="/reference-account/user-icon.png" alt="" aria-hidden="true" draggable="false" />
              <input id="account-username" v-model="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" minlength="3" maxlength="32" pattern="[A-Za-z0-9_]{3,32}" placeholder="输入用户名" aria-describedby="account-username-help" required />
            </div>
            <small id="account-username-help" class="studio-sr">3–32 位英文字母、数字或下划线，不区分大小写。</small>
            <label for="account-password"><span>密码</span><small>至少 10 个字符</small></label>
            <div class="account-input-wrap">
              <img src="/reference-account/lock-icon.png" alt="" aria-hidden="true" draggable="false" />
              <input id="account-password" v-model="password" type="password" name="password" :autocomplete="mode === 'register' ? 'new-password' : 'current-password'" minlength="10" maxlength="128" placeholder="输入密码" aria-describedby="account-password-help" required />
            </div>
            <small id="account-password-help" class="studio-sr">10–128 个字符；空格会保留。请勿使用其他网站的密码。</small>
            <template v-if="mode === 'register'">
              <label for="account-confirmation"><span>确认密码</span><small>请再次输入</small></label>
              <div class="account-input-wrap">
                <img src="/reference-account/lock-icon.png" alt="" aria-hidden="true" draggable="false" />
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
/* All desktop measurements are relative to the supplied 1398 × 798 dialog. */
:global(.studio-dialog.account-dialog) {
  width: min(1398px, 83.61244vw, calc((100dvh - 48px) * 1.75188));
  max-width: none;
  max-height: calc(100dvh - 32px);
  container-type: inline-size;
  border: 0;
  border-radius: 43px;
  overflow: visible;
  background: #fffcf5;
  box-shadow: 0 25px 65px #75634638;
}
:global(.studio-dialog.account-dialog::backdrop) {
  background: #f7f1dfbb;
  backdrop-filter: blur(10px);
}
:global(.studio-dialog.account-dialog .studio-dialog__paper) {
  position: relative;
  padding: 0;
  border-radius: inherit;
  background: #fffcf5;
}
:global(.studio-dialog.account-dialog .studio-dialog__paper > footer) { margin: 0; }
:global(.studio-dialog.account-dialog .studio-dialog__paper:has(.account-panel)::after) {
  content: '';
  position: absolute;
  z-index: 2;
  left: calc(100% - 1px);
  top: 39.91416cqw;
  width: 7.51073cqw;
  height: 17.81116cqw;
  background: url('/reference-account/flower-overflow.png') center / contain no-repeat;
  pointer-events: none;
  user-select: none;
}
:global(.studio-dialog.account-dialog:has(.account-content--register)) { overflow: auto; }
:global(.studio-dialog.account-dialog header) {
  position: absolute;
  z-index: 4;
  top: 1.57368cqw;
  right: 2.00286cqw;
}
:global(.studio-dialog.account-dialog header h2) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
:global(.studio-dialog.account-dialog .dialog-close) {
  position: relative;
  width: 3.57654cqw;
  height: 3.57654cqw;
  border: 1.4px solid #ded1bf;
  background: #fffcf580;
  color: #9d7c64;
  font-size: 0;
}
:global(.studio-dialog.account-dialog .dialog-close::before),
:global(.studio-dialog.account-dialog .dialog-close::after) {
  content: '';
  position: absolute;
  top: 50%;
  left: 24%;
  width: 52%;
  height: 1.5px;
  border-radius: 2px;
  background: currentColor;
  transform: rotate(45deg);
}
:global(.studio-dialog.account-dialog .dialog-close::after) { transform: rotate(-45deg); }
.account-content {
  position: relative;
  padding: 72px 60px 48px;
  color: #624735;
  font-size: 16px;
  line-height: 1.65;
}
.account-content p { margin: 0; }
.account-content:not(.account-content--form) { display: grid; gap: 18px; }
.account-content:not(.account-content--form) .account-note { white-space: normal; }
.account-content > button { justify-self: start; }
.account-content--form {
  display: grid;
  grid-template-columns: 49.0701% 50.9299%;
  min-height: 57.08155cqw;
  padding: 0;
  font-size: 1.43062cqw;
}
.account-content--form::after {
  content: '';
  position: absolute;
  z-index: 3;
  inset: 0;
  border: 2px solid #fffef180;
  border-radius: 3.07582cqw;
  pointer-events: none;
}
.account-intro {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  border-radius: 3.07582cqw 0 0 3.07582cqw;
  padding: 4.22031cqw 4.07725cqw;
  color: #617249;
}
.account-garden {
  position: absolute;
  z-index: 0;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  pointer-events: none;
  user-select: none;
  -webkit-user-drag: none;
}
.account-intro > :not(.account-garden) { position: relative; z-index: 1; }
.account-brand {
  width: max-content;
  height: 3.36195cqw;
  border-bottom: 1.5px solid #8b9f60;
  font-size: 1.50215cqw;
  line-height: 2.28898cqw;
  letter-spacing: .22em;
  font-weight: 500;
}
.account-intro h3 {
  margin: 4.00572cqw 0 .50072cqw;
  color: #4c2e1b;
  font-family: var(--font-serif);
  font-size: 4.00572cqw;
  line-height: 1.36;
  font-weight: 700;
  letter-spacing: -.025em;
  white-space: pre-line;
}
.account-intro > p:not(.account-brand) {
  width: max-content;
  max-width: 100%;
  font-size: 1.71674cqw;
  line-height: 1.55;
  letter-spacing: .015em;
}
/* The reference's welcome lettering is part of this non-interactive artwork. */
.account-content--form:not(.account-content--register) .account-intro > :not(.account-garden) { opacity: 0; }
.account-panel {
  position: relative;
  z-index: 1;
  padding: 5.00715cqw 5.36481cqw 4.29185cqw 6.15165cqw;
  border-radius: 0 3.07582cqw 3.07582cqw 0;
  background: #fffcf5 url('/reference-account/paper-garden.png') center / 100% 100% no-repeat;
}
.account-heading > p {
  color: #4c2e1c;
  font-family: var(--font-serif);
  font-size: 3.64807cqw;
  line-height: 4.6495cqw;
  font-weight: 700;
  letter-spacing: .02em;
}
.account-heading > span {
  display: block;
  margin-top: .57225cqw;
  color: #9c7f68;
  font-size: 1.78827cqw;
  font-weight: 600;
  line-height: 2.57511cqw;
  letter-spacing: .02em;
}
.account-tabs {
  display: flex;
  height: 4.6495cqw;
  margin: 2.36052cqw 0 1.8598cqw;
  border-radius: 1.43062cqw;
  background: #eee8dd;
}
.account-tabs button {
  position: relative;
  flex: 1;
  border: 3px solid transparent;
  border-radius: 1.43062cqw;
  background: transparent;
  color: #8f725c;
  cursor: pointer;
  font: 600 1.57368cqw var(--font-ui);
}
.account-tabs button.selected {
  border-color: #8cA25a;
  background: #fffdf6;
  color: #5c703c;
  box-shadow: inset 0 0 0 4px #eeeadf;
}
.account-tabs button:focus-visible { outline-offset: 3px; }
.account-note {
  display: flex;
  align-items: center;
  min-height: 4.29185cqw;
  padding: .71531cqw 1.64521cqw;
  border-left: 4px solid #9bb168;
  border-radius: 0 5px 5px 0;
  background: #f4f3e8;
  color: #947d66;
  font-size: 1.28755cqw;
  line-height: 1.65;
  white-space: nowrap;
}
.account-form { display: grid; margin-top: 2.14592cqw; }
.account-form label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  min-height: 2.00286cqw;
  margin-top: 2.00286cqw;
  color: #5b3e2a;
  font-size: 1.43062cqw;
  font-weight: 700;
  line-height: 2.00286cqw;
}
.account-form label:first-child { margin-top: 0; }
.account-form label small {
  color: #ac927c;
  font-size: 1.28755cqw;
  font-weight: 400;
}
.account-input-wrap { position: relative; margin-top: .9299cqw; }
.account-input-wrap > img {
  position: absolute;
  left: 1.8598cqw;
  top: 50%;
  width: 1.71674cqw;
  height: 2.00286cqw;
  transform: translateY(-50%);
  object-fit: contain;
  pointer-events: none;
  user-select: none;
}
.account-form input {
  box-sizing: border-box;
  width: 100%;
  height: 4.86409cqw;
  padding: .71531cqw 1.43062cqw .71531cqw 4.86409cqw;
  border: 1.4px solid #dfd1bd;
  border-radius: 1.21602cqw;
  background: #fffdfa80;
  color: #4c2e1c;
  font: 500 1.57368cqw var(--font-ui);
  transition: border-color .16s, box-shadow .16s;
}
.account-form input::placeholder { color: #b8aa9d; opacity: 1; }
.account-form input:focus-visible {
  outline: 0;
  border-color: #8ea165;
  box-shadow: 0 0 0 3px #94a76b26;
}
.account-submit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.43062cqw;
  width: 100%;
  height: 5.15021cqw;
  margin-top: 2.00286cqw;
  border: 0;
  border-radius: 1.21602cqw;
  background: #7a8b52 url('/reference-account/button-leaves.png') right .07153cqw bottom .14306cqw / 9.08441cqw 4.79256cqw no-repeat;
  color: #fffef7;
  font: 700 1.71674cqw var(--font-ui);
  letter-spacing: .02em;
  cursor: pointer;
  box-shadow: 0 14px 24px #73833d26;
  transition: box-shadow .16s;
}
.account-submit svg {
  width: 1.71674cqw;
  height: 1.71674cqw;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.account-submit:hover { box-shadow: 0 16px 28px #73833d40; }
.account-footnote { margin-top: .9299cqw !important; text-align: center; color: #9c8573; font-size: 1.00143cqw; }
.account-welcome { font-size: 24px; font-family: var(--font-serif); overflow-wrap: anywhere; }
.account-error {
  position: absolute;
  z-index: 5;
  right: 5.43634cqw;
  bottom: .9299cqw;
  width: 39.41345cqw;
  box-sizing: border-box;
  padding: 8px 11px;
  border: 1px solid #efc8b7;
  border-radius: 10px;
  color: #9a392a;
  background: #fff0e6;
  overflow-wrap: anywhere;
  font-size: max(12px, 1.00143cqw);
}
.account-warning { padding: 14px; border: 1px solid #d6b59b; border-radius: 12px; background: #fff5e9; }
.account-warning button { margin: 12px 8px 0 0; }
.account-content button:disabled { opacity: .55; cursor: wait; }
.account-content--register .account-note { white-space: normal; }
.account-content--register .account-intro h3 { font-size: 3.43348cqw; }
@media (min-width: 821px) and (max-width: 1100px) {
  :global(.studio-dialog.account-dialog) { width: min(calc(100vw - 48px), calc((100dvh - 48px) * 1.75188)); }
  :global(.studio-dialog.account-dialog .studio-dialog__paper:has(.account-panel)::after) { display: none; }
}
@media (max-width: 820px) {
  :global(.studio-dialog.account-dialog) {
    width: min(560px, calc(100vw - 24px));
    max-height: calc(100dvh - 24px);
    border-radius: 24px;
    overflow: auto;
  }
  :global(.studio-dialog.account-dialog header) { top: 14px; right: 14px; }
  :global(.studio-dialog.account-dialog .dialog-close) { width: 36px; height: 36px; background: #fffcf5e6; }
  :global(.studio-dialog.account-dialog .studio-dialog__paper:has(.account-panel)::after) { display: none; }
  .account-content { padding: 64px 24px 28px; }
  .account-content--form { display: block; min-height: 0; padding: 0; font-size: 15px; }
  .account-content--form::after { border-radius: 24px; }
  .account-intro { min-height: 212px; padding: 22px 26px; border-radius: 24px 24px 0 0; }
  .account-garden { content: url('/reference-account/garden-mobile.png'); object-position: center top; }
  .account-content--form:not(.account-content--register) .account-intro > :not(.account-garden) { opacity: 1; }
  .account-brand { height: 28px; font-size: 14px; line-height: 22px; }
  .account-intro h3, .account-content--register .account-intro h3 { width: max-content; max-width: 100%; margin: 22px 0 10px; font-size: 29px; line-height: 1.35; }
  .account-intro > p:not(.account-brand) { max-width: 75%; font-size: 13px; line-height: 1.6; }
  .account-panel { padding: 28px 24px 34px; border-radius: 0 0 24px 24px; }
  .account-heading > p { font-size: 30px; line-height: 1.3; }
  .account-heading > span { margin-top: 4px; font-size: 16px; line-height: 25px; }
  .account-tabs { height: 48px; margin: 24px 0 18px; border-radius: 14px; }
  .account-tabs button { font-size: 16px; border-radius: 14px; }
  .account-note { min-height: 52px; padding: 10px 12px; border-left-width: 3px; font-size: 12px; white-space: normal; }
  .account-form { margin-top: 22px; }
  .account-form label { min-height: 22px; margin-top: 20px; font-size: 14px; line-height: 22px; }
  .account-form label small { font-size: 11px; }
  .account-input-wrap { margin-top: 9px; }
  .account-input-wrap > img { left: 17px; width: 20px; height: 24px; }
  .account-form input { height: 50px; padding: 10px 12px 10px 48px; border-radius: 12px; font-size: 16px; }
  .account-submit { height: 52px; margin-top: 24px; gap: 12px; border-radius: 12px; font-size: 18px; background-size: auto 100%; background-position: right bottom; }
  .account-submit svg { width: 20px; height: 20px; }
  .account-footnote { margin-top: 12px !important; font-size: 12px; }
  .account-error { position: relative; right: auto; bottom: auto; width: auto; margin: 0 24px 22px !important; }
}
@media (prefers-reduced-motion: reduce) {
  .account-form input, .account-submit { transition: none; }
}
</style>
