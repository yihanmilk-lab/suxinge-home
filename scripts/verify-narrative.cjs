const { chromium } = require('C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

const BASE = process.env.QA_BASE || 'http://127.0.0.1:5200/';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  const context = await browser.newContext({ viewport: { width: 1672, height: 941 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
  page.on('console', message => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });

  const shot = async name => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: `qa/${name}.png` });
    console.log('shot', name);
  };
  const endVideo = async () => {
    await page.evaluate(() => {
      const video = document.querySelector('video.video-element');
      if (video) video.dispatchEvent(new Event('ended'));
    });
    await page.waitForTimeout(300);
  };

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('navigation', { name: '主导航' }).getByRole('button', { name: '叙事疗愈', exact: true }).click();
  await page.locator('.video-surface').waitFor();
  await page.waitForTimeout(900);
  await shot('narrative-01-node');

  await endVideo();
  await page.locator('.linear-actions').waitFor();
  if (!(await page.locator('.linear-actions').innerText()).includes('改写这一段')) throw new Error('linear overlay missing rewrite entry');
  await shot('narrative-02-linear');

  await page.locator('.story-caption__actions').getByRole('button', { name: '✎ 改写这一段' }).click();
  const rewriteModal = page.getByRole('dialog', { name: '改写这一段' });
  await rewriteModal.waitFor();
  await shot('narrative-03-rewrite');
  await page.keyboard.press('Escape');
  await rewriteModal.waitFor({ state: 'detached' });

  await page.locator('.linear-actions').getByRole('button', { name: /继续/ }).click();
  await page.locator('.choice-grid').waitFor();

  const choose = async label => {
    await page.locator('.choice-grid').getByRole('button', { name: new RegExp(label) }).click();
    await page.waitForTimeout(400);
  };
  await choose('先坐在门边喝茶');
  await endVideo();
  await page.locator('.linear-actions').getByRole('button', { name: /继续/ }).click();
  await page.locator('.choice-grid').waitFor();
  await choose('把话说给素心兔');
  await endVideo();
  await page.locator('.linear-actions').getByRole('button', { name: /继续/ }).click();
  await page.locator('.choice-grid').waitFor();
  await choose('跟着花香去小径');
  await endVideo();
  await page.locator('.linear-actions').getByRole('button', { name: /继续/ }).click();
  await page.locator('.choice-grid').waitFor();
  await choose('把未说完的话留在花笺');
  await endVideo();

  await page.locator('.ending-copy').waitFor();
  const endingText = await page.locator('.ending-copy').innerText();
  console.log('ending:', endingText.split('\n').slice(0, 2).join(' / '));
  await shot('narrative-04-ending');

  await page.locator('.story-caption__actions').getByRole('button', { name: /把这一晚带走/ }).click();
  const takeaway = page.getByRole('dialog', { name: /今晚的素心阁/ });
  await takeaway.waitFor();
  if (!(await takeaway.innerText()).includes('内在水位')) throw new Error('takeaway summary missing');
  await shot('narrative-05-takeaway');

  await takeaway.getByRole('button', { name: '存进创作记录' }).click();
  await page.waitForTimeout(300);
  const afterSave = await takeaway.innerText();
  if (!afterSave.includes('已存进创作记录')) throw new Error('takeaway save notice missing');
  if (!(await takeaway.getByRole('button', { name: '已存进创作记录' }).isDisabled())) throw new Error('saved button should be disabled');
  await shot('narrative-06-saved');

  await page.setViewportSize({ width: 390, height: 844 });
  await shot('narrative-07-mobile-takeaway');
  await page.getByRole('button', { name: '关闭' }).click();
  await page.waitForTimeout(300);
  await page.locator('.story-caption__actions').getByRole('button', { name: '✎ 改写这一段' }).click();
  await page.getByRole('dialog', { name: '改写这一段' }).waitFor();
  await shot('narrative-08-mobile-rewrite');
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 1672, height: 941 });
  await page.waitForTimeout(400);
  await page.locator('.story-caption__actions').getByRole('button', { name: /把这一晚带走/ }).click();
  const takeaway2 = page.getByRole('dialog', { name: /今晚的素心阁/ });
  await takeaway2.waitFor();
  await takeaway2.getByRole('button', { name: '去创作记录' }).click();
  await page.locator('.studio-page').waitFor();
  const records = await page.locator('.records-page').innerText();
  if (!records.includes('今晚的素心阁')) throw new Error('saved ending missing from records page');
  await shot('narrative-09-records');

  if (errors.length) {
    console.log('BROWSER ERRORS:');
    errors.forEach(item => console.log(' -', item));
  } else {
    console.log('no browser errors');
  }
  await browser.close();
  console.log('PASS narrative takeaway flow');
})().catch(error => {
  console.error('FAIL', error);
  process.exit(1);
});