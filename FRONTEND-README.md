# Scrinalis-pc 前端 — 后端对接手册（README）

> 本文档面向 **后端开发者** 与 **联调 / 测试 / 上线执行者**。
> 契约出处：《Scrinalis-02-实现方案与架构设计》v2.3 §3.8（请求/响应 JSON 详见 02 §3.8.0a）。
> 前端已按契约**预置全部请求代码**（ApiClient + Store + 拦截器），联调只改开关，不改页面。

---

## 1. 快速开始

```bash
cd C://Users//yulinhong//Desktop//Scrinalis_code//Scrinalis-pc
SCRINALIS_ALLOW_NODE=1 npm start      # Node 升级到 ≥22.22.3 后去掉前缀
```

- 默认 `useMock=true`：无后端完整可玩（内存态增删改，350ms 模拟延迟，登录口令 `demo1234`）。
- 顶栏「管理员视角」按钮演示系统管理员身份切换（铃铛左侧）；`?sys=1` URL 亦可。

## 2. 架构与数据流（联调前必读）

```
页面组件（55 个）──只读写──▶ AppStore（core/store，全局响应式信号 + 动作）
                                │  每个 act() 内部按 environment.useMock 分支：
                                ├─ mock：本地内存变更（刷新重置）
                                └─ live：ApiClient（HTTP）→ 成功后写回同一批信号
ApiClient（core/api）──▶ 拦截器：注入 Bearer、401 单飞刷新、错误归一化（五字段 ApiError）
```

**关键约束（02 v2.3 §1.3 / §1.5 / §1.7）**
- 请求体 / query / header 一律**不带 orgKey**（服务端从会话解析）；`/sys/*` 仅路径参数例外。
- 分页只认 `cursor / size / withTotal`；`withTotal=true` 仅 10 类列表。
- `Idempotency-Key` 仅限幂等写端点（下表标注），UUID v7。
- 错误响应五字段：`code / message / fieldErrors / details / traceId`；A 档 20 条错误码前端已写分支。

## 3. 后端对接需要的接口（前端已预置，共 117 个）

> 以下清单**逐条来自** `src/app/core/api/api-client.service.ts`，与本文同步生成。
> DTO 定义见 `core/api/api-types.ts`；幂等键 = 需 `Idempotency-Key` 头（UUID v7）。

### 鉴权与会话（9 个）

| 方法 | 路径 | 说明 | 约束 / 权限 |
| --- | --- | --- | --- |
| POST | `/auth/login` | 邮箱+密码+记住我登录 | 匿名 |
| POST | `/auth/register` | 注册（显示名/邮箱/密码/条款版本） | 匿名 |
| POST | `/auth/verify-email` | 邮箱验证码校验 | 匿名 |
| POST | `/auth/resend-verification` | 重发验证邮件（60s 间隔） | 匿名 |
| POST | `/auth/forgot-password` | 发送重置链接 | 匿名 |
| POST | `/auth/reset-password` | 重置密码（令牌 30 分钟一次性） | 匿名 |
| POST | `/auth/logout` | 登出并撤销 refresh cookie | 登录 |
| POST | `/auth/refresh` | 刷新 access token（401 单飞） | refresh cookie |
| POST | `/auth/org-context` | 重建组织上下文（ORG_CONTEXT_STALE） | 登录 |

### 当前用户与个人数据（16 个）

| 方法 | 路径 | 说明 | 约束 / 权限 |
| --- | --- | --- | --- |
| GET | `/me` | 当前用户（isSystemAdmin/defaultOrgKey） | 登录 |
| GET | `/me/home` | 默认落点（默认组织+默认空间） | 登录 |
| PATCH | `/me` | 改显示名/邮箱/头像/默认组织 | 登录 |
| POST | `/auth/change-password` | 修改密码（旧密码确认） | 登录 |
| POST | `/me/deactivate` | 注销账号（7 天冷静期） | 登录 |
| POST | `/me/terms-acceptance` | 条款确认记录 | 登录 |
| PATCH | `/orgs/{orgKey}/templates/{templateId}` | 编辑模板 | 组织成员 |
| GET | `/me/orgs` | 我加入的组织列表 | 登录 |
| GET | `/me/org-invitations` | 我的组织邀请 | 登录 |
| POST | `/org-invitations/{id}/accept` | 接受邀请（幂等） | 登录 |
| DELETE | `/org-invitations/{id}` | 拒绝/删除邀请 | 登录 |
| GET | `/me/recents` | 最近访问 | 登录 |
| DELETE | `/me/recents` | 清空最近访问 | 登录 |
| GET | `/me/favorites` | 我的收藏 | 登录 |
| GET | `/orgs/{orgKey}/drafts` | 我的草稿（含冲突副本） | 组织成员 |
| POST | `/me/export` | 个人数据导出（如产品保留） | 登录 |

