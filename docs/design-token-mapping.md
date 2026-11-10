# 写死颜色与圆角对照

统计范围是 `src/` 下全部 Vue、SCSS、CSS。颜色距离用 CIEDE2000（D65）。

## 数量

- 全库颜色字面量 514 个（含十六进制、rgb/rgba、white/black/transparent）。
- 其中 `studio.scss`、`HomePage.vue`、`classroom.css` 三个文件里互不相同的颜色字面量 311 个。
- 归并决定：同色，直接替换 72；近似归并 220；不归色相（透明） 1；阴影透明度，染到 --sx-shadow 51；谨慎归并 134；插画不替换 18；距离过远，先不要替换 18。

## 归并依据

1. 先把每个字面量解成不透明 RGB（八位十六进制和 rgba 的透明度单独保留）。
2. 跟语义色板做 CIEDE2000，取距离最小的 token。
3. ΔE00 ≤ 1 视为同色；≤ 5 视为同一角色的取样漂移，可以在逐页替换时改成 token；≤ 10 先对一下截图；大于 10 只标明最近的 token，这一轮不要直接换。
4. 若全局最近色是遮罩、阴影或纯黑，但这是文字色，且某个文字 token 的 ΔE00 ≤ 8，就改记到那个文字 token。深棕墨色不是遮罩。
5. 只出现在阴影里、且带透明度的颜色，染到 `--sx-shadow`（暖棕），透明度留在原处。
6. `ClassroomResearchPage.vue` 里示范插画的 fill / stroke 是画面颜色，不是界面色。表里仍给出最近 token，但决定写「插画不替换」。
7. 旧变量按角色在对应色组里取最近色（例如首页墨色对文字，不对遮罩）。和语义色十六进制不完全相同的，CSS 里指向 `--sx-legacy-*`，计算值不变。下表的归并是给后续替换用的，不是这一轮的改色。
8. `classroom.css` 被压成很少几行，用途列只能看附近的单词，归并以色差为准。

## 旧变量对照

| 旧变量 | 现值 | 最近语义 token | ΔE00 | 这一轮 CSS |
| --- | --- | --- | ---: | --- |
| `--color-bg` | `#f6ead5` | `--sx-bg` 底色 | 0.00 | 别名指向该 token |
| `--color-surface` | `#fffaf0` | `--sx-surface` 表面 | 0.00 | 别名指向该 token |
| `--color-paper` | `#fffdf6` | `--sx-paper` 纸面 | 0.00 | 别名指向该 token |
| `--color-text-primary` | `#432719` | `--sx-text` 文字 / 主 | 0.00 | 别名指向该 token |
| `--color-text-secondary` | `#80624e` | `--sx-text-secondary` 文字 / 次 | 0.00 | 别名指向该 token |
| `--color-text-muted` | `#a58d78` | `--sx-text-muted` 文字 / 弱 | 0.00 | 别名指向该 token |
| `--color-green` | `#9eb968` | `--sx-green` 主色绿 | 0.00 | 别名指向该 token |
| `--color-green-deep` | `#78954d` | `--sx-green-deep` 主色绿 / 深 | 0.00 | 别名指向该 token |
| `--color-coral` | `#f58b68` | `--sx-coral` 强调珊瑚 | 0.00 | 别名指向该 token |
| `--color-border` | `#ead7bc` | `--sx-border` 边框 | 0.00 | 别名指向该 token |
| `--home-paper` | `#f8f0df` | `--sx-bg` 底色 | 2.27 | 别名指向 --sx-legacy，冻结原值 |
| `--home-ink` | `#3a2017` | `--sx-text` 文字 / 主 | 3.26 | 别名指向 --sx-legacy，冻结原值 |
| `--home-muted` | `#8a6756` | `--sx-text-secondary` 文字 / 次 | 3.63 | 别名指向 --sx-legacy，冻结原值 |
| `--home-green` | `#9bb968` | `--sx-green` 主色绿 | 0.69 | 别名指向 --sx-legacy，冻结原值 |
| `--home-green-strong` | `#78984a` | `--sx-green-deep` 主色绿 / 深 | 1.34 | 别名指向 --sx-legacy，冻结原值 |
| `--home-coral` | `#f18c69` | `--sx-coral` 强调珊瑚 | 0.82 | 别名指向 --sx-legacy，冻结原值 |
| `--home-border` | `#e2c8a4` | `--sx-border-strong` 边框 / 强 | 2.86 | 别名指向 --sx-legacy，冻结原值 |
| `--studio-paper` | `#fff9ec` | `--sx-surface` 表面 | 1.26 | 别名指向 --sx-legacy，冻结原值 |
| `--studio-ink` | `#442417` | `--sx-text` 文字 / 主 | 1.89 | 别名指向 --sx-legacy，冻结原值 |
| `--studio-muted` | `#96735e` | `--sx-text-secondary` 文字 / 次 | 7.28 | 别名指向 --sx-legacy，冻结原值 |
| `--studio-line` | `#edd6b7` | `--sx-border` 边框 | 1.64 | 别名指向 --sx-legacy，冻结原值 |
| `--studio-green` | `#93aa60` | `--sx-green` 主色绿 | 4.23 | 别名指向 --sx-legacy，冻结原值 |
| `--studio-orange` | `#f6936d` | `--sx-coral` 强调珊瑚 | 2.23 | 别名指向 --sx-legacy，冻结原值 |

## 不要按最近色硬换的几组

最近色偶尔会把偏灰的棕字指到遮罩或阴影上。替换时回到文字 token，不要涂成遮罩。`#3a2017` 是首页墨色 `--home-ink`，按角色归到 `--sx-text`（ΔE00 3.26，见上表）；全表里它只出现在变量声明，用途被标成 other，所以最近色仍显示遮罩。`#493e2d` 是课堂正文，离主墨色超过 8，替换课堂时改用 `--sx-text`，接受略偏暖。

| 原值 | 最近 token | ΔE00 | 次数 | 用途 |
| --- | --- | ---: | ---: | --- |
| `#000` | `--sx-black` | 0.00 | 3 | gradient、text |
| `#000000` | `--sx-black` | 0.00 | 1 | other |
| `#3c251b` | `--sx-scrim` | 0.00 | 1 | other |
| `#3a2017` | `--sx-scrim` | 2.10 | 1 | other |
| `#31271f` | `--sx-scrim` | 6.84 | 1 | border |
| `#493e2d` | `--sx-scrim` | 11.44 | 1 | text |
| `#4b4232` | `--sx-scrim` | 12.88 | 1 | background |
| `#70462a` | `--sx-shadow` | 0.00 | 1 | other |
| `#73513b` | `--sx-shadow` | 4.38 | 1 | border |
| `#744d3d` | `--sx-shadow` | 5.25 | 2 | border |
| `#74533f` | `--sx-shadow` | 5.33 | 1 | border |
| `#624735` | `--sx-shadow` | 5.54 | 1 | text |
| `#70533b` | `--sx-shadow` | 5.65 | 1 | border |
| `#5a3c22` | `--sx-shadow` | 5.75 | 1 | text |
| `#604637` | `--sx-shadow` | 6.49 | 1 | border |
| `#634a3b` | `--sx-shadow` | 6.69 | 3 | border、text |
| `#5c4837` | `--sx-shadow` | 8.15 | 1 | border |
| `#564a34` | `--sx-shadow` | 12.27 | 1 | border |

## 颜色对照表

