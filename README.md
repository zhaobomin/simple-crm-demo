# AI CRM 客户关系管理（腾讯云开发示例）

一个可直接使用的小型 CRM：**客户信息 + 互动跟进 + 数据统计**。前端是 React 单页应用，后端和数据库全部托管在腾讯云开发（CloudBase），不需要自己准备服务器。

- 在线地址：<https://wasteful-falcon-d1f73rcq25493e5a-1258576298.tcloudbaseapp.com/>
- 登录方式：用户名 / 密码（账号需在云开发控制台创建，见「部署上线」）
- 技术栈：React 19 + Vite 6 + Tailwind CSS 3 + shadcn/ui + CloudBase

## 系统架构

一句话概括：**前端只调用云函数，云函数替前端读写数据库**。浏览器拿不到数据库权限，必填校验、状态同步这些业务规则写在服务端，改前端绕不过去；手机号唯一、互动必须归属某个客户这类约束则交给数据库的索引和外键兜底。

```
① 静态托管（CloudBase 静态网站服务）
     index.html + assets/*.js / *.css
        │ 浏览器打开网址后加载
        ▼
② 前端 SPA（React 19 + Vite + Tailwind + shadcn/ui）
     页面     Home / Login / Dashboard / Customer / Interaction / Analytics
     交互     TanStack Table 表格 · react-hook-form + zod 表单 · 深浅色主题
     出口     src/utils/cloudbase.js  ←  统一封装 @cloudbase/js-sdk
        │
        │  HTTPS 调用：callFunction({ name: 'dx_customer',
        │                             data: { action: 'list', data: {...} } })
        ▼
③ 后端 = CloudBase 环境（没有自建服务器，云函数按调用量运行）
     身份认证   用户名密码登录；未登录时前端 AuthGuard 跳回 /login
     云函数     dx_customer      客户的增删改查、分页、关键词搜索
                dx_interaction   互动记录的增删改查 + 回写客户跟进状态
                dx_analytics     统计聚合（增长趋势 / 行业 / 互动类型 / 跟进状态）
        │
        │  HTTP 请求：Authorization: Bearer <服务端 API Key>
        │  https://<环境ID>.api.tcloudbasegateway.com/v1/rdb/rest/<表或视图>
        ▼
④ 数据（PostgreSQL）
     dx_customers      客户主数据，手机号带唯一索引
     dx_interactions   互动记录，customer_id 外键 ON DELETE CASCADE
     dx_v_*            视图：互动带客户名 + 四张图表的聚合口径
```

### 一次操作在三层之间怎么流动

以「新增客户」为例：

1. 前端 `CustomerForm` 用 zod 校验（姓名必填、手机号需符合 `1[3-9]xxxxxxxxx`），不通过就地报错，不发请求。
2. 校验通过后调用云函数 `dx_customer`，`action: 'create'`。
3. 云函数再次校验必填项，然后 `POST` 写入 `dx_customers`。手机号重复不再靠「先查后插」，而是由表上的唯一索引拦截，云函数把数据库返回的 `23505` 错误码翻译成「该手机号已存在」——少一次请求，也没有并发窗口。
4. 前端刷新列表并弹出成功提示；失败时把云函数返回的 `error` 原文 toast 出来（便于定位，不再笼统提示「操作失败」）。

## 前端模块

| 位置 | 职责 |
| --- | --- |
| `src/App.jsx` | 路由与登录态检查；业务页面按需懒加载（`React.lazy`） |
| `src/components/layout/AppShell.jsx` | 左侧边栏 + 顶栏 + 内容区；窄屏自动变抽屉 |
| `src/components/AuthGuard.jsx` | 未登录 / 匿名态一律重定向到 `/login` |
| `src/pages/CustomerPage.jsx` | 客户列表、搜索、筛选、分页、新增/编辑/删除 |
| `src/pages/InteractionPage.jsx` | 互动记录列表、按客户/类型/跟进状态筛选 |
| `src/pages/AnalyticsPage.jsx` | 四张 recharts 图表 + 关键指标卡 |
| `src/components/ui/*` | shadcn/ui 基础组件（Dialog、Select、Table、Sidebar…） |
| `src/utils/cloudbase.js` | SDK 初始化、登录、错误格式化，前端访问云端的唯一出口 |

