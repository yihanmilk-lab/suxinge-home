<script setup lang="ts">
import { onBeforeUnmount, onDeactivated, ref } from 'vue';
const props = defineProps<{ modelValue: string; disabled?: boolean; maxLength?: number }>();
const emit = defineEmits<{ 'update:modelValue': [value: string]; 'listening': [value: boolean] }>();
type ResultEvent = Event & { resultIndex: number; results: ArrayLike<{ isFinal: boolean; [index: number]: { transcript: string } }> };
type ErrorEvent = Event & { error: string };
type Recognizer = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: ResultEvent) => void) | null; onerror: ((event: ErrorEvent) => void) | null; onend: (() => void) | null; start(): void; stop(): void; abort(): void };
type RecognizerConstructor = new () => Recognizer;
const scope = window as typeof window & { SpeechRecognition?: RecognizerConstructor; webkitSpeechRecognition?: RecognizerConstructor };
const Constructor = scope.SpeechRecognition || scope.webkitSpeechRecognition;
const listening = ref(false); const notice = ref(''); let recognition: Recognizer | null = null; let base = ''; let finalText = '';
function toggle() {
 if (listening.value) { recognition?.stop(); return; }
 if (!Constructor) { notice.value = '浏览器暂不支持语音输入，可以先打字告诉兔兔。'; return; }
 base = props.modelValue.trim(); finalText = ''; notice.value = '';
 const instance = new Constructor(); recognition = instance; instance.lang = 'zh-CN'; instance.continuous = false; instance.interimResults = true;
 const update = (extra: string) => emit('update:modelValue', [base, finalText + extra].filter(Boolean).join(' ').slice(0, props.maxLength || 2000));
 instance.onresult = event => { let interim = ''; for (let i = event.resultIndex; i < event.results.length; i++) { const result = event.results[i]; if (result.isFinal) finalText += result[0].transcript; else interim += result[0].transcript; } update(interim); };
 instance.onerror = event => { const errors: Record<string,string> = { 'not-allowed':'请在浏览器中允许使用麦克风。', 'service-not-allowed':'浏览器语音服务不可用，请先用文字。', 'network':'语音服务暂时没有连接，请重试或用文字。', 'no-speech':'兔兔没听清楚，再说一次好吗？', 'audio-capture':'没有找到麦克风。' }; notice.value = errors[event.error] || '暂时听不到，可以重试或用文字。'; };
 instance.onend = () => { if (recognition !== instance) return; recognition = null; listening.value = false; emit('listening', false); update(''); if (finalText) notice.value = '兔兔听到了，看看文字对不对。'; };
 try { instance.start(); listening.value = true; emit('listening', true); notice.value = '兔兔在听，说完再点一下结束。'; } catch { recognition = null; listening.value = false; notice.value = '麦克风暂时无法启动，请检查浏览器权限。'; }
}
function cleanup() { const current = recognition; recognition = null; current?.abort(); if (listening.value) { listening.value = false; emit('listening', false); } }
onDeactivated(cleanup); onBeforeUnmount(cleanup);
</script>
<template><div class="voice-control"><button type="button" :disabled="disabled" :aria-pressed="listening" @click="toggle">{{ listening ? '■ 说完啦' : '🎙 点这里说话' }}</button><span role="status">{{ notice || (Constructor ? '说完后可以修改文字' : '浏览器暂不支持语音，可输入文字') }}</span></div></template>
<style scoped>.voice-control{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:8px 0;color:#9a826d;font-size:12px}.voice-control button{min-height:42px;padding:8px 17px;border:1px solid #b7c995;border-radius:999px;background:#f1f5e6;color:#708c4b;font:inherit;font-size:14px;cursor:pointer}.voice-control button[aria-pressed=true]{background:#eab09a;border-color:#eab09a;color:#fff}.voice-control button:disabled{opacity:.5;cursor:default}</style>