| 原值 | 透明 | 次数 | 文件 | 用途 | 语义 token | ΔE00 | 决定 |
| --- | ---: | ---: | --- | --- | --- | ---: | --- |
| `#f6ead5` | 1 | 2 | App.vue、styles/tokens.scss | background、other | `--sx-bg` #f6ead5 | 0.00 | 同色，直接替换 |
| `#f1e6d0` | 1 | 1 | components/Sidebar.vue | border | `--sx-bg` #f6ead5 | 1.17 | 近似归并 |
| `#f5ecd8` | 1 | 1 | styles/studio.scss | border | `--sx-bg` #f6ead5 | 1.36 | 近似归并 |
| `#f5edd9` | 1 | 1 | styles/classroom.css | border | `--sx-bg` #f6ead5 | 1.85 | 近似归并 |
| `#fff1d9` | 1 | 1 | styles/studio.scss | shadow | `--sx-bg` #f6ead5 | 1.87 | 近似归并 |
| `#f8e9ce` | 1 | 1 | styles/studio.scss | background | `--sx-bg` #f6ead5 | 2.08 | 近似归并 |
| `#fff1d743` | 0.26 | 1 | styles/studio.scss | other | `--sx-bg` #f6ead5 | 2.23 | 近似归并 |
| `#f3ecda` | 1 | 1 | styles/classroom.css | background | `--sx-bg` #f6ead5 | 2.24 | 近似归并 |
| `#fff4dd` | 1 | 1 | styles/studio.scss | shadow | `--sx-bg` #f6ead5 | 2.26 | 近似归并 |
| `#f8f0df` | 1 | 1 | styles/tokens.scss | other | `--sx-bg` #f6ead5 | 2.27 | 近似归并 |
| `#eee1cf` | 1 | 1 | components/StoryTools.vue | border | `--sx-bg` #f6ead5 | 2.37 | 近似归并 |
| `#eadfcd` | 1 | 2 | components/StoryJourney.vue | border | `--sx-bg` #f6ead5 | 2.61 | 近似归并 |
| `#f0ead8` | 1 | 1 | components/HomePage.vue | border | `--sx-bg` #f6ead5 | 2.67 | 近似归并 |
| `#f3eddc` | 1 | 1 | App.vue | background | `--sx-bg` #f6ead5 | 2.75 | 近似归并 |
| `#f7f1dfbb` | 0.73 | 1 | components/AccountDialog.vue | background | `--sx-bg` #f6ead5 | 2.95 | 近似归并 |
| `#fff5db` | 1 | 1 | styles/studio.scss | background | `--sx-bg` #f6ead5 | 3.16 | 近似归并 |
| `#f9f3df` | 1 | 1 | styles/studio.scss | shadow | `--sx-bg` #f6ead5 | 3.20 | 近似归并 |
| `#e7dec8` | 1 | 1 | styles/classroom.css | border | `--sx-bg` #f6ead5 | 3.21 | 近似归并 |
| `rgba(255,247,225,0.97)` | 0.97 | 1 | components/HomePage.vue | gradient | `--sx-bg` #f6ead5 | 3.25 | 近似归并 |
| `#e8dccb` | 1 | 1 | styles/studio.scss | border | `--sx-bg` #f6ead5 | 3.40 | 近似归并 |
| `#e3dac3` | 1 | 1 | styles/classroom.css | border | `--sx-bg` #f6ead5 | 4.14 | 近似归并 |
| `rgba(249,232,197,0.96)` | 0.96 | 1 | components/HomePage.vue | gradient | `--sx-bg` #f6ead5 | 4.47 | 近似归并 |
| `#fff8dc` | 1 | 1 | components/HomePage.vue | shadow | `--sx-bg` #f6ead5 | 4.70 | 近似归并 |
| `transparent` | 0.00 | 17 | App.vue、components/AccountDialog.vue、components/HomePage.vue、components/Sidebar.vue、components/StartChatPage.vue、styles/classroom.css、styles/studio.scss | border、background | — 透明 | — | 不归色相（透明） |
| `#000` | 1 | 3 | components/HomePage.vue、styles/classroom.css | gradient、text | `--sx-black` #000000 | 0.00 | 同色，直接替换 |
| `#000000` | 1 | 1 | styles/tokens.scss | other | `--sx-black` #000000 | 0.00 | 同色，直接替换 |
| `#ead7bc` | 1 | 1 | styles/tokens.scss | border | `--sx-border` #ead7bc | 0.00 | 同色，直接替换 |
| `#eedbbf` | 1 | 1 | styles/classroom.css | background | `--sx-border` #ead7bc | 0.96 | 同色，直接替换 |
| `#e7d8bf` | 1 | 1 | components/StoryJourney.vue | border | `--sx-border` #ead7bc | 1.61 | 近似归并 |
| `#edd6b7` | 1 | 1 | styles/tokens.scss | other | `--sx-border` #ead7bc | 1.64 | 近似归并 |
| `#ead8b956` | 0.34 | 1 | styles/studio.scss | other | `--sx-border` #ead7bc | 1.66 | 近似归并 |
| `#e8d9be` | 1 | 1 | components/HomePage.vue | border | `--sx-border` #ead7bc | 1.82 | 近似归并 |
| `#ead3b470` | 0.44 | 1 | styles/studio.scss | border | `--sx-border` #ead7bc | 1.83 | 近似归并 |
| `#ead4bb` | 1 | 1 | styles/studio.scss | border | `--sx-border` #ead7bc | 1.87 | 近似归并 |
| `#e1d1b4` | 1 | 2 | components/HomePage.vue | border | `--sx-border` #ead7bc | 2.37 | 近似归并 |
| `#e0d1b6` | 1 | 1 | App.vue | border | `--sx-border` #ead7bc | 2.39 | 近似归并 |
| `#dfcfb4` | 1 | 1 | components/StoryTools.vue | border | `--sx-border` #ead7bc | 2.41 | 近似归并 |
| `#e4d7bf` | 1 | 1 | components/StoryJourney.vue | border | `--sx-border` #ead7bc | 2.46 | 近似归并 |
| `#e8d5b34d` | 0.30 | 1 | styles/studio.scss | shadow | `--sx-border` #ead7bc | 2.48 | 阴影透明度，染到 --sx-shadow |
| `#e5d8be` | 1 | 1 | components/HomePage.vue | border | `--sx-border` #ead7bc | 2.58 | 近似归并 |
| `#eadcc7` | 1 | 1 | components/HomePage.vue | border | `--sx-border` #ead7bc | 2.60 | 近似归并 |
| `#ded0b9` | 1 | 1 | components/StoryTools.vue | border | `--sx-border` #ead7bc | 2.74 | 近似归并 |
| `#decfb9` | 1 | 2 | components/StoryJourney.vue | border | `--sx-border` #ead7bc | 2.74 | 近似归并 |
| `#dfd1bd` | 1 | 1 | components/AccountDialog.vue | border | `--sx-border` #ead7bc | 3.01 | 近似归并 |
| `#ddcfba` | 1 | 1 | components/StoryTools.vue | border | `--sx-border` #ead7bc | 3.10 | 近似归并 |
| `#e2d5b8` | 1 | 1 | styles/studio.scss | border | `--sx-border` #ead7bc | 3.16 | 近似归并 |
| `#dccdb8` | 1 | 1 | App.vue | border | `--sx-border` #ead7bc | 3.25 | 近似归并 |
| `#e0d5bb` | 1 | 1 | styles/classroom.css | border | `--sx-border` #ead7bc | 3.60 | 近似归并 |
| `#ded1bf` | 1 | 1 | components/AccountDialog.vue | border | `--sx-border` #ead7bc | 3.66 | 近似归并 |
| `#d9cbb5` | 1 | 2 | components/StoryJourney.vue | border | `--sx-border` #ead7bc | 3.69 | 近似归并 |
| `#d8c9ad` | 1 | 1 | components/StoryJourney.vue | border | `--sx-border` #ead7bc | 4.04 | 近似归并 |
| `#ded4ba` | 1 | 1 | styles/classroom.css | border | `--sx-border` #ead7bc | 4.13 | 近似归并 |
| `rgba(226,205,166,0.16)` | 0.16 | 1 | components/HomePage.vue | gradient | `--sx-border` #ead7bc | 4.45 | 近似归并 |
| `#d8caaa` | 1 | 1 | App.vue | border | `--sx-border` #ead7bc | 4.77 | 近似归并 |
| `#dacdac` | 1 | 1 | styles/classroom.css | border | `--sx-border` #ead7bc | 4.82 | 近似归并 |
| `#ffe0bf` | 1 | 1 | styles/studio.scss | shadow | `--sx-border` #ead7bc | 4.84 | 近似归并 |
| `#d4c8ad` | 1 | 1 | styles/classroom.css | border | `--sx-border` #ead7bc | 5.03 | 谨慎归并 |
| `#e6d6ad` | 1 | 1 | components/ClassroomResearchPage.vue | border | `--sx-border` #ead7bc | 5.14 | 插画不替换 |
| `#d1c5aa` | 1 | 1 | styles/classroom.css | border | `--sx-border` #ead7bc | 5.62 | 谨慎归并 |
| `#dccfa9` | 1 | 1 | components/ClassroomResearchPage.vue | border | `--sx-border` #ead7bc | 5.68 | 插画不替换 |
| `#d9bd96` | 1 | 5 | styles/studio.scss、styles/tokens.scss | border | `--sx-border-strong` #d9bd96 | 0.00 | 同色，直接替换 |
| `rgba(210,180,141,0.82)` | 0.82 | 1 | components/HomePage.vue | border | `--sx-border-strong` #d9bd96 | 2.37 | 近似归并 |
| `#e2c8a4` | 1 | 1 | styles/tokens.scss | border | `--sx-border-strong` #d9bd96 | 2.86 | 近似归并 |
| `#e3bd8b55` | 0.33 | 1 | styles/studio.scss | gradient | `--sx-border-strong` #d9bd96 | 3.49 | 近似归并 |
| `#d4c3a3` | 1 | 1 | components/ClassroomResearchPage.vue | border | `--sx-border-strong` #d9bd96 | 4.18 | 插画不替换 |
| `#ecc695` | 1 | 1 | styles/studio.scss | shadow | `--sx-border-strong` #d9bd96 | 4.20 | 近似归并 |
| `#cfbf9a` | 1 | 1 | styles/classroom.css | border | `--sx-border-strong` #d9bd96 | 4.50 | 近似归并 |
| `#cfbf99` | 1 | 1 | styles/classroom.css | border | `--sx-border-strong` #d9bd96 | 4.57 | 近似归并 |
| `#efd0a5` | 1 | 2 | components/ClassroomResearchPage.vue | background | `--sx-border-strong` #d9bd96 | 4.86 | 插画不替换 |
| `#edc38e` | 1 | 1 | styles/studio.scss | gradient | `--sx-border-strong` #d9bd96 | 4.95 | 近似归并 |
| `rgba(199,172,126,0.11)` | 0.11 | 1 | components/HomePage.vue | gradient | `--sx-border-strong` #d9bd96 | 5.20 | 谨慎归并 |
| `#c6b58a` | 1 | 1 | styles/classroom.css | border | `--sx-border-strong` #d9bd96 | 5.43 | 谨慎归并 |
| `rgba(206,173,119,0.16)` | 0.16 | 1 | components/HomePage.vue | gradient | `--sx-border-strong` #d9bd96 | 5.68 | 谨慎归并 |
| `#f0c48c50` | 0.31 | 1 | styles/studio.scss | shadow | `--sx-border-strong` #d9bd96 | 5.71 | 阴影透明度，染到 --sx-shadow |
| `#f0c18f5e` | 0.37 | 1 | styles/studio.scss | shadow | `--sx-border-strong` #d9bd96 | 5.72 | 阴影透明度，染到 --sx-shadow |
| `#d6b59b` | 1 | 1 | components/AccountDialog.vue | border | `--sx-border-strong` #d9bd96 | 5.87 | 谨慎归并 |
| `#c9bd9c` | 1 | 1 | styles/classroom.css | border | `--sx-border-strong` #d9bd96 | 6.09 | 谨慎归并 |
| `#d8b8a2` | 1 | 1 | App.vue | border | `--sx-border-strong` #d9bd96 | 7.05 | 谨慎归并 |
| `#c0a76c` | 1 | 1 | styles/studio.scss | background | `--sx-border-strong` #d9bd96 | 8.55 | 谨慎归并 |
| `#f58b68` | 1 | 1 | styles/tokens.scss | other | `--sx-coral` #f58b68 | 0.00 | 同色，直接替换 |
| `#f18c69` | 1 | 1 | styles/tokens.scss | other | `--sx-coral` #f58b68 | 0.82 | 同色，直接替换 |
| `#ed8d69` | 1 | 1 | styles/studio.scss | text | `--sx-coral` #f58b68 | 1.78 | 近似归并 |
| `#e98966` | 1 | 1 | styles/studio.scss | shadow | `--sx-coral` #f58b68 | 2.21 | 近似归并 |
| `#f6936d` | 1 | 1 | styles/tokens.scss | other | `--sx-coral` #f58b68 | 2.23 | 近似归并 |
| `#e58c68` | 1 | 1 | components/HomePage.vue | background | `--sx-coral` #f58b68 | 3.23 | 近似归并 |
| `#f49e7f` | 1 | 1 | styles/studio.scss | background | `--sx-coral` #f58b68 | 4.87 | 近似归并 |
| `#f6a06f` | 1 | 1 | styles/studio.scss | border | `--sx-coral` #f58b68 | 7.31 | 谨慎归并 |
| `#e9a27f` | 1 | 1 | styles/studio.scss | shadow | `--sx-coral` #f58b68 | 7.33 | 谨慎归并 |
| `#d5987d` | 1 | 1 | components/ClassroomResearchPage.vue | border | `--sx-coral` #f58b68 | 8.05 | 插画不替换 |
| `#ee6f35` | 1 | 1 | components/HomePage.vue | text | `--sx-coral` #f58b68 | 8.47 | 谨慎归并 |
| `#ffb398` | 1 | 1 | styles/studio.scss | gradient | `--sx-coral` #f58b68 | 9.85 | 谨慎归并 |
| `#eab09a` | 1 | 2 | components/VoiceInput.vue | border | `--sx-coral` #f58b68 | 10.94 | 距离过远，先不要替换 |
| `#c56340` | 1 | 2 | styles/studio.scss、styles/tokens.scss | border、other | `--sx-coral-deep` #c56340 | 0.00 | 同色，直接替换 |
| `#b45a3a` | 1 | 1 | styles/tokens.scss | other | `--sx-coral-deep` #c56340 | 4.58 | 近似归并 |
| `#d57548` | 1 | 1 | styles/studio.scss | border | `--sx-coral-deep` #c56340 | 6.37 | 谨慎归并 |
| `#f7dfd5` | 1 | 2 | styles/studio.scss、styles/tokens.scss | background、other | `--sx-coral-soft` #f7dfd5 | 0.00 | 同色，直接替换 |
| `#ffe1c9` | 1 | 1 | styles/studio.scss | border | `--sx-coral-soft` #f7dfd5 | 5.51 | 谨慎归并 |
| `#efc8b7` | 1 | 1 | components/AccountDialog.vue | border | `--sx-coral-soft` #f7dfd5 | 6.74 | 谨慎归并 |
| `#eab5a2` | 1 | 1 | components/HomePage.vue | background | `--sx-coral-soft` #f7dfd5 | 11.99 | 距离过远，先不要替换 |
| `#eab5a255` | 0.33 | 1 | components/HomePage.vue | shadow | `--sx-coral-soft` #f7dfd5 | 11.99 | 阴影透明度，染到 --sx-shadow |
| `#a4503d` | 1 | 2 | styles/studio.scss、styles/tokens.scss | text、border | `--sx-danger` #a4503d | 0.00 | 同色，直接替换 |
| `#9a4934` | 1 | 1 | components/HomePage.vue | text | `--sx-danger` #a4503d | 3.04 | 近似归并 |
| `#934d35` | 1 | 1 | styles/classroom.css | text | `--sx-danger` #a4503d | 4.41 | 近似归并 |
| `#975637` | 1 | 1 | styles/studio.scss | text | `--sx-danger` #a4503d | 6.00 | 谨慎归并 |
| `#9a392a` | 1 | 1 | components/AccountDialog.vue | border | `--sx-danger` #a4503d | 6.26 | 谨慎归并 |
| `#fff5e9` | 1 | 2 | components/AccountDialog.vue、styles/tokens.scss | border、other | `--sx-danger-soft` #fff5e9 | 0.00 | 同色，直接替换 |
| `#f8ede0` | 1 | 1 | components/StoryTools.vue | background | `--sx-danger-soft` #fff5e9 | 1.71 | 近似归并 |
| `#f8f0e2` | 1 | 1 | styles/classroom.css | border | `--sx-danger-soft` #fff5e9 | 1.93 | 近似归并 |
| `#fff0e3` | 1 | 1 | styles/studio.scss | shadow | `--sx-danger-soft` #fff5e9 | 2.30 | 近似归并 |
| `#fff0e4` | 1 | 1 | components/StoryJourney.vue | border | `--sx-danger-soft` #fff5e9 | 2.44 | 近似归并 |
| `#fff0e6` | 1 | 1 | components/AccountDialog.vue | background | `--sx-danger-soft` #fff5e9 | 2.92 | 近似归并 |
| `#eee8dd` | 1 | 1 | components/AccountDialog.vue | border | `--sx-danger-soft` #fff5e9 | 3.40 | 近似归并 |
| `#9eb968` | 1 | 1 | styles/tokens.scss | other | `--sx-green` #9eb968 | 0.00 | 同色，直接替换 |
| `#9bb968` | 1 | 1 | styles/tokens.scss | other | `--sx-green` #9eb968 | 0.69 | 同色，直接替换 |
| `rgba(154,182,100,0.12)` | 0.12 | 1 | components/HomePage.vue | other | `--sx-green` #9eb968 | 0.94 | 同色，直接替换 |
| `#9db96f` | 1 | 1 | components/Sidebar.vue | border | `--sx-green` #9eb968 | 1.41 | 近似归并 |
| `#9bb168` | 1 | 1 | components/AccountDialog.vue | border | `--sx-green` #9eb968 | 2.45 | 近似归并 |
| `#9bb474` | 1 | 1 | components/StoryJourney.vue | border | `--sx-green` #9eb968 | 3.38 | 近似归并 |
| `#a9c66d` | 1 | 1 | components/HomePage.vue | shadow | `--sx-green` #9eb968 | 3.53 | 近似归并 |
| `#a8be7d` | 1 | 1 | styles/studio.scss | gradient | `--sx-green` #9eb968 | 3.57 | 近似归并 |
| `#a8b878` | 1 | 1 | styles/studio.scss | background | `--sx-green` #9eb968 | 3.67 | 近似归并 |
| `rgba(144,172,94,0.32)` | 0.32 | 1 | components/HomePage.vue | border | `--sx-green` #9eb968 | 3.81 | 近似归并 |
| `#94ad68` | 1 | 1 | components/HomePage.vue | border | `--sx-green` #9eb968 | 3.82 | 近似归并 |
| `#93aa60` | 1 | 1 | styles/tokens.scss | other | `--sx-green` #9eb968 | 4.23 | 近似归并 |
| `#91aa61` | 1 | 6 | components/Sidebar.vue、components/StoryJourney.vue | gradient、border、background、fill | `--sx-green` #9eb968 | 4.34 | 近似归并 |
| `#a3b77d` | 1 | 1 | components/HomePage.vue | border | `--sx-green` #9eb968 | 4.47 | 近似归并 |
| `#97ae72` | 1 | 1 | components/StoryJourney.vue | border | `--sx-green` #9eb968 | 4.76 | 近似归并 |
| `#8fa962` | 1 | 2 | components/StoryTools.vue | border | `--sx-green` #9eb968 | 4.78 | 近似归并 |
| `#a8bd85` | 1 | 1 | components/StoryTools.vue | border | `--sx-green` #9eb968 | 5.26 | 谨慎归并 |
| `#a3b782` | 1 | 1 | components/HomePage.vue | text | `--sx-green` #9eb968 | 5.58 | 谨慎归并 |
| `#94a76b26` | 0.15 | 1 | components/AccountDialog.vue | shadow | `--sx-green` #9eb968 | 5.99 | 阴影透明度，染到 --sx-shadow |
| `#91a76b` | 1 | 1 | components/HomePage.vue | text | `--sx-green` #9eb968 | 6.08 | 谨慎归并 |
| `#aabc88` | 1 | 1 | components/ClassroomResearchPage.vue | background | `--sx-green` #9eb968 | 6.12 | 插画不替换 |
| `#91a76c` | 1 | 1 | components/ClassroomResearchPage.vue | border | `--sx-green` #9eb968 | 6.21 | 插画不替换 |
| `#8da668` | 1 | 1 | components/StoryJourney.vue | border | `--sx-green` #9eb968 | 6.27 | 谨慎归并 |
| `#a1b381` | 1 | 1 | styles/classroom.css | border | `--sx-green` #9eb968 | 6.30 | 谨慎归并 |
| `#9eaf7d` | 1 | 1 | styles/classroom.css | border | `--sx-green` #9eb968 | 6.51 | 谨慎归并 |
| `#91a66e` | 1 | 1 | components/StoryTools.vue | text | `--sx-green` #9eb968 | 6.79 | 谨慎归并 |
| `#a7b989` | 1 | 1 | components/StoryJourney.vue | border | `--sx-green` #9eb968 | 6.85 | 谨慎归并 |
| `#94a673` | 1 | 1 | styles/classroom.css | border | `--sx-green` #9eb968 | 7.49 | 谨慎归并 |
| `#b7c995` | 1 | 1 | components/VoiceInput.vue | border | `--sx-green` #9eb968 | 7.88 | 谨慎归并 |
| `#adc194` | 1 | 1 | components/ClassroomResearchPage.vue | border | `--sx-green` #9eb968 | 8.19 | 插画不替换 |
| `#c5d28d` | 1 | 1 | components/Sidebar.vue | shadow | `--sx-green` #9eb968 | 8.21 | 谨慎归并 |
| `#96a678` | 1 | 1 | styles/classroom.css | border | `--sx-green` #9eb968 | 8.38 | 谨慎归并 |
| `#a8b68e` | 1 | 1 | styles/classroom.css | border | `--sx-green` #9eb968 | 8.83 | 谨慎归并 |
| `#97a479` | 1 | 1 | components/StoryTools.vue | text | `--sx-green` #9eb968 | 9.28 | 谨慎归并 |
| `#78954d` | 1 | 1 | styles/tokens.scss | other | `--sx-green-deep` #78954d | 0.00 | 同色，直接替换 |
| `#7d9850` | 1 | 1 | components/HomePage.vue | border | `--sx-green-deep` #78954d | 1.24 | 近似归并 |
| `#789647` | 1 | 1 | components/HomePage.vue | border | `--sx-green-deep` #78954d | 1.28 | 近似归并 |
| `#78984a` | 1 | 1 | styles/tokens.scss | other | `--sx-green-deep` #78954d | 1.34 | 近似归并 |
| `#789052` | 1 | 3 | components/StoryJourney.vue | text、border | `--sx-green-deep` #78954d | 2.38 | 近似归并 |
| `#829958` | 1 | 2 | components/HomePage.vue | text、border | `--sx-green-deep` #78954d | 2.51 | 近似归并 |
| `rgba(126,157,78,0.82)` | 0.82 | 1 | components/HomePage.vue | border | `--sx-green-deep` #78954d | 2.75 | 近似归并 |
| `#708c4b` | 1 | 1 | components/VoiceInput.vue | border | `--sx-green-deep` #78954d | 3.30 | 近似归并 |
| `#738d51` | 1 | 1 | components/StoryJourney.vue | text | `--sx-green-deep` #78954d | 3.38 | 近似归并 |
| `#7f9f4b` | 1 | 2 | components/HomePage.vue | fill、shadow | `--sx-green-deep` #78954d | 3.62 | 近似归并 |
| `#708a4c` | 1 | 1 | components/HomePage.vue | background | `--sx-green-deep` #78954d | 4.05 | 近似归并 |
| `rgba(113,137,70,.65)` | 0.65 | 1 | components/Sidebar.vue | shadow | `--sx-green-deep` #78954d | 4.10 | 阴影透明度，染到 --sx-shadow |
| `#7a8b52` | 1 | 1 | components/AccountDialog.vue | border | `--sx-green-deep` #78954d | 4.42 | 近似归并 |
| `#778d58` | 1 | 1 | components/StoryJourney.vue | border | `--sx-green-deep` #78954d | 4.43 | 近似归并 |
| `#8b9f60` | 1 | 1 | components/AccountDialog.vue | border | `--sx-green-deep` #78954d | 4.71 | 近似归并 |
| `#8b9f63` | 1 | 1 | styles/classroom.css | border | `--sx-green-deep` #78954d | 4.98 | 近似归并 |
| `#8cA25a` | 1 | 1 | components/AccountDialog.vue | border | `--sx-green-deep` #78954d | 4.99 | 近似归并 |
| `#859966` | 1 | 1 | styles/classroom.css | border | `--sx-green-deep` #78954d | 5.10 | 谨慎归并 |
| `#8da25f` | 1 | 1 | components/StoryJourney.vue | text | `--sx-green-deep` #78954d | 5.21 | 谨慎归并 |
| `#8ca35f` | 1 | 1 | components/StoryJourney.vue | text | `--sx-green-deep` #78954d | 5.23 | 谨慎归并 |
| `#7e9060` | 1 | 1 | styles/classroom.css | text | `--sx-green-deep` #78954d | 5.30 | 谨慎归并 |
| `#8ea165` | 1 | 1 | components/AccountDialog.vue | shadow | `--sx-green-deep` #78954d | 5.64 | 谨慎归并 |
| `#8fa36f` | 1 | 1 | styles/classroom.css | border | `--sx-green-deep` #78954d | 7.04 | 谨慎归并 |
| `#8f9d71` | 1 | 1 | components/HomePage.vue | text | `--sx-green-deep` #78954d | 7.76 | 谨慎归并 |
| `#697f49` | 1 | 3 | styles/classroom.css、styles/tokens.scss | border、other | `--sx-green-ink` #697f49 | 0.00 | 同色，直接替换 |
| `#687e48` | 1 | 1 | styles/tokens.scss | other | `--sx-green-ink` #697f49 | 0.39 | 同色，直接替换 |
| `#6b824b` | 1 | 3 | styles/classroom.css | border、fill | `--sx-green-ink` #697f49 | 1.12 | 近似归并 |
| `#677a47` | 1 | 1 | styles/classroom.css | text | `--sx-green-ink` #697f49 | 1.93 | 近似归并 |
| `#6c7d50` | 1 | 1 | styles/classroom.css | text | `--sx-green-ink` #697f49 | 2.35 | 近似归并 |
| `#73804b` | 1 | 1 | styles/studio.scss | text | `--sx-green-ink` #697f49 | 2.72 | 近似归并 |
| `#708848` | 1 | 1 | components/HomePage.vue | background | `--sx-green-ink` #697f49 | 3.79 | 近似归并 |
| `#687f3730` | 0.19 | 1 | styles/studio.scss | shadow | `--sx-green-ink` #697f49 | 3.81 | 阴影透明度，染到 --sx-shadow |
| `#657544` | 1 | 1 | styles/classroom.css | text | `--sx-green-ink` #697f49 | 3.83 | 近似归并 |
| `#5c763c` | 1 | 1 | components/StoryJourney.vue | border | `--sx-green-ink` #697f49 | 4.07 | 近似归并 |
| `#64764d` | 1 | 1 | styles/classroom.css | border | `--sx-green-ink` #697f49 | 4.38 | 近似归并 |
| `#5c7441` | 1 | 1 | styles/classroom.css | border | `--sx-green-ink` #697f49 | 4.49 | 近似归并 |
| `#73833d26` | 0.15 | 1 | components/AccountDialog.vue | shadow | `--sx-green-ink` #697f49 | 4.53 | 阴影透明度，染到 --sx-shadow |
| `#73833d40` | 0.25 | 1 | components/AccountDialog.vue | shadow | `--sx-green-ink` #697f49 | 4.53 | 阴影透明度，染到 --sx-shadow |
| `#63734a` | 1 | 2 | styles/studio.scss | border、text | `--sx-green-ink` #697f49 | 5.18 | 谨慎归并 |
| `#5b723a` | 1 | 1 | styles/tokens.scss | other | `--sx-green-ink` #697f49 | 5.22 | 谨慎归并 |
| `#617249` | 1 | 1 | components/AccountDialog.vue | text | `--sx-green-ink` #697f49 | 5.50 | 谨慎归并 |
| `rgba(92,113,54,0.16)` | 0.16 | 1 | components/HomePage.vue | shadow | `--sx-green-ink` #697f49 | 5.65 | 阴影透明度，染到 --sx-shadow |
| `#5c703c` | 1 | 1 | components/AccountDialog.vue | shadow | `--sx-green-ink` #697f49 | 5.70 | 谨慎归并 |
| `rgba(85,112,50,0.29)` | 0.29 | 1 | components/HomePage.vue | shadow | `--sx-green-ink` #697f49 | 6.61 | 阴影透明度，染到 --sx-shadow |
| `#596d3e` | 1 | 1 | styles/classroom.css | background | `--sx-green-ink` #697f49 | 6.88 | 谨慎归并 |
| `#5d6a41` | 1 | 1 | App.vue | border | `--sx-green-ink` #697f49 | 8.06 | 谨慎归并 |
| `#566739` | 1 | 1 | styles/studio.scss | gradient | `--sx-green-ink` #697f49 | 8.91 | 谨慎归并 |
| `#4f6637` | 1 | 1 | styles/classroom.css | text | `--sx-green-ink` #697f49 | 9.61 | 谨慎归并 |
| `#4e6634` | 1 | 1 | styles/classroom.css | border | `--sx-green-ink` #697f49 | 9.64 | 谨慎归并 |
| `#586440` | 1 | 1 | styles/classroom.css | border | `--sx-green-ink` #697f49 | 10.44 | 距离过远，先不要替换 |
| `#e9efd8` | 1 | 2 | styles/studio.scss、styles/tokens.scss | border、other | `--sx-green-soft` #e9efd8 | 0.00 | 同色，直接替换 |
| `#eaf1db` | 1 | 1 | components/StoryJourney.vue | border | `--sx-green-soft` #e9efd8 | 0.64 | 同色，直接替换 |
| `#ecf0da` | 1 | 2 | styles/studio.scss | background | `--sx-green-soft` #e9efd8 | 0.96 | 同色，直接替换 |
| `#eef3dc` | 1 | 1 | components/HomePage.vue | background | `--sx-green-soft` #e9efd8 | 0.97 | 同色，直接替换 |
| `#eef1db` | 1 | 1 | components/HomePage.vue | border | `--sx-green-soft` #e9efd8 | 1.42 | 近似归并 |
| `#f0f3dd` | 1 | 1 | components/Sidebar.vue | background | `--sx-green-soft` #e9efd8 | 1.64 | 近似归并 |
| `#e1e8d3` | 1 | 1 | styles/classroom.css | border | `--sx-green-soft` #e9efd8 | 1.69 | 近似归并 |
| `#eff3df` | 1 | 1 | components/StoryTools.vue | border | `--sx-green-soft` #e9efd8 | 1.71 | 近似归并 |
| `rgba(242,247,224,0.94)` | 0.94 | 1 | components/HomePage.vue | background | `--sx-green-soft` #e9efd8 | 1.76 | 近似归并 |
| `#e9eedc` | 1 | 1 | styles/classroom.css | border | `--sx-green-soft` #e9efd8 | 1.86 | 近似归并 |
| `#eef4e4` | 1 | 2 | components/StoryJourney.vue | border | `--sx-green-soft` #e9efd8 | 2.81 | 近似归并 |
| `#edf1e1` | 1 | 1 | components/HomePage.vue | background | `--sx-green-soft` #e9efd8 | 2.83 | 近似归并 |
| `#dce5ca` | 1 | 1 | styles/classroom.css | border | `--sx-green-soft` #e9efd8 | 3.00 | 近似归并 |
| `#f2f5e5` | 1 | 1 | components/StoryJourney.vue | border | `--sx-green-soft` #e9efd8 | 3.33 | 近似归并 |
| `#f5f4df` | 1 | 1 | styles/studio.scss | border | `--sx-green-soft` #e9efd8 | 3.40 | 近似归并 |
| `#eff2e3` | 1 | 1 | components/StoryJourney.vue | border | `--sx-green-soft` #e9efd8 | 3.44 | 近似归并 |
| `#f1f5e6` | 1 | 1 | components/VoiceInput.vue | border | `--sx-green-soft` #e9efd8 | 3.48 | 近似归并 |
| `#eef2e4` | 1 | 1 | styles/classroom.css | border | `--sx-green-soft` #e9efd8 | 3.63 | 近似归并 |
| `#f8fae8` | 1 | 1 | App.vue | border | `--sx-green-soft` #e9efd8 | 3.64 | 近似归并 |
| `#f0f3e5` | 1 | 1 | styles/classroom.css | border | `--sx-green-soft` #e9efd8 | 3.87 | 近似归并 |
| `#f2f4e6` | 1 | 1 | components/StoryTools.vue | border | `--sx-green-soft` #e9efd8 | 4.16 | 近似归并 |
| `#f0f3e6` | 1 | 1 | styles/classroom.css | border | `--sx-green-soft` #e9efd8 | 4.24 | 近似归并 |
| `#f1f4e7` | 1 | 1 | styles/classroom.css | border | `--sx-green-soft` #e9efd8 | 4.30 | 近似归并 |
| `#fffad6` | 1 | 1 | components/HomePage.vue | shadow | `--sx-green-soft` #e9efd8 | 6.13 | 谨慎归并 |
| `#dddcb4` | 1 | 1 | styles/studio.scss | border | `--sx-green-soft` #e9efd8 | 7.07 | 谨慎归并 |
| `#c8cdae` | 1 | 1 | styles/classroom.css | border | `--sx-green-soft` #e9efd8 | 8.32 | 谨慎归并 |
| `#c7d5ae` | 1 | 1 | components/StoryJourney.vue | border | `--sx-green-soft` #e9efd8 | 8.67 | 谨慎归并 |
| `#c8d0a5` | 1 | 1 | App.vue | border | `--sx-green-soft` #e9efd8 | 9.67 | 谨慎归并 |
| `#bdc7a9` | 1 | 1 | styles/classroom.css | border | `--sx-green-soft` #e9efd8 | 10.04 | 距离过远，先不要替换 |
| `#c8d7a6` | 1 | 1 | components/HomePage.vue | border | `--sx-green-soft` #e9efd8 | 10.12 | 距离过远，先不要替换 |
| `#fffaf1` | 1 | 2 | styles/studio.scss、styles/tokens.scss | background、other | `--sx-inverse` #fffaf1 | 0.00 | 同色，直接替换 |
| `rgba(255,250,241,0.98)` | 0.98 | 1 | components/HomePage.vue | shadow | `--sx-inverse` #fffaf1 | 0.00 | 同色，直接替换 |
| `#fff9f0ed` | 0.93 | 1 | App.vue | border | `--sx-inverse` #fffaf1 | 0.52 | 同色，直接替换 |
| `#fffbf2` | 1 | 1 | components/HomePage.vue | background | `--sx-inverse` #fffaf1 | 0.52 | 同色，直接替换 |
| `rgba(255,251,242,.94)` | 0.94 | 1 | components/StoryJourney.vue | shadow | `--sx-inverse` #fffaf1 | 0.52 | 阴影透明度，染到 --sx-shadow |
| `#e2e1dd` | 1 | 1 | styles/studio.scss | border | `--sx-inverse` #fffaf1 | 5.96 | 谨慎归并 |
| `#fffdf6` | 1 | 7 | App.vue、components/AccountDialog.vue、components/ClassroomResearchPage.vue、styles/classroom.css、styles/studio.scss、styles/tokens.scss | border、other | `--sx-paper` #fffdf6 | 0.00 | 同色，直接替换 |
| `rgba(255,253,246,.92)` | 0.92 | 1 | components/Sidebar.vue | shadow | `--sx-paper` #fffdf6 | 0.00 | 阴影透明度，染到 --sx-shadow |
| `#fffdf6f5` | 0.96 | 1 | styles/classroom.css | shadow | `--sx-paper` #fffdf6 | 0.00 | 同色，直接替换 |
| `#fffdf5` | 1 | 2 | styles/classroom.css | border、background | `--sx-paper` #fffdf6 | 0.46 | 同色，直接替换 |
| `rgba(255,253,245,0.96)` | 0.96 | 1 | components/HomePage.vue | gradient | `--sx-paper` #fffdf6 | 0.46 | 同色，直接替换 |
| `#fffdf7` | 1 | 3 | components/StoryTools.vue、styles/studio.scss | border | `--sx-paper` #fffdf6 | 0.47 | 同色，直接替换 |
| `#fffef7` | 1 | 2 | components/AccountDialog.vue、styles/classroom.css | text、background | `--sx-paper` #fffdf6 | 0.52 | 同色，直接替换 |
| `#fffcf5` | 1 | 4 | components/AccountDialog.vue、components/StoryJourney.vue | shadow、border、background | `--sx-paper` #fffdf6 | 0.52 | 同色，直接替换 |
| `#fffcf580` | 0.50 | 1 | components/AccountDialog.vue | border | `--sx-paper` #fffdf6 | 0.52 | 同色，直接替换 |
| `#fffcf5e6` | 0.90 | 1 | components/AccountDialog.vue | background | `--sx-paper` #fffdf6 | 0.52 | 同色，直接替换 |
| `#fffcf4f5` | 0.96 | 1 | components/HomePage.vue | shadow | `--sx-paper` #fffdf6 | 0.60 | 同色，直接替换 |
| `rgba(255,252,246,0.92)` | 0.92 | 1 | components/HomePage.vue | shadow | `--sx-paper` #fffdf6 | 0.80 | 阴影透明度，染到 --sx-shadow |
| `#fffdf4` | 1 | 2 | components/HomePage.vue、styles/classroom.css | border | `--sx-paper` #fffdf6 | 0.92 | 同色，直接替换 |
| `#fffdf8` | 1 | 1 | components/HomePage.vue | border | `--sx-paper` #fffdf6 | 0.96 | 同色，直接替换 |
| `#fffefa` | 1 | 5 | components/StoryJourney.vue、components/StoryTools.vue、styles/classroom.css | shadow、border | `--sx-paper` #fffdf6 | 1.41 | 近似归并 |
| `#f8f6ee` | 1 | 1 | styles/classroom.css | border | `--sx-paper` #fffdf6 | 1.50 | 近似归并 |
| `#f6f7eb` | 1 | 1 | components/HomePage.vue | border | `--sx-paper` #fffdf6 | 3.24 | 近似归并 |
| `#f6f9ed` | 1 | 1 | components/StoryJourney.vue | border | `--sx-paper` #fffdf6 | 3.73 | 近似归并 |
| `#f9fbecea` | 0.92 | 1 | components/HomePage.vue | border | `--sx-paper` #fffdf6 | 4.31 | 近似归并 |
| `#3c251b66` | 0.40 | 2 | styles/studio.scss、styles/tokens.scss | shadow、other | `--sx-scrim` #3c251b | 0.00 | 同色，直接替换 |
| `#3c251b` | 1 | 1 | styles/tokens.scss | other | `--sx-scrim` #3c251b | 0.00 | 同色，直接替换 |
| `#3a2017` | 1 | 1 | styles/tokens.scss | other | `--sx-scrim` #3c251b | 2.10 | 近似归并 |
| `#4a30287d` | 0.49 | 1 | components/StoryTools.vue | background | `--sx-scrim` #3c251b | 4.12 | 近似归并 |
| `#39281770` | 0.44 | 1 | styles/studio.scss | background | `--sx-scrim` #3c251b | 5.57 | 谨慎归并 |
| `#4c302d55` | 0.33 | 1 | components/StoryTools.vue | shadow | `--sx-scrim` #3c251b | 6.09 | 阴影透明度，染到 --sx-shadow |
| `#31271f` | 1 | 1 | components/StoryJourney.vue | border | `--sx-scrim` #3c251b | 6.84 | 谨慎归并 |
| `#30241433` | 0.20 | 1 | styles/classroom.css | shadow | `--sx-scrim` #3c251b | 7.84 | 阴影透明度，染到 --sx-shadow |
| `#493e2d` | 1 | 1 | styles/classroom.css | text | `--sx-scrim` #3c251b | 11.44 | 距离过远，先不要替换 |
| `#4b4232` | 1 | 1 | styles/classroom.css | background | `--sx-scrim` #3c251b | 12.88 | 距离过远，先不要替换 |
| `#3e38276b` | 0.42 | 1 | styles/classroom.css | background | `--sx-scrim` #3c251b | 13.00 | 距离过远，先不要替换 |
| `rgba(112,70,42,.28)` | 0.28 | 1 | components/Sidebar.vue | shadow | `--sx-shadow` #70462a | 0.00 | 阴影透明度，染到 --sx-shadow |
| `#70462a` | 1 | 1 | styles/tokens.scss | other | `--sx-shadow` #70462a | 0.00 | 同色，直接替换 |
| `rgba(112,70,42,0.12)` | 0.12 | 1 | styles/tokens.scss | other | `--sx-shadow` #70462a | 0.00 | 同色，直接替换 |
| `rgba(112,70,42,.32)` | 0.32 | 1 | styles/tokens.scss | other | `--sx-shadow` #70462a | 0.00 | 同色，直接替换 |
| `#73421f45` | 0.27 | 1 | styles/studio.scss | shadow | `--sx-shadow` #70462a | 2.70 | 阴影透明度，染到 --sx-shadow |
| `#67452d` | 1 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 2.75 | 近似归并 |
| `#6f421e33` | 0.20 | 1 | styles/studio.scss | other | `--sx-shadow` #70462a | 2.75 | 近似归并 |
| `#75451f40` | 0.25 | 1 | styles/studio.scss | shadow | `--sx-shadow` #70462a | 3.11 | 阴影透明度，染到 --sx-shadow |
| `rgba(107,71,37,0.1)` | 0.10 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 3.36 | 阴影透明度，染到 --sx-shadow |
| `#65401f25` | 0.15 | 2 | styles/studio.scss | shadow | `--sx-shadow` #70462a | 3.68 | 阴影透明度，染到 --sx-shadow |
| `#623c1f2f` | 0.18 | 2 | styles/studio.scss | shadow | `--sx-shadow` #70462a | 3.90 | 阴影透明度，染到 --sx-shadow |
| `rgba(98,59,29,0.14)` | 0.14 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 4.12 | 阴影透明度，染到 --sx-shadow |
| `rgba(99,64,31,0.07)` | 0.07 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 4.23 | 阴影透明度，染到 --sx-shadow |
| `#73513b` | 1 | 1 | components/StoryJourney.vue | border | `--sx-shadow` #70462a | 4.38 | 近似归并 |
| `#68431d30` | 0.19 | 1 | styles/studio.scss | shadow | `--sx-shadow` #70462a | 4.39 | 阴影透明度，染到 --sx-shadow |
| `#7753360b` | 0.04 | 1 | components/StoryJourney.vue | shadow | `--sx-shadow` #70462a | 4.57 | 阴影透明度，染到 --sx-shadow |
| `#77533619` | 0.10 | 1 | components/StoryJourney.vue | shadow | `--sx-shadow` #70462a | 4.57 | 阴影透明度，染到 --sx-shadow |
| `#6c461d2c` | 0.17 | 1 | styles/studio.scss | shadow | `--sx-shadow` #70462a | 4.76 | 阴影透明度，染到 --sx-shadow |
| `#5f391c30` | 0.19 | 1 | styles/studio.scss | other | `--sx-shadow` #70462a | 4.81 | 近似归并 |
| `#7744171f` | 0.12 | 1 | styles/studio.scss | gradient | `--sx-shadow` #70462a | 4.82 | 近似归并 |
| `#633b174d` | 0.30 | 1 | styles/studio.scss | shadow | `--sx-shadow` #70462a | 4.82 | 阴影透明度，染到 --sx-shadow |
| `rgba(125,70,27,.14)` | 0.14 | 1 | styles/tokens.scss | other | `--sx-shadow` #70462a | 4.89 | 近似归并 |
| `#744d3d` | 1 | 2 | App.vue | border | `--sx-shadow` #70462a | 5.25 | 谨慎归并 |
| `#684b3a` | 1 | 1 | components/StoryTools.vue | shadow | `--sx-shadow` #70462a | 5.28 | 谨慎归并 |
| `#74533f` | 1 | 1 | components/StoryTools.vue | border | `--sx-shadow` #70462a | 5.33 | 谨慎归并 |
| `#6b411433` | 0.20 | 1 | styles/studio.scss | shadow | `--sx-shadow` #70462a | 5.35 | 阴影透明度，染到 --sx-shadow |
| `#624735` | 1 | 1 | components/AccountDialog.vue | text | `--sx-shadow` #70462a | 5.54 | 谨慎归并 |
| `#674a2929` | 0.16 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 5.56 | 阴影透明度，染到 --sx-shadow |
| `#70533b` | 1 | 1 | components/HomePage.vue | border | `--sx-shadow` #70462a | 5.65 | 谨慎归并 |
| `#5a3c22` | 1 | 1 | styles/studio.scss | text | `--sx-shadow` #70462a | 5.75 | 谨慎归并 |
| `#5f351e42` | 0.26 | 1 | styles/studio.scss | other | `--sx-shadow` #70462a | 5.78 | 谨慎归并 |
| `#60462c38` | 0.22 | 1 | components/HomePage.vue | background | `--sx-shadow` #70462a | 5.80 | 谨慎归并 |
| `#6d4f2d20` | 0.13 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 5.80 | 阴影透明度，染到 --sx-shadow |
| `#60411d4d` | 0.30 | 1 | styles/studio.scss | shadow | `--sx-shadow` #70462a | 5.95 | 阴影透明度，染到 --sx-shadow |
| `rgba(91,59,25,0.12)` | 0.12 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 6.32 | 阴影透明度，染到 --sx-shadow |
| `#654a2922` | 0.13 | 1 | App.vue | shadow | `--sx-shadow` #70462a | 6.34 | 阴影透明度，染到 --sx-shadow |
| `#604637` | 1 | 1 | components/StoryTools.vue | border | `--sx-shadow` #70462a | 6.49 | 谨慎归并 |
| `#6c4e2824` | 0.14 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 6.51 | 阴影透明度，染到 --sx-shadow |
| `rgba(90,55,21,0.15)` | 0.15 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 6.51 | 阴影透明度，染到 --sx-shadow |
| `#634a3b` | 1 | 3 | components/StoryJourney.vue | border、text | `--sx-shadow` #70462a | 6.69 | 谨慎归并 |
| `rgba(87,51,24,0.22)` | 0.22 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 6.87 | 阴影透明度，染到 --sx-shadow |
| `#6b45122b` | 0.17 | 1 | styles/studio.scss | other | `--sx-shadow` #70462a | 7.07 | 谨慎归并 |
| `#634b2c` | 1 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 7.26 | 谨慎归并 |
| `rgba(120,90,60,.18)` | 0.18 | 1 | components/Sidebar.vue | shadow | `--sx-shadow` #70462a | 7.60 | 阴影透明度，染到 --sx-shadow |
| `#59442b20` | 0.13 | 1 | App.vue | shadow | `--sx-shadow` #70462a | 8.11 | 阴影透明度，染到 --sx-shadow |
| `#59442b18` | 0.09 | 1 | App.vue | shadow | `--sx-shadow` #70462a | 8.11 | 阴影透明度，染到 --sx-shadow |
| `#5c4837` | 1 | 1 | components/HomePage.vue | border | `--sx-shadow` #70462a | 8.15 | 谨慎归并 |
| `#8d572c40` | 0.25 | 1 | styles/studio.scss | shadow | `--sx-shadow` #70462a | 8.26 | 阴影透明度，染到 --sx-shadow |
| `#70552b1a` | 0.10 | 2 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 9.09 | 阴影透明度，染到 --sx-shadow |
| `#5b482a39` | 0.22 | 1 | components/HomePage.vue | shadow | `--sx-shadow` #70462a | 9.44 | 阴影透明度，染到 --sx-shadow |
| `#564a34` | 1 | 1 | styles/classroom.css | border | `--sx-shadow` #70462a | 12.27 | 距离过远，先不要替换 |
| `#fffaf0` | 1 | 10 | App.vue、components/HomePage.vue、components/StoryJourney.vue、components/StoryTools.vue、styles/studio.scss、styles/tokens.scss | border、shadow、other | `--sx-surface` #fffaf0 | 0.00 | 同色，直接替换 |
| `#fffaf099` | 0.60 | 2 | styles/studio.scss | border | `--sx-surface` #fffaf0 | 0.00 | 同色，直接替换 |
| `#fffaf0d9` | 0.85 | 1 | App.vue | border | `--sx-surface` #fffaf0 | 0.00 | 同色，直接替换 |
| `rgba(255,250,240,.85)` | 0.85 | 1 | App.vue | background | `--sx-surface` #fffaf0 | 0.00 | 同色，直接替换 |
| `#fffaf0e8` | 0.91 | 1 | components/HomePage.vue | shadow | `--sx-surface` #fffaf0 | 0.00 | 阴影透明度，染到 --sx-shadow |
| `#fffaf0ed` | 0.93 | 1 | components/HomePage.vue | border | `--sx-surface` #fffaf0 | 0.00 | 同色，直接替换 |
| `#fffaf080` | 0.50 | 1 | styles/studio.scss | border | `--sx-surface` #fffaf0 | 0.00 | 同色，直接替换 |
| `#fff9ee` | 1 | 2 | styles/studio.scss | border | `--sx-surface` #fffaf0 | 0.57 | 同色，直接替换 |
| `#fffaee` | 1 | 1 | styles/studio.scss | border | `--sx-surface` #fffaf0 | 0.89 | 同色，直接替换 |
| `#fffbefed` | 0.93 | 1 | App.vue | border | `--sx-surface` #fffaf0 | 1.15 | 近似归并 |
| `#fffcf1d9` | 0.85 | 1 | components/HomePage.vue | border | `--sx-surface` #fffaf0 | 1.23 | 近似归并 |
| `#fffcf1e8` | 0.91 | 1 | components/HomePage.vue | border | `--sx-surface` #fffaf0 | 1.23 | 近似归并 |
| `#fffcf1` | 1 | 1 | styles/classroom.css | border | `--sx-surface` #fffaf0 | 1.23 | 近似归并 |
| `#fff9ec` | 1 | 1 | styles/tokens.scss | border | `--sx-surface` #fffaf0 | 1.26 | 近似归并 |
| `#f9f4e9` | 1 | 1 | components/StoryJourney.vue | border | `--sx-surface` #fffaf0 | 1.32 | 近似归并 |
| `#fbf8ec` | 1 | 1 | components/Sidebar.vue | border | `--sx-surface` #fffaf0 | 1.60 | 近似归并 |
| `#fffdf2` | 1 | 2 | components/ClassroomResearchPage.vue、styles/classroom.css | border | `--sx-surface` #fffaf0 | 1.72 | 近似归并 |
| `rgba(255,250,236,.14)` | 0.14 | 1 | components/HomePage.vue | gradient | `--sx-surface` #fffaf0 | 1.73 | 近似归并 |
| `#fdf6e8` | 1 | 1 | components/HomePage.vue | border | `--sx-surface` #fffaf0 | 1.86 | 近似归并 |
| `#f8f5e9` | 1 | 1 | components/HomePage.vue | border | `--sx-surface` #fffaf0 | 1.89 | 近似归并 |
| `#fffdf1` | 1 | 1 | components/HomePage.vue | text | `--sx-surface` #fffaf0 | 1.97 | 近似归并 |
| `#fff9ea` | 1 | 1 | styles/studio.scss | border | `--sx-surface` #fffaf0 | 2.06 | 近似归并 |
| `#f6f0e3` | 1 | 1 | components/StoryJourney.vue | border | `--sx-surface` #fffaf0 | 2.41 | 近似归并 |
| `#f7f2e4` | 1 | 1 | styles/classroom.css | background | `--sx-surface` #fffaf0 | 2.44 | 近似归并 |
| `#fff8e8` | 1 | 1 | styles/studio.scss | shadow | `--sx-surface` #fffaf0 | 2.45 | 近似归并 |
| `#fff9e9` | 1 | 2 | styles/studio.scss | border | `--sx-surface` #fffaf0 | 2.45 | 近似归并 |
| `rgba(252,245,229,0.93)` | 0.93 | 1 | components/HomePage.vue | gradient | `--sx-surface` #fffaf0 | 2.63 | 近似归并 |
| `#f4f3e8` | 1 | 1 | components/AccountDialog.vue | border | `--sx-surface` #fffaf0 | 2.68 | 近似归并 |
| `#fffef180` | 0.50 | 1 | components/AccountDialog.vue | border | `--sx-surface` #fffaf0 | 2.68 | 近似归并 |
| `rgba(255,248,231,.10)` | 0.10 | 1 | components/HomePage.vue | gradient | `--sx-surface` #fffaf0 | 2.82 | 近似归并 |
| `#fff9e8cf` | 0.81 | 1 | components/HomePage.vue | border | `--sx-surface` #fffaf0 | 2.84 | 近似归并 |
| `#f4f3e7` | 1 | 1 | styles/classroom.css | border | `--sx-surface` #fffaf0 | 2.87 | 近似归并 |
| `#f6f1e2` | 1 | 1 | styles/classroom.css | border | `--sx-surface` #fffaf0 | 2.90 | 近似归并 |
| `#f3f2e5` | 1 | 1 | components/StoryTools.vue | border | `--sx-surface` #fffaf0 | 3.23 | 近似归并 |
| `#eeeadf` | 1 | 1 | components/AccountDialog.vue | shadow | `--sx-surface` #fffaf0 | 3.47 | 近似归并 |
| `#f1f1e4` | 1 | 1 | styles/classroom.css | border | `--sx-surface` #fffaf0 | 3.71 | 近似归并 |
| `#432719` | 1 | 1 | styles/tokens.scss | other | `--sx-text` #432719 | 0.00 | 同色，直接替换 |
| `rgba(65,38,25,.25)` | 0.25 | 1 | App.vue | border | `--sx-text` #432719 | 0.64 | 同色，直接替换 |
| `#442417` | 1 | 1 | styles/tokens.scss | other | `--sx-text` #432719 | 1.89 | 近似归并 |
| `#4c2e1c` | 1 | 2 | components/AccountDialog.vue | text、background | `--sx-text` #432719 | 2.84 | 近似归并 |
| `#4c2e1b` | 1 | 1 | components/AccountDialog.vue | text | `--sx-text` #432719 | 3.10 | 近似归并 |
| `#442015` | 1 | 1 | components/HomePage.vue | text | `--sx-text` #432719 | 3.89 | 近似归并 |
| `rgba(80,50,30,.25)` | 0.25 | 1 | components/Sidebar.vue | shadow | `--sx-text` #432719 | 4.32 | 阴影透明度，染到 --sx-shadow |
| `rgba(76,46,20,0.25)` | 0.25 | 1 | components/HomePage.vue | shadow | `--sx-text` #432719 | 5.36 | 阴影透明度，染到 --sx-shadow |
| `#593323` | 1 | 1 | components/StoryJourney.vue | text | `--sx-text` #432719 | 5.58 | 谨慎归并 |
| `#512417` | 1 | 1 | components/HomePage.vue | border | `--sx-text` #432719 | 5.76 | 谨慎归并 |
| `#4e2116` | 1 | 1 | components/HomePage.vue | text | `--sx-text` #432719 | 6.01 | 谨慎归并 |
| `#573b2b` | 1 | 1 | components/HomePage.vue | background | `--sx-text` #432719 | 6.42 | 谨慎归并 |
| `rgba(79,52,25,.18)` | 0.18 | 1 | components/HomePage.vue | gradient | `--sx-text` #432719 | 6.93 | 谨慎归并 |
| `#5f3624` | 1 | 1 | components/HomePage.vue | text | `--sx-text` #432719 | 7.05 | 谨慎归并 |
| `#5c2a1d` | 1 | 1 | components/HomePage.vue | text | `--sx-text` #432719 | 7.48 | 谨慎归并 |
| `#5b3e2a` | 1 | 1 | components/AccountDialog.vue | text | `--sx-text` #432719 | 7.76 | 谨慎归并 |
| `#a58d78` | 1 | 1 | styles/tokens.scss | other | `--sx-text-muted` #a58d78 | 0.00 | 同色，直接替换 |
| `#a28e7a` | 1 | 1 | components/StoryJourney.vue | text | `--sx-text-muted` #a58d78 | 1.65 | 近似归并 |
| `#ac927c` | 1 | 1 | components/AccountDialog.vue | text | `--sx-text-muted` #a58d78 | 1.91 | 近似归并 |
| `#a08a73` | 1 | 1 | components/StoryTools.vue | text | `--sx-text-muted` #a58d78 | 1.92 | 近似归并 |
| `#a08772` | 1 | 1 | components/StoryTools.vue | text | `--sx-text-muted` #a58d78 | 2.03 | 近似归并 |
| `#a58b70` | 1 | 1 | components/StoryJourney.vue | text | `--sx-text-muted` #a58d78 | 2.29 | 近似归并 |
| `#a18a70` | 1 | 1 | components/HomePage.vue | text | `--sx-text-muted` #a58d78 | 2.60 | 近似归并 |
| `#9c8573` | 1 | 1 | components/AccountDialog.vue | text | `--sx-text-muted` #a58d78 | 3.00 | 近似归并 |
| `#ab9276` | 1 | 1 | components/StoryJourney.vue | border | `--sx-text-muted` #a58d78 | 3.09 | 近似归并 |
| `#9a826d` | 1 | 1 | components/VoiceInput.vue | text | `--sx-text-muted` #a58d78 | 3.82 | 近似归并 |
| `#9c886e` | 1 | 1 | components/HomePage.vue | text | `--sx-text-muted` #a58d78 | 3.93 | 近似归并 |
| `#99816e` | 1 | 1 | components/StoryJourney.vue | text | `--sx-text-muted` #a58d78 | 4.23 | 近似归并 |
| `#b38f74` | 1 | 1 | components/StoryTools.vue | background | `--sx-text-muted` #a58d78 | 4.36 | 近似归并 |
| `#9a806a` | 1 | 1 | components/StoryJourney.vue | text | `--sx-text-muted` #a58d78 | 4.48 | 近似归并 |
| `#99806d` | 1 | 1 | components/StoryTools.vue | text | `--sx-text-muted` #a58d78 | 4.57 | 近似归并 |
| `#9c7f68` | 1 | 1 | components/AccountDialog.vue | text | `--sx-text-muted` #a58d78 | 4.94 | 近似归并 |
| `#947d66` | 1 | 1 | components/AccountDialog.vue | background | `--sx-text-muted` #a58d78 | 5.89 | 谨慎归并 |
| `#9d7c64` | 1 | 1 | components/AccountDialog.vue | background | `--sx-text-muted` #a58d78 | 6.28 | 谨慎归并 |
| `#b5946c` | 1 | 1 | components/ClassroomResearchPage.vue | border | `--sx-text-muted` #a58d78 | 6.63 | 插画不替换 |
| `rgba(176,137,93,0.4)` | 0.40 | 1 | components/HomePage.vue | border | `--sx-text-muted` #a58d78 | 7.49 | 谨慎归并 |
| `rgba(176,137,93,0.48)` | 0.48 | 1 | components/HomePage.vue | border | `--sx-text-muted` #a58d78 | 7.49 | 谨慎归并 |
| `rgba(176,137,93,0.42)` | 0.42 | 1 | components/HomePage.vue | border | `--sx-text-muted` #a58d78 | 7.49 | 谨慎归并 |
| `#a77d5d` | 1 | 1 | App.vue | border | `--sx-text-muted` #a58d78 | 7.50 | 谨慎归并 |
| `#96775f` | 1 | 1 | components/HomePage.vue | text | `--sx-text-muted` #a58d78 | 7.86 | 谨慎归并 |
| `#8c7d65` | 1 | 1 | styles/classroom.css | text | `--sx-text-muted` #a58d78 | 8.14 | 谨慎归并 |
| `#9a765e` | 1 | 1 | components/StoryJourney.vue | text | `--sx-text-muted` #a58d78 | 8.54 | 谨慎归并 |
| `#8a7c63` | 1 | 1 | styles/classroom.css | background | `--sx-text-muted` #a58d78 | 8.98 | 谨慎归并 |
| `#8b785d` | 1 | 1 | components/StoryTools.vue | text | `--sx-text-muted` #a58d78 | 9.08 | 谨慎归并 |
| `#877a64` | 1 | 1 | styles/classroom.css | text | `--sx-text-muted` #a58d78 | 9.48 | 谨慎归并 |
| `#b8aa9d` | 1 | 1 | components/AccountDialog.vue | text | `--sx-text-muted` #a58d78 | 9.56 | 谨慎归并 |
| `#b49d70` | 1 | 1 | components/ClassroomResearchPage.vue | border | `--sx-text-muted` #a58d78 | 9.56 | 插画不替换 |
| `#87795e` | 1 | 1 | styles/classroom.css | text | `--sx-text-muted` #a58d78 | 10.26 | 距离过远，先不要替换 |
| `#88775a` | 1 | 1 | styles/classroom.css | text | `--sx-text-muted` #a58d78 | 10.31 | 距离过远，先不要替换 |
| `#86775b` | 1 | 1 | styles/classroom.css | text | `--sx-text-muted` #a58d78 | 10.74 | 距离过远，先不要替换 |
| `#999` | 1 | 1 | styles/classroom.css | border | `--sx-text-muted` #a58d78 | 12.49 | 距离过远，先不要替换 |
| `#80624e` | 1 | 1 | styles/tokens.scss | other | `--sx-text-secondary` #80624e | 0.00 | 同色，直接替换 |
| `#806451` | 1 | 2 | components/StoryJourney.vue | text | `--sx-text-secondary` #80624e | 0.97 | 同色，直接替换 |
| `#80634b` | 1 | 1 | App.vue | border | `--sx-text-secondary` #80624e | 1.94 | 近似归并 |
| `#88634c` | 1 | 1 | components/Sidebar.vue | border | `--sx-text-secondary` #80624e | 2.55 | 近似归并 |
| `#7e6655` | 1 | 1 | styles/tokens.scss | other | `--sx-text-secondary` #80624e | 2.56 | 近似归并 |
| `#795b47` | 1 | 1 | App.vue | border | `--sx-text-secondary` #80624e | 2.60 | 近似归并 |
| `#82664c` | 1 | 1 | components/HomePage.vue | border | `--sx-text-secondary` #80624e | 3.22 | 近似归并 |
| `#8b664d` | 1 | 1 | components/StoryTools.vue | text | `--sx-text-secondary` #80624e | 3.27 | 近似归并 |
| `#775a43` | 1 | 1 | App.vue | border | `--sx-text-secondary` #80624e | 3.45 | 近似归并 |
| `#856b57` | 1 | 1 | components/StoryTools.vue | text | `--sx-text-secondary` #80624e | 3.54 | 近似归并 |
| `#84684e` | 1 | 1 | components/CreationRecordsPage.vue | text | `--sx-text-secondary` #80624e | 3.58 | 近似归并 |
| `#8a6b55` | 1 | 2 | components/HomePage.vue | text | `--sx-text-secondary` #80624e | 3.59 | 近似归并 |
| `#8a6756` | 1 | 1 | styles/tokens.scss | other | `--sx-text-secondary` #80624e | 3.63 | 近似归并 |
| `#825b42` | 1 | 1 | styles/studio.scss | border | `--sx-text-secondary` #80624e | 3.67 | 近似归并 |
| `#8b6b58` | 1 | 1 | components/StoryJourney.vue | text | `--sx-text-secondary` #80624e | 3.80 | 近似归并 |
| `#765847` | 1 | 2 | components/StoryJourney.vue | text | `--sx-text-secondary` #80624e | 3.87 | 近似归并 |
| `#765c43` | 1 | 2 | components/HomePage.vue | border | `--sx-text-secondary` #80624e | 4.17 | 近似归并 |
| `#8e644e` | 1 | 1 | styles/studio.scss | background | `--sx-text-secondary` #80624e | 4.35 | 近似归并 |
| `#8c6656` | 1 | 1 | components/HomePage.vue | text | `--sx-text-secondary` #80624e | 4.58 | 近似归并 |
| `#775645` | 1 | 3 | styles/studio.scss | text、border | `--sx-text-secondary` #80624e | 4.61 | 近似归并 |
| `#705743` | 1 | 6 | components/ClassroomResearchPage.vue | background | `--sx-text-secondary` #80624e | 4.89 | 插画不替换 |
| `#755d43` | 1 | 2 | components/ClassroomResearchPage.vue | background | `--sx-text-secondary` #80624e | 4.97 | 插画不替换 |
| `#92694e` | 1 | 1 | styles/studio.scss | text | `--sx-text-secondary` #80624e | 5.17 | 谨慎归并 |
| `#74513e` | 1 | 1 | components/HomePage.vue | text | `--sx-text-secondary` #80624e | 6.14 | 谨慎归并 |
| `#966b50` | 1 | 1 | components/HomePage.vue | text | `--sx-text-secondary` #80624e | 6.20 | 谨慎归并 |
| `#8f725c` | 1 | 1 | components/AccountDialog.vue | background | `--sx-text-secondary` #80624e | 6.21 | 谨慎归并 |
| `#8a6f52` | 1 | 1 | styles/studio.scss | text | `--sx-text-secondary` #80624e | 6.34 | 谨慎归并 |
| `#956248` | 1 | 1 | components/HomePage.vue | border | `--sx-text-secondary` #80624e | 6.54 | 谨慎归并 |
| `#786448` | 1 | 1 | App.vue | border | `--sx-text-secondary` #80624e | 6.60 | 谨慎归并 |
| `#91704f` | 1 | 1 | styles/studio.scss | background | `--sx-text-secondary` #80624e | 7.18 | 谨慎归并 |
| `rgba(111,78,61,0.72)` | 0.72 | 1 | components/HomePage.vue | text | `--sx-text-secondary` #80624e | 7.24 | 谨慎归并 |
| `#96735e` | 1 | 1 | styles/tokens.scss | other | `--sx-text-secondary` #80624e | 7.28 | 谨慎归并 |
| `#8a735a` | 1 | 1 | components/HomePage.vue | text | `--sx-text-secondary` #80624e | 7.39 | 谨慎归并 |
| `#92755e` | 1 | 1 | components/Sidebar.vue | border | `--sx-text-secondary` #80624e | 7.45 | 谨慎归并 |
| `#75634638` | 0.22 | 1 | components/AccountDialog.vue | shadow | `--sx-text-secondary` #80624e | 7.79 | 阴影透明度，染到 --sx-shadow |
| `rgba(110,80,70,0.62)` | 0.62 | 1 | components/HomePage.vue | text | `--sx-text-secondary` #80624e | 7.89 | 谨慎归并 |
| `#7e6d51` | 1 | 1 | styles/classroom.css | text | `--sx-text-secondary` #80624e | 8.49 | 谨慎归并 |
| `#77684d` | 1 | 1 | styles/classroom.css | text | `--sx-text-secondary` #80624e | 8.70 | 谨慎归并 |
| `#76684f` | 1 | 1 | styles/classroom.css | text | `--sx-text-secondary` #80624e | 8.72 | 谨慎归并 |
| `#857459` | 1 | 1 | styles/classroom.css | text | `--sx-text-secondary` #80624e | 9.61 | 谨慎归并 |
| `#786b51` | 1 | 1 | styles/classroom.css | text | `--sx-text-secondary` #80624e | 9.62 | 谨慎归并 |
| `#6a5a3c` | 1 | 1 | styles/studio.scss | text | `--sx-text-secondary` #80624e | 9.85 | 谨慎归并 |
| `#756749` | 1 | 1 | styles/classroom.css | text | `--sx-text-secondary` #80624e | 9.86 | 谨慎归并 |
| `#87765b` | 1 | 1 | styles/classroom.css | text | `--sx-text-secondary` #80624e | 10.11 | 距离过远，先不要替换 |
| `#8a7656` | 1 | 1 | components/ClassroomResearchPage.vue | background | `--sx-text-secondary` #80624e | 10.26 | 插画不替换 |
| `#7d7055` | 1 | 1 | styles/classroom.css | text | `--sx-text-secondary` #80624e | 10.38 | 距离过远，先不要替换 |
| `#7d725d` | 1 | 1 | styles/classroom.css | text | `--sx-text-secondary` #80624e | 10.46 | 距离过远，先不要替换 |
| `#705b2a0e` | 0.05 | 1 | styles/classroom.css | shadow | `--sx-text-secondary` #80624e | 12.02 | 阴影透明度，染到 --sx-shadow |
| `#64605b` | 1 | 1 | styles/studio.scss | background | `--sx-text-secondary` #80624e | 12.12 | 距离过远，先不要替换 |
| `#777` | 1 | 1 | styles/classroom.css | border | `--sx-text-secondary` #80624e | 15.45 | 距离过远，先不要替换 |
| `white` | 1 | 11 | App.vue、components/HomePage.vue、components/Sidebar.vue、components/StoryJourney.vue、styles/classroom.css、styles/studio.scss | background、border、shadow | `--sx-white` #ffffff | 0.00 | 同色，直接替换 |
| `#fff` | 1 | 9 | App.vue、components/HomePage.vue、components/StoryJourney.vue、components/StoryTools.vue、components/VoiceInput.vue、styles/studio.scss | border、shadow、text、background | `--sx-white` #ffffff | 0.00 | 同色，直接替换 |
| `#ffffffb0` | 0.69 | 1 | App.vue | border | `--sx-white` #ffffff | 0.00 | 同色，直接替换 |
| `rgba(255,255,255,0.48)` | 0.48 | 1 | components/HomePage.vue | other | `--sx-white` #ffffff | 0.00 | 同色，直接替换 |
| `rgba(255,255,255,0.95)` | 0.95 | 1 | components/HomePage.vue | text | `--sx-white` #ffffff | 0.00 | 同色，直接替换 |
| `rgba(255,255,255,0.98)` | 0.98 | 1 | components/HomePage.vue | other | `--sx-white` #ffffff | 0.00 | 同色，直接替换 |
| `rgba(255,255,255,0.44)` | 0.44 | 1 | components/HomePage.vue | text | `--sx-white` #ffffff | 0.00 | 同色，直接替换 |
| `rgba(255,255,255,0.88)` | 0.88 | 1 | components/HomePage.vue | border | `--sx-white` #ffffff | 0.00 | 同色，直接替换 |
| `rgba(255,255,255,.03)` | 0.03 | 1 | components/StartChatPage.vue | background | `--sx-white` #ffffff | 0.00 | 同色，直接替换 |
| `#ffffff30` | 0.19 | 1 | styles/studio.scss | shadow | `--sx-white` #ffffff | 0.00 | 阴影透明度，染到 --sx-shadow |
| `#ffffff` | 1 | 1 | styles/tokens.scss | other | `--sx-white` #ffffff | 0.00 | 同色，直接替换 |
| `#fffdfa80` | 0.50 | 1 | components/AccountDialog.vue | border | `--sx-white` #ffffff | 1.66 | 近似归并 |
| `#a86732` | 1 | 2 | styles/studio.scss、styles/tokens.scss | border、other | `--sx-wood` #a86732 | 0.00 | 同色，直接替换 |
| `#a96732` | 1 | 1 | styles/studio.scss | gradient | `--sx-wood` #a86732 | 0.28 | 同色，直接替换 |
| `#a76732` | 1 | 1 | styles/studio.scss | border | `--sx-wood` #a86732 | 0.28 | 同色，直接替换 |
| `#a8662e` | 1 | 1 | styles/studio.scss | shadow | `--sx-wood` #a86732 | 0.70 | 同色，直接替换 |
| `#a56e3633` | 0.20 | 1 | styles/tokens.scss | other | `--sx-wood` #a86732 | 3.48 | 近似归并 |
| `#ad7138` | 1 | 1 | styles/studio.scss | border | `--sx-wood` #a86732 | 3.79 | 近似归并 |
| `#a26f45` | 1 | 1 | styles/studio.scss | border | `--sx-wood` #a86732 | 4.06 | 近似归并 |
| `#a86641` | 1 | 1 | styles/studio.scss | text | `--sx-wood` #a86732 | 4.52 | 近似归并 |
| `#b5733d` | 1 | 1 | styles/studio.scss | shadow | `--sx-wood` #a86732 | 4.61 | 近似归并 |
| `#95602f` | 1 | 1 | components/HomePage.vue | shadow | `--sx-wood` #a86732 | 4.88 | 近似归并 |
| `#b8753f` | 1 | 1 | styles/studio.scss | gradient | `--sx-wood` #a86732 | 5.44 | 谨慎归并 |
| `#b9783d` | 1 | 1 | components/HomePage.vue | gradient | `--sx-wood` #a86732 | 6.43 | 谨慎归并 |
| `#a97051` | 1 | 2 | components/ClassroomResearchPage.vue | border | `--sx-wood` #a86732 | 6.58 | 插画不替换 |
| `#9a684b` | 1 | 1 | components/HomePage.vue | text | `--sx-wood` #a86732 | 6.67 | 谨慎归并 |
| `#8e5a2d32` | 0.20 | 1 | styles/studio.scss | gradient | `--sx-wood` #a86732 | 6.97 | 谨慎归并 |
| `#8e592025` | 0.15 | 1 | styles/studio.scss | gradient | `--sx-wood` #a86732 | 7.47 | 谨慎归并 |
| `#8d572c35` | 0.21 | 1 | styles/studio.scss | other | `--sx-wood` #a86732 | 7.67 | 谨慎归并 |
| `#936f44` | 1 | 1 | styles/classroom.css | background | `--sx-wood` #a86732 | 7.78 | 谨慎归并 |
| `#8b57251c` | 0.11 | 1 | styles/studio.scss | gradient | `--sx-wood` #a86732 | 7.98 | 谨慎归并 |
| `#bd8042` | 1 | 1 | styles/studio.scss | gradient | `--sx-wood` #a86732 | 9.08 | 谨慎归并 |
| `#7e412c` | 1 | 2 | styles/studio.scss、styles/tokens.scss | text、other | `--sx-wood-deep` #7e412c | 0.00 | 同色，直接替换 |
| `#7a3c2520` | 0.13 | 1 | styles/studio.scss | shadow | `--sx-wood-deep` #7e412c | 1.76 | 阴影透明度，染到 --sx-shadow |
| `#7d321e` | 1 | 1 | components/HomePage.vue | text | `--sx-wood-deep` #7e412c | 4.30 | 近似归并 |
| `#8b361e` | 1 | 1 | components/HomePage.vue | text | `--sx-wood-deep` #7e412c | 4.78 | 近似归并 |
| `#85523d` | 1 | 1 | styles/studio.scss | text | `--sx-wood-deep` #7e412c | 5.40 | 谨慎归并 |
| `#8d523c` | 1 | 1 | components/StoryJourney.vue | border | `--sx-wood-deep` #7e412c | 5.62 | 谨慎归并 |
| `#663c29` | 1 | 1 | components/StoryTools.vue | text | `--sx-wood-deep` #7e412c | 5.87 | 谨慎归并 |
| `#7b5140` | 1 | 1 | styles/studio.scss | text | `--sx-wood-deep` #7e412c | 6.14 | 谨慎归并 |
| `#66412e` | 1 | 2 | components/StoryJourney.vue | text | `--sx-wood-deep` #7e412c | 6.71 | 谨慎归并 |
| `#642f20` | 1 | 1 | components/HomePage.vue | background | `--sx-wood-deep` #7e412c | 6.92 | 谨慎归并 |
| `#6a4938` | 1 | 1 | components/StoryJourney.vue | text | `--sx-wood-deep` #7e412c | 7.61 | 谨慎归并 |
| `#642918` | 1 | 1 | components/HomePage.vue | text | `--sx-wood-deep` #7e412c | 7.75 | 谨慎归并 |
| `#dca771` | 1 | 2 | styles/studio.scss、styles/tokens.scss | shadow、other | `--sx-wood-light` #dca771 | 0.00 | 同色，直接替换 |
| `#d6a56b` | 1 | 1 | styles/studio.scss | gradient | `--sx-wood-light` #dca771 | 2.00 | 近似归并 |
| `#d3a068` | 1 | 1 | styles/studio.scss | gradient | `--sx-wood-light` #dca771 | 2.30 | 近似归并 |
| `#db9e63` | 1 | 1 | styles/studio.scss | border | `--sx-wood-light` #dca771 | 2.83 | 近似归并 |
| `#e2b480` | 1 | 1 | components/ClassroomResearchPage.vue | background | `--sx-wood-light` #dca771 | 3.61 | 插画不替换 |
| `#d7ad84` | 1 | 1 | components/ClassroomResearchPage.vue | border | `--sx-wood-light` #dca771 | 3.79 | 插画不替换 |
| `#e4b57f` | 1 | 1 | styles/studio.scss | gradient | `--sx-wood-light` #dca771 | 3.81 | 近似归并 |
| `#e2ad66` | 1 | 1 | components/HomePage.vue | gradient | `--sx-wood-light` #dca771 | 4.21 | 近似归并 |
| `rgba(201,160,106,0.28)` | 0.28 | 1 | components/HomePage.vue | border | `--sx-wood-light` #dca771 | 4.42 | 近似归并 |
| `#cf9b70` | 1 | 1 | components/ClassroomResearchPage.vue | border | `--sx-wood-light` #dca771 | 4.43 | 插画不替换 |
| `#c99762` | 1 | 1 | styles/studio.scss | background | `--sx-wood-light` #dca771 | 4.84 | 近似归并 |
| `#cca97c` | 1 | 1 | styles/classroom.css | border | `--sx-wood-light` #dca771 | 4.86 | 近似归并 |
| `rgba(196,157,111,0.28)` | 0.28 | 1 | components/HomePage.vue | border | `--sx-wood-light` #dca771 | 5.17 | 谨慎归并 |
| `#ccaa7330` | 0.19 | 1 | styles/studio.scss | other | `--sx-wood-light` #dca771 | 5.80 | 谨慎归并 |
| `#c1a078` | 1 | 1 | components/ClassroomResearchPage.vue | background | `--sx-wood-light` #dca771 | 6.34 | 插画不替换 |
| `#efb38b` | 1 | 1 | styles/studio.scss | border | `--sx-wood-light` #dca771 | 6.35 | 谨慎归并 |
| `rgba(190,145,88,0.3)` | 0.30 | 1 | components/HomePage.vue | border | `--sx-wood-light` #dca771 | 7.52 | 谨慎归并 |
| `#c38c52` | 1 | 1 | styles/studio.scss | border | `--sx-wood-light` #dca771 | 7.93 | 谨慎归并 |
| `#c7864d` | 1 | 1 | styles/studio.scss | shadow | `--sx-wood-light` #dca771 | 9.46 | 谨慎归并 |
| `#f4b090` | 1 | 1 | styles/studio.scss | shadow | `--sx-wood-light` #dca771 | 9.60 | 谨慎归并 |

