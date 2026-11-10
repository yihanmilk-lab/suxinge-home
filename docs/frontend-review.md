# 素心阁前端审查

审查最初对着 v1.0.1。v1.0.2（`c98c15e`）已经合进 main：`src/router/index.ts` 用 hash 模式接入了 `vue-router`。地址是 `#/`、`#/story`、`#/classroom`、`#/chat`、`#/roles`、`#/create`、`#/records`、`#/about`。旧书签 `#classroom` 会改写成 `#/classroom`。下面按合并后的代码改写；当时为了避开 v1.0.2 的冲突，本分支没有改 `App.vue`、`src/main.ts` 和背景图。

## 怎么核的

- 读了 `src/components`、`src/composables`、`src/api`、`src/styles` 和 `src/App.vue`。
- `npm run dev` 在 `http://127.0.0.1:5200` 打开页面。后端和数据库没有启动，所以账号、对话、看画、编故事走的是失败和降级路径。登录成功、真实生成故事和视频，这次没有跑到。
- 视口：1440×900（桌面）、1280×800（教室投影仪）、1024×768、390×844（手机）。
- `npm run build`（`vue-tsc` + Vite）通过。产物体积见文末。

截图在 [`frontend-review/screenshots/`](frontend-review/screenshots/)。

## 结论

孩子能走通的主路径是：首页说话、上传画、进入故事步骤、在故事里打开创作和记录。课堂页、关于页、创作页在桌面和手机上能打开，空状态和非法文件也有提示。

v1.0.2 已经修好两件：刷新或打开 `#/classroom` 不会再被身份初始化打回首页；换账号时 `div.page-host` 上的 `:key` 会拆掉 `KeepAlive`，故事页和课堂页不再留下上一个身份的画。后端联调确认过这两点。

还挡使用的是：断网时首页会把本地假回复说成素心兔的话；故事开场的主按钮在常见高度的窗口外面；路由虽已接上，页面仍是静态 import，开始聊天的图层和另外三张背景仍会进首包；手机首页菜单仍写死 `bottom: 190px`。

样式已经有 `src/styles/tokens.scss`，但首页、故事、课堂各自写了一套色值。工程上没有测试、没有 Stylelint、提交也没有约定。ESLint 和 Prettier 的配置是本轮补上的，存量代码还没有格式化。

## 同事线索的核实

| 线索 | 结论 |
| --- | --- |
| `HomePage.vue` 接近 1300 行 | 属实，1292 行。 |
| 其中 24 处 `!important` | 属实，都在 1130–1265 行。这 24 处作用在 `.conversation-toolbar`、`.conversation-transcript`、`.chat-status`、`.home-actions`、`.home-composer` 上，当前模板没有这些 class，属于上一版绝对定位首页留下的样式。现在生效的是文件后部的 `.immersive-home`。 |
| `App.vue` 有 4 段样式互相覆盖 | 仍然如此。`<style scoped>` 现在在 169、175、180、185 行。第一段给 `.home-shell:before` 画了白底侧栏，第四段又把它 `display: none`；第一段在 768px 以下显示 `.mobile-header`，第四段在首页把它关掉，改成单独的 `.home-menu`。 |
| `StoryJourney.vue` 有一行超过 4000 字符 | 属实。第 175 行 4165 字符。同文件第 173 行 2023 字符，第 47 行把整段读图压缩写在一行里（1529 字符）。 |
| 手机菜单 `bottom: 190px` | 仍然如此。`src/App.vue` 第 187 行：`bottom: max(190px, calc(166px + env(safe-area-inset-bottom)))`。v1.0.2 没有改这行。390×844 滚到底之后，按钮底边距「给你看我的画」顶边只有 15px，水平位置落在右侧按钮上方。 |

v1.0.1 里还有两处比线索更严重，v1.0.2 已经修好，后端联调确认过：

- 身份第一次确认不再把地址打回首页。`watch(identityRevision)` 只在之后真正换账号时 `router.replace({ name: "home" })`。`#/classroom` 可以刷新后停在课堂；旧书签 `#classroom` 会先改写成 `#/classroom`。
- `:key="identityRevision"` 在 `div.page-host` 上，不再放在 `<template>`。换账号会拆掉包在里面的 `KeepAlive`，故事和课堂不会留下上一个身份的画。

## 页面与功能

