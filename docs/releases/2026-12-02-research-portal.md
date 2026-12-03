> 历史发布记录。最新侧栏、比较图表及报告分页见[2026-12-03 发布说明](2026-12-03-comparison-and-report-pagination.md)。

# 研究门户与全公司分析发布说明

记录日期：2026-12-02。此页描述本轮交付和已有证据，不是实时服务器监控。

## 功能范围

- 31 家配置公司的 2024FY/2025FY 年报采集、原文索引及现金流/归母净利润分析。
- 暖黄色侧栏、紫白工作区、开源圆体、移动导航、明暗主题。
- 公司卡片行业/年度/原文状态配色，报告年度按真实索引显示。
- 公司库每页 12 家；31 家分为 12/12/7。完整目录搜索与行业筛选在分页前执行，筛选后回到第一页；翻页后聚焦并滚动到列表计数。
- 删除顶部重复导航，桌面搜索按整页中心对齐并加宽，窄屏自动收缩。

分页目前在前端对已获取的目录执行，减少同时展示的卡片，不减少目录 API 的传输量。目录规模继续扩大时可进一步引入后端分页。

## 验证证据

| 范围 | 已有结果 | 说明 |
| --- | --- | --- |
| v11 本地前端 | 84 项测试及 Next.js 生产构建通过 | 包括分页边界与完整目录筛选相关测试 |
| v11 本地浏览器 | 320–2372px 共八个宽度；桌面居中、无重叠/溢出、搜索跳转、移动导航、主题切换通过 | 使用本地 API 测试数据 |
| v10 分页浏览器 | 31 家测试目录显示 12/12/7，无遗漏/重复；全目录搜索、筛选重置、空状态、手机与暗色通过 | 不代表 ECS 真实数据验收 |
| v8 ECS 最终日志 | `PASS annual report retrieval: companies=31`、`PASS post-import API: companies=31`、`PASS deployment` | 62 份报告、186 项记录；Nginx HTTPS 公司页与 18 个资源检查通过 |
| v11 ECS 最近收到的日志 | 84 项前端、36 项后端测试和生产构建通过，进入财务数据预检 | 该份日志尚未含最终 `PASS deployment`，当时线上仍为 v10 |
| 用户最新反馈 | “可以了” | 作为用户反馈记录；没有补充最终 systemd/版本日志，不扩写为独立公共网络验收 |

自动来源校验不是人工复核。源码、构建、服务器检查和用户视觉反馈分别记录，不把测试目录截图当作生产覆盖证明。

## 交付版本

| 版本 | 功能 | 源码提交 |
| --- | --- | --- |
| v8 | 暖黄侧栏、圆体、研究门户重构 | `6a4ac88c1dea397bbe9e8936fba8b6510549a0e9` |
| v9 | 公司卡片边框与语义配色 | `9858e941d4ca289dca2baedd8c5d347cfbb8a815` |
| v10 | 公司库每页 12 家 | `92a1d554150aa2bf623b3cdc618104b5e00e5498` |
| v11 | 顶部居中搜索、去掉重复导航 | `8abee9752722e3c69daf04b7e45317bbd68b4c74` |

v11 文件名：`finsentinel-financial-analysis-centered-search-v11.tar.gz`。
SHA-256：`c07d458f61278c0264e66009f04591ff47035ba63c96e5f04a08e27f488e7e75`。
部署包由用户上传 ECS 并执行；源码仓库不保存部署归档、数据库备份或原始 PDF。

## 从固定提交重新打包

在仓库根目录执行：

```powershell
python scripts/package_financial_analysis.py --revision 8abee9752722e3c69daf04b7e45317bbd68b4c74 --output finsentinel-financial-analysis-centered-search-v11.tar.gz
```

打包器从 Git 提交归档，生成 `SOURCE_REVISION` 与 `PACKAGE_FILES.json` 并回读验证。实际 SHA-256 以本次输出为准。文档后续提交不改变 v11 包对应的固定源码版本。

## ECS 完成判据

使用实际部署 unit 查看状态与日志，核对：

- 安装任务结束且 `Result=success`、`ExecMainStatus=0`；运行中暂存的 success 不能作为完成证据。
- 最终出现 `PASS deployment SOURCE_REVISION=8abee9752722e3c69daf04b7e45317bbd68b4c74`。
- `/opt/finsentinel/frontend/.next/SOURCE_REVISION` 与目标一致，Nginx、后端和前端处于 active。
- 页面可搜索并进入公司；公司列表显示 12 家及正确页码；侧栏可达原有功能。

已有部署运行时不要重复启动或删除部署锁。公共网络可达性及浏览器最终效果需单独确认。