## 圆角对照表

阶梯是 4 / 8 / 12 / 16 / 20 / 24 / 30，加上胶囊 999px 和正圆 50%。单值 px 取绝对差最小的一档；差相同取较小的一档。差超过 4px，或多值、cqw、百分比，视为造型，不自动替换。

| 原值 | 次数 | 文件 | 目标 | 差值 px | 依据 |
| --- | ---: | --- | --- | ---: | --- |
| `50%` | 18 | App.vue、components/HomePage.vue、components/Sidebar.vue、components/StoryJourney.vue、components/StoryTools.vue、styles/classroom.css、styles/studio.scss | `--sx-radius-full` | 0 | 同阶 |
| `999px` | 17 | App.vue、components/HomePage.vue、components/Sidebar.vue、components/StoryJourney.vue、components/StoryTools.vue、components/VoiceInput.vue、styles/studio.scss | `--sx-radius-pill` | 0 | 同阶 |
| `12px` | 15 | components/AccountDialog.vue、components/HomePage.vue、components/StoryJourney.vue、components/StoryTools.vue、styles/classroom.css、styles/studio.scss | `--sx-radius-md` | 0 | 同阶 |
| `14px` | 9 | App.vue、components/AccountDialog.vue、components/StoryJourney.vue、components/StoryTools.vue、styles/classroom.css、styles/studio.scss | `--sx-radius-md` | 2 | 最近阶梯；差相同取较小一档 |
| `10px` | 9 | components/AccountDialog.vue、components/HomePage.vue、components/StoryJourney.vue、styles/classroom.css、styles/studio.scss | `--sx-radius-sm` | 2 | 最近阶梯；差相同取较小一档 |
| `5px` | 6 | components/Sidebar.vue、styles/classroom.css、styles/studio.scss | `--sx-radius-xs` | 1 | 最近阶梯；差相同取较小一档 |
| `22px` | 5 | App.vue、components/Sidebar.vue、styles/studio.scss | `--sx-radius-xl` | 2 | 最近阶梯；差相同取较小一档 |
| `8px` | 5 | styles/classroom.css、styles/studio.scss | `--sx-radius-sm` | 0 | 同阶 |
| `20px` | 4 | App.vue、components/HomePage.vue、components/StoryJourney.vue | `--sx-radius-xl` | 0 | 同阶 |
| `18px` | 4 | components/HomePage.vue、styles/studio.scss | `--sx-radius-lg` | 2 | 最近阶梯；差相同取较小一档 |
| `16px` | 4 | components/Sidebar.vue、components/StoryJourney.vue、components/StoryTools.vue、styles/studio.scss | `--sx-radius-lg` | 0 | 同阶 |
| `24px` | 3 | components/AccountDialog.vue、components/StartChatPage.vue | `--sx-radius-2xl` | 0 | 同阶 |
| `9px` | 3 | components/HomePage.vue、styles/studio.scss | `--sx-radius-sm` | 1 | 最近阶梯；差相同取较小一档 |
| `6px` | 3 | components/HomePage.vue、styles/classroom.css、styles/studio.scss | `--sx-radius-xs` | 2 | 最近阶梯；差相同取较小一档 |
| `7px` | 3 | styles/classroom.css、styles/studio.scss | `--sx-radius-sm` | 1 | 最近阶梯；差相同取较小一档 |
| `4px` | 3 | styles/studio.scss | `--sx-radius-xs` | 0 | 同阶 |
| `1.43062cqw` | 2 | components/AccountDialog.vue | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `1.21602cqw` | 2 | components/AccountDialog.vue | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `100px` | 2 | components/HomePage.vue | `--sx-radius-pill` | 造型 | 近似胶囊，替换时改成 pill |
| `43px` | 1 | components/AccountDialog.vue | `--sx-radius-3xl` | 13 | 超过 4px，先不要硬套 |
| `inherit` | 1 | components/AccountDialog.vue | `保持 inherit` | — | 继承 |
| `2px` | 1 | components/AccountDialog.vue | `--sx-radius-xs` | 2 | 最近阶梯；差相同取较小一档 |
| `3.07582cqw` | 1 | components/AccountDialog.vue | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `3.07582cqw 0 0 3.07582cqw` | 1 | components/AccountDialog.vue | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `0 3.07582cqw 3.07582cqw 0` | 1 | components/AccountDialog.vue | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `0 5px 5px 0` | 1 | components/AccountDialog.vue | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `24px 24px 0 0` | 1 | components/AccountDialog.vue | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `0 0 24px 24px` | 1 | components/AccountDialog.vue | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `7px 8px 12px 10px` | 1 | components/HomePage.vue | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `11px` | 1 | components/HomePage.vue | `--sx-radius-md` | 1 | 最近阶梯；差相同取较小一档 |
| `24px 24px 24px 7px` | 1 | components/HomePage.vue | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `50px` | 1 | components/HomePage.vue | `--sx-radius-3xl` | 20 | 超过 4px，先不要硬套 |
| `24px 24px 24px 6px` | 1 | components/StoryJourney.vue | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `15px` | 1 | components/StoryJourney.vue | `--sx-radius-lg` | 1 | 最近阶梯；差相同取较小一档 |
| `25px` | 1 | components/StoryTools.vue | `--sx-radius-2xl` | 1 | 最近阶梯；差相同取较小一档 |
| `17px` | 1 | components/StoryTools.vue | `--sx-radius-lg` | 1 | 最近阶梯；差相同取较小一档 |
| `0` | 1 | styles/classroom.css | `0` | 0 | 直角，不进阶梯 |
| `0 7px 7px 0` | 1 | styles/classroom.css | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `12px 18px 5px 5px` | 1 | styles/studio.scss | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `28px 30px 24px 24px` | 1 | styles/studio.scss | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `3px` | 1 | styles/studio.scss | `--sx-radius-xs` | 1 | 最近阶梯；差相同取较小一档 |
| `25px 28px 18px 18px` | 1 | styles/studio.scss | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |
| `12px 12px 0 0` | 1 | styles/studio.scss | `造型特例` | — | 多值、百分比或 cqw，留在组件里 |

