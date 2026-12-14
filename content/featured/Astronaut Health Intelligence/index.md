---
date: '5'
title: 'Astronaut Health Intelligence – NASA Space Apps 2026 Global Nominee'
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
---
**1st place at the Santo André local event and Global Nominee** at the NASA Space Apps Challenge 2026 (*Health Monitoring Software*). **AHI** is **decision support, never a medical device**: it compares each crew member **with their own normal** — robust baselines (median and MAD per activity context), robust z-scores, EWMA and CUSUM drift, damped Holt forecasts with an 80% interval, and a noisy-OR risk score explained in plain words. Missing data is reported as *no data*, never as normal. A **real 3D anatomical atlas** (open Z-Anatomy, based on BodyParts3D) carries the health state: 2,230 source objects consolidated into **250 structures** (880k triangles, 4.64 MB across 9 GLB files), prepared headless in Blender and loaded on demand. **Accessibility is a product requirement**, with WCAG 2.1 AA as the design target: **audio description** of the 3D body, charts, alerts and recommendations, voice and keyboard operation, live regions, distinct sounds per severity, and no information carried by colour alone — in **five languages** (en, pt-BR, es, ja, de). The **AI has three layers**, under one rule: *generative AI explains the results but never performs the clinical calculations* — statistics for baselines, Isolation Forest / XGBoost / random forests for multivariate anomalies and risk, and an LLM for plain-language explanation, with an on-board offline fallback. Real public NASA data (OSDR lab panels, DONKI space weather) is used as reference only, with full provenance. In a four-person team, I authored the **16-section technical report** and contributed to the 3D stage UX and the internationalization.