壳层在 `src/App.vue`，当前页来自路由名。侧栏仍然只有四项：首页、叙事疗愈、共创工作坊、关于项目。创作、记录、角色、开始聊天都有地址，但不在侧栏里。

| 页面 | 文件 | 实际做什么 | 流程是否完整 |
| --- | --- | --- | --- |
| 首页 | `src/components/HomePage.vue` | 和素心兔文字对话、语音输入、点兔子打招呼、上传画、进入故事、记录与隐私 | 对话、上传、进故事可用。网关失败时会插入假回复。角色选择函数 `changeRole` 没有界面。`messageSubmit` 没有人接。 |
| 叙事疗愈 | `src/components/StoryJourney.vue` | 开场视频 → 上传 → 改描述 → 选动作 → 编故事 → 画面/视频 → 收尾保存 | 上传校验较完整。开场两个按钮都只是 `stage = 0`，「跳过视频」和「带着画走进故事」是同一件事。主按钮在 1440×900 的首屏外面。生成失败文案是「请确认网关已启动」。 |
| 故事里的对话 | `src/components/StoryTools.vue` | 围绕当前故事聊天，可把想法存进本机记录 | 能开、能关、失败有提示。Esc 只有焦点在弹层里才生效，打开时没有把焦点移进去。声明了 `roles`、`create` 事件，模板里没有触发。 |
| 课堂 | `src/components/ClassroomResearchPage.vue` | 六步共创：选画、讲画、确认故事、试办法、换位、演一演；教师观察可导出 | 侧栏和 `#/classroom` 都能进，旧书签 `#classroom` 会转到新地址。空状态、超 5MB、边长超 8000、AI 未同意、导出未勾选都有提示。1280 宽时右侧素心兔引导被 CSS 隐藏。 |
| 关于 | `src/components/AboutPage.vue` | 理念、成员、旅程，返回首页 | 展示完整，没有交互缺口。 |
| 创作 | `src/components/CreationPage.vue` | 信、小画、故事；插图、心情、灵感；AI 写信和生图 | 从故事「画一张新画」或记录页「新建创作」进入。图片限制 3MB，并检查返回地址是 `https://`。按钮文案「开始创作」实际是保存。 |
| 创作记录 | `src/components/CreationRecordsPage.vue` | 筛选、详情、收藏、导出 | 能用。第一次打开会看到 5 条种子作品，标题没有「示例」。第一张信的标题被左侧花挡住。 |
| 角色 | `src/components/RoleManagementPage.vue` | 建角色、编辑、AI 重塑、保存到服务端 | 地址是 `#/roles`。侧栏没有入口，`StoryTools` 也没有触发 `roles`。知道地址才能打开。 |
| 开始聊天 | `src/components/StartChatPage.vue` | 按设计稿热区选陪伴方式和话题 | 地址是 `#/chat`。侧栏和首页都没有按钮走过去。`src/router/index.ts` 仍静态 import 该页，图层会进首包。 |
| 账号 | `src/components/AccountDialog.vue` | 登录、注册、退出 | 服务不可用时有「重新连接」。成功表单这次没看到。用户名只允许英文、数字、下划线，和小学生昵称习惯不一致。 |
| 侧栏 / 壳 | `src/components/Sidebar.vue`、`src/App.vue` | 导航、账号入口、断线提示、首页圆形菜单 | 首页桌面导航默认收起，只剩右下角 42px 的「☰」。断线横幅不能关掉。 |

首页对话的加载、失败、空记录、语音不支持，都有文案。故事上传对类型、5MB、8000px 边长、压缩后仍过大，有分支。课堂同样拒绝坏图。这些边界是做得好的部分。缺的是：首页上传不先校验，选了非图片也会先跳进故事再提示；1×1 像素的图可以通过；首页失败不用错误态，而用假回复。

![首页桌面](frontend-review/screenshots/home-desktop.jpg)

![首页菜单](frontend-review/screenshots/home-menu.jpg)

![手机首页，菜单贴着主按钮](frontend-review/screenshots/home-mobile.jpg)

![网关失败时的假回复](frontend-review/screenshots/home-chat-fallback.jpg)

![故事开场，主按钮在画面下方](frontend-review/screenshots/story-intro.jpg)

![非法文件的提示](frontend-review/screenshots/story-invalid-file.jpg)

![故事里的三个选择](frontend-review/screenshots/story-choices.jpg)