## 阴影对照

按最大模糊半径归到四档。颜色不在这一步改，染色统一理解成 `--sx-shadow` 的暖棕加不同透明度。带 `inset` 的细线是纸片内描边，不并进投影。

| 原值 | 次数 | 文件 | 目标 |
| --- | ---: | --- | --- |
| `0 5px 18px #70552b1a` | 2 | components/HomePage.vue | `--sx-shadow-md`（卡片阴影） |
| `var(--studio-paper-shadow)` | 2 | styles/studio.scss | `已是变量`（保持） |
| `0 7px 13px #65401f25` | 2 | styles/studio.scss | `--sx-shadow-md`（卡片阴影） |
| `0 5px 20px #59442b20` | 1 | App.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 5px 18px #59442b18` | 1 | App.vue | `--sx-shadow-md`（卡片阴影） |
| `0 3px 15px #654a2922` | 1 | App.vue | `--sx-shadow-md`（卡片阴影） |
| `0 25px 65px #75634638` | 1 | components/AccountDialog.vue | `--sx-shadow-overlay`（模糊很大，对应弹窗） |
| `inset 0 0 0 4px #eeeadf` | 1 | components/AccountDialog.vue | `--sx-shadow-inset`（内描边，留在组件） |
| `0 0 0 3px #94a76b26` | 1 | components/AccountDialog.vue | `--sx-shadow-sm`（轻阴影） |
| `0 14px 24px #73833d26` | 1 | components/AccountDialog.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 16px 28px #73833d40` | 1 | components/AccountDialog.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 10px 26px rgba(91, 59, 25, 0.12), inset 0 0 0 2px rgba(255, 255, 255, 0.48)` | 1 | components/HomePage.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 3px 10px rgba(99, 64, 31, 0.07)` | 1 | components/HomePage.vue | `--sx-shadow-md`（卡片阴影） |
| `0 16px 50px rgba(87, 51, 24, 0.22)` | 1 | components/HomePage.vue | `--sx-shadow-overlay`（模糊很大，对应弹窗） |
| `0 9px 20px rgba(90, 55, 21, 0.15)` | 1 | components/HomePage.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 2px 4px rgba(76, 46, 20, 0.25)` | 1 | components/HomePage.vue | `--sx-shadow-sm`（轻阴影） |
| `0 6px 14px rgba(107, 71, 37, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.95)` | 1 | components/HomePage.vue | `--sx-shadow-md`（卡片阴影） |
| `0 8px 18px rgba(92, 113, 54, 0.16), inset 0 0 0 2px rgba(154, 182, 100, 0.12)` | 1 | components/HomePage.vue | `--sx-shadow-md`（卡片阴影） |
| `0 10px 25px rgba(98, 59, 29, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.98)` | 1 | components/HomePage.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 5px 14px rgba(85, 112, 50, 0.29), inset 0 1px 1px rgba(255, 255, 255, 0.44)` | 1 | components/HomePage.vue | `--sx-shadow-md`（卡片阴影） |
| `0 15px 40px #6c4e2824` | 1 | components/HomePage.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 7px 20px #6d4f2d20` | 1 | components/HomePage.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 10px 30px #674a2929` | 1 | components/HomePage.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 0 0 7px #eab5a255` | 1 | components/HomePage.vue | `--sx-shadow-sm`（轻阴影） |
| `0 14px 36px -18px rgba(112,70,42,.28)` | 1 | components/Sidebar.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 9px 16px -9px rgba(113,137,70,.65)` | 1 | components/Sidebar.vue | `--sx-shadow-md`（卡片阴影） |
| `12px 0 40px rgba(80,50,30,.25)` | 1 | components/Sidebar.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 5px 18px #7753360b` | 1 | components/StoryJourney.vue | `--sx-shadow-md`（卡片阴影） |
| `0 12px 35px #77533619` | 1 | components/StoryJourney.vue | `--sx-shadow-lg`（大纸片阴影） |
| `0 20px 55px #4c302d55` | 1 | components/StoryTools.vue | `--sx-shadow-overlay`（模糊很大，对应弹窗） |
| `0 9px 28px #705b2a0e` | 1 | styles/classroom.css | `--sx-shadow-lg`（大纸片阴影） |
| `0 20px 60px #30241433` | 1 | styles/classroom.css | `--sx-shadow-overlay`（模糊很大，对应弹窗） |
| `none` | 1 | styles/classroom.css | `--sx-shadow-sm`（轻阴影） |
| `0 0 0 1px #e9a27f, inset 0 0 0 3px #ffffff30, 0 7px 15px #8d572c35` | 1 | styles/studio.scss | `--sx-shadow-md`（卡片阴影） |
| `0 0 0 2px #f4b090,0 8px 20px #8d572c40` | 1 | styles/studio.scss | `--sx-shadow-lg`（大纸片阴影） |
| `0 8px 10px #6b411433, inset 0 0 0 3px #fff1d743` | 1 | styles/studio.scss | `--sx-shadow-md`（卡片阴影） |
| `0 3px 5px #7a3c2520` | 1 | styles/studio.scss | `--sx-shadow-sm`（轻阴影） |
| `0 8px 18px #6c461d2c,inset 0 0 0 4px #e8d5b34d` | 1 | styles/studio.scss | `--sx-shadow-md`（卡片阴影） |
| `inset 0 0 0 1px #ffe0bf` | 1 | styles/studio.scss | `--sx-shadow-inset`（内描边，留在组件） |
| `inset 0 0 0 3px #f0c18f5e,inset 0 0 16px #5f351e42,0 10px 20px #5f391c30` | 1 | styles/studio.scss | `--sx-shadow-lg`（大纸片阴影） |
| `0 5px 8px #73421f45` | 1 | styles/studio.scss | `--sx-shadow-sm`（轻阴影） |
| `0 12px 22px #623c1f2f` | 1 | styles/studio.scss | `--sx-shadow-lg`（大纸片阴影） |
| `0 0 0 3px #f9f3df,0 12px 22px #623c1f2f` | 1 | styles/studio.scss | `--sx-shadow-lg`（大纸片阴影） |
| `0 0 0 3px #fff8e8` | 1 | styles/studio.scss | `--sx-shadow-sm`（轻阴影） |
| `0 5px 12px #60411d4d` | 1 | styles/studio.scss | `--sx-shadow-md`（卡片阴影） |
| `0 10px 22px #68431d30,inset 0 0 0 4px #ead8b956,inset 0 0 22px #ccaa7330` | 1 | styles/studio.scss | `--sx-shadow-lg`（大纸片阴影） |
| `0 3px 6px #687f3730` | 1 | styles/studio.scss | `--sx-shadow-sm`（轻阴影） |
| `inset 0 0 0 4px #f0c48c50,inset 0 0 18px #6f421e33,0 12px 17px #6b45122b` | 1 | styles/studio.scss | `--sx-shadow-md`（卡片阴影） |
| `2px 3px 2px #633b174d` | 1 | styles/studio.scss | `--sx-shadow-sm`（轻阴影） |
| `0 8px 25px #75451f40` | 1 | styles/studio.scss | `--sx-shadow-lg`（大纸片阴影） |
| `0 25px 80px #3c251b66` | 1 | styles/studio.scss | `--sx-shadow-overlay`（模糊很大，对应弹窗） |

