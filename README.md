# 🧪 LLM Lab — Aprende cómo funciona un LLM, tocándolo

Laboratorio web interactivo para entender los Large Language Models **desde cero hasta una base teórica sólida**, orientado a quien quiere convertirse en **AI Engineer**. No es un curso de texto: es un laboratorio de widgets ajustables, simulaciones, diagramas animados y micro-retos donde se aprende **viendo y tocando**.

15 módulos, todos completamente implementados, desde "qué es un token" hasta diseñar sistemas LLM en producción con criterios de costo, latencia y seguridad.

---

## 🚀 Cómo correrla

Es una **SPA estática sin backend ni build**. Solo necesitas servirla por HTTP (los módulos usan ES modules, que no cargan con `file://`).

```bash
# Opción 1 — Python (preinstalado en casi todo)
python3 -m http.server 8000

# Opción 2 — Node
npx serve .        # o:  npx http-server -p 8000
```

Luego abre **http://localhost:8000** en un navegador moderno. El progreso se guarda solo en `localStorage`.

> No hay paso de compilación, ni `npm install`, ni dependencias externas. Cero librerías de terceros.

---

## 🗺️ Los 15 módulos

| # | Módulo | Pieza interactiva principal |
|---|--------|------------------------------|
| 0 | Mapa general | Pipeline de 7 etapas recorrible + comparador de eras del NLP |
| 1 | De texto a tokens | Tokenizador subword **funcional** en vivo + reto de compresión de prompt |
| 2 | Embeddings | Mapa semántico 2D con puntos **arrastrables**, vecinos y polisemia por contexto |
| 3 | Posición | Suma embedding+posición animada + heatmap de encoding sinusoidal |
| 4 | Self-attention | Matriz de atención **calculada de verdad** (Q·Kᵀ→scale→mask→softmax) + arcos + "tú eres la query" |
| 5 | Multi-head | Comparador de 3 cabezas con patrones de atención distintos |
| 6 | Bloque transformer | Diagrama SVG vivo con flujo paso a paso + apilado de capas |
| 7 | Sampling | Playground de generación token a token: temperatura, top-k, top-p reactivos |
| 8 | Entrenamiento | Descenso de gradiente jugable (rompe el entrenamiento con la LR) + curvas de overfitting |
| 9 | Escala | Calculadora de trade-offs params/contexto/cuantización → memoria, GPUs, costo |
| 10 | Alineación | Simulador base vs instruct con el mismo prompt + RLHF/DPO |
| 11 | RAG | Pipeline RAG completo sobre una KB de empresa: retrieval→contexto→respuesta citada |
| 12 | Límites y fallos | Mini-lab de 7 modos de fallo + demo "lost in the middle" + injection defensivo |
| 13 | Producción | Anatomía de un sistema LLM + calculadora de latencia/costo + casos de uso |
| 14 | Evaluación | Examen aplicado de 12 problemas → diagnóstico por áreas → roadmap personalizado |

Cada módulo sigue el mismo marco pedagógico: **explicación dual (intuición / formalismo) → visual interactivo → controles → mini experimento → insight clave → mini quiz → caso real → recap → checkpoint**.

---

## 🏗️ Arquitectura del proyecto

```
llm-learning-lab/
├── index.html              # Shell mínimo: sidebar, topbar, view, capas de popover/toast
├── css/
│   └── main.css            # Sistema de diseño completo (tokens CSS, componentes, responsive, a11y)
└── js/
    ├── app.js              # Shell: router por hash, sidebar con progreso, topbar, modos guiada/explorar
    ├── lib/
    │   ├── dom.js          # h() / svg() — micro-helpers de creación de DOM (sin framework)
    │   ├── state.js        # Estado + persistencia localStorage: progreso, quizzes, badges
    │   ├── glossary.js     # term() — términos con popover de definición contextual
    │   ├── components.js   # Componentes reutilizables: panel, dual, slider, toggle, quiz, stepper…
    │   └── viz.js          # Matemáticas de juguete (softmax, dot, cosine) + heatMatrix + canvas DPR
    └── modules/
        ├── index.js        # Registro de módulos: orden, identidad visual (acento), agrupación
        └── m00…m14*.js     # Un archivo por módulo, cada uno exporta { icon, title, lede, render() }
```