![故事内对话](frontend-review/screenshots/story-tools.jpg)

![创作](frontend-review/screenshots/creation.jpg)

![创作记录，种子作品和被挡住的标题](frontend-review/screenshots/records.jpg)

![课堂桌面](frontend-review/screenshots/classroom-desktop.jpg)

![课堂 1280 宽](frontend-review/screenshots/classroom-projector.jpg)

![课堂手机](frontend-review/screenshots/classroom-mobile.jpg)

![关于](frontend-review/screenshots/about.jpg)

![账号服务不可用](frontend-review/screenshots/account-unavailable.jpg)

## 样式与视觉

`src/styles/tokens.scss` 有三套接近的颜色：`--color-*`、`--home-*`、`--studio-*`。绿色就有 `#9eb968`、`#9bb968`、`#93aa60`、`#91aa61` 几种。圆角同时有 30px、24px、22px、20px、18px、999px。字号大量写死，也有 `clamp`。间距没有 4 或 8 的刻度。

首页第二、第三段样式是现在的沉浸式布局，可读性在桌面尚可。辅助字色 `#a18a70` 放在 `#fffaf0` 上，大约 3:1，11px 的说明文字不够。页脚 `#fffdf1` 直接压在照片上，靠文字阴影撑着。手机上「给你看我的画」的副文案只有 10px。

故事页和课堂页是另一套浅色纸张。课堂按钮有 44px 最小高度，故事页和首页麦克风是 40px，首页菜单是 42×42。教室里用手指或触控笔会偏小。

动效有兔子呼吸、气泡出现、星星闪。`global.scss` 的 `prefers-reduced-motion` 只关掉了旧 class `.rabbit-illustration`，没有关掉现在的 `.immersive-rabbit`。

响应式断点主要是 768、1200，课堂另有 1000 和 1350，创作工作室有 769–1200。手机课堂把六步收成两行，内容还能读。1280 宽时 `.rabbit-guide { display: none }`，投影仪上看不到右侧那只引导兔子。首页在手机上是 `min-height: max(100dvh, 760px)`，顶上再加一条断线横幅，输入框会掉到第一屏下面。

对小学生：主标题是宋体大字，句子短，这点合适。不合适的是侧栏和故事标题「叙事疗愈」、页眉「NARRATIVE HEALING」、失败时的「网关」、注册用户名的正则说明。故事第二步直接摆出「画作被笑话」「游戏时被排除」「东西被争抢」，美术课上会偏重，更适合老师带着用。

## 工程规范

目录是按类型分的：`components`、`composables`、`api`、`router`、`styles`、`data`、`types`。页面和弹层都在 `components` 一层，没有按页面分子目录。路由表在 `src/router/index.ts`。`HomePage.vue`、`StoryJourney.vue`、`AccountDialog.vue`、`ClassroomResearchPage.vue` 已经大到不适合继续往里加功能。

组件复用有限。`StudioHeading`、`StudioDialog`、`VoiceInput` 是好的。语音识别在 `VoiceInput.vue` 和 `HomePage.vue` 各写了一份。读图压缩只在故事页里，课堂和创作各有一套限制。

Composition API 用得一致，都是 `<script setup>`。状态是 composable 里的模块级 `ref`，没有 Pinia。身份切换会 `reset*Identity()`，`div.page-host` 的 key 会拆掉 `KeepAlive`。本机 `localStorage` 里的作品仍按身份分 key，共用电脑上 cookie 还在时，下一位仍看得到上一位的作品。

TypeScript 开了 `strict`。`npm run lint` 目前就是 `vue-tsc --noEmit`，构建能过。接口有类型。`regenerateRole` 的 `role` 仍是 `unknown`。`src/vite-env.d.ts` 只有 Vite 引用，没有 `VITE_API_BASE` 的类型声明。

命名混用单引号和双引号，分号也不统一。故事、工具、侧栏把逻辑压成超长行，审查和冲突解决都会很痛。

请求有两层：`src/api/ai.ts` 的 `post`，和 `src/api/persistence.ts` 的 `persistenceRequest`，外面套了 `withIdentityRequest`。身份切换会 abort 旧请求，这是对的。缺一个统一的错误对象：网络断开、非 JSON、503 各自拼字符串。首页 `sendChat` 的 `catch` 不读错误，直接改走 `createMockReply`。

