const MODEL = 'qwen-audio-3.1-tts-flash';
const DEFAULT_VOICE = 'qwen-audio-3.1-tts-flash-vd-suxintu-9771594afbe642be99a53578b9f66e4a';

// Use the provider's audio stream rather than returning temporary signed URLs.
export async function synthesizeRabbitVoice(text: string): Promise<Buffer> {
  const key = process.env.DASHSCOPE_API_KEY;
  const base = process.env.QWEN_IMAGE_BASE_URL;
  if (!key || !base) throw new Error('Voice service is not configured');
  const endpoint = new URL('/api/v1/services/audio/tts/SpeechSynthesizer', base);
  if (endpoint.protocol !== 'https:' || !endpoint.hostname.endsWith('.maas.aliyuncs.com')) throw new Error('Invalid voice service endpoint');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'X-DashScope-SSE': 'enable' },
    body: JSON.stringify({ model: MODEL, input: { text, voice: process.env.SUXIN_RABBIT_VOICE_ID || DEFAULT_VOICE, format: 'mp3', sample_rate: 24000 } }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok || !response.body) throw new Error('Voice synthesis unavailable');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  let received = 0;
  let completed = false;
  const chunks: Buffer[] = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > 8_000_000) throw new Error('Voice response too large');
      pending += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      let boundary: number;
      while ((boundary = pending.indexOf('\n\n')) >= 0) {
        const event = pending.slice(0, boundary); pending = pending.slice(boundary + 2);
        const data = event.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
        if (!data) continue;
        const result = JSON.parse(data);
        if (result.code || event.includes('event:error')) throw new Error('Voice synthesis failed');
        if (result.output?.type === 'sentence-synthesis' && result.output.audio?.data) chunks.push(Buffer.from(result.output.audio.data, 'base64'));
        if (result.output?.finish_reason === 'stop') completed = true;
      }
    }
  } finally { reader.releaseLock(); }
  if (!completed || !chunks.length) throw new Error('Voice synthesis incomplete');
  return Buffer.concat(chunks);
}