### 组织（7 个）

| 方法 | 路径 | 说明 | 约束 / 权限 |
| --- | --- | --- | --- |
| POST | `/orgs` | 创建组织 | 登录 |
| GET | `/orgs/{orgKey}/status` | Provisioning 状态轮询 | 组织成员 |
| GET | `/orgs/{orgKey}` | 组织详情（含 defaultSpaceKey） | 组织成员 |
| PATCH | `/orgs/{orgKey}` | 组织设置 | 组织 Admin |
| GET | `/orgs/{orgKey}/onboarding` | 四步引导进度 | 组织 Admin |
| POST | `/orgs/{orgKey}/onboarding/skip` | 跳过引导 | 组织 Admin |
| DELETE | `/orgs/{orgKey}/membership` | 退出组织（最后组织 409） | 组织成员 |

### 空间（10 个）

| 方法 | 路径 | 说明 | 约束 / 权限 |
| --- | --- | --- | --- |
| GET | `/orgs/{orgKey}/spaces` | 空间列表 | 组织成员 |
| GET | `/orgs/{orgKey}/spaces/{spaceKey}` | 空间详情 | 空间 View |
| POST | `/orgs/{orgKey}/spaces` | 新建空间 | 组织成员 |
| PATCH | `/orgs/{orgKey}/spaces/{spaceKey}` | 空间设置 | 空间 Manage |
| POST | `/orgs/{orgKey}/spaces/{spaceKey}/archive` | 归档空间 | 空间 Manage |
| DELETE | `/orgs/{orgKey}/spaces/{spaceKey}/archive` | 取消归档 | 空间 Manage |
| DELETE | `/orgs/{orgKey}/spaces/{spaceKey}` | 删除空间（进回收站） | 空间 Manage |
| POST | `/orgs/{orgKey}/spaces/{spaceKey}/set-default` | 设为默认空间 | 空间 Manage |
| GET | `/orgs/{orgKey}/spaces/{spaceKey}/tree` | 页面树（includeArchived） | 空间 View |
| PUT | `/orgs/{orgKey}/spaces/{spaceKey}/star` | 收藏/取消收藏空间 | 空间 View |

### 页面（13 个）

| 方法 | 路径 | 说明 | 约束 / 权限 |
| --- | --- | --- | --- |
| GET | `/orgs/{orgKey}/spaces/{spaceKey}/pages` | 空间页面列表 | 空间 View |
| GET | `/pages/{pageId}` | 页面详情（含块内容） | 页面 View |
| POST | `/spaces/{spaceId}/pages` | 新建页面（含初始权限） | 空间 Edit/Create |
| PATCH | `/pages/{pageId}` | 重命名页面 | 页面 Edit |
| POST | `/pages/{pageId}/move` | 移动页面（树约束校验） | 页面 Edit |
| POST | `/pages/{pageId}/copy` | 复制页面 | 页面 Edit |
| GET | `/pages/{pageId}/delete-impact` | 删除影响清单 | 页面 Edit |
| DELETE | `/pages/{pageId}` | 删除页面（进回收站） | 页面 Edit |
| POST | `/pages/{pageId}/publish` | 发布页面 | 页面 Edit |
| POST | `/pages/{pageId}/rollback` | 回滚版本（需备注） | 页面 Edit |
| GET | `/pages/{pageId}/draft` | 读我的草稿 | 页面 Edit |
| PUT | `/pages/{pageId}/draft` | 保存草稿（整页乐观锁，409→blockDiff） | 页面 Edit |
| POST | `/pages/{pageId}/conflict/resolve` | 冲突三选一/逐块解决 | 页面 Edit |