环境变量：前端只用 `VITE_API_BASE`、`VITE_MEDIA_BASE`（`src/api/base.ts`）。开发代理用 `SUXINGE_API_TARGET`（`vite.config.ts`）。`.env.example` 里的 `DEEPSEEK_API_KEY` 是给网关进程的，注释写明前端拿不到 Key。这点是安全的。

没有 commitlint、husky、Stylelint。本轮加了 EditorConfig、Prettier、ESLint，见最后一节。

## 质量

可访问性：`index.html` 有 `lang="zh-CN"` 和 viewport。焦点环在 `global.scss` 和课堂、故事按钮上有。账号弹层用原生 `<dialog>`，有焦点圈定。故事工具弹层是普通 `div`，没有初始焦点，背景按钮仍可用键盘点到。首页兔子用了 `role="button"` 但包在 `img` 上，`alt` 是空的，旁边又有 `aria-label`。侧栏当前项没有 `aria-current`。没有跳过导航的链接。对比度问题见上。

性能：v1.0.2 把审查时约 35 MB 的背景和开始聊天图层压成了 WebP。路由表仍是静态 `import`，所以这些图还是进同一个 JS 依赖图，首页就会请求用不到的三张背景和开始聊天图层。压缩后的源文件大约是：四张页面背景 1.1 MB，`StartChatPage` 引用的 10 张图层 1.2 MB，首页兔子透明图仍是 1.17 MB 的 PNG。`public/videos` 另有约 32 MB，故事开场才会请求「视频节点 1」（约 3.6 MB），没有打进 JS。`layers/03`–`06` 已压成小 WebP，其中 03、05、04、06 仍没有被页面 import。首页 `onMounted` 仍在做旧版 `updateSceneMetrics`，模板不用这个结果。具体产物体积见文末。

安全：模板没有 `v-html`。创作页要求生图地址以 `https://` 开头；故事页的 `pictures` 和视频地址没有这层判断，接口若返回 `javascript:` 或其他来源会直接进 `img`/`video`。上传在故事和课堂有类型和大小限制，首页入口没有。作品存在 `localStorage`，按身份分 key，超配额会提示。换账号后内存里的故事和课堂会被 `page-host` 清掉；只要 cookie 还在，本机作品记录仍会留给下一位。

国际化：产品是中文，不需要多语言框架。文案散在每个组件里，改「叙事疗愈」要搜很多文件。`data/mock.ts` 只集中了创作工具和关于页，没有集中界面句子。

测试：`npm test` 只跑 `server/*.test.js`。没有 Vitest、没有组件测试、没有 Playwright。`qa/` 里是账号弹层的对照稿，不是自动化。

## P0

每条都是现在就会让孩子、老师或课堂网络踩坑的问题。工作量用改动面表示：小是单处逻辑或一段样式，中是跨几个组件，大是要拆文件或改加载方式。

### P0-1 网关失败时，首页把假回复说成素心兔的话

- 位置：`src/components/HomePage.vue` 的 `submitMessage` `catch`（约 458–465 行），文案在 `src/data/mock.ts` 的 `createMockReply`。
- 问题：请求失败后仍往对话里塞一条助手气泡：「我在这里，已经听见你说：……」。下面只有一行小字「暂时没接上……本次消息未保存」。孩子分不清这是兔兔还是本地句子。截图 `home-chat-fallback.jpg`。
- 建议：失败时不要新增助手气泡。保留孩子刚发的话，在状态区写「兔兔这边暂时没连上，这句话还没送出去」，并给一个「再试一次」。`createMockReply` 只留在开发开关后面，或删掉。
- 工作量：小。v1.0.2 已经合并，现在就可以做。

### 已随 v1.0.2 修好：课堂地址和换账号残留

- 位置：`src/router/index.ts` 的 hash 路由和 `adoptLegacyClassroomHash`；`src/App.vue` 第 117–127 行的身份 watch，第 156 行 `div.page-host`。
- 现状：第一次确认身份不再把页面拉回首页。`#/classroom` 可以停在课堂，旧的 `#classroom` 会改写成 `#/classroom`。`:key` 在真实元素上，换账号会拆掉 `KeepAlive`。后端联调确认过这两点。不再列为待修的 P0。

### P0-3 故事开场的主按钮在首屏外面

