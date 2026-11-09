# 素心阁本地数据库与持久化

本阶段使用 PostgreSQL、Prisma 和 NestJS 数据库模块，保存自定义角色与用户选择保留的聊天。数据规则见 [数据保存规则](./data-retention.md)。未配置数据库时，现有聊天仍可运行，数据库相关接口返回 `503`。

## 首次运行

在 PowerShell 中进入项目，安装依赖后执行本地初始化：

```powershell
Set-Location -LiteralPath 'E:\smart web\suxinge-home'
npm install
npm run db:setup
```

`db:setup` 生成本机开发用的随机数据库密码，将连接配置写入 `.env.database.local`，初始化 `.local/postgres` 中的真实 PostgreSQL，并应用已有迁移。重复运行应复用已有数据；若初始化发现冲突，应先查看提示，不能通过删除数据目录解决。

本地便携数据库只监听 `127.0.0.1:55432`。它通过 npm 的 `embedded-postgres` 包提供 PostgreSQL 原生程序，不需要先安装 Docker 或注册系统服务。密码、连接字符串、数据库文件均留在本地，不应提交到仓库。

另开一个终端启动 NestJS 后端：

```powershell
Set-Location -LiteralPath 'E:\smart web\suxinge-home'
npm start
```

前端使用另一个终端：

```powershell
Set-Location -LiteralPath 'E:\smart web\suxinge-home'
npm run dev
```

网页入口为 `http://127.0.0.1:5200`，后端入口为 `http://127.0.0.1:5190/api`。后端和 Prisma 命令读取同一份 `.env.database.local` 配置；系统中已设置的环境变量仍优先。AI 密钥继续使用已有环境配置。若后端早于数据库启动或迁移完成，完成初始化后请重启后端。

## 后续启动与停止

首次初始化成功后，也可以双击项目根目录的 `start-gateway.bat`：它会先启动已有的本地数据库，再启动 NestJS。前端仍可双击 `start-frontend.bat`。临时验证服务使用的 5191/5201 端口不属于正式入口。

```powershell
npm run db:start
```

`db:start` 使用 PostgreSQL 自带的 `pg_ctl` 在后台启动数据库，命令返回后可以关闭该终端。停止数据库使用：

```powershell
npm run db:stop
```

停止不会删除数据库文件。不要同时运行便携数据库与 Docker 数据库，它们默认使用相同端口。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `npm run db:setup` | 初始化本机连接配置、便携 PostgreSQL 和已有迁移 |
| `npm run db:start` | 在后台启动已有本地 PostgreSQL |
| `npm run db:stop` | 验证数据库归属后正常停止 PostgreSQL，保留数据 |
| `npm run db:status` | 查看本项目便携 PostgreSQL 的运行状态 |
| `npm run db:validate` | 校验 Prisma 数据模型 |
| `npm run db:generate` | 生成 Prisma Client |
| `npm run db:migrate` | 应用仓库中已有的数据库迁移 |
| `npm run db:purge` | 删除已过期的匿名身份、聊天和最小安全事件记录 |
| `npm run db:test` | 使用真实 PostgreSQL 验证持久化、隔离和删除流程 |
| `npm run auth:test` | 验证注册、登录、退出、账号隔离与会话撤销 |
| `npm run db:test:restart` | 重启本项目便携数据库，验证身份、角色与聊天仍保留；运行前先停止后端 |

日常运行不使用 `prisma migrate reset` 或 `prisma db push --accept-data-loss`。修改数据模型后应生成新的迁移文件并审阅 SQL，再应用到已有数据库。

## Docker 作为可选替代

已安装并运行 Docker 的电脑可以使用仓库中的 `compose.yaml`。先准备 `.env.database.local` 中的 `POSTGRES_USER`、`POSTGRES_PASSWORD`、`POSTGRES_DB` 与匹配的 `DATABASE_URL`，再执行：

```powershell
docker compose --env-file .env.database.local up -d
npm run db:migrate
```

停止 Docker 数据库：

```powershell
docker compose --env-file .env.database.local down
```

停止时保留命名卷。不要使用 `down -v`，它会删除数据库卷。便携数据库目录与 Docker 命名卷分别存储数据，切换运行方式不会自动迁移数据。

## 当前业务边界

- 浏览器以 HttpOnly、SameSite=Strict 的匿名 Cookie 标识访客，服务端只保存 Token 摘要；生产环境 Cookie 使用 Secure。
- 用户身份由服务端凭证确定，数据库接口不会信任请求体中的 `userId`。
- 聊天保存默认关闭。开启后才写入新会话和消息，关闭后立即清空现有聊天。
- 自定义角色由用户主动保存；它不依赖聊天保存开关。
- 匿名身份与会话的有效期为 30 天，使用时续期。过期身份清理时删除全部所属数据。
- `DELETE /api/me/data` 清空个人内容并关闭保存；`DELETE /api/me` 还删除当前匿名身份和凭证。
- 数据模型为作品预留结构，本阶段不自动存档信件、故事或图片。
- 后端数据库连接统一使用 UTC，页面按本地时间显示；保留期限不受 Windows 或 PostgreSQL 默认时区影响。