要点：

- **路由用 HashRouter**，静态托管刷新任意路径都不会 404。
- **`vite.config.js` 中 `base: './'`**（相对路径），因此部署在静态托管的任意子目录都能正确加载资源。
- 表格用 `@tanstack/react-table`，表单统一 `react-hook-form` + `zod`，提示用 `sonner`。

## 后端模块（云函数）

三个云函数都是「一个入口 + `action` 分发」，入参统一为 `{ action, data }`，返回统一为：

```js
{ success: true,  data: ... }   // 成功
{ success: false, error: '中文错误说明' }  // 失败
```

| 云函数 | 支持的 action | 说明 |
| --- | --- | --- |
| `dx_customer` | `create` `list` `get` `update` `delete` | `list` 支持 `page` / `limit` / `keyword`（对姓名、手机号、公司做不区分大小写模糊匹配），按 `createTime` 倒序 |
| `dx_interaction` | `create` `list` `get` `update` `delete` `updateCustomerStatus` `getCustomerInteractions` | `list` 支持 `page` / `limit` / `customerId` / `type` / `followUpStatus`；创建与更新时会回写客户的跟进状态 |
| `dx_analytics` | `getDashboardOverview` `getCustomerGrowthTrend` `getIndustryDistribution` `getInteractionStats` `getFollowUpStatusDistribution` | 除 overview 外，均返回图表结构 `{ labels, datasets: [{ label, data, backgroundColor }] }` |

调用示例：

```js
// 客户列表第 1 页，每页 10 条，搜索「腾讯」
cloudbase.app.callFunction({
  name: 'dx_customer',
  data: { action: 'list', data: { page: 1, limit: 10, keyword: '腾讯' } },
});

// 最近 6 个月的客户增长趋势
cloudbase.app.callFunction({
  name: 'dx_analytics',
  data: { action: 'getCustomerGrowthTrend', data: { period: 'month', limit: 6 } },
});
```

`getDashboardOverview` 返回：`totalCustomers`、`totalInteractions`、`newCustomersThisMonth`、`dealClosedCustomers`、`conversionRate`。

云函数读写数据库统一走 CloudBase 的 PostgreSQL HTTP 网关（PostgREST 风格）。每个函数目录下的 `pg.js` 是唯一的出口，负责拼 URL、带 `Authorization: Bearer`、从 `Content-Range` 取分页总数、把数据库错误码翻译成中文。之所以自己发 HTTP 请求，是因为 `@cloudbase/node-sdk` 没有关系型数据库客户端，函数里只能用 Node 原生 `fetch` 加一把环境级 API Key。

## 数据模块

数据落在 PostgreSQL 的 `public` schema，结构定义在 `cloudbase/migrations/20261211013108_crm_postgres_schema.sql`，建表和改表都走 migration。云函数把表里的 snake_case 列映射成前端在用的 camelCase 字段，`id` 对外仍是字符串 `_id`，所以换数据库不需要动前端。

### `dx_customers`（客户）

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `id` | BIGINT 主键 | 自增；云函数返回成 `_id`（字符串） |
| `name` | TEXT NOT NULL | 必填 |
| `phone` | TEXT NOT NULL | 必填，唯一索引 `dx_customers_phone_key` 负责查重 |
| `email` `company` `position` `address` `notes` | TEXT，默认空串 | 未填写入空字符串 |
| `last_follow_up_status` | TEXT | 由互动记录回写，看板的状态分布与成交率读这个字段 |
| `last_interaction_time` | TIMESTAMPTZ | 最近一次沟通时间 |
| `created_at` `updated_at` | TIMESTAMPTZ，默认 `now()` | 对外是 `createTime` / `updateTime`，列表排序与增长趋势都基于 `created_at` |