- 位置：`src/components/StoryJourney.vue` 模板第 97 行，样式里 `.journey--intro`（176–188 行）。
- 问题：1440×900 下「带着画走进故事」的 `top` 是 918，视口高度 900，按钮完全看不见。画面上只有视频和「返回首页」。两个按钮的点击处理都是 `stage = 0`。
- 建议：开场在 900px 高的窗口里就要看到主按钮。视频用 `max-height` 让出按钮，或把按钮放到视频上方。两个按钮合成一个「开始」，视频用自带控件暂停即可。
- 工作量：小。只动故事页布局。v1.0.2 没改这里，现在就可以做。

### P0-4 首屏仍会带上用不到的背景和开始聊天图层

- 位置：`src/router/index.ts` 第 1–9 行静态 import 全部页面；`src/App.vue` 第 11–14 行 import 四张背景；`src/components/StartChatPage.vue` 第 5–14 行 import 10 张图层。
- 问题：v1.0.2 已经把原先约 35 MB 的 PNG 压进 300 KB 以内的 WebP，这一截体积问题解决了。路由却仍是静态 import，没有 `import()`。首页不显示叙事、开始聊天和默认背景，侧栏也到不了 `#/chat`，这些文件还是会跟首页一起请求。压缩后大约是四张背景 1.1 MB、被引用的 10 张图层 1.2 MB，再加上首页仍在用的 1.17 MB 兔子 PNG。
- 建议：路由改成动态 `import()`，让开始聊天的图层只在打开 `#/chat` 时加载。背景按当前路由再取。`layers/03`–`06` 若仍无引用，可以从仓库去掉。
- 工作量：中。路由文件已经独立，不必再等 v1.0.2。

### P0-5 手机首页菜单写死 `bottom: 190px`

- 位置：`src/App.vue` 第 187 行。首页输入区在 `HomePage.vue` 1281–1290 行。
- 问题：190px 是按旧版底栏高度估的，不跟着 `.scene-dock`。390×844 滚到底时，42px 的圆钮底边距主按钮只有 15px，横向上压在右侧按钮上面。第一屏还要先显示断线横幅，输入框在折线下面。按钮小于 44px。截图 `home-mobile.jpg`。
- 建议：菜单改到顶栏，或贴在 `.scene-dock` 上方用间距而不是魔法数。触控改成至少 44×44。断线横幅不要把输入框挤出第一屏。
- 工作量：小。v1.0.2 没有改这行，现在就可以做。

## P1

### 页面与流程

1. `#/roles` 和 `#/chat` 已经有地址，侧栏和首页仍然没有入口。`StoryTools` 的 `roles`、`create` 事件还是没有绑定。首页也选不了陪伴角色，`roleId` 永远先是素心兔，只有打开历史对话才会被改掉。建议：v1.1 定信息架构时决定这两页留下还是删除。留下就把「创作 / 记录 / 角色」放进导航。工作量：中。和 v1.1 首页入口一起做。
2. 创作记录用 `src/data/mock.ts` 的 `initialCreations` 当新用户的作品。「写给未来的自己」看起来像孩子写的。建议：空列表用「还没有作品」，示例放到关于页或明确标成「示例」且不进统计。工作量：小。v1.0.2 后立刻做。
3. 记录第一张卡片标题被花挡住，截图里变成「J给未来的自己」。样式在 `src/styles/studio.scss` 182–186 行，注释已经承认花会压住文字，只给摘要加了内边距。建议：花不要压标题，或标题躲开装饰。工作量：小。
4. 断线横幅（`App.vue` 149–152 行）不能关闭，首页、故事、课堂都占顶部。身份未就绪时整页只显示「正在确认账号身份」，账号请求超时 15 秒（`useAccount.ts` 第 54 行）。建议：横幅可关闭；确认身份时先画出壳和本地内容。工作量：小。
5. 故事生成失败写「请确认网关已启动」（`src/api/ai.ts` 第 77 行）。课堂失败写的是「AI暂时没有连上」，那种说法更合适。建议：前端错误句统一成孩子能读的短句，技术细节进控制台。工作量：小。
6. 故事工具弹层（`StoryTools.vue`）不是对话框焦点陷阱。实测 Esc 在焦点还在页面上时关不掉。建议：改用已有的 `StudioDialog`，打开时聚焦、Esc 关闭、焦点还给触发按钮。工作量：小。

### 样式

