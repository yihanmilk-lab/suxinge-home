import { randomUUID } from 'node:crypto';

const tasks = new Map();
const TASK_TTL = 24 * 60 * 60 * 1000;
function settings(env) {
  const key = env.DASHSCOPE_API_KEY;
  const source = env.WAN_VIDEO_BASE_URL || env.QWEN_IMAGE_BASE_URL;
  if (!key || !source) throw new Error('视频服务未配置');
  const url = new URL(source);
  if (url.protocol !== 'https:' || url.username || url.password || !/(^|\.)maas\.aliyuncs\.com$/.test(url.hostname)) throw new Error('视频服务地址无效');
  return { key, base: url.origin };
}
export function validateVideoImage(image) {
  if (/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image) && image.length <= 220000) return true;
  try { const url=new URL(image); return url.protocol==='https:' && !url.username && !url.password && /(^|\.)(aliyuncs\.com|alibabacloud\.com)$/.test(url.hostname); }
  catch { return false; }
}
export async function startStoryVideo({image,prompt}, {env=process.env,fetchImpl=fetch}={}) {
  if(!validateVideoImage(image)) throw new Error('视频首帧格式不支持，请重新生成故事图片');
  const {key,base}=settings(env);
  for(const [id,task] of tasks) if(Date.now()-task.createdAt>TASK_TTL) tasks.delete(id);
  const response=await fetchImpl(`${base}/api/v1/services/aigc/video-generation/video-synthesis`,{method:'POST',headers:{Authorization:`Bearer ${key}`,'X-DashScope-Async':'enable','Content-Type':'application/json'},body:JSON.stringify({model:'wan3.0-video-prime',input:{prompt,media:[{type:'first_frame',url:image}]},parameters:{resolution:'480P',ratio:'adaptive',duration:2,audio:false}}),signal:AbortSignal.timeout(30000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok||typeof data.output?.task_id!=='string') throw new Error('视频任务提交失败，请检查模型权限和额度');
  const id=randomUUID();tasks.set(id,{remoteId:data.output.task_id,createdAt:Date.now()});
  return {taskId:id,status:'PENDING'};
}
export async function getStoryVideo(id, {env=process.env,fetchImpl=fetch}={}) {
  const task=tasks.get(id);if(!task || Date.now()-task.createdAt>TASK_TTL){tasks.delete(id);throw new Error('视频任务不存在或已过期');}
  const {key,base}=settings(env);
  const response=await fetchImpl(`${base}/api/v1/tasks/${encodeURIComponent(task.remoteId)}`,{headers:{Authorization:`Bearer ${key}`},signal:AbortSignal.timeout(30000)});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error('视频状态查询失败，请稍后重试');
  const status=data.output?.task_status;
  if(status==='SUCCEEDED') {
    const url=data.output?.video_url;
    if(typeof url!=='string'||!url.startsWith('https://'))throw new Error('视频服务未返回有效链接');
    return {status,videoUrl:url};
  }
  if(['FAILED','CANCELED','UNKNOWN'].includes(status)) return {status,error:'视频生成未完成，请更换画面或稍后重试。'};
  if(!['PENDING','RUNNING'].includes(status))throw new Error('视频服务状态异常，请稍后重试');
  return {status};
}
