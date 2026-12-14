---
date: '5'
title: 'Astronaut Health Intelligence – Global Nominee en NASA Space Apps 2026'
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
lang: 'es'
---
**1.º lugar en el evento local de Santo André y Global Nominee** en el NASA Space Apps Challenge 2026 (desafío *Health Monitoring Software*). **AHI** es un sistema de **apoyo a la decisión, nunca un dispositivo médico**: compara a cada tripulante **con su propia normalidad** — líneas base robustas (mediana y MAD por contexto de actividad), z-score robusto, deriva por EWMA y CUSUM, pronóstico por suavizado de Holt amortiguado con intervalo del 80% y puntuación de riesgo por noisy-OR explicada en lenguaje natural. El dato ausente se reporta como *sin datos*, nunca como normal. Un **atlas anatómico 3D real** (Z-Anatomy, basado en BodyParts3D) porta el estado de salud: 2.230 objetos de origen consolidados en **250 estructuras** (880 mil triángulos, 4,64 MB en 9 archivos GLB), preparados en Blender headless y cargados bajo demanda. La **accesibilidad es un requisito del producto**, con WCAG 2.1 AA como objetivo: **audiodescripción** del cuerpo 3D, de los gráficos, de las alertas y de las recomendaciones, operación por voz y teclado, *live regions*, sonidos distintos por severidad y ninguna información transmitida solo por color — en **cinco idiomas** (en, pt-BR, es, ja, de). La **IA tiene tres capas**, bajo una regla: *la IA generativa explica los resultados pero nunca ejecuta los cálculos clínicos* — estadística para líneas base, Isolation Forest / XGBoost / bosques aleatorios para anomalías multivariadas y riesgo, y un LLM para la explicación en lenguaje sencillo, con contingencia local a bordo. Los datos reales y públicos de la NASA (paneles del OSDR, clima espacial del DONKI) entran solo como referencia, con procedencia rastreada. En un equipo de cuatro personas, fui autor del **informe técnico de 16 secciones** y contribuí con la UX del escenario 3D y la internacionalización.
