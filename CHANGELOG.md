# Changelog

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
