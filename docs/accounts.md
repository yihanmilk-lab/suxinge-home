# 账号与登录

本阶段提供用户名＋密码注册、登录、当前设备退出。账号、会话摘要及记录保存在本项目 PostgreSQL 中，不依赖浏览器 localStorage 作为服务端身份凭证。

## 使用方式

启动数据库、后端和前端后，打开页面上的账号入口。首次使用选择注册：用户名为 3–32 位英文字母、数字或下划线，不区分大小写；密码为 10–128 个字符，前后空格属于密码的一部分。请妥善保存密码，当前版本没有邮件、短信和密码找回功能。

注册会把当前访客升级成账号，保留该访客已主动保存在服务端的角色、记录和保存偏好。登录已有账号只载入该账号的数据，不会把其他访客或账号的记录自动合并进去。本机未上传的角色草稿、作品仍是本机数据，不会因为注册而自动上传。

聊天保存依然默认关闭，注册、登录不会替用户开启。到“记录与隐私”主动开启后，新聊天才入库。其他设备连接同一个素心阁服务并登录相同账号后，可以恢复服务端尚未过期的记录和已保存角色；不同电脑上互不相连的独立本地数据库不会自动同步。

退出仅撤销当前设备会话，不删除账号或记录，不退出其他设备。重新登录可以取回账号记录。当前最多保留 10 个设备会话，超过时撤销最旧会话。Cookie 无效或过期时按访客继续使用，需要重新登录才能读取账号数据。

## 接口

| 接口 | 请求／响应 |
| --- | --- |
| `GET /api/auth/me` | 返回当前账号或访客资料 |
| `POST /api/auth/register` | `{username,password}`；成功 `200` 并替换 Cookie |
| `POST /api/auth/login` | `{username,password}`；成功 `200` 并替换 Cookie |
| `POST /api/auth/logout` | JSON 请求 `{}`；成功 `{ok:true}` 并撤销当前 Cookie |

资料只包含 `id`、`authenticated`、`username`、`saveHistory`、`retentionDays`、`expiresAt`。访客 `username=null`；注册账号 `expiresAt=null`，不受访客 30 天身份过期清理影响。聊天本身仍按所选 1–365 天保留期限到期。

输入错误 `400`，登录凭据不正确统一 `401`，重复用户名 `409`，尝试过多 `429`，数据库不可用 `503`。注册和登录使用显式 DTO 白名单；凭据不会放进 URL、日志或响应。

## 安全与边界

- 密码使用 Node.js 异步 scrypt，随机 16 字节盐，`N=32768/r=8/p=3`，64 字节派生结果；不存储明文或可解密密码。参数依据 [OWASP 密码存储指南](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)；API 依据 [Node.js scrypt 文档](https://nodejs.org/api/crypto.html#cryptoscryptpassword-salt-keylen-options-callback)。
- 32 字节随机会话 Token 只放入 HttpOnly、SameSite=Strict Cookie；数据库仅保存 SHA-256 摘要。生产模式 Cookie 带 Secure，需通过 HTTPS 访问。
- 注册升级、登录和退出采用事务及用户行锁。注册撤销全部旧访客凭据，登录替换当前凭据；已撤销会话不能通过迟到的写入恢复访问。
- 注册和登录共用 PostgreSQL 原子限流：同源连接 IP 每 15 分钟 60 次，同规范化用户名每 15 分钟 10 次。只存短期摘要键和计数，不存原始 IP；过期计数由现有清理任务删除。同一 Node 进程最多并行 4 次密码派生。
- 不信任客户端提交的 `X-Forwarded-For`。当前本地模式下通过 Vite 的用户共用回环地址计数；公开部署前应配置可信代理及边缘限流，而不能直接信任任意转发头。
- 多标签页共享 Cookie。页面在账号切换时重新确认身份并清理旧身份视图；本机缓存按身份分区，不在 localStorage 存放 Token 或密码。
- `DELETE /api/me/data` 删除当前用户内容但保留账号；`DELETE /api/me` 还永久删除账号、密码摘要和全部所属内容。退出与删除账号不是同一操作。

本阶段不提供邮件验证、密码找回、修改密码、第三方登录、管理员控制台或数据库自动备份；公开上线前还需独立安全评审和高风险回复专业审核。

## 迁移与验证

已有开发环境执行 `npm run db:generate`、`npm run db:migrate` 后重启后端。迁移 `202610170002_accounts` 增加账号字段和限流表，不重置或替换已有访客记录。

```powershell
npm run backend:check
npm run db:test
npm run auth:test
npm run build
```

`npm run db:test:restart` 还会正常停止并重启本项目便携数据库，确认注册账号、角色和聊天仍在；执行前先停后端。测试只使用合成账号和本地回复，无云模型费用。
