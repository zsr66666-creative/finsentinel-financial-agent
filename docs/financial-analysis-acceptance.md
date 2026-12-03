# 财务分析验收记录

> 最新状态（2026-12-03）：v16 已部署，新增比较工作区为 29 家纳入、2 家隔离；报告库每页 12 份。下方保留历史证据，不应将早期 31 家分析检查等同于新比较接口全部数值通过。见[最新发布说明](releases/2026-12-03-comparison-and-report-pagination.md)。

> 2026-12-02 更新：下方五家试点及 1/5 记录为早期历史，不代表当前全公司状态。31 家公司的扩展、ECS v8 完整日志证据及 v11 验证状态见[最新发布说明](releases/2026-12-02-research-portal.md)。当前接口接受人工核验或满足自动来源校验契约的输入，二者明确区分。

## 早期试点范围（历史）

分析问题：经营现金流与归母净利润是否背离。试点公司：TCL 科技（000100）、中联重科（000157）、徐工机械（000425）、柳工（000528）、京东方 A（000725）。首批验收报告期为 2023FY–2024FY。

## 本地代码验证

- 后端回归：44 项通过。
- 前端单元测试：6 项通过；TypeScript 检查与 Next.js 生产构建通过。
- Decimal 公式、符号边界、零分母、单位冲突及提取状态测试：通过。
- API 证据页码、原文摘录、PDF 哈希与公式结果绑定测试：通过。
- 多年度图表保留缺失区间的测试：通过。
- 五家公司无人工核验财务输入时返回 `needs_review` 且不输出数值结论：通过。

浏览器人工视觉检查：未完成。Browser Use 本地浏览器守护进程未能启动，因此没有记录浏览器截图验收。

## 真实数据验收

**状态：本地真实数据验收 1/5；ECS 入库及线上验收待完成。** 中联重科（000157）的 2023FY、2024FY 归母净利润和经营活动现金流净额已由用户确认，并绑定官方年报 SHA-256、原文摘录、合并报表口径及 PDF 物理页。数据记录在 `data/verified-financials/000157-2023-2024.jsonl`。运行 `CORPUS_PATH=data/verified-financials/000157-2023-2024.jsonl` 的本地验收得到 `FINANCIAL_ACCEPTANCE=1/5`；TCL 科技、徐工机械、柳工、京东方 A 仍为 `needs_review`。此结果不代表这些记录已写入 ECS，也不代表线上页面已验收。当前实现没有调用外部 LLM；分析请求由关键词路由，结论由确定性规则生成。

## 000157 ECS 发布步骤

`scripts.import_verified_financials` 仅接受这两份用户确认的 000157 年报及四项指定指标。写入前校验披露身份哈希、`ingestion_artifacts` 元信息、ECS 内容寻址 PDF 的 SHA-256、物理页金额和摘录、财务口径/单位/期间/证据 ID，以及冲突记录；`--check-only` 完整执行校验但不写入。重复运行按稳定 ID 幂等。

专用安装器 `deploy/ecs/install-financial-analysis-offline.sh` 不创建 RAG 向量，也不停止/重启编码器。它检查服务与磁盘/内存门槛，验证源码清单，运行财务后端测试、前端测试/typecheck/build，再做只读来源预检、数据库备份、切换后端、导入四项指标、调用真实财务分析 API 验收，最后切换前端并检查 Nginx 路由。失败时恢复旧后端 drop-in 和前端 `.next`；已通过来源核验的财务行保留，备份留在发布目录，不做全库回灌。

首次 ECS 预检失败于 2023FY 净利润原文匹配：PDF 页 167 的 SHA、物理页和金额均匹配，失败原因是 JSONL 把换行保存成字面 `\\n`，而 PDF 抽取文本使用真实换行。失败发生在只读 `--check-only`，没有导入财务行；安装器恢复了原后端配置，前端未切换。数据清单已改为真实换行并重算 span 字符偏移，新增测试防止字面换行转义再次进入。修复后的 ECS 部署仍待执行和验收。

随后源码修复版本已在 ECS 通过 64 项前端测试、15 项后端测试、生产构建、来源只读预检及四项指标导入（`inserted=4`）；post-import API 返回 `completed` 且 4 条证据。最后一步 Nginx 检查因测试脚本使用 HTTP 请求 HTTPS 虚拟主机而收到 404，部署器回滚了后端配置与前端目录，已导入的四项数据按设计保留。Nginx 验收现改为对 `https://120.24.108.60` 使用 `curl --resolve 120.24.108.60:443:127.0.0.1`，核验正确 SNI/Host、TLS 和页面资源。该修正版本待再次部署；重试应报告 `existing=4`，并完成页面切换验收后才能标记 ECS 发布通过。

本地提交与构建离线包不代表 ECS 部署已完成。需将包传到服务器，核验打包输出的 SHA-256 后从 root shell 执行专用 installer。只有日志同时出现 `inserted=4`（首次部署）或 `existing=4`（重复运行）、`PASS post-import API`、`PASS nginx company 000157 page response`、`PASS deployment`，且五个核心服务均 active，才记为 000157 ECS 发布验收通过。浏览器登录后检查 000157 公司页的两个年度、图表、四项输入和四条 PDF 来源仍属于独立人工验收。

不得把合成测试值、RAG 证据片段或验收目标写成实际财务结论。


## 2026-12-03 comparison workspace (v14)

Audit overview no longer embeds the report-library company directory. Alert directory (12/page), financial comparison and existing evidence/review tabs share one workspace. Comparison includes 12-company paging, source-linked 2024/2025 paired bars and Decimal changes; selected company 2023–2025 bars; 2025 symmetric-log scatter with separated labels and leader lines. Charts are native HTML/SVG and preserve the approved cream/purple theme with larger typography.

`GET /api/v1/financial-comparison` follows existing session authorization. Only unique consolidated-CNY, source/human-verified records with matching company/period/filing hash/page/excerpt are included. Delta uses Decimal; percentage YoY is shown only for a positive base. Original money is available in source details, while plotted positions use approximate numbers. No profit-quality ratio or risk rating is inferred from these plots.

000425 and 002600 remain quarantined in this comparison due to unresolved table extraction/restatement-column issues. No numeric series is returned for them. Existing importer/analysis is unchanged; this feature does not repair those upstream records. Current snapshot acceptance:29 included /2 quarantined,186 source metrics over31 companies. Source linkage is automated verification, not a human audit.

Local validation:88 frontend tests, production build, financial/import/auth backend regressions; browser API-fixture checks for12/12/7company paging,12/12/1alert paging, filters, sources, quarantine, scatter interaction/label clearance, eight widths320–2372,dark/collapsed shell,503/retry/empty. Run `scripts/verify_financial_comparison.py` with `COMPARISON_TEST_FIXTURE` pointing to the API JSON snapshot and frontend at127.0.0.1:3201. Fixture checks do not establish authenticated public-browser acceptance. Installer additionally asserts29/2against the deployed database before frontend switch.