### 评论 / 附件 / 版本（12 个）

| 方法 | 路径 | 说明 | 约束 / 权限 |
| --- | --- | --- | --- |
| GET | `/pages/{pageId}/comments` | 评论列表 | 页面 View |
| POST | `/pages/{pageId}/comments` | 添加评论 | 页面 View |
| PUT | `/pages/{pageId}/comments/{commentId}` | 解决/重开评论 | 页面 View |
| DELETE | `/pages/{pageId}/comments/{commentId}` | 删除评论 | 作者/Admin |
| POST | `/pages/{pageId}/attachments/init` | 附件上传初始化（分片） | 页面 Edit |
| POST | `/pages/{pageId}/attachments/complete` | 附件上传完成 | 页面 Edit |
| GET | `/pages/{pageId}/attachments` | 附件列表 | 页面 View |
| DELETE | `/pages/{pageId}/attachments/{attachmentId}` | 删除附件 | 页面 Edit |
| GET | `/pages/{pageId}/versions` | 版本历史 | 页面 View |
| GET | `/pages/{pageId}/versions/diff` | 版本对比 | 页面 View |
| GET | `/pages/{pageId}/head` | 页头（权限决策链 can 字段） | 页面 View |
| PUT | `/pages/{pageId}/permissions` | 页面权限增量变更 | 页面 Manage |

### 搜索 / 通知（8 个）

| 方法 | 路径 | 说明 | 约束 / 权限 |
| --- | --- | --- | --- |
| GET | `/orgs/{orgKey}/search/suggest` | 标题补全建议 | 组织成员 |
| GET | `/orgs/{orgKey}/search` | 全文搜索（withTotal） | 组织成员 |
| GET | `/notifications` | 通知列表 | 登录 |
| PUT | `/notifications/{id}/read` | 标为已读 | 登录 |
| POST | `/notifications/read-all` | 全部已读 | 登录 |
| GET | `/notifications/unread-count` | 未读数（顶栏红点） | 登录 |
| GET | `/me/notification-prefs` | 通知偏好 | 登录 |
| PUT | `/me/notification-prefs` | 保存通知偏好 | 登录 |

### 标签 / 模板 / 收藏（9 个）

| 方法 | 路径 | 说明 | 约束 / 权限 |
| --- | --- | --- | --- |
| GET | `/orgs/{orgKey}/labels` | 标签库 | 组织成员 |
| POST | `/orgs/{orgKey}/labels` | 新建标签 | 组织 Admin |
| PATCH | `/orgs/{orgKey}/labels/{labelId}` | 重命名标签 | 组织 Admin |
| DELETE | `/orgs/{orgKey}/labels/{labelId}` | 删除标签 | 组织 Admin |
| POST | `/orgs/{orgKey}/labels/{labelId}/merge` | 合并标签 | 组织 Admin |
| GET | `/orgs/{orgKey}/templates` | 模板库（组织/空间） | 组织成员 |
| POST | `/orgs/{orgKey}/templates` | 新建模板 | 组织成员 |
| POST | `/orgs/{orgKey}/templates/{templateId}/instantiate` | 从模板建页 | 空间 Edit |
| PUT | `/pages/{pageId}/star` | 收藏/取消收藏页面 | 页面 View |

### 组织管理（17 个）