## 语义色对比度

正文 AA 是 4.5:1。大字指常规不少于 24px，或加粗不少于 18.7px，AA 是 3:1。`studio-green` 和 `sidebar-end` 是现网用色，不是新 token。

| 文字 | 背景 | 对比度 | 正文 AA | 大字 AA |
| --- | --- | ---: | --- | --- |
| `--sx-text` `#432719` | `--sx-bg` `#f6ead5` | 11.44 | 达标 | 达标 |
| `--sx-text` `#432719` | `--sx-surface` `#fffaf0` | 13.08 | 达标 | 达标 |
| `--sx-text` `#432719` | `--sx-paper` `#fffdf6` | 13.37 | 达标 | 达标 |
| `--sx-text` `#432719` | `--sx-green-soft` `#e9efd8` | 11.54 | 达标 | 达标 |
| `--sx-text` `#432719` | `--sx-coral-soft` `#f7dfd5` | 10.68 | 达标 | 达标 |
| `--sx-text` `#432719` | `--sx-danger-soft` `#fff5e9` | 12.63 | 达标 | 达标 |
| `--sx-text` `#432719` | `--sx-green` `#9eb968` | 6.22 | 达标 | 达标 |
| `--sx-text` `#432719` | `--sx-green-deep` `#78954d` | 4.02 | 不达标 | 达标 |
| `--sx-text` `#432719` | `--sx-green-ink` `#697f49` | 3.07 | 不达标 | 达标 |
| `--sx-text` `#432719` | `--sx-coral` `#f58b68` | 5.69 | 达标 | 达标 |
| `--sx-text` `#432719` | `--sx-studio-green` `#93aa60` | 5.29 | 达标 | 达标 |
| `--sx-text` `#432719` | `--sx-sidebar-end` `#c5d28d` | 8.41 | 达标 | 达标 |
| `--sx-text-secondary` `#80624e` | `--sx-bg` `#f6ead5` | 4.68 | 达标 | 达标 |
| `--sx-text-secondary` `#80624e` | `--sx-surface` `#fffaf0` | 5.35 | 达标 | 达标 |
| `--sx-text-secondary` `#80624e` | `--sx-paper` `#fffdf6` | 5.47 | 达标 | 达标 |
| `--sx-text-secondary` `#80624e` | `--sx-green-soft` `#e9efd8` | 4.72 | 达标 | 达标 |
| `--sx-text-secondary` `#80624e` | `--sx-coral-soft` `#f7dfd5` | 4.36 | 不达标 | 达标 |
| `--sx-text-secondary` `#80624e` | `--sx-danger-soft` `#fff5e9` | 5.16 | 达标 | 达标 |
| `--sx-text-secondary` `#80624e` | `--sx-green` `#9eb968` | 2.54 | 不达标 | 不达标 |
| `--sx-text-secondary` `#80624e` | `--sx-green-deep` `#78954d` | 1.64 | 不达标 | 不达标 |
| `--sx-text-secondary` `#80624e` | `--sx-green-ink` `#697f49` | 1.25 | 不达标 | 不达标 |
| `--sx-text-secondary` `#80624e` | `--sx-coral` `#f58b68` | 2.32 | 不达标 | 不达标 |
| `--sx-text-secondary` `#80624e` | `--sx-studio-green` `#93aa60` | 2.16 | 不达标 | 不达标 |
| `--sx-text-secondary` `#80624e` | `--sx-sidebar-end` `#c5d28d` | 3.44 | 不达标 | 达标 |
| `--sx-text-muted` `#a58d78` | `--sx-bg` `#f6ead5` | 2.64 | 不达标 | 不达标 |
| `--sx-text-muted` `#a58d78` | `--sx-surface` `#fffaf0` | 3.02 | 不达标 | 达标 |
| `--sx-text-muted` `#a58d78` | `--sx-paper` `#fffdf6` | 3.09 | 不达标 | 达标 |
| `--sx-text-muted` `#a58d78` | `--sx-green-soft` `#e9efd8` | 2.66 | 不达标 | 不达标 |
| `--sx-text-muted` `#a58d78` | `--sx-coral-soft` `#f7dfd5` | 2.47 | 不达标 | 不达标 |
| `--sx-text-muted` `#a58d78` | `--sx-danger-soft` `#fff5e9` | 2.92 | 不达标 | 不达标 |
| `--sx-text-muted` `#a58d78` | `--sx-green` `#9eb968` | 1.44 | 不达标 | 不达标 |
| `--sx-text-muted` `#a58d78` | `--sx-green-deep` `#78954d` | 1.08 | 不达标 | 不达标 |
| `--sx-text-muted` `#a58d78` | `--sx-green-ink` `#697f49` | 1.41 | 不达标 | 不达标 |
| `--sx-text-muted` `#a58d78` | `--sx-coral` `#f58b68` | 1.31 | 不达标 | 不达标 |
| `--sx-text-muted` `#a58d78` | `--sx-studio-green` `#93aa60` | 1.22 | 不达标 | 不达标 |
| `--sx-text-muted` `#a58d78` | `--sx-sidebar-end` `#c5d28d` | 1.94 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-bg` `#f6ead5` | 1.84 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-surface` `#fffaf0` | 2.10 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-paper` `#fffdf6` | 2.15 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-green-soft` `#e9efd8` | 1.86 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-coral-soft` `#f7dfd5` | 1.72 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-danger-soft` `#fff5e9` | 2.03 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-green` `#9eb968` | 1.00 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-green-deep` `#78954d` | 1.55 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-green-ink` `#697f49` | 2.03 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-coral` `#f58b68` | 1.09 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-studio-green` `#93aa60` | 1.18 | 不达标 | 不达标 |
| `--sx-green` `#9eb968` | `--sx-sidebar-end` `#c5d28d` | 1.35 | 不达标 | 不达标 |
| `--sx-green-deep` `#78954d` | `--sx-bg` `#f6ead5` | 2.84 | 不达标 | 不达标 |
| `--sx-green-deep` `#78954d` | `--sx-surface` `#fffaf0` | 3.25 | 不达标 | 达标 |
| `--sx-green-deep` `#78954d` | `--sx-paper` `#fffdf6` | 3.33 | 不达标 | 达标 |
| `--sx-green-deep` `#78954d` | `--sx-green-soft` `#e9efd8` | 2.87 | 不达标 | 不达标 |
| `--sx-green-deep` `#78954d` | `--sx-coral-soft` `#f7dfd5` | 2.65 | 不达标 | 不达标 |
| `--sx-green-deep` `#78954d` | `--sx-danger-soft` `#fff5e9` | 3.14 | 不达标 | 达标 |
| `--sx-green-deep` `#78954d` | `--sx-green` `#9eb968` | 1.55 | 不达标 | 不达标 |
| `--sx-green-deep` `#78954d` | `--sx-green-deep` `#78954d` | 1.00 | 不达标 | 不达标 |
| `--sx-green-deep` `#78954d` | `--sx-green-ink` `#697f49` | 1.31 | 不达标 | 不达标 |
| `--sx-green-deep` `#78954d` | `--sx-coral` `#f58b68` | 1.41 | 不达标 | 不达标 |
| `--sx-green-deep` `#78954d` | `--sx-studio-green` `#93aa60` | 1.32 | 不达标 | 不达标 |
| `--sx-green-deep` `#78954d` | `--sx-sidebar-end` `#c5d28d` | 2.09 | 不达标 | 不达标 |
| `--sx-green-ink` `#697f49` | `--sx-bg` `#f6ead5` | 3.73 | 不达标 | 达标 |
| `--sx-green-ink` `#697f49` | `--sx-surface` `#fffaf0` | 4.26 | 不达标 | 达标 |
| `--sx-green-ink` `#697f49` | `--sx-paper` `#fffdf6` | 4.36 | 不达标 | 达标 |
| `--sx-green-ink` `#697f49` | `--sx-green-soft` `#e9efd8` | 3.76 | 不达标 | 达标 |
| `--sx-green-ink` `#697f49` | `--sx-coral-soft` `#f7dfd5` | 3.48 | 不达标 | 达标 |
| `--sx-green-ink` `#697f49` | `--sx-danger-soft` `#fff5e9` | 4.12 | 不达标 | 达标 |
| `--sx-green-ink` `#697f49` | `--sx-green` `#9eb968` | 2.03 | 不达标 | 不达标 |
| `--sx-green-ink` `#697f49` | `--sx-green-deep` `#78954d` | 1.31 | 不达标 | 不达标 |
| `--sx-green-ink` `#697f49` | `--sx-green-ink` `#697f49` | 1.00 | 不达标 | 不达标 |
| `--sx-green-ink` `#697f49` | `--sx-coral` `#f58b68` | 1.85 | 不达标 | 不达标 |
| `--sx-green-ink` `#697f49` | `--sx-studio-green` `#93aa60` | 1.72 | 不达标 | 不达标 |
| `--sx-green-ink` `#697f49` | `--sx-sidebar-end` `#c5d28d` | 2.74 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-bg` `#f6ead5` | 2.01 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-surface` `#fffaf0` | 2.30 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-paper` `#fffdf6` | 2.35 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-green-soft` `#e9efd8` | 2.03 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-coral-soft` `#f7dfd5` | 1.88 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-danger-soft` `#fff5e9` | 2.22 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-green` `#9eb968` | 1.09 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-green-deep` `#78954d` | 1.41 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-green-ink` `#697f49` | 1.85 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-coral` `#f58b68` | 1.00 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-studio-green` `#93aa60` | 1.08 | 不达标 | 不达标 |
| `--sx-coral` `#f58b68` | `--sx-sidebar-end` `#c5d28d` | 1.48 | 不达标 | 不达标 |
| `--sx-coral-deep` `#c56340` | `--sx-bg` `#f6ead5` | 3.37 | 不达标 | 达标 |
| `--sx-coral-deep` `#c56340` | `--sx-surface` `#fffaf0` | 3.86 | 不达标 | 达标 |
| `--sx-coral-deep` `#c56340` | `--sx-paper` `#fffdf6` | 3.94 | 不达标 | 达标 |
| `--sx-coral-deep` `#c56340` | `--sx-green-soft` `#e9efd8` | 3.40 | 不达标 | 达标 |
| `--sx-coral-deep` `#c56340` | `--sx-coral-soft` `#f7dfd5` | 3.15 | 不达标 | 达标 |
| `--sx-coral-deep` `#c56340` | `--sx-danger-soft` `#fff5e9` | 3.72 | 不达标 | 达标 |
| `--sx-coral-deep` `#c56340` | `--sx-green` `#9eb968` | 1.83 | 不达标 | 不达标 |
| `--sx-coral-deep` `#c56340` | `--sx-green-deep` `#78954d` | 1.19 | 不达标 | 不达标 |
| `--sx-coral-deep` `#c56340` | `--sx-green-ink` `#697f49` | 1.11 | 不达标 | 不达标 |
| `--sx-coral-deep` `#c56340` | `--sx-coral` `#f58b68` | 1.68 | 不达标 | 不达标 |
| `--sx-coral-deep` `#c56340` | `--sx-studio-green` `#93aa60` | 1.56 | 不达标 | 不达标 |
| `--sx-coral-deep` `#c56340` | `--sx-sidebar-end` `#c5d28d` | 2.48 | 不达标 | 不达标 |
| `--sx-danger` `#a4503d` | `--sx-bg` `#f6ead5` | 4.65 | 达标 | 达标 |
| `--sx-danger` `#a4503d` | `--sx-surface` `#fffaf0` | 5.32 | 达标 | 达标 |
| `--sx-danger` `#a4503d` | `--sx-paper` `#fffdf6` | 5.44 | 达标 | 达标 |
| `--sx-danger` `#a4503d` | `--sx-green-soft` `#e9efd8` | 4.69 | 达标 | 达标 |
| `--sx-danger` `#a4503d` | `--sx-coral-soft` `#f7dfd5` | 4.34 | 不达标 | 达标 |
| `--sx-danger` `#a4503d` | `--sx-danger-soft` `#fff5e9` | 5.14 | 达标 | 达标 |
| `--sx-danger` `#a4503d` | `--sx-green` `#9eb968` | 2.53 | 不达标 | 不达标 |
| `--sx-danger` `#a4503d` | `--sx-green-deep` `#78954d` | 1.64 | 不达标 | 不达标 |
| `--sx-danger` `#a4503d` | `--sx-green-ink` `#697f49` | 1.25 | 不达标 | 不达标 |
| `--sx-danger` `#a4503d` | `--sx-coral` `#f58b68` | 2.31 | 不达标 | 不达标 |
| `--sx-danger` `#a4503d` | `--sx-studio-green` `#93aa60` | 2.15 | 不达标 | 不达标 |
| `--sx-danger` `#a4503d` | `--sx-sidebar-end` `#c5d28d` | 3.42 | 不达标 | 达标 |
| `--sx-inverse` `#fffaf1` | `--sx-bg` `#f6ead5` | 1.14 | 不达标 | 不达标 |
| `--sx-inverse` `#fffaf1` | `--sx-surface` `#fffaf0` | 1.00 | 不达标 | 不达标 |
| `--sx-inverse` `#fffaf1` | `--sx-paper` `#fffdf6` | 1.02 | 不达标 | 不达标 |
| `--sx-inverse` `#fffaf1` | `--sx-green-soft` `#e9efd8` | 1.13 | 不达标 | 不达标 |
| `--sx-inverse` `#fffaf1` | `--sx-coral-soft` `#f7dfd5` | 1.23 | 不达标 | 不达标 |
| `--sx-inverse` `#fffaf1` | `--sx-danger-soft` `#fff5e9` | 1.04 | 不达标 | 不达标 |
| `--sx-inverse` `#fffaf1` | `--sx-green` `#9eb968` | 2.11 | 不达标 | 不达标 |
| `--sx-inverse` `#fffaf1` | `--sx-green-deep` `#78954d` | 3.25 | 不达标 | 达标 |
| `--sx-inverse` `#fffaf1` | `--sx-green-ink` `#697f49` | 4.27 | 不达标 | 达标 |
| `--sx-inverse` `#fffaf1` | `--sx-coral` `#f58b68` | 2.30 | 不达标 | 不达标 |
| `--sx-inverse` `#fffaf1` | `--sx-studio-green` `#93aa60` | 2.48 | 不达标 | 不达标 |
| `--sx-inverse` `#fffaf1` | `--sx-sidebar-end` `#c5d28d` | 1.56 | 不达标 | 不达标 |