### `dx_interactions`（互动记录）

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `id` | BIGINT 主键 | 自增 |
| `customer_id` | BIGINT NOT NULL | 外键指向 `dx_customers(id)`，`ON DELETE CASCADE`：删客户连带删掉互动记录，不再留孤儿数据 |
| `type` | TEXT NOT NULL | `电话` / `邮件` / `会议` / `其他`，枚举值仍在云函数里校验 |
| `content` | TEXT NOT NULL | 必填，前端限制 1000 字 |
| `follow_up_status` | TEXT，默认 `初步接触` | `初步接触` / `需求确认` / `方案制定` / `合同谈判` / `成交` / `暂停跟进` |
| `next_follow_up` | TIMESTAMPTZ | 下次跟进日期，可为空 |
| `created_at` `updated_at` | TIMESTAMPTZ | 创建时间即沟通时间 |

互动记录不再冗余存一份客户名：`dx_v_interactions` 视图固定 join 客户表带出 `customer_name`，列表页一次查询就够，客户改名也不会留下旧名字。

### 统计口径放在视图里

| 视图 | 供哪个 action | 口径 |
| --- | --- | --- |
| `dx_v_industry` | `getIndustryDistribution` | 仍按 `company` 文本做关键字归类 |
| `dx_v_follow_up` | `getFollowUpStatusDistribution` | 状态为空时归入「未跟进」 |
| `dx_v_interaction_type` | `getInteractionStats` | 类型为空时归入「其他」 |
| `dx_v_customer_growth` | `getCustomerGrowthTrend` | 按东八区切月，空月由云函数补成持平，画累计曲线 |
| `dx_v_dashboard` | `getDashboardOverview` | 总数、本月新增（东八区月初起算）、成交数 |
| `dx_v_interactions` | `dx_interaction` 的查询类 action | 互动记录 + 客户名 |

### 权限与仍存在的限制

- **只有 `service_role` 能读写这两张表**。migration 末尾的 `GRANT` 只放行服务端 API Key 对应的角色，公钥（`anon`）和登录用户的 access token（`authenticated`）都查不到数据，所有访问必须经云函数。想让浏览器直连数据库，需要另外配行级安全策略（RLS）。
- **没有 `industry` 字段**。看板的「客户行业分布」是把 `company` 文本按关键字归类（含「科技/技术/软件」→ 科技行业，「金融/银行/投资」→ 金融行业，教育、医疗、制造同理），匹配不到就算「其他」。想按行业精确统计，需要给客户表加字段并同步改视图。
- **没有按用户隔离数据**。云函数以服务端身份读写，且不记录创建者，因此同一环境内所有登录账号看到的是同一批数据。当前定位是单管理员使用；若要多人分账号使用，需要在云函数里加归属过滤。

## 部署上线

### 准备环境

1. 注册并创建一个云开发环境，并为该环境开通 PostgreSQL（本项目的数据库能力是 PG 模式），记录环境 ID。
2. 在项目根目录复制环境变量：

   ```bash
   cp .env.example .env
   ```

   填入 `VITE_CLOUDBASE_ENV_ID=你的环境ID`。`.env` 已被 `.gitignore` 忽略，不会被提交。环境 ID 本身不是密钥——构建后它会出现在前端产物里，人人都能看到；真正的密钥只有第 4 步那把服务端 API Key。

3. 建表：执行 `cloudbase/migrations/` 下的 SQL（CloudBase CLI `tcb db pg migration` 或 MCP 的 `applyMigration`）。这一步产出 `dx_customers`、`dx_interactions` 两张表和六个 `dx_v_*` 视图。

4. 在控制台「环境 → API Key」创建一把服务端 API Key（映射到 `service_role`），然后给三个云函数各配置环境变量 `CB_PG_API_KEY` 指向它。这把 key 只存在于函数侧，前端拿不到；表上的 `GRANT` 也只放行 `service_role`。

5. 在控制台「身份验证 → 用户管理」新建用户名密码账号。注意：匿名登录态无法调用云函数，所以必须建真实账号。

6. 在「登录授权 → Web 安全域名」添加访问域名。本地调试需要把 `localhost`（或你的 IP:端口）也加进去，否则登录会被拒。

### 部署云函数与前端

云函数位于 `cloudfunctions/`，逐个部署 `dx_customer`、`dx_interaction`、`dx_analytics`（`cloudbaserc.json` 已声明这三个函数，运行时 Nodejs18.15、内存 256MB、超时 60s）。可以用云开发控制台上传，也可以用 CloudBase CLI / AI ToolKit 一键部署。

