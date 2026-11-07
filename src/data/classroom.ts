export const classroomSteps = ['画一件事', '讲讲我的画', '确认我的故事', '试试不同办法', '换个位置看看', '一起演一演'];

export interface ClassroomStory {
  first: string; second: string; item: string; event: string;
  firstFeeling: string; secondFeeling: string; firstNeed: string; secondNeed: string;
}
export const initialClassroomStory = (): ClassroomStory => ({
  first: '小禾', second: '小雨', item: '彩笔',
  event: '美术课上，两个人都想先用桌上的同一盒彩笔。',
  firstFeeling: '有些着急', secondFeeling: '有点委屈',
  firstNeed: '想先给自己的画上色', secondNeed: '也想把自己的画画完',
});
export interface ClassroomAttempt {
  id: string; label: string; action: string; outcome: string; reason: string;
  source: 'preset' | 'child' | 'ai'; at: string;
}
export interface ClassroomEvent { at: string; type: string; detail: string }
export interface ClassroomRecord {
  schemaVersion: 1; sessionId: string; sessionCode: string; startedAt: string;
  completedAt: string | null; artwork: 'none' | 'demo' | 'upload';
  story: ClassroomStory; confirmedStory: string; storyConfirmed: boolean;
  attempts: ClassroomAttempt[];
  perspectives: { first: string; second: string; question: string };
  roleplay: { firstLine: string; secondLine: string; agreement: string; transfer: string };
  observations: Record<string, string>; teacherNotes: string; events: ClassroomEvent[];
}
export function describeClassroomStory(s: ClassroomStory) {
  return `${s.event}\n${s.first}说：“我现在${s.firstFeeling}，因为我${s.firstNeed}。”\n${s.second}说：“我现在${s.secondFeeling}，因为我${s.secondNeed}。”\n两个人都需要${s.item}。接下来，他们可以试试哪些办法？`;
}
export function classroomChoices(s: ClassroomStory) {
  return [
    { id: 'take', label: '我先拿来用', action: `${s.first}先把${s.item}拿到自己面前。`, outcome: `${s.first}开始使用${s.item}，${s.second}还没有机会说明自己的需要。${s.second}可能会抗议，也可能暂时不说话。你觉得接下来会怎样？` },
    { id: 'turns', label: '提议轮流使用', action: `${s.first}问：“我们轮流用${s.item}，可以吗？”`, outcome: `${s.second}有机会说出自己想用多久。两个人还需要商量先后、等待时间，以及谁来提醒。怎样的约定，两个人都能接受？` },
    { id: 'together', label: '先听听对方的想法', action: `${s.first}先问${s.second}：“你现在最需要什么？”`, outcome: `${s.second}说出自己的需要，${s.first}也补充自己的想法。他们可能分着用${s.item}，也可能找到另一种安排。如果意见仍然不同，还能怎样商量？` },
  ];
}
/** Quote every cell and neutralize spreadsheet formula prefixes in user-authored text. */
export function classroomCsvCell(value: unknown): string {
  let text = typeof value === 'string' ? value : JSON.stringify(value) ?? '';
  if (/^\s*[=+\-@]/u.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
export function classroomCsv(record: ClassroomRecord): string {
  const rows: unknown[][] = [['section', 'time', 'field', 'value']];
  rows.push(['session', record.startedAt, 'sessionId', record.sessionId], ['session', '', 'sessionCode', record.sessionCode], ['session', '', 'completedAt', record.completedAt], ['session', '', 'artwork', record.artwork]);
  Object.entries(record.story).forEach(([key, value]) => rows.push(['child_story', '', key, value]));
  rows.push(['child_story', '', 'confirmedStory', record.confirmedStory], ['child_story', '', 'storyConfirmed', record.storyConfirmed]);
  record.attempts.forEach((attempt, index) => Object.entries(attempt).forEach(([key, value]) => rows.push([`attempt_${index + 1}`, attempt.at, key, value])));
  Object.entries(record.perspectives).forEach(([key, value]) => rows.push(['perspective', '', key, value]));
  Object.entries(record.roleplay).forEach(([key, value]) => rows.push(['roleplay', '', key, value]));
  Object.entries(record.observations).forEach(([key, value]) => rows.push(['teacher_observation', '', key, value]));
  rows.push(['teacher_observation', '', 'notes', record.teacherNotes]);
  record.events.forEach(event => rows.push(['event', event.at, event.type, event.detail]));
  return '\uFEFF' + rows.map(row => row.map(classroomCsvCell).join(',')).join('\r\n');
}
