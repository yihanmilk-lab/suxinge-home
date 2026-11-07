<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import StudioHeading from './StudioHeading.vue';
import StudioDialog from './StudioDialog.vue';
import CompanionRoleCard from './CompanionRoleCard.vue';
import { useCompanionRoles } from '@/composables/useCompanionRoles';
import type { CompanionRoleInput } from '@/types/role';
import { regenerateRole, type RegeneratedRole } from '@/api/ai';
import { useAccount } from '@/composables/useAccount';

const { roles, saveRole, removeRole, refreshRoles, serverNotice } = useCompanionRoles();
const { profile } = useAccount();
const saving = ref(false);
const selectedId = ref(roles.value[0]?.id || '');
const editorOpen = ref(false);
const createMode = ref(false);
const notice = ref('');
const selectedRole = computed(() => roles.value.find(role => role.id === selectedId.value) || roles.value[0]);
const form = reactive<CompanionRoleInput>({ name: '', description: '', traits: ['', '', ''], speakingStyle: '', responseStyle: '', salutation: '' });

function fillForm(create = false) {
  const role = create ? undefined : selectedRole.value;
  form.id = role?.id;
  form.name = role?.name || '';
  form.description = role?.description || '';
  form.traits = role ? [...role.traits] : ['温柔陪伴', '耐心倾听', '轻声回应'];
  form.speakingStyle = role?.speakingStyle || '温柔、慢一点';
  form.responseStyle = role?.responseStyle || '先理解，再建议';
  form.salutation = role?.salutation || '亲爱的';
}
function openEditor(create = false) { createMode.value = create; fillForm(create); editorOpen.value = true; notice.value = ''; }
async function submitRole() {
  if (saving.value) return;
  const name = form.name.trim();
  const description = form.description.trim();
  if (!name || !description) { notice.value = '请填写角色名字和陪伴说明。'; return; }
  if (!form.id) form.id = `role-${crypto.randomUUID()}`;
  saving.value = true;
  try {
    const role = await saveRole({
      ...form,
      name,
      description,
      traits: form.traits.map(value => value.trim()).filter(Boolean).slice(0, 3)
    });
    selectedId.value = role.id;
    editorOpen.value = false;
    notice.value = `${role.name}的角色档案已保存到服务端。`;
  } catch (error) {
    selectedId.value = form.id;
    notice.value = error instanceof Error ? error.message : '角色保存失败，请重试。';
  } finally { saving.value = false; }
}

async function deleteSelectedRole() {
  const role = selectedRole.value;
  if (!role?.custom || saving.value || !window.confirm(`删除「${role.name}」的角色档案？已有对话仍会保留。`)) return;
  saving.value = true;
  try {
    await removeRole(role.id);
    await refreshRoles();
    selectedId.value = roles.value[0]?.id || '';
    notice.value = '角色已删除。';
  } catch (error) { notice.value = error instanceof Error ? error.message : '删除失败，请重试。'; }
  finally { saving.value = false; }
}

const regenAspects = [
  { value: 'appearance', label: '外貌' },
  { value: 'personality', label: '性格' },
  { value: 'tone', label: '语气' }
] as const;
const regenAspect = ref<'appearance' | 'personality' | 'tone'>('personality');
const regenerating = ref(false);
const regenerated = ref<RegeneratedRole | null>(null);
const regenNotice = ref('');

async function runRegenerate() {
  if (regenerating.value || !selectedRole.value) return;
  regenerating.value = true;
  regenerated.value = null;
  regenNotice.value = '';
  try {
    const result = await regenerateRole({
      role: {
        name: selectedRole.value.name,
        description: selectedRole.value.description,
        traits: selectedRole.value.traits
      },
      aspect: regenAspect.value
    });
    if (!result.role) throw new Error('没有生成结果');
    regenerated.value = result.role;
  } catch (error) {
    regenNotice.value = error instanceof Error ? error.message : '角色生成失败，请稍后再试';
  } finally {
    regenerating.value = false;
  }
}

async function applyRegenerated() {
  if (!regenerated.value || !selectedRole.value || saving.value) return;
  const r = regenerated.value;
  const merged = {
    ...selectedRole.value,
    name: r.name || selectedRole.value.name,
    description: r.description || selectedRole.value.description,
    traits: r.traits && r.traits.length ? r.traits : selectedRole.value.traits,
    speakingStyle: r.speakingStyle || selectedRole.value.speakingStyle,
    responseStyle: r.responseStyle || selectedRole.value.responseStyle,
    salutation: r.salutation || selectedRole.value.salutation
  };
  saving.value = true;
  try {
    await saveRole(merged);
    regenerated.value = null;
    notice.value = `${merged.name}的新档案已保存到服务端。`;
  } catch (error) { notice.value = error instanceof Error ? error.message : '角色保存失败，请重试。'; }
  finally { saving.value = false; }
}
watch(roles, value => { if (!value.some(role => role.id === selectedId.value)) selectedId.value = value[0]?.id || ''; });
onMounted(refreshRoles);
</script>

