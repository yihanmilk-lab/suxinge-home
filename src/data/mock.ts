/**
 * 首页静态展示数据。
 * 对话消息不放在这里：对话内容必须由真实智能体响应后再注入。
 */
import type { CreationRecord } from '@/types/creation';
import type { CompanionRole } from '@/types/role';

/** Character-management seed data; editable copies are persisted locally. */
export const initialCompanionRoles: CompanionRole[] = [
  {
    id: 'suxin-rabbit',
    name: '素心兔',
    description: '温柔、耐心，愿意听你慢慢说',
    image: '/reference-studio/role-suxin.webp',
    traits: ['温柔陪伴', '耐心倾听', '轻声回应'],
    speakingStyle: '温柔、慢一点',
    responseStyle: '先理解，再建议',
    salutation: '亲爱的'
  },
  {
    id: 'xiaoguai',
    name: '小乖',
    description: '轻快、好奇，陪你找回一点勇气',
    image: '/reference-studio/role-xiaoguai.webp',
    traits: ['轻快鼓励', '好奇倾听', '灵感回应'],
    speakingStyle: '轻快、有活力',
    responseStyle: '先鼓励，再探索',
    salutation: '小伙伴'
  }
];

/** Editable seed records. Statistics are calculated from these records. */
export const initialCreations: CreationRecord[] = [
  { id: 'future-letter', kind: 'letter', title: '写给未来的自己', content: '亲爱的未来的我：\n希望那时的你，依然温柔，\n依然勇敢，依然热爱生活……', date: '2026-10-10', status: 'finished', favorite: true },
  { id: 'window-spring', kind: 'picture', title: '窗边的春天', content: '把窗边的阳光和春天，收藏在这一页。', image: '/reference-studio/spring.webp', date: '2026-10-10', status: 'finished', favorite: false },
  { id: 'rainy-station', kind: 'story', title: '雨夜车站', content: '雨落在站台上，灯光照亮了回家的方向。\n林澄停下脚步，让那些尚未说出口的话，慢慢变成一个新的故事。', image: '/reference-studio/station.webp', date: '2026-10-10', status: 'finished', favorite: false },
  { id: 'unfinished-mood', kind: 'letter', title: '未完成的心情', content: '', date: '2026-10-10', status: 'draft', favorite: false },
  { id: 'afternoon-cat', kind: 'picture', title: '午后的小憩', content: '在暖暖的阳光里，给自己一点休息的时间。', image: '/reference-studio/cat.webp', date: '2026-10-10', status: 'finished', favorite: false }
];

export const creationTools = [
  { kind: 'letter', label: '写一封信', image: 'tool-letter', placeholder: '有些话，想说给自己听……' },
  { kind: 'picture', label: '画一幅小画', image: 'tool-picture', placeholder: '描绘想留下的画面，也可以导入自己的图片……' },
  { kind: 'story', label: '讲一个故事', image: 'tool-story', placeholder: '故事可以从一个小小的念头开始……' }
] as const;
export const creationFilters = [{ value: 'all', label: '全部' }, { value: 'letter', label: '信件' }, { value: 'picture', label: '小画' }, { value: 'story', label: '故事' }] as const;
export const writingPrompts = ['今天，让我感到温暖的一件小事是……', '亲爱的未来的我：', '如果把今天写成故事，我想从这里开始……'];
export const writingEmotions = ['☺', '♡', '☀', '☁', '✿', '☾'];
export const aboutPrinciples = [
  { title: '先听见', text: '认真聆听你的故事，\n不急于给出答案。', image: 'ear' },
  { title: '再理解', text: '在文字的陪伴中，\n看见更完整的自己。', image: 'heart' },
  { title: '一起走远', text: '把每一次倾诉，都变成\n继续生活的温柔力量。', image: 'sprout' }
];
export const projectMembers = [{ name: '素心兔', image: 'member-rabbit' }, { name: '故事猫', image: 'member-cat' }, { name: '信笺鸟', image: 'member-bird' }];
export const journeySteps = [{ title: '一次倾诉', text: '一个念头' }, { title: '被听见', text: '被理解' }, { title: '慢慢成长', text: '慢慢疗愈' }, { title: '回到这里', text: '继续出发' }];
export const quickActions = [
  { label: "上传我的画", icon: "✎" },
  { label: "开始故事", icon: "☷" },
  { label: "和小兔聊聊", icon: "◯" }
] as const;

export type MockConversationMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
};

/** 本地对话展示用回复，后续接入 AI 时只替换这一层。 */
export function createMockReply(message: string, mode = 'suxin-rabbit') {
  if (mode === 'free-chat') {
    return `我听见你说：“${message}”。我们可以从你最想说的那一点开始。`;
  }

  return `我在这里，已经听见你说：“${message}”。不用急，我们慢慢来。`;
}

/** 叙事疗愈页面的本地静态选项。视频内容不写入 Mock，使用真实文件导入。 */
export const narrativeFeelings = [
  { value: "calm", label: "平静", icon: "⌁" },
  { value: "tired", label: "有一点累", icon: "☾" },
  { value: "understood", label: "想被理解", icon: "♡" },
  { value: "unclear", label: "说不清楚", icon: "☁" }
] as const;

