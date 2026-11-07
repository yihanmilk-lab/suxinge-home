const { chromium } = require('C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({ headless:true, executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  const context = await browser.newContext({ viewport:{width:1672,height:941}, deviceScaleFactor:1 });
  const page = await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:5173/');
  for (const [nav,file] of [['角色管理','roles'],['素心创作','create'],['创作记录','records'],['关于项目','about']]) {
    await page.getByRole('navigation',{name:'主导航'}).getByRole('button',{name:nav,exact:true}).click();
    await page.locator('.studio-page').waitFor();
    await page.evaluate(()=>Promise.all([...document.images].map(im=>im.decode().catch(()=>{}))));
    await page.screenshot({path:path.join(__dirname,`../qa/${file}-desktop.png`),fullPage:true});
    console.log(file, await page.locator('.studio-page').boundingBox());
  }
  // Select, create and edit a companion role; all visible cards remain real controls.
  await page.getByRole('navigation').getByRole('button',{name:'角色管理',exact:true}).click();
  await page.getByRole('button',{name:/小乖/}).click();
  if (!(await page.locator('.role-profile h2').innerText()).includes('小乖')) throw new Error('Role selection mismatch');
  await page.getByRole('button',{name:/创建新角色/}).click();
  const roleDialog = page.getByRole('dialog');
  await roleDialog.getByLabel('角色名字').fill('晨光鹿');
  await roleDialog.getByLabel('陪伴说明').fill('安静而坚定，陪你看见新的方向');
  await roleDialog.getByRole('button',{name:'保存角色',exact:true}).click();
  if (!(await page.locator('.role-profile h2').innerText()).includes('晨光鹿')) throw new Error('Role creation mismatch');
  await page.locator('.role-profile').getByRole('button',{name:'保存角色',exact:true}).click();
  await roleDialog.getByLabel('说话方式').fill('安静、清晰一点');
  await roleDialog.getByRole('button',{name:'保存角色',exact:true}).click();
  if (!(await page.locator('.role-settings').innerText()).includes('安静、清晰一点')) throw new Error('Role edit mismatch');
  await page.reload();
  await page.getByRole('navigation').getByRole('button',{name:'角色管理',exact:true}).click();
  await page.getByRole('button',{name:/晨光鹿/}).click();
  if (!(await page.locator('.role-settings').innerText()).includes('安静、清晰一点')) throw new Error('Role persistence mismatch');
  console.log('PASS role select / create / edit / reload');
  // Create a text work, inspect it, edit its draft, and verify durable local state.
  await page.getByRole('navigation').getByRole('button',{name:'首页',exact:true}).click();
  await page.locator('#message-input').waitFor();
  await page.getByRole('navigation').getByRole('button',{name:'素心创作',exact:true}).click();
  await page.getByRole('button',{name:'讲一个故事',exact:true}).click();
  await page.getByLabel('创作内容').fill('浏览器验证作品\n今天的阳光很温柔。');
  await page.getByRole('button',{name:'开始创作',exact:true}).click();
  await page.getByRole('button',{name:'查看浏览器验证作品',exact:true}).click();
  await page.getByRole('dialog').waitFor();
  await page.getByRole('dialog').getByRole('button',{name:'♡ 收藏',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'继续编辑',exact:true}).click();
  if ((await page.getByLabel('创作内容').inputValue()) !== '浏览器验证作品\n今天的阳光很温柔。') throw new Error('Draft restore mismatch');
  await page.getByLabel('创作内容').fill('浏览器验证作品\n继续编辑后的文字。');
  await page.getByRole('button',{name:'存为草稿',exact:true}).click();
  await page.reload();
  await page.getByRole('navigation').getByRole('button',{name:'创作记录',exact:true}).click();
  await page.getByRole('button',{name:'故事',exact:true}).click();
  if (await page.locator('.record-card').count() !== 2) throw new Error('Story filter mismatch');
  await page.getByRole('button',{name:'查看浏览器验证作品',exact:true}).click();
  const text = await page.getByRole('dialog').innerText();
  if (!text.includes('继续编辑后的文字。') || !text.includes('已收藏')) throw new Error('Persistence mismatch');
  await page.keyboard.press('Escape');
  if (await page.getByRole('dialog').count()) throw new Error('Escape did not close dialog');
  console.log('PASS create / edit / favorite / filter / reload / dialog Escape');
  // Test real local image import and export.
  await page.getByRole('button',{name:'新建创作',exact:false}).click();
  await page.getByRole('button',{name:'画一幅小画',exact:true}).click();
  await page.locator('input[type=file]').setInputFiles(path.join(__dirname,'../public/reference-studio/spring.webp'));
  await page.locator('.attachment-preview img').waitFor();
  await page.getByLabel('创作内容').fill('导入图片验证');
  await page.getByRole('button',{name:'开始创作',exact:true}).click();
  await page.getByRole('button',{name:'查看导入图片验证',exact:true}).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button',{name:'导出',exact:true}).click();
  const download=await pending;
  if (!download.suggestedFilename().endsWith('.webp')) throw new Error('Image export mismatch');
  await page.keyboard.press('Escape');
  console.log('PASS image import / local save / export');
  // Keep test records out of the visual baseline and check all requested widths.
  await page.evaluate(()=>localStorage.removeItem('suxinge.creations.v1'));
  await page.evaluate(()=>localStorage.removeItem('suxinge.companion-roles.v1'));
  await page.reload();
  for (const width of [1523,1200,1024,768,390]) {
    await page.setViewportSize({width,height:width===1523?1244:941});
    for(const [nav,file] of [['角色管理','roles'],['素心创作','create'],['创作记录','records'],['关于项目','about']]) {
      if(width<=768) await page.getByRole('button',{name:'打开导航',exact:true}).click();
      await page.getByRole('navigation').getByRole('button',{name:nav,exact:true}).click();
      await page.locator('.studio-page').waitFor();
      await page.screenshot({path:path.join(__dirname,`../qa/${file}-${width}.png`),fullPage:true});
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
      if (overflow) throw new Error(`Horizontal overflow ${file} at ${width}`);
    }
  }
  console.log('PASS responsive widths 1523,1200,1024,768,390');
  if(errors.length) throw new Error(errors.join('\n'));
  console.log('PASS no runtime errors');
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1)});