<template>
  <section class="studio-page roles-page" aria-label="角色管理">
    <StudioHeading title="你的陪伴角色" subtitle="每一种温柔，都可以有自己的名字" />
    <p class="role-notice" role="status">{{ serverNotice || '已有本机角色不会自动上传。点击“保存到服务端”后，仅保存这份角色档案。' }}</p>
    <div class="roles-layout">
      <section class="role-garden" aria-labelledby="role-garden-title">
        <h2 id="role-garden-title">角色花园</h2>
        <div class="role-card-list">
          <CompanionRoleCard v-for="role in roles" :key="role.id" :role="role" :selected="selectedId === role.id" @select="selectedId = $event" />
          <button type="button" class="companion-card companion-card--new paper-surface" @click="openEditor(true)">
            <img src="/reference-studio/role-new.webp" alt="" draggable="false" />
            <strong>创建新角色</strong>
          </button>
        </div>
      </section>

      <aside v-if="selectedRole" class="role-profile paper-surface" aria-labelledby="profile-title">
        <h2 id="profile-title">{{ selectedRole.name }} · 角色档案</h2>
        <img class="role-profile-image" :src="selectedRole.id === 'suxin-rabbit' ? '/reference-studio/role-profile.webp' : selectedRole.image" :alt="selectedRole.name" />
        <div class="role-traits"><span v-for="trait in selectedRole.traits" :key="trait">{{ trait }}</span></div>
        <div class="role-settings">
          <button type="button" @click="openEditor()"><span class="role-setting-label">💬 说话方式</span><span class="role-setting-value">{{ selectedRole.speakingStyle }} <span aria-hidden="true">›</span></span></button>
          <button type="button" @click="openEditor()"><span class="role-setting-label">♡ 回应倾向</span><span class="role-setting-value">{{ selectedRole.responseStyle }} <span aria-hidden="true">›</span></span></button>
          <button type="button" @click="openEditor()"><span class="role-setting-label">♙ 专属称呼</span><span class="role-setting-value">{{ selectedRole.salutation }} <span aria-hidden="true">›</span></span></button>
        </div>
        <div class="role-regen">
          <h3>✦ 让素心兔重塑这个角色</h3>
          <div class="regen-aspects" role="group" aria-label="重塑方向">
            <button v-for="a in regenAspects" :key="a.value" type="button" :class="{ active: regenAspect === a.value }" @click="regenAspect = a.value">{{ a.label }}</button>
          </div>
          <button type="button" class="studio-secondary regen-run" :disabled="regenerating" @click="runRegenerate">{{ regenerating ? '素心兔正在塑造……' : 'AI 重塑' }}</button>
          <p v-if="regenNotice" class="role-notice">{{ regenNotice }}</p>
          <div v-if="regenerated" class="regen-result">
            <p class="regen-name">{{ regenerated.name }}<small>{{ regenerated.description }}</small></p>
            <p class="regen-traits">{{ (regenerated.traits || []).join(' · ') }}</p>
            <p class="regen-meta">{{ regenerated.speakingStyle }} · {{ regenerated.responseStyle }} · 称呼「{{ regenerated.salutation }}」</p>
            <button type="button" class="studio-primary regen-apply" :disabled="saving" @click="applyRegenerated">采用并保存到服务端</button>
          </div>
        </div>
        <button type="button" class="role-save studio-primary" :disabled="saving" @click="openEditor()">编辑并保存角色</button>
        <button v-if="selectedRole.custom" type="button" class="studio-secondary" :disabled="saving" @click="deleteSelectedRole">删除角色</button>
        <p class="role-notice">{{ selectedRole.savedRemotely ? profile?.authenticated ? '已保存到账号 · 登录后可跨设备访问' : '已保存到访客身份 · 注册可保留' : '仅在本机，尚未上传' }}</p>
        <p class="role-notice" role="status">{{ notice }}</p>
      </aside>
    </div>

    <StudioDialog :open="editorOpen" :title="createMode ? '创建新的陪伴角色' : '编辑角色档案'" @close="editorOpen = false">
      <form id="role-editor-form" class="role-editor-form" @submit.prevent="submitRole">
        <p>保存会将本次角色档案上传到服务端，已有本机对话不会上传。</p>
        <label>角色名字<input v-model="form.name" maxlength="12" required /></label>
        <label>陪伴说明<textarea v-model="form.description" maxlength="52" rows="2" required /></label>
        <fieldset><legend>角色特质</legend><input v-for="(_, index) in form.traits" :key="index" v-model="form.traits[index]" maxlength="8" :aria-label="`角色特质 ${index + 1}`" /></fieldset>
        <label>说话方式<input v-model="form.speakingStyle" maxlength="18" /></label>
        <label>回应倾向<input v-model="form.responseStyle" maxlength="18" /></label>
        <label>专属称呼<input v-model="form.salutation" maxlength="10" /></label>
        <p role="alert">{{ notice }}</p>
      </form>
      <template #actions>
        <button type="button" class="studio-secondary" :disabled="saving" @click="editorOpen = false">取消</button>
        <button type="submit" form="role-editor-form" class="studio-primary" :disabled="saving">{{ saving ? '正在保存……' : '保存到服务端' }}</button>
      </template>
    </StudioDialog>
  </section>
</template>