7. 删掉 `HomePage.vue` 第一段样式里已经不用的布局（约 589–765 行和 911–1268 行）以及 `zoneStyle`、`changeRole`、`updateSceneMetrics`。24 个 `!important` 会一起消失。建议：确认模板只保留 `.immersive-home` 之后再删，删前用首页桌面和手机各看一次。工作量：中。背景路径已经换完，现在可以删。
8. 把 `StoryJourney.vue`、`StoryTools.vue`、`classroom.css`、`Sidebar.vue` 的单行样式拆开。`classroom.css` 第 1 行约 9451 字符。用本轮的 Prettier 配一次格式化即可。工作量：中，主要是 diff 噪音。
9. 颜色、字号、圆角收到 `tokens.scss`。课堂不要再写一套 `#697f49` / `#564a34`。首页、故事、工作室的主按钮统一最小高度 44px、正文至少 16px。工作量：大。放进 v1.1，和首页入口、课堂视觉一起做。
10. `index.html` 没有加载 `tokens.scss` 里写的 Noto Serif SC / Noto Sans SC。现在靠系统黑体，和设计稿的宋体不是一套。建议：子集化后自托管，`font-display: swap`。不要把完整思源字体塞进仓库。工作量：中。
11. `.immersive-rabbit` 的呼吸和挥手动效纳入 `prefers-reduced-motion`。工作量：小。
12. 课堂在 `max-width: 1350px` 隐藏 `.rabbit-guide`（`classroom.css` 第 2 行）。1280 的投影仪正落在这个区间。建议：投影仪宽度保留引导，只在真的放不下时改到步骤下方，而不是直接 `display: none`。工作量：小。适合 v1.1 课堂模式。

### 工程与质量

13. 故事页生图、生视频没有像 `CreationPage.vue` 那样检查 `https://` 开头。建议：抽一个 `isRemoteImageUrl`，故事、创作、视频共用。工作量：小。
14. 首页选文件不校验就 `emit('drawing')`（`HomePage.vue` `chooseDrawing`）。非图片也会进入故事。建议：和故事页共用「JPG/PNG/WebP、5MB」判断，不通过就停在首页说明原因。工作量：小。
15. 文案集中到一个模块，至少先收导航名、失败句、故事步骤。把「叙事疗愈」「NARRATIVE HEALING」改成孩子能懂的「一起讲故事」。冲突类话题不要作为默认主选项。工作量：中。文案口径跟 v1.1 课堂一起定。
16. 账号用户名 `^[A-Za-z0-9_]{3,32}$`（`AccountDialog.vue` 第 26 行）。服务端会 `toLowerCase`，大小写说明是对的，但小学生写不了中文昵称。建议：v1.1 若学生要账号，改为展示名可中文、登录名另给规则，或由老师发账号。工作量：中，要改接口校验。
17. 补前端测试：故事上传的类型和大小、首页失败不再出现假回复、`#/classroom` 刷新后仍停在课堂、旧书签 `#classroom` 会改写。用 Vitest 测纯函数，用一两个 Playwright 用例锁主路径。工作量：中。假回复的测试可以在 P0-1 修复时一起加。
18. `npm run format:check` 现在会报 `src` 下约 30 个文件。v1.0.2 已经合并，可以格式化一次，再把 Stylelint 接到 `src/styles`。现在上 Stylelint 会因为单行 CSS 全红。工作量：中。
19. 打开 `no-unused-vars`。现在关掉是因为首页还有整段旧布局。死代码删除后再开。工作量：小，跟第 7 条一起。

## P2

- 故事步骤是 `<span>`，当前步没有 `aria-current`。收尾 `stage === 4` 不在步骤条里。
- 记录页「本月创作」的圆点用了 `nth-child(4n)` 上色，没发生创作也会有颜色（`studio.scss` 201 行）。24 个点也不是日历。
- 收藏按钮在卡片上只出现在信件或已收藏项，图画和故事要打开「···」。
- 创作页主按钮写「开始创作」，行为是保存。信件的「AI 帮我写」会整段覆盖孩子已经写的字，没有确认。
- 删除对话、清空记录、删除角色用 `window.confirm`，样式和课堂弹层不一致。
- 侧栏没有 `aria-current`。首页兔子是带按钮角色的图片，空 `alt` 和 `aria-label` 重复。
- 1×1 图片可以进入故事。视频另有 240px 和长宽比限制，静态流程没有。
- 创作允许 GIF，故事不允许。限制说明不在同一个地方。
- `public/videos` 文件名带空格和中文，能播，但不好缓存和引用。
- 账号错误态仍用桌面大对话框的宽度，服务不可用时中间很空。截图 `account-unavailable.jpg`。
- 没有「忘记密码」。注册页写了「暂不支持找回」，老师需要知道。
- 提交说明没有类型约定。可以在格式化落地后加 commitlint，不必现在上。

