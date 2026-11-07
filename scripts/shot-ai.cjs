const { chromium } = require('C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  const page = await (await browser.newContext({ viewport: { width: 1672, height: 941 } })).newPage();

  await page.goto('http://127.0.0.1:5200/', { waitUntil: 'networkidle' });
  await page.locator('#message-input').fill('今天有点累，想和你说说话');
  await page.locator('.home-composer button[type=submit]').click();
  await page.waitForFunction(() => document.querySelectorAll('.conversation-bubble--assistant').length > 0, { timeout: 40000 });
  await page.screenshot({ path: 'qa/ai-chat.png' });

  await page.getByRole('navigation').getByRole('button', { name: '叙事疗愈', exact: true }).click();
  await page.locator('.video-surface').waitFor();
  await page.screenshot({ path: 'qa/ai-narrative.png' });

  await page.mouse.move(20, 400);
  await page.waitForTimeout(400);
  await page.getByRole('navigation').getByRole('button', { name: '角色管理', exact: true }).click();
  await page.locator('.role-regen').waitFor();
  await page.screenshot({ path: 'qa/ai-role.png' });

  await browser.close();
  console.log('截图完成: ai-chat.png / ai-narrative.png / ai-role.png');
})().catch(e => { console.error(e); process.exit(1); });