export const narrativeInterventions = [
  { value: "guided", label: "预设分支", icon: "☷" },
  { value: "free", label: "自由改写", icon: "✎" }
] as const;

export const presetBranches = [
  { value: "chapter-1", label: "第一章 · 门前的灯", description: "让疲惫先在一盏灯下被接住。", choices: [
    { label: "停下来", description: "坐到灯下，什么也不解释。", ending: "灯下休息：疲惫终于不必由你独自抱着。" }, { label: "倾诉", description: "告诉素心兔：我今天真的很累。", ending: "被听见：没有建议，只有一句“我听见了”。" }, { label: "照顾自己", description: "先喝一口温热的白粥。", ending: "温度回来：从一小口开始，重新感觉到自己。" }, { label: "顺从本心", description: "小声说：我想有人陪着。", ending: "并肩而坐：素心兔回答，那我陪你。" }, { label: "交给灯火", description: "先把脚步交给素心阁。", ending: "被温柔接住：不必解释，也可以进门。" }
  ] },
  { value: "chapter-2", label: "第二章 · 茶烟里的天气", description: "允许情绪像天气一样来去。", choices: [
    { label: "承认疲惫", description: "选择映着雾气的白茶。", ending: "雾中小憩：暂时看不清，也不代表你走错了。" }, { label: "允许低落", description: "选择青梅茶，待在屋檐下。", ending: "阴天也有屋檐：难过时，可以先不用走远。" }, { label: "寻找微光", description: "选择桂花茶，留住一点甜。", ending: "一点甜：不必等问题消失，才允许快乐存在。" }, { label: "保留沉默", description: "三杯都不选，不急着命名。", ending: "无须命名：模糊的情绪也有被容纳的资格。" }, { label: "听雨", description: "让雨声替你说话。", ending: "安静的陪伴：雨声替你守住这一小块安静。" }
  ] },
  { value: "chapter-3", label: "第三章 · 没有寄出的纸笺", description: "给未表达的话留一处位置。", choices: [
    { label: "表达委屈", description: "写下：其实我也会难过。", ending: "委屈有了名字：被忽略的感受也值得被看见。" }, { label: "表达想念", description: "写给一个想念的人。", ending: "月光替你送达：想念不再只停留在心里。" }, { label: "自我安慰", description: "写给明天的自己。", ending: "给未来留一盏灯：明天不用一次做好所有事。" }, { label: "继续沉默", description: "只画一个不太圆的小圆。", ending: "沉默也是信：留下一个记号，已经很勇敢。" }, { label: "交给风", description: "把未说的话交给风。", ending: "轻轻放下：暂时不必继续独自承受。" }
  ] },
  { value: "chapter-4", label: "第四章 · 月下的空座位", description: "重新理解陪伴，也允许自己被陪伴。", choices: [
    { label: "靠近他人", description: "邀请一个可信任的人来坐。", ending: "把门开一条缝：孤独有了一条可以出去的路。" }, { label: "陪伴自己", description: "坐到空椅上，给自己倒茶。", ending: "成为自己的客人：你也值得被耐心对待。" }, { label: "纪念关系", description: "放上一件旧物。", ending: "记忆有了位置：不忘记，也不再被拖走。" }, { label: "承认孤独", description: "对素心兔说：我还是觉得孤单。", ending: "孤单被陪着：今晚，你不用独自面对它。" }, { label: "陪月亮", description: "与月亮一起坐一会儿。", ending: "夜色不再空旷：空座位不再像一道缺口。" }
  ] },
  { value: "chapter-5", label: "第五章 · 素心阁的清晨", description: "选择带回日常的一点温柔。", choices: [
    { label: "带走灯火", description: "每天为自己留十分钟。", ending: "自己的小灯：每天有十分钟只属于自己。" }, { label: "带走茶香", description: "学会在疲惫时暂停。", ending: "暂停并非逃离：先照顾身体，再决定继续与否。" }, { label: "带走纸笺", description: "允许情绪被表达。", ending: "声音渐渐回来：不再假装所有事情都没关系。" }, { label: "带走座位", description: "向某个人发出邀请。", ending: "一张新的桌子：陪伴是可以互相递出的温度。" }, { label: "带走记忆", description: "把素心阁记在心里。", ending: "回到日常：你的脚步不再那么孤单。" }
  ] }
] as const;

export const narrativeResponses = [
  { value: "release", label: "释怀", icon: "⌁" },
  { value: "reflect", label: "反思", icon: "☁" },
  { value: "conflict", label: "冲突", icon: "ϟ" },
  { value: "reconcile", label: "和解", icon: "♡" }
] as const;

/** 开始对话页的本地静态选项，后续可作为真实智能体会话的初始化参数。 */
export const conversationModes = [
  { value: "suxin-rabbit", label: "素心兔", description: "温柔、耐心，愿意听你慢慢说", icon: "rabbit" },
  { value: "free-chat", label: "自由对话", description: "不设角色，想到什么就说什么", icon: "notebook" }
] as const;

export const conversationPrompts = [
  { value: "listen", label: "想倾诉", icon: "♡" },
  { value: "organize", label: "想整理思绪", icon: "☁" },
  { value: "inspire", label: "想找点灵感", icon: "◉" }
] as const;
