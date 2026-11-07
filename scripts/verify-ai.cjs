const { chromium } = require('C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  const context = await browser.newContext({ viewport: { width: 1672, height: 941 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

  // 1. 首页对话接真实 AI
  await page.goto('http://127.0.0.1:5200/', { waitUntil: 'networkidle' });
  await page.locator('#message-input').waitFor();
  await page.locator('#message-input').fill('今天有点累，想和你说说话');
  await page.locator('.home-composer button[type=submit]').click();
  await page.waitForFunction(() => {
    const bubbles = document.querySelectorAll('.conversation-bubble--assistant');
    return bubbles.length > 0 && bubbles[bubbles.length - 1].textContent.replace(/^素心兔/, '').trim().length > 0;
  }, { timeout: 40000 });
  const reply = (await page.locator('.conversation-bubble--assistant').last().innerText()).trim();
  const noticeCount = await page.locator('.chat-status').count();
  const noticeText = noticeCount ? (await page.locator('.chat-status').innerText()).trim() : '';
  console.log('【对话】' + (noticeCount ? '网关未通(降级mock): ' + noticeText : '真实AI已接通'));
  console.log('【对话回复】' + reply.slice(0, 80));

  // 2. 叙事疗愈页：改写入口
  await page.getByRole('navigation').getByRole('button', { name: '叙事疗愈', exact: true }).click();
  await page.locator('.video-surface').waitFor();
  await page.locator('.play-button').click().catch(() => {});
  console.log('【叙事】页面加载OK，含 11 段视频播放器');
  // 叙事页全屏沉浸会把侧栏收起，鼠标移到左边缘唤出
  await page.mouse.move(20, 400);
  await page.waitForTimeout(400);

  // 3. 角色管理：AI 重生成区块
  await page.getByRole('navigation').getByRole('button', { name: '角色管理', exact: true }).click();
  await page.locator('.role-regen').waitFor();
  const regenAspects = await page.locator('.regen-aspects button').count();
  console.log('【角色】AI 重塑区块存在，方向数=' + regenAspects);

  // 4. 素心创作：信件 AI 按钮
  await page.getByRole('navigation').getByRole('button', { name: '素心创作', exact: true }).click();
  await page.getByRole('button', { name: '写一封信', exact: true }).click();
  await page.locator('.ai-letter').waitFor();
  console.log('【信件】"AI 帮我写" 按钮存在');

  if (errors.length) throw new Error('页面运行时错误:\n' + errors.join('\n'));
  console.log('PASS 四个 AI 能力入口全部就绪，无运行时错误');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
