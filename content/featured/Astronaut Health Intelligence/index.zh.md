---
date: '5'
title: 'Astronaut Health Intelligence — NASA Space Apps 2026 全球提名'
cover: './ground-view.png'
gallery:
  - './mission-overview.png'
  - './crew-view.png'
  - './critical-alert.png'
  - './body-detail.png'
  - './timeline-fatigue.png'
  - './whatif.png'
  - './data-model.png'
github: 'https://github.com/lucaspalharesbarbosa/astronaut-health-intelligence-platform'
external: 'https://astronaut-health-intelligence.vercel.app/'
cta: 'https://lucaspalharesbarbosa.github.io/astronaut-health-intelligence-platform/'
tech:
  - React 19
  - three.js / Z-Anatomy
  - FastAPI
  - scikit-learn
  - Claude API
  - NASA OSDR / DONKI
lang: 'zh'
---
在 NASA Space Apps Challenge 2026(*Health Monitoring Software* 赛题)中获得 **圣安德烈当地赛区第一名并入选全球提名(Global Nominee)**。**AHI** 是**决策支持系统,绝非医疗器械**:它将每位乘员与**自身的正常水平**对比——按活动情境建立稳健基线(中位数与 MAD)、稳健 z 分数、EWMA 与 CUSUM 漂移检测、带 80% 区间的阻尼 Holt 预测,以及以自然语言解释的 noisy-OR 风险评分。缺失数据一律标记为*无数据*,绝不视为正常。**真实的 3D 解剖图谱**(开源 Z-Anatomy,基于 BodyParts3D)承载健康状态:2,230 个源对象整合为 **250 个结构**(88 万个三角面,9 个 GLB 文件共 4.64 MB),由 Blender 无界面流程预处理并按需加载。**无障碍是产品需求**,以 WCAG 2.1 AA 为设计目标:对 3D 人体、图表、警报与建议提供**音频描述**,支持语音与键盘操作、live regions、按严重程度区分的提示音,且任何信息都不仅靠颜色传达——覆盖**五种语言**(en、pt-BR、es、ja、de)。**AI 分为三层**,遵循一条规则:*生成式 AI 负责解释结果,但绝不执行临床计算*——统计方法负责基线,Isolation Forest / XGBoost / 随机森林负责多变量异常与风险估计,LLM 负责通俗语言解释,并配有机上离线备援。NASA 的真实公开数据(OSDR 实验室检验、DONKI 空间天气)仅作为参考并完整标注来源。在四人团队中,我撰写了**共 16 章的技术报告**,并参与了 3D 舞台的交互设计与国际化工作。