| 方法 | 路径 | 说明 | 约束 / 权限 |
| --- | --- | --- | --- |
| GET | `/orgs/{orgKey}/members` | 成员列表（withTotal） | 组织 Admin |
| PUT | `/orgs/{orgKey}/members/{userId}` | 变更成员角色 | 组织 Admin |
| DELETE | `/orgs/{orgKey}/members/{userId}` | 移除成员（最后 Admin 409） | 组织 Admin |
| POST | `/orgs/{orgKey}/invitations` | 邀请成员 | 组织 Admin |
| GET | `/orgs/{orgKey}/groups` | 组列表 | 组织成员 |
| POST | `/orgs/{orgKey}/groups` | 新建组 | 组织 Admin |
| GET | `/orgs/{orgKey}/groups/{groupId}/members` | 组成员 | 组织成员 |
| POST | `/orgs/{orgKey}/groups/{groupId}/members` | 添加组成员 | 组织 Admin |
| DELETE | `/orgs/{orgKey}/groups/{groupId}/members/{userId}` | 移除组成员 | 组织 Admin |
| GET | `/orgs/{orgKey}/audit-logs` | 组织审计（withTotal） | 组织 Admin |
| POST | `/orgs/{orgKey}/audit-logs/export` | 审计 CSV 导出（202+taskId） | 组织 Admin |
| GET | `/exports/{taskId}` | 导出任务状态/下载 | 登录 |
| GET | `/orgs/{orgKey}/trash` | 组织回收站 | 组织 Admin |
| GET | `/orgs/{orgKey}/spaces/{spaceKey}/trash` | 空间回收站 | 空间 Manage |
| POST | `/orgs/{orgKey}/trash/{itemId}/restore` | 回收站恢复 | Admin/Manage |
| DELETE | `/orgs/{orgKey}/trash/{itemId}` | 永久删除（标题确认） | 组织 Admin |
| POST | `/orgs/{orgKey}/dissolution` | 解散组织（双管理员+冷静期） | 组织 Admin |

### 平台控制台（系统管理员）（16 个）

| 方法 | 路径 | 说明 | 约束 / 权限 |
| --- | --- | --- | --- |
| GET | `/sys/overview` | 平台概览（T+1 指标） | 系统管理员 |
| GET | `/sys/orgs` | 全部组织列表 | 系统管理员 |
| GET | `/sys/orgs/{orgKey}` | 组织详情+平台审计 | 系统管理员 |
| POST | `/sys/orgs/{orgKey}/suspend` | 暂停组织（原因+审计） | 系统管理员 |
| POST | `/sys/orgs/{orgKey}/restore` | 恢复组织 | 系统管理员 |
| POST | `/sys/orgs/{orgKey}/set-default` | 设平台默认组织（原因+审计） | 系统管理员 |
| GET | `/sys/users` | 全平台用户 | 系统管理员 |
| GET | `/sys/users/{userId}` | 用户详情+所属组织 | 系统管理员 |
| POST | `/sys/users/{userId}/disable` | 停用用户（原因+审计） | 系统管理员 |
| POST | `/sys/users/{userId}/enable` | 启用用户 | 系统管理员 |
| POST | `/sys/users/{userId}/revoke-sessions` | 强制下线 | 系统管理员 |
| GET | `/sys/audit-logs` | 全平台审计（withTotal） | 系统管理员 |
| POST | `/sys/audit-logs/export` | 平台审计 CSV 导出 | 系统管理员 |
| GET | `/sys/admins` | 系统管理员名单 | 系统管理员 |
| POST | `/sys/admins` | 授予系统管理员 | 系统管理员 |
| DELETE | `/sys/admins/{userId}` | 撤销系统管理员（409 保护） | 系统管理员 |

---

## 4. 后端开发全流程（建议顺序）

> 详细里程碑与任务分解见《Scrinalis-06-整体开发清单》。此处是压缩版执行路径。