## 分阶段

### v1.0.2 已经做完

- 每个页面有 hash 地址；旧书签 `#classroom` 转到 `#/classroom`。
- 身份初始化不再打断当前地址。换账号会拆掉 `KeepAlive`。
- 背景和开始聊天图层已压成 WebP。

### 现在就可以做

不依赖课堂模式。

- P0-5：去掉 `bottom: 190px`，菜单和输入区分开。
- P0-4 剩下的部分：路由改成动态 import。
- 断线横幅可关闭，避免顶栏和首页按钮抢位置。
- P0-1 去掉假回复。
- P0-3 故事开场按钮进首屏。
- 失败文案改成孩子能读的句子。
- 故事工具弹层用 `StudioDialog`。
- 生图地址校验、首页上传校验与故事页对齐。
- 记录页去掉冒充作品的种子数据，修标题被花挡住。
- 删首页死样式和 24 处 `!important`。
- 用 Prettier 拆超长行，然后打开 `no-unused-vars`，再加 Stylelint。
- 补「失败不出现假回复」和上传校验的测试。
- 动效尊重 `prefers-reduced-motion`，主按钮至少 44px。

### 放进 v1.1 课堂模式

和「改首页入口」同一批，避免做两遍导航。

- 首页入口、侧栏里创作 / 记录 / 角色要不要出现。
- 开始聊天页留或删。
- 「叙事疗愈」和冲突类话题的课堂口径。
- 设计 token 收拢，课堂和首页用同一套颜色和字号。
- 1280 投影仪仍显示素心兔引导。
- 学生账号是否允许中文展示名。
- 共用电脑：换身份必须清空本机可见的画和故事；作品导出留给老师，不默认把上一位的记录留在浏览器里。

## 本轮提交的规范改动

只加了工具配置，没有格式化、没有改 `.vue`。

| 文件 | 作用 |
| --- | --- |
| `.editorconfig` | UTF-8、LF、2 空格 |
| `.prettierrc.json`、`.prettierignore` | 行宽 100、单引号、尾逗号。脚本和 Vue `<script>` 里单引号约 2373 处、双引号约 630 处，所以用 `singleQuote: true`。HTML 属性仍用双引号，Prettier 默认不改。`npm run format:check` 目前会列出约 30 个未格式化的 `src` 文件，这次没有批量格式化 |
| `eslint.config.js` | ESLint 10 + `eslint-plugin-vue` + `typescript-eslint`。`vue/no-template-key` 和 `preserve-caught-error` 已打开。配置文件本身用单引号 |
| `package.json` | 新增 `lint:eslint`、`format:check`。原来的 `lint` 仍是 `vue-tsc --noEmit` |

rebase 到 `c98c15e` 之后，`npm run lint:eslint` 已通过，`vue/no-template-key` 不再报错。

`preserve-caught-error` 的 4 处已经补上 `cause`：`useAccount.ts` 第 73 行、第 170 行，`useCompanionRoles.ts` 第 132 行、第 133 行。`tsconfig.json` 的 `target` 仍是 ES2020，只在 `lib` 里加了 `ES2022.Error`，用来识别 `Error` 的第二个参数。界面读到的仍是原来的 `message`。

仍关掉的规则：

- `no-unused-vars`：首页还有整段未使用的旧布局，打开就会全红。对应 P1-7、P1-19。
- `scripts/**` 未纳入检查，那些是 CommonJS 脚本。

Stylelint、commitlint 没有加。样式还是单行，提交约定可以等格式化之后再上。

## 构建体积（rebase 到 `c98c15e` 后的 `npm run build`）

- `dist/assets/index-*.js` 250 kB（gzip 91 kB）
- `dist/assets/index-*.css` 107 kB（gzip 22 kB）
- 四张背景 WebP 合计约 1.14 MB，开始聊天 10 张图层合计约 1.24 MB，仍打进同一次构建
- 首页兔子透明图仍是 1.17 MB 的 PNG
- 构建前 `vue-tsc --noEmit` 通过
