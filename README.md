# FinSentinel

面向上市公司财报的证据研究门户：查找原文、核对期间金额、记录人工复核，并导出可追溯的研究报告。

## 在线使用

**[打开 FinSentinel → https://120.24.108.60/](https://120.24.108.60/)**

直接使用浏览器访问，无需下载源码或在本地启动前后端。

- [公司研究](https://120.24.108.60/companies)：搜索公司、浏览报告年度并运行可审计分析。
- [报告库](https://120.24.108.60/reports)：查看已索引报告与来源。
- [原文检索](https://120.24.108.60/evidence)：按公司和报告期查找原文证据。
- [财务对比](https://120.24.108.60/financial-comparison)：分页核对跨公司年度金额、变化及来源。
- [证据比较](https://120.24.108.60/compare)：并排核对候选原文；与财务对比是独立功能。
- [审计总览](https://120.24.108.60/workbench)：查看审计工作台与相关工具。

需要登录的功能，请使用管理员分配的账号。下方本地启动说明供开发、调试或自行部署使用。

> 当前进展（2026-12-06）：暖色企业研究界面 v21 已部署；搜索焦点修复 v22 的线上版本已确认。石墨深色模式 v23 已完成本地验证，最近部署日志仍为构建中，待最终核对。PDF 同源阅读修复 v24b 已在 ECS 执行成功，用户已确认 TCL 2025 年报（267 页）正常显示。具体版本与验证边界见[最新发布说明](docs/releases/2026-12-06-institutional-reader.md)。项目用于研究辅助，不构成投资建议。

## 能做什么

- **研究门户**：从实际索引生成公司库、报告库、行业筛选和覆盖范围；每家公司有独立研究页。
- **原文检索**：输入问题，使用 CPU ONNX 编码、BM25 与 pgvector 排序融合检索候选片段，保留公司、报告期、物理页码和来源哈希。
- **财务核对**：对限定报告中的营业收入、应收账款和经营现金流核验金额、单位、期间与报表口径，用 Decimal 计算差额及变化率。
- **现金流与利润分析**：对配置目录内公司的相邻年度经营活动现金流净额与归母净利润计算同比、现金流利润比，并按确定性规则识别同步改善、同步恶化及两类背离；每个输入绑定自动来源校验或人工核验状态、合并口径、物理页码、PDF SHA256 和证据 ID。
- **人工复核**：确认、驳回、需要补充证据；决策与来源快照指纹绑定，保存追加历史，支持幂等提交和并发冲突检查。
- **我的研究**：按账号保存公司、证据快照与私人备注，记录研究入口，历史问题预填后可重新执行。
- **原文阅读**：从证据打开已登记且哈希匹配的服务器 PDF，支持本站内嵌阅读和新标签页打开，按物理页定位，保留摘录和来源标识。
- **研究报告**：下载 Markdown 或 JSON，包含原始期间、精确金额、原文定位、PDF 哈希和当前复核状态。
- **审计与财务对比**：年度金额配对点图、年度趋势及对称对数散点图，提供原始金额、增减额、正基期同比和来源定位；财务对比每页 12 家，公司库和报告库各每页 12 项。仅比较归母净利润与合并经营现金流，不据此自动推断风险。
- **指标合集与候选证据**：公司指标按年度切换；候选证据可并排核对期间、口径、摘录与来源。
- **演示工具**：保留规则与 Agent 分析、告警反馈及权限控制的管理工具；侧栏已移除“数据质量”三个入口，底层路由仍保留。合成样例不作为真实财务结论。
- **界面**：暖米白工作区、灰绿导航、奶白搜索框与加粗的关键数据；报告目录保留年度色标、边框、分层列表与报告预览。另提供中性炭黑与石墨灰深色主题，灰白边框和浅色选中导航；深色主题线上完成状态见发布说明。公司库每页 12 家，支持页码/上一页/下一页；搜索与行业筛选作用于完整已索引目录，筛选后回到第一页。报告库同样每页 12 份，筛选后回到第一页。桌面侧栏可伸缩并记住偏好，移动端使用抽屉导航。顶部全局搜索居中，修正空闲时的加载光标及点击时额外的内部直角焦点框，移动端自适应；支持浅色/暗色/跟随系统及账号设置。

研究流程：

`官方报告采集 → 来源与哈希核验 → 选页解析与索引 → 候选检索 / 固定财务契约核对 → 人工复核 → 报告导出`

检索排名不是置信度，检索命中不等于金额正确；来源校验通过也不等于已完成人工复核。

## 真实数据覆盖

- 配置公司目录共 31 家，见 [research_companies.py](backend/app/research_companies.py)。公司登记、报告索引和数值分析分别校验，登记信息本身不代表报告已导入。
- 年报来源清单覆盖 2024FY、2025FY，见 [2024 清单](data/manifests/financial-analysis-2024-source-manifest.json)及 [2025 清单](data/manifests/financial-analysis-2025-source-manifest.json)。已采集 62 份报告与 186 项提取记录（包含比较列年度）；最新 v16 对比验收纳入 29 家、隔离 2 家。徐工机械（000425）、领益智造（002600）存在跨行数值或调整前后列歧义，新对比接口不返回其数值序列；原导入器和旧分析接口并未因此完成修复。部署快照见[发布说明](docs/releases/2026-12-03-comparison-and-report-pagination.md)，自动来源校验不等于人工数值审计。
- 页面实际覆盖以 `/api/v1/evidence/scopes` 返回的报告、物理页码及片段数为准。**选页索引不是全文覆盖**；某公司的其他年度只在真实索引存在时显示。
- 自动来源校验检查 PDF 哈希、表格、单位、期间、物理页与原文；人工核验是另一种状态。任一状态缺失或输入冲突时不生成数值结论。
- Task 11/12 的固定财务比较契约仍与现金流/净利润分析分开；它们的公司、期间和口径限制见对应接口文档。立讯 2026H1 的既有本地 PDF 证据路径详见[既有比较接口](docs/week04-comparison-api.md)。
- 原始 PDF、模型权重、数据库、向量和凭据不随代码仓库分发；克隆仓库不等于获得生产真实语料。

## 界面预览（历史设计）

![企业报告库与七彩年度卡片](docs/images/enterprise-reports-2026-12-05.png)

![企业公司研究与铜橙深青绿财务对照](docs/images/enterprise-company-2026-12-05.png)

以上为 2026-12-05 早期企业界面历史截图，不代表最新线上外观。

本地生产构建截图：会话和报告目录使用合成测试 API，财务图表使用既有来源关联的只读快照。截图不作为生产覆盖、当前数据时效或人工核验的证明。正文采用系统字体；保留的开源圆体资源授权见[字体许可证](frontend/public/fonts/ResourceHanRounded-LICENSE.md)。

## 页面分区

| 路径 | 用途 |
| --- | --- |
| `/` | 研究入口、实际目录统计和公司列表 |
| `/companies`、`/companies/{code}` | 公司库及独立公司研究 |
| `/reports` | 报告库，每页 12 份、搜索、行业筛选及原文定位 |
| `/evidence` | 按公司/报告期检索候选原文 |
| `/compare` | 既有立讯精密限定证据比较 |
| `/workbench`、`/workbench/{section}` | 审计总览、财务图表、分页告警及权限控制的历史管理工具 |
| `/reader` | 已登录用户的PDF原文阅读与物理页定位 |
| `/my-research` | 私人公司/证据收藏、备注及研究历史 |
| `/login`、`/settings` | 真实账号登录、昵称与头像设置 |
| `/admin/operations` | 管理员运维状态、备份与恢复检查摘要 |

## 架构

| 层次 | 技术与职责 |
| --- | --- |
| 前端 | Next.js 15、React 19、TypeScript、CSS；同源 API，standalone 生产构建 |
| API | FastAPI、Pydantic、SQLAlchemy；明确来源、范围和错误状态 |
| 数据库 | 生产 PostgreSQL + pgvector；SQLite 用于本地演示及部分测试 |
| 检索编码 | 固定修订 BAAI/bge-small-zh-v1.5，512 维；独立 CPU ONNX 查询编码服务 |
| 采集 | 管理员鉴权 API、持久任务队列、单 worker、租约及恢复、内容身份去重 |
| 财务证据 | 固定来源契约、PDF/文本哈希、页码/单位/期间/口径校验、精确十进制计算 |
| 复核 | 独立追加记录、快照指纹、幂等键与乐观并发检查；不同于演示告警反馈 |
| 部署 | Ubuntu ECS、Nginx、systemd；源码离线包、构建后切换、数据库备份与失败回退 |

数值核对不依赖生成式模型输出；已有 Agent/模型工作流与真实来源校验的状态分别标注。架构背景见 [architecture.md](docs/architecture.md)。

## 现金流与净利润分析

公司研究页的“现金流与利润背离分析”使用确定性 Decimal 计算，不把语言模型或检索排序当作数值来源。对相邻期间 (t-1,t) 计算：

- 净利润同比：`(NP_t - NP_(t-1)) / |NP_(t-1)| × 100%`
- 经营现金流同比：`(CFO_t - CFO_(t-1)) / |CFO_(t-1)| × 100%`
- 现金流利润比：`CFO_t / NP_t`

只有输入标记为 `human_verified`，或标记为 `source_verified` 且满足 `pdf_hash_table_unit_period_page_text` 校验契约，并同时满足合并报表口径、人民币单位、有效 PDF 页码、文档 SHA256 格式、摘录和 evidence ID 等要求时，系统才会输出数值分类。输入缺失、单位或口径冲突、页码/哈希不匹配时返回 `needs_review`，图表保留缺失区间，不补零、不生成结论。

接口：`GET /api/v1/companies/{company_id}/financial-analysis?from_period=2023FY&to_period=2024FY`。分析请求中同时出现“现金流”和“净利润”时，`POST /api/v1/analysis/runs` 路由到该确定性工具；其他问题继续走普通 Agent/RAG 流程。

当前全公司安装器会依据来源清单采集缺失报告、检查/补全索引、提取并校验财务记录，再执行幂等导入与全公司 API 验收。分析数据须与 ECS 上的来源 PDF 对应，不能以测试数据替代。

发布命令、版本与验收证据见[最新发布说明](docs/releases/2026-12-06-institutional-reader.md)；早期五家试点、单公司导入和后续全公司扩展的记录见[财务分析验收记录](docs/financial-analysis-acceptance.md)。

## 本地开发启动（开发者）

使用线上网站无需执行本节。二次开发或本地调试时，在仓库根目录执行以下命令；示例为 Windows PowerShell，使用 Python 3.11+、Node.js 22。

### 后端

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e './backend[dev]'
$env:DATA_MODE = 'synthetic_demo'
$env:PYTHONPATH = 'backend;.'
$env:DATABASE_URL = 'sqlite:///./finsentinel-local.db'
$env:AUTH_ENABLED = 'true'
$env:AUTH_ORIGIN = 'http://localhost:3000'
$env:AUTH_COOKIE_SECURE = 'false' # 仅限本机 HTTP 开发；生产必须为 true
python -m scripts.manage_accounts migrate
python -m scripts.manage_accounts bootstrap # 交互创建首个管理员与临时密码
python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

API 文档：[localhost:8000/docs](http://localhost:8000/docs)；健康检查：[localhost:8000/health](http://localhost:8000/health)。生产数据库额外安装 `./backend[postgres]` 依赖。

### 前端（另一个终端）

```powershell
Copy-Item frontend/.env.example frontend/.env.local
cd frontend
npm ci
npm run dev
```

打开 [localhost:3000](http://localhost:3000)。示例配置指向 `http://localhost:8000`，使用上面创建的真实账号登录，首次登录按提示修改临时密码。昵称、头像和会话由服务端管理；不支持任意账号密码。`AUTH_ORIGIN` 必须与浏览器访问的前端地址一致。角色及账号管理见[真实账号说明](docs/real-accounts.md)。

本地演示模式可使用 `/workbench` 的合成数据。研究首页、公司库和报告库只显示实际索引，不用演示数据补齐；未配置真实语料时可能为空或明确报错。SQLite 快速启动不包含生产的 pgvector、编码器、PDF 或复核表迁移，不能据此宣称完成真实检索部署。完整真实链路参见下方部署及任务文档。

### 检查

```powershell
python -m pytest backend/tests/test_task12_reviews.py backend/tests/test_task11_financials.py backend/tests/test_persisted_comparison.py backend/tests/test_migrations.py backend/tests/test_week13_review.py -q -p no:cacheprovider
cd frontend
npm test
npx tsc --noEmit
npm run build
```

上述为针对近期改动的检查，不代表整个后端测试集。Windows 如遇 Node 测试子进程权限限制，可用 `node --test --test-isolation=none tests/*.test.mjs`；`spawn EPERM` 不算构建成功，生产构建需另行验证。缺少本地官方 PDF 时，相关测试会跳过，云端验收会直接核验正式产物。

## 阿里云部署与验收

当前采用 Nginx 对外提供前端与同源 API；后端 `8000` 和编码器端口保持回环监听，不直接开放公网。基础部署文档为[原生 ECS 部署与回退](docs/ecs-native-deployment.md)，其中早期验收记录是历史快照；近期真实链路以各任务文档和对应源码包为准。

Task 12 更新现有服务器：

```powershell
# 本地，从已提交的版本生成源码包
python -m scripts.package_task12 --output finsentinel-task12-review.tar.gz
```

上传包至服务器后，先用打包输出的 SHA-256 校验，再解压到新目录，执行 `bash -n deploy/ecs/install-task12-offline.sh` 和安装脚本。**该脚本用于已有 Task 8–11 环境的升级，不是空白服务器一键安装器**；需要已有数据库、官方 PDF、编码器、systemd 服务、npm 与后端测试依赖（含 pytest）。

安装器先验证源码清单、运行测试与构建，再备份数据库、执行增量迁移和临时 PostgreSQL schema 内的并发验收，最后切换前后端并检查页面/资源。失败回退旧服务配置和前端；已提交的增量表及记录保留，不用整库恢复覆盖用户数据。离线包不需要 GitHub 拉取，但 npm 安装仍需依赖缓存或 registry 网络。

**最近一次 Task 12 验收证据（用户提供的 ECS 输出及浏览器反馈）：**

- 源码版本 `c49dffab135c9f01c67b5a3407b4096d2caae543` 已部署，前端 33 项测试和生产构建通过。
- 本地针对性后端检查 34 项通过；服务器选择的后端测试通过，另有 4 项因未携带本地 PDF 测试夹具而跳过，后续正式产物检查覆盖六个真实财务指标。
- 迁移 `005_financial_reviews`、PostgreSQL 隔离并发与新连接持久化检查通过，临时 schema 已清理。
- 两家公司 JSON/Markdown 导出、未授权写入拒绝、旧比较接口，以及 16 个页面和静态资源检查通过。
- 向量仍为 **1050 条**，该次验收未改动向量；正式复核记录为 **0 条**，自动测试没有伪造生产人工决定。这些数量仅代表该次验收快照。
- 用户确认页面展示与报告下载正常；正式人工复核提交、真实身份认证、HTTPS 和长期运行稳定性不因此视为已验收。

## 当前边界与下一步

- 已实现[管理员创建的真实账号与权限](docs/real-accounts.md)，当前前端使用服务端会话认证；具体角色操作验收应按[账号检查步骤](docs/real-accounts.md)单独记录，服务 active 不代表全部角色操作已验收。新增复核绑定服务器用户，历史自报署名保留；应用追加历史不是外部防篡改审计账本。
- 账号模式启用后复核写入使用登录会话和复核员/管理员权限，不再接受维护口令；旧版本兼容模式保留原独立令牌。真实密码只在 HTTPS 提交，升级时 HTTP 应用入口跳转 HTTPS，保留 ACME 验证路径。
- 复核记录与金额及来源快照绑定，来源改变不沿用原确认；来源不可用时不以旧记录补造数值。
- 测试/冒烟验收不等于独立金融评测。未测量的准确率、召回率、延迟和成本不作为已取得成绩展示。
- [免费公网 IP HTTPS 与自动续期](docs/free-ip-https.md)已完成服务器签发、本机受信 TLS、模拟续期和用户浏览器访问确认。证书当前有效期和续期结果需实时检查；更多公司/报告与全文覆盖需独立采集和验收。

## 文档与目录

| 位置 | 内容 |
| --- | --- |
| `backend/`、`frontend/` | API、证据/复核服务与研究门户 |
| `scripts/`、`deploy/ecs/` | 来源核验、验收、源码打包与 ECS 部署 |
| `data/` | 来源清单、元数据及示例，非完整生产语料 |
| `docs/` | 架构、数据契约、历史实验与实施记录 |
| `experiments/fastgpt/` | FastGPT 对照实验记录 |

- [Task 9：真实报告索引与覆盖范围](docs/task9-corpus-expansion.md)
- [Task 10：互联网游戏与人工智能企业接入](docs/task10-company-corpus.md)
- [Task 11：来源绑定财务比较](docs/task11-financial-comparison.md)
- [研究门户布局与验收](docs/research-portal-ui-acceptance.md)
- [Task 12：真实财务复核与报告导出](docs/task12-financial-review.md)
- [实现路线](docs/implementation-roadmap.md)、[发布检查清单](docs/release-v0.1-checklist.md)、[历史变更](CHANGELOG.md)

## 开源与许可

代码采用 [MIT License](LICENSE)。第三方数据、PDF、模型和依赖遵守其各自许可，生产材料不随源码分发。详见 [DATA_LICENSE.md](DATA_LICENSE.md) 与 [SECURITY.md](SECURITY.md)。

## 运维备份与监控

管理员只读运维页、每日本机数据库及原始产物备份、每周隔离数据库恢复验证和五分钟健康检查已部署 ECS。另已验证 age 加密导出、Windows 每日只读 SFTP 拉取、归档校验，以及将 Windows 下载的备份恢复到临时测试数据库；恢复后临时数据库和一次性 SSH 授权均已清理。ECS 与 Windows 各保留最近七份成功验证的副本，失败任务不清理已有副本。

Windows 拉取与隔离恢复演练已通过；**age 私钥的独立副本尚未准备，ECS 上早期生成的源私钥是否仍存在也尚未核实**。因此不能把当前状态描述为完整的密钥灾备或地理隔离。Windows 计划任务状态与验证范围见 [Windows 异地备份操作指南](docs/offsite-backup.md)；服务器运维检查见 [operations.md](docs/operations.md)。网页不提供备份下载，私钥、密文和恢复暂存数据不进入仓库。

个人研究保存与隔离规则、部署及人工验收见 [personal-research.md](docs/personal-research.md)。本次功能需完成服务器部署与浏览器验收后才记为上线。

原文阅读的来源边界、浏览器兼容及上线验收见 [report-reader.md](docs/report-reader.md)。本次功能需服务器部署和浏览器验证后记为上线。

私人研究报告保存、快照边界与上线验收见 [saved-reports.md](docs/saved-reports.md)。本轮开发需服务器部署和浏览器验收后记为上线。