| 阶段 | 内容 | 出口标准 |
| --- | --- | --- |
| **M0 契约冻结** | 确认上表接口 + 02 §3.8.0a 的请求/响应 JSON；错误码 A20/B12/C9 定稿 | 前后端在表上签字（改动只允许经评审） |
| **M1 数据库** | platform_db（users / orgs / org_memberships / invitations / platform_admins / platform_audit_logs / sessions / exports）+ 每组织库 `org_<key>`（spaces / pages / page_versions / blocks / drafts / comments / attachments / audit_logs / search_documents 等）；种子：`scrinalis_everyone` + 默认空间 `everyone`（3 个预置页）；新组织种子 `general` | 迁移可重跑；`spaces.is_default` / `organizations.is_default_org` 唯一部分索引 |
| **M2 鉴权** | `/auth/*` 全组 + `__Host-scr_rt` HttpOnly Cookie（`Path=/`、SameSite=Lax）+ 401 单飞刷新 + `POST /auth/change-password` | 登录→刷新→登出全通；并发刷新只触发一次 |
| **M3 组织与默认落点** | `/me`、`GET /me/home`、`PATCH /me`、`/orgs` 建组织（建库事务 + 默认空间种子）、邀请接受、最后组织保护 409 | 注册即入默认组织；`/` 落点正确；LAST_ORG_MEMBERSHIP 生效 |
| **M4 空间 + 页面** | 空间 CRUD / set-default / 归档；页面 CRUD / 移动 / 复制 / 发布 / 回滚；**整页乐观锁** `PUT /pages/{id}/draft`（409 返回 `details.blockDiff`）；幂等键校验 | 409 冲突流程可走通；幂等重放返回原结果 |
| **M5 评论 / 附件 / 版本** | 评论（锚点、解决）、附件 init/complete（分片、100MB、魔数）、版本列表 / diff | 大 diff 走异步任务 |
| **M6 搜索 / 通知 / 标签 / 模板** | 建议与全文搜索（jiebacfg + trgm，权限过滤用 `restricted_subjects`）、通知 + 未读数、标签、模板 | 未读数与列表一致 |
| **M7 组织管理** | 成员 / 组 / 邀请、审计 + CSV 导出、回收站、组织设置 `PATCH /orgs/{orgKey}`、解散 | 导出任务 202→轮询→下载 |
| **M8 平台控制台** | `platform_admins` + `/sys/*` 16 端点、`PermissionResolver` 第 ⓪ 步短路、平台审计 | 非管理员 403 `SYSADMIN_REQUIRED`；暂停组织后写操作 `ORG_UNAVAILABLE` |

## 5. 前后端联调（前端要改什么 —— 代码内已全部标注 TODO）

### 5.1 联调四步（必做，其余零改动）

| 步骤 | 位置 | 做什么 |
| --- | --- | --- |
| 1 | `src/environments/environment.ts` | `useMock=false`，`apiBaseUrl` 指向后端（建议同源反代 `/api/v1`，免 CORS） |
| 2 | `src/app/core/api/api.interceptor.ts` | 登录成功后调 `setAccessToken(res.accessToken)`（`AppStore.login` live 分支，见 TODO 注释） |
| 3 | `src/app/core/store/app-store.service.ts` | 各 slice 的 `TODO(api-seed)` 行：改由 `store.load(slice, () => api.xxx())` 填充（每行都写了对应 API 方法） |
| 4 | `src/app/core/demo-data.ts` | 上一步完成后**整体删除**本文件与种子引用 |

### 5.2 代码内 TODO 标记总表（`grep -rn "TODO(api"` 全部命中）

| 文件 | 标记 | 内容 |
| --- | --- | --- |
| `environments/environment.ts` | `TODO(api)` | 开关与地址（联调第 1 步） |
| `core/api/api.interceptor.ts` | `TODO(api)` | access token 注入点（联调第 2 步） |
| `core/api/api-client.service.ts` | `TODO(api)` | 路径/字段出入只改此文件 |
| `core/store/app-store.service.ts` | `TODO(api)` 总览 + 13 处 `TODO(api-seed)` | 种子替换为真实拉取（联调第 3 步） |
| `core/auth.ts` | `TODO(api)` ×2 | `signedIn` 接 `GET /me` 会话；根路径落点接 `GET /me/home` |
| `core/demo-data.ts` | `TODO(api)` | 联调收尾整体删除 |
| `features/auth.pages.ts` | `TODO(api)` ×2 | 注册接口调用；欢迎页组织列表接 `GET /me/orgs` |
| `features/settings.pages.ts` | `TODO(api)` | 头像改走附件上传 + `avatarUrl` |
| `features/space.pages.ts` | `TODO(api)` | 行内评论 live 存储（`POST /pages/{id}/comments` anchorText 契约已对齐）；编辑器已全功能（表格/任务列表/图片内联+全屏/文件下载/对齐/文字色/字号字体/上下标/高亮/提示框/状态/折叠/目录/Include/页面链接），上传已接 `POST /attachments/upload` |

### 5.3 联调顺序（按纵向切片，每片可独立验收）