已接入用户名密码账号，详见 [账号与登录](./accounts.md)。Cookie 丢失后无法恢复未注册的访客记录；注册用户可在连接同一服务的其他设备重新登录，恢复该账号尚未过期的服务端数据。

## 取值约束

这些限制加在 PostgreSQL 上，不改列名，也不把列改成 Prisma 枚举。Prisma 7 还不能在 `schema.prisma` 里声明 `CHECK`；若把 `high-risk` 做成枚举，必须写成 `high_risk @map("high-risk")`，生成的客户端读出来会是 `high_risk`，和现有字符串字面量、安全分类接口不一致。因此列在 Prisma 模型里仍是 `String`，允许值由迁移里的 `CHECK` 保证。

| 列 | 数据库接受的值 | 约束 |
| --- | --- | --- |
| `messages.from` | `me`、`rabbit` | `messages_from_check`，已在 `202610170001_initial` 中创建 |
| `safety_events.level` | `high-risk` | `safety_events_level_check`，见 `202611090001_safety_event_value_checks` |
| `safety_events.action` | `blocked` | `safety_events_action_check`，见同一迁移 |
| `safety_events.channel` | 不限制 | 目前只有聊天写入 `chat`，但 `safetyEvent` 的入口参数仍是任意字符串 |
| `creations.kind` | 不限制 | 作品存档尚未接入；唯一插入是清理测试夹具，浏览器里的 `letter` / `picture` / `story` 不写入本表 |
| `conversations.roleId` | 不限制，且不加外键 | 存的是内置角色 id 或 `Role.key`，不是 `Role.id` |

分类器还会得到 `distress` 和 `normal`，这两类不会写入 `safety_events`。写信请求里的 `from` 只用于整理正文，不写入 `messages`。

`ADD CONSTRAINT` 会检查已有行。出现其他取值时迁移直接失败，不会改写或删除这些行。执行 `npm run db:migrate` 之前可以先查：

```sql
SELECT "level", count(*) FROM "safety_events" WHERE "level" IS DISTINCT FROM 'high-risk' GROUP BY 1;
SELECT "action", count(*) FROM "safety_events" WHERE "action" IS DISTINCT FROM 'blocked' GROUP BY 1;
```

有结果时先处理这些行，再重新迁移。空结果表示现有数据已经符合约束。

回滚只去掉本次新增的两个约束，不改已有行，也不动 `messages_from_check`。下面的语句是手工执行的，不能放进 `prisma migrate`，否则部署时会把刚加上的约束立刻删掉：

```sql
ALTER TABLE "safety_events" DROP CONSTRAINT IF EXISTS "safety_events_level_check";
ALTER TABLE "safety_events" DROP CONSTRAINT IF EXISTS "safety_events_action_check";
```

执行后这两列重新接受任意字符串。需要恢复限制时，重新执行迁移文件里的两条 `ADD CONSTRAINT`。同一段回滚也写在 `prisma/migrations/202611090001_safety_event_value_checks/migration.sql` 的注释中。

## 故障排查

`/api/health` 能返回，并不意味着数据库已经可用。检查数据库相关接口的返回、数据库进程和迁移结果。

| 现象 | 检查 |
| --- | --- |
| 数据库接口返回 `503` | 检查 `.env.database.local`、运行状态和迁移；数据库恢复后重启后端 |
| 连接被拒绝 | 先运行 `npm run db:start`，确认地址与端口一致 |
| 端口已被占用 | 检查是否已启动另一个便携或 Docker 实例；不要终止不明进程 |
| 认证失败 | 确认环境配置与初始化数据库时的凭据一致；只改环境变量不会修改数据库已有密码 |
| 提示表不存在 | 执行 `npm run db:migrate` |
| 找不到 Prisma Client | 执行 `npm run db:generate` |
| Windows 原生程序无法启动 | 检查 npm 安装日志、平台是否为 Windows x64 和 Visual C++ 运行库是否可用 |

排查时不要粘贴 `.env.database.local`、Cookie、API Key 或完整连接字符串。

启动脚本只管理项目内的固定数据目录，不覆盖已有环境文件，不自动修改已有数据库密码，不注册系统服务，也不终止占用端口的未知进程。日志位于 `.local/postgres.log`。数据库停止使用 `pg_ctl` 的正常关闭流程，保留文件以便下次启动。

## 依赖依据

本机 Node.js 24 属于 Prisma 7 官方支持范围；Prisma 7 使用 ESM，并通过 PostgreSQL driver adapter 建立直接数据库连接。具体依赖版本以 `package-lock.json` 为准。

- [Prisma 7 系统要求](https://www.prisma.io/docs/orm/v7/reference/system-requirements)
- [Prisma 7 升级与 driver adapter 配置](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7)
- [Prisma Client 配置](https://www.prisma.io/docs/orm/v7/prisma-client/setup-and-configuration/introduction)
- [embedded-postgres 作者仓库与 Windows 支持说明](https://github.com/leinelissen/embedded-postgres)

资料核对日期：2026-10-17。
