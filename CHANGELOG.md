# Changelog

## 2026-12-06

- 暖色企业研究壳层、加粗信息层级、报告分层目录与独立 `/financial-comparison` 页面；原 `/compare` 证据比较保留。
- 修正搜索输入框内部重复焦点边框，保留整体搜索栏焦点提示。
- 新增中性炭黑、石墨灰与清晰边框的深色主题，浅色主题保持原样；v23 线上最终状态待核对。
- 修正 PDF 接口的 `X-Frame-Options: DENY` 与内嵌阅读器冲突；仅校验成功的 PDF 允许本站嵌入。
- 热修复兼容旧后端缺少全局正则导入的情况，支持自动备份、健康检查及失败回退。
- ECS v24b 执行成功，用户截图确认 TCL 2025 年报 267 页内嵌显示；其他报告和跨浏览器场景仍需各自验收。

版本、测试与验证范围见[发布说明](docs/releases/2026-12-06-institutional-reader.md)。

## 2026-12-05

- 落实企业研究界面：浅蓝紫导航、白巧克力搜索、系统正文排版及暗色/手机适配。
- 报告库采用七彩年度分层卡片与同色边框，新增年度筛选，保留完整目录筛选和每页 12 份分页。
- 公司概览接入既有来源绑定对比接口；铜橙/深青绿独立趋势轴保留负值、零和缺失间隔，当前公司数据不回退到其他公司。
- 跨公司对比使用年度配对点；保留来源、隔离和精确金额契约。

本地验证及待部署状态见[发布说明](docs/releases/2026-12-05-enterprise-seven-color-ui.md)。

## 2026-12-03

- 桌面侧栏可伸缩并保存偏好，修正全局搜索空闲时的加载光标。
- 公司财务指标按年度组成合集，候选证据可并排比较期间、口径和来源。
- 审计总览合并分页告警与财务对比，移除重复公司目录；年度配对条形图、三年度趋势和对称对数散点图保留来源定位。
- 新对比接口纳入 29 家公司，徐工机械和领益智造因来源数值歧义隔离，不返回数值序列；旧接口与导入器未因此修复。
- 移除侧栏“数据质量”三个入口，保留底层权限路由。
- 报告库每页 12 份，支持页码、上一页/下一页、先筛选后分页及原文阅读。
- 更新 README 在线入口、真实登录说明及当前界面截图。

验证范围及部署版本见 [2026-12-03 发布说明](docs/releases/2026-12-03-comparison-and-report-pagination.md)。

## 2026-12-02

- 顶部移除与侧栏重复的导航，全局公司搜索居中加宽，移动端保留自适应搜索与导航菜单。
- 公司库按每页 12 家分页，提供页码和上一页/下一页；先在完整目录筛选再分页，搜索和行业切换后回到第一页。
- 公司卡片改为细描边圆角、紫色行业标签、蓝色年度标签、青绿检索状态和暖金报告图标，报告年度来自实际目录。
- 整站采用暖黄色侧栏、淡紫白工作区及带开源授权的圆体字体；兼容明暗主题和移动端。
- 现金流与利润可审计分析扩展到 31 家配置公司，增加两年度年报采集、索引校验、财务提取与来源验证，部署后逐公司检查检索与分析。
- 修复分析按钮提交和结果展示；使用显式表单提交，保留服务端结果路径。

验证与 ECS 发布状态见 [2026-12-02 发布说明](docs/releases/2026-12-02-research-portal.md)。


## v0.1.0-rc1

- Evidence-driven FastAPI and Next.js research workbench.
- Financial formulas and risk rules use deterministic, typed tools.
- Alerts expose evidence, metrics, execution trace and human review actions.
- BM25, query expansion and local embedding evaluation records are kept under `data/evals/`.
- Synthetic demo mode is explicitly separated from real-corpus mode.
- CI covers backend imports/tests and frontend tests/build.

### Known limitations

- Real LLM provider comparison is not configured; Week 14 uses deterministic adapters.
- Container end-to-end verification depends on Podman/Docker image registry access.
- Browser visual acceptance and external user trials require manual execution.
- No investment advice, trading signal or performance promise is provided.