1. **VS1 会话**：登录 → `/me` → 欢迎页组织列表 → 进入组织 → 刷新保持 → 登出
2. **VS2 组织**：创建组织 → Provisioning 轮询 → 引导 → 设为默认组织 → 根路径落点变化
3. **VS3 空间/页面**：建空间 → 建页（含权限）→ 编辑保存 → 发布 → 删除进回收站 → 恢复
4. **VS4 协作**：评论 / 附件 / 版本对比回滚 / 冲突流程（双端并发改同页触发 409）
5. **VS5 工作台**：搜索 / 通知 / 标签 / 模板 / 收藏 / 草稿
6. **VS6 管理**：成员邀请改角色 / 组 / 审计导出 / 组织设置 / 解散
7. **VS7 平台**：`?sys` 换成真实 `isSystemAdmin` → 控制台六页全流程

### 5.4 联调注意事项

- **CORS**：前端 `withCredentials=true`（refresh cookie），后端需 `Access-Control-Allow-Credentials` + 精确 Origin；最省事是前端反代同源 `/api/v1`。
- **Cookie**：`__Host-scr_rt` 必须 `Secure + Path=/ + SameSite=Lax`，**本地 http 联调时 `__Host-` 前缀会被浏览器拒收**——后端本地可降级为 `scr_rt`（去掉前缀），上线必须恢复。
- **幂等键**：前端对 7 个写端点自动生成 UUID；后端需实现重放返回原结果。
- **错误码**：A 档 20 条（见 `core/api/error-codes.ts`）前端有专门分支；B 档靠 `fieldErrors` 落位；其余直接展示 `message`。后端必须按契约返回 `code`。

## 6. 测试

| 层 | 内容 | 工具/位置 |
| --- | --- | --- |
| 后端契约测试 | 上表 117 个端点逐个：状态码 / 五字段错误体 / 游标分页 / 幂等重放 / 403·404 语义（无权 403 `RESOURCE_FORBIDDEN`，不存在 404） | 建议每端点一个用例 |
| 前端单测 | `ng test`（App 壳已有基础 spec）；Store 各动作成功/失败分支 | Karma |
| 端到端 | 按 §5.3 七条切片逐条手测；异常路径：断网（NETWORK_UNAVAILABLE）、401 过期重放、409 冲突、配额（附件 100MB）、权限矩阵 | 手动 + 截图 |
| 权限矩阵 | PRD §8.1：匿名/Member/Admin/系统管理员 × 动作；重点：Admin 不带来内容读权、系统管理员绕权限但受生命周期约束 | 对照表核对 |

## 7. 上线 checklist

- [ ] `environment.ts`：`production: true`（Angular 生产构建自动启用）、`apiBaseUrl` 指向正式网关、`useMock: false`
- [ ] Node ≥ 22.22.3（去掉 `SCRINALIS_ALLOW_NODE=1`；或 CI 镜像内固定版本）
- [ ] **Cookie 恢复 `__Host-scr_rt` 全量属性**（本地联调的降级必须撤掉）
- [ ] CORS 白名单 = 正式前端域名；安全响应头（CSP、HSTS）
- [ ] `npm run build` 产物部署（SPA 回退到 index.html）；如需 SEO/首屏再评估开启 SSR（此前已移除）
- [ ] 种子数据：`scrinalis_everyone` + 默认空间 + 首个系统管理员（`SCR_BOOTSTRAP_SYSADMIN_EMAIL` 环境变量，幂等）
- [ ] 监控：`traceId` 贯通前后端日志；平台审计与组织审计落库验证
- [ ] 演示残留清理确认：顶栏「管理员视角」切换按钮（`app.html`，真实身份改读 `GET /me.isSystemAdmin`）、登录页演示口令提示（`auth.pages.ts`）、`mockLatency`
- [ ] 回归：登录→组织选择→刷新保持→登出 全链路 + A 档错误码抽查

## 8. 已知取舍（上线前完成）

1. **编辑器**：TipTap 3.x 全功能已交付（含图片上传内联、文件 download 链接、行内评论锚点查看态）。上传已接真实端点 `POST /attachments/upload`（mock 模式用本地 objectURL）。
2. **页面树拖拽**：待接 Angular CDK DragDrop（§3.3 四条约束）。
3. **i18n**：文案为中文字面量，`zh-CN.json` 抽取待做（语言选择框已预留）。
4. **文档同步**：本轮前端把「邮箱验证页」合并进注册页（路由 #3 删除、编号不复用），03/02 文档的路由计数（56→55）待下一轮收敛。