**注意：`tcb fn deploy` 会把 `cloudbaserc.json` 里的 `envVariables` 一起生效**，而那个字段在仓库里是空的 `{}`（密钥不入库）。直接跑一次部署就会清掉函数上的 `CB_PG_API_KEY`，三个函数随即连不上数据库。另外 `cloudbaserc.json` 的 `envId` 写的是 `{{env.CLOUDBASE_ENV_ID}}`，用 CLI 部署前要先把这个环境变量导出。只改代码时，用只更新代码的通道，不碰配置：

```bash
# 每个函数分别执行；无外部依赖，zip 里只需要这三个文件
cd cloudfunctions/dx_customer && zip -X -q /tmp/dx_customer.zip index.js pg.js package.json
tcb api scf UpdateFunctionCode -r ap-shanghai --body "{\"FunctionName\":\"dx_customer\",\"Namespace\":\"你的环境ID\",\"ZipFile\":\"$(base64 -i /tmp/dx_customer.zip)\"}"
```

如果确实需要改运行时/超时/内存而跑了完整部署，部署完再去控制台「云函数 → 环境配置」把 `CB_PG_API_KEY` 填回去，然后调用一次函数确认能取到数据。

前端构建后上传静态托管：

```bash
npm install
npm run build     # 产物在 dist/
npm run preview   # 上传前可先本地验证 dist
```

把 `dist/` 内容上传到静态托管根目录即可，访问域名同「在线地址」。

### 本地开发

```bash
npm run dev       # http://localhost:5173
npm run lint      # ESLint
```

## 目录结构

```
├── index.html
├── vite.config.js          # base: './'，别名 @ → src
├── tailwind.config.js      # 设计令牌（颜色走 CSS 变量，支持深浅色）
├── cloudbaserc.json        # 云函数声明
├── cloudbase/migrations/   # PostgreSQL 建表 SQL（版本号 + 名称）
├── .env.example            # 环境变量模板（真实 .env 不入库）
├── src/
│   ├── main.jsx            # 渲染入口
│   ├── App.jsx             # 路由 + 登录态检查 + 懒加载
│   ├── index.css           # 全局样式与 CSS 变量
│   ├── pages/              # 6 个页面
│   ├── components/
│   │   ├── layout/         # AppShell、ThemeToggle
│   │   ├── ui/             # shadcn/ui 基础组件
│   │   ├── AuthGuard.jsx
│   │   ├── CustomerForm.jsx
│   │   ├── CustomerStatusBadge.jsx
│   │   ├── InteractionForm.jsx
│   │   └── Footer.jsx
│   ├── hooks/use-mobile.jsx
│   ├── lib/utils.js        # cn() 类名合并
│   └── utils/cloudbase.js  # 云端访问唯一出口
└── cloudfunctions/
    ├── dx_customer/         # index.js + pg.js（PostgreSQL 网关客户端）
    ├── dx_interaction/      # index.js + pg.js
    └── dx_analytics/        # index.js + pg.js
```

三个函数里的 `pg.js` 是同一份文件：云函数按目录独立打包，没有共享模块机制，所以宁可留三份相同的代码，也不引入构建步骤。改数据访问逻辑时记得三处一起改。

## 已知限制与后续方向

- [ ] 迁移到 PostgreSQL 后，原来的文档型集合 `dx_customers` / `dx_interactions` 仍保留在环境里作为回滚依据，确认 PG 路径稳定后可删除
- [ ] 统计为每次实时聚合全表，客户量上万后应改为定时预计算
- [ ] 无按用户的数据隔离与角色权限
- [ ] 首屏 JS 约 1.58 MB（gzip 约 444 KB），其中约一半是 `@cloudbase/js-sdk`
- [ ] 功能增强：批量导入导出、客户标签、销售漏斗、跟进提醒通知

## AI 开发提示词记录

> 本项目全程通过与 AI 对话完成，以下是最初的提示词原文。注意：界面后来用 shadcn/ui 重做过一轮（去掉 DaisyUI、Framer Motion、Chart.js，图表换成 recharts），所以提示词里提到的部分库现在已不在依赖中，这里保留原样作为开发记录。

