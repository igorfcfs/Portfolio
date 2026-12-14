---
date: '5'
title: 'Astronaut Health Intelligence – Global Nominee no NASA Space Apps 2026'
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
cta: 'https://lucaspalharesbarbosa.github.io/astronaut-health-intelligence-platform/pt/'
tech:
  - React 19
  - three.js / Z-Anatomy
  - FastAPI
  - scikit-learn
  - Claude API
  - NASA OSDR / DONKI
lang: 'pt'
---
**1º lugar no evento local de Santo André e Global Nominee** no NASA Space Apps Challenge 2026 (desafio *Health Monitoring Software*). O **AHI** é um sistema de **auxílio à decisão, nunca um dispositivo médico**: compara cada tripulante **com o próprio normal** — baselines robustos (mediana e MAD por contexto de atividade), z-score robusto, deriva por EWMA e CUSUM, previsão por suavização de Holt amortecida com intervalo de 80% e escore de risco por noisy-OR explicado em linguagem natural. Dado ausente é reportado como *sem dados*, nunca como normal. Um **atlas anatômico 3D real** (Z-Anatomy, baseado em BodyParts3D) carrega o estado de saúde: 2.230 objetos de origem consolidados em **250 estruturas** (880 mil triângulos, 4,64 MB em 9 arquivos GLB), preparados em Blender headless e carregados sob demanda. **Acessibilidade é requisito de produto**, com WCAG 2.1 AA como alvo: **audiodescrição** do corpo 3D, dos gráficos, dos alertas e das recomendações, operação por voz e teclado, *live regions*, sons distintos por severidade e nenhuma informação transmitida apenas por cor — em **cinco idiomas** (en, pt-BR, es, ja, de). A **IA tem três camadas**, sob uma regra: *a IA generativa explica os resultados mas nunca executa os cálculos clínicos* — estatística para baselines, Isolation Forest / XGBoost / florestas aleatórias para anomalias multivariadas e risco, e um LLM para explicação em linguagem simples, com contingência local embarcada. Dados reais e públicos da NASA (painéis do OSDR, clima espacial do DONKI) entram apenas como referência, com proveniência rastreada. Em equipe de quatro pessoas, fui autor do **relatório técnico de 16 seções** e contribuí com a UX do palco 3D e a internacionalização.
