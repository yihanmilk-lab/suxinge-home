# 素心阁持久化 API

所有路径以 `/api` 开头，前端同源访问。身份由服务端的 HttpOnly Cookie 确定；请求里的 `userId`、`ownerId` 不参与授权。Cookie 丢失会产生新的访客身份，账号用户可重新登录恢复账号数据，详见 [账号与登录](./accounts.md)。

| 方法和路径 | 行为 |
| --- | --- |
| `GET /me` | 建立访客或读取账号，返回 `id/authenticated/username/saveHistory/retentionDays/expiresAt` |
| `PATCH /me/preferences` | 接收 `saveHistory?: boolean`、`retentionDays?: 1..365`；关闭保存会立即删除聊天和安全事件 |
| `DELETE /me/data` | 删除所属角色、会话、消息、预留作品及安全事件，关闭聊天保存，保留当前身份 |
| `DELETE /me` | 删除身份及全部所属数据，撤销 Cookie |
| `GET /roles` | 返回内置角色和当前身份主动保存的角色，当前身份可覆盖内置角色配置 |
| `PUT /roles/:id` | 显式保存角色；接收 `name/description/traits/speakingStyle/responseStyle/salutation/image?` |
| `DELETE /roles/:id` | 删除当前身份的角色；内置角色覆盖删除后恢复内置设定 |
| `POST /chat` | 原请求新增可选 `conversationId`；返回原聊天结果和 `persisted`、成功时的 `conversationId` |
| `GET /conversations?limit=50&before=<id>` | 按更新时间倒序返回 `{conversations, hasMore}` |
| `GET /conversations/:id/messages?limit=50&before=<messageId>` | 返回最近一页 `{messages, hasMore}`，页内按消息顺序正序排列 |
| `DELETE /conversations/:id` | 删除会话和全部消息 |

首次使用先读取 `/me`，以建立 Cookie，再发送其他需要持久化的请求。开启保存后开始新会话；不把此前浏览器里的旧聊天批量上传。接续会话只提交当前消息和会话 ID；服务端从已保存记录中取得最近上下文，并校验会话归属和角色。

保存聊天与生成回复分开执行。仅在成对消息写入事务成功后返回 `persisted: true`；写入失败仍返回已生成回复，附 `persistenceError`。会话在 AI 生成期间被删除、保存授权被撤回或变更时，迟到回复不会重新建立已删除的记录。

高风险聊天返回固定安全回复、`requiresHumanSupport: true` 和 `persisted: false`，原文不写入消息表。仅在已开启保存时记录不含原文的安全事件元数据。

参数错误为 `400`，不属于当前身份或已到期的资源为 `404`，数据库未准备好为 `503`。响应不包含数据库连接字符串、会话摘要或原始上游错误。数据库不可用时，无会话 ID 的普通聊天仍可继续，但不会保存。

默认期限、清理和删除边界见 [数据保存规则](./data-retention.md)。集成测试使用本地模板模型，无外部 AI 费用。