[![Powered by CloudBase](https://7463-tcb-advanced-a656fc-1257967285.tcb.qcloud.la/mcp/powered-by-cloudbase-badge.svg)](https://github.com/TencentCloudBase/CloudBase-AI-ToolKit)

本项目基于 [**CloudBase AI ToolKit**](https://github.com/TencentCloudBase/CloudBase-AI-ToolKit) 开发，支持 AI 生成全栈代码、一键部署至腾讯云开发、智能日志修复。环境准备可参考 [CloudBase AI ToolKit 快速上手指南](https://docs.cloudbase.net/ai/cloudbase-ai-toolkit/getting-started)。

<details>
<summary><strong>阶段一：项目需求描述</strong></summary>

```
我想开发一个智能客户关系管理系统(CRM)，功能要求：

1. 客户信息管理：添加、编辑、删除、搜索客户信息
2. 互动记录管理：记录与客户的各种互动（电话、邮件、会议等）
3. 跟进状态管理：跟踪客户的跟进状态和销售进度
4. 数据可视化：展示客户统计、增长趋势、行业分布等图表
5. 用户身份认证：支持用户登录和权限管理
6. 响应式设计：支持桌面和移动设备访问

请用React做前端，腾讯云开发做后端，帮我开发这个CRM系统。
```

</details>

<details>
<summary><strong>阶段二：界面设计要求</strong></summary>

```
请设计以下几个页面：

1. 登录页面：用户名密码登录
2. 控制台页面：显示关键指标和快速操作
3. 客户管理页面：客户列表、添加/编辑客户表单、搜索功能
4. 互动记录页面：互动记录列表、添加/编辑记录、筛选功能
5. 数据分析页面：各种统计图表和数据可视化

界面要求：
- 使用现代化的设计风格
- 集成 Tailwind CSS 和 DaisyUI 组件库
- 响应式设计，适配手机和电脑
- 使用 Framer Motion 添加流畅动画
- 清晰的导航和用户体验
```

</details>

<details>
<summary><strong>阶段三：数据模型设计</strong></summary>

```
请设计CRM系统的数据模型：

1. 客户信息表 (dx_customers)：
   - 基本信息：姓名、电话、邮箱、公司、职位
   - 扩展信息：地址、备注、创建时间、更新时间
   - 状态信息：跟进状态、客户来源

2. 互动记录表 (dx_interactions)：
   - 关联信息：客户ID、创建者
   - 互动内容：类型、标题、内容、时间
   - 跟进信息：当前状态、下次跟进时间
   - 元数据：创建时间、更新时间

3. 用户认证：使用云开发身份认证
4. 数据权限：确保用户只能访问自己的数据
```

</details>

<details>
<summary><strong>阶段四：云函数业务逻辑</strong></summary>

```
请实现以下云函数来处理业务逻辑：

1. dx_customer 云函数：
   - 客户信息的增删改查
   - 客户搜索和分页
   - 数据验证和权限控制

2. dx_interaction 云函数：
   - 互动记录的增删改查
   - 状态管理和更新
   - 客户状态同步

3. dx_analytics 云函数：
   - 统计数据计算
   - 图表数据生成
   - 趋势分析

每个云函数都要包含完整的错误处理和数据验证。
```

</details>

<details>
<summary><strong>阶段五：数据可视化和部署</strong></summary>

```
请完成以下功能：

1. 数据可视化：
   - 使用 Chart.js 和 react-chartjs-2
   - 实现折线图、柱状图、饼图
   - 显示客户增长趋势、行业分布、跟进状态等
   - 支持数据实时刷新

2. 系统优化：
   - 添加加载状态和错误处理
   - 实现数据分页和搜索
   - 优化移动端体验
   - 添加表单验证

3. 项目部署：
   - 配置云开发环境
   - 部署前端到静态托管
   - 部署云函数和数据库
   - 编写完整的部署文档
```

</details>

> **学习要点**：这个项目的关键不在代码量，而在**分层**——先用自然语言把数据模型定下来，再让 AI 写只做数据操作的云函数，最后才是页面。需求描述越具体（字段名、枚举值、返回格式），AI 产出的三层就越一致。

## 许可证

MIT License