**Patrón de cada módulo:** exporta un objeto con metadatos y un método `render(root, ctx)` que construye su DOM. `ctx` trae `{ prev, next, onComplete }`. El router (`app.js`) inyecta `n`, `id` y el color de acento, y llama a `render` al navegar.

### Decisiones técnicas

- **Vanilla JS + ES modules, cero dependencias.** El requisito era "pocas librerías y justificadas". Para una SPA educativa donde el valor está en visualizaciones a medida (atención, embeddings, gradiente), un framework añadía peso y build sin aportar: todo es DOM directo con un helper `h()` de ~30 líneas. Resultado: abre al instante, sin `node_modules`, fácil de auditar.
- **Canvas vs SVG según el caso.** SVG para diagramas con interacción por elemento (arcos de atención, bloque transformer: hover/resaltado por nodo). Canvas para lo que redibuja en cada frame o tiene muchos puntos (embeddings arrastrables, descenso de gradiente, heatmaps posicionales). Canvas con escalado por `devicePixelRatio` para nitidez en retina.
- **Matemáticas reales, no falsas.** La matriz de atención del Módulo 4, el softmax/temperatura/top-p del Módulo 7, el descenso de gradiente del Módulo 8 y el retrieval del Módulo 11 están **calculados de verdad** sobre datos de juguete. Donde se simplifica (Q=K=V=embedding, tokenizador reducido, distribuciones escritas a mano), se marca explícitamente con el sello **⚠ "modelo simplificado para aprendizaje"** — nunca se afirma algo falso para hacerlo visual.
- **Estado mínimo y resiliente.** `localStorage` con fallback silencioso a memoria: si el storage falla (modo privado), la app sigue funcionando, solo no persiste.
- **Doble capa intuición/formalismo** como componente (`dual`), presente en todos los conceptos: metáfora visual + fórmula/definición/notas de ingeniería.
- **Accesibilidad razonable:** roles ARIA en controles, foco visible, `prefers-reduced-motion`, navegación por teclado en términos y pasos, responsive desktop-first usable en tablet.

### Rigor de contenido

El contenido fue escrito para ser **conceptualmente correcto**: pre-LN vs post-LN, RoPE como estándar moderno frente al encoding sinusoidal didáctico, matiz de Chinchilla sobre scaling laws, distinción RAG↔fine-tuning, "lost in the middle", prompt injection tratado **desde la defensa**, y la causa raíz de las alucinaciones (plausible ≠ verdadero). Las simplificaciones están señalizadas; los números de las calculadoras se declaran como órdenes de magnitud.

---

## ✨ Interacciones incluidas

Sliders · toggles · matrices interactivas con hover · diagramas animados (SVG/Canvas) · hover states explicativos · modo paso a paso · quizzes con feedback inmediato · mini-labs · sandbox de sampling y de RAG · visualizaciones reactivas en tiempo real · ejercicios de predicción ("predice antes de probar") · glosario contextual · sistema de pistas · badges/hitos · diagnóstico de dominio por áreas · ruta guiada vs modo explorar · progreso persistente.

---

## 📦 Qué se implementó exactamente

- ✅ **Los 15 módulos completos** (no scaffolded): cada uno con su visual interactivo, controles, experimento, quiz, caso real y recap.
- ✅ Shell completo: router, sidebar con mapa de progreso y bloqueo en ruta guiada, topbar con progreso global y bandeja de badges, breadcrumbs, modos guiada/explorar.
- ✅ Sistema de diseño propio con identidad visual por módulo (acento de color rotativo).
- ✅ Sistema de quizzes, badges, checkpoints y examen final con diagnóstico + roadmap.
- ✅ Todo funciona **sin backend** y con datos/mocks integrados para probar cada interacción.

Construido como SPA estática lista para abrir en el navegador.
