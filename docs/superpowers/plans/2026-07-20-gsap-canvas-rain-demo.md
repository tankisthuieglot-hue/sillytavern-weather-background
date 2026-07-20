# GSAP Canvas Rain Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an isolated full-screen Canvas prototype of varied, three-depth rain driven by one GSAP ticker.

**Architecture:** Keep particle generation and movement in a pure JavaScript model, then render that model through one Canvas 2D renderer. The demo imports GSAP Core from a pinned CDN module and passes `gsap.ticker` into the renderer; no particle creates a DOM element or independent animation loop.

**Tech Stack:** Vanilla ES modules, Canvas 2D, GSAP Core 3.13.0, Node.js built-in test runner.

## Global Constraints

- The first prototype contains only constant moderate rain.
- Use one full-viewport Canvas and one fixed particle pool.
- Use three depth layers with distinct size, speed, and opacity ranges.
- Cap Canvas pixel ratio at 2.
- Do not perform per-frame DOM writes, layout reads, filters, shadows, or element creation.
- Pause while the document is hidden and render only a static frame for `prefers-reduced-motion: reduce`.
- Do not modify the production SillyTavern renderer in this plan.

---

### Task 1: Pure rain particle model

**Files:**
- Create: `prototype/rain-canvas/rain-model.js`
- Create: `tests/rain-canvas-model.test.js`

**Interfaces:**
- Produces: `calculateParticleCount(width, height) => number`
- Produces: `createRainField({ width, height, random? }) => RainDrop[]`
- Produces: `advanceRainField(drops, deltaSeconds, { width, height, random? }) => RainDrop[]`
- `RainDrop`: `{ layer, x, y, length, width, opacity, speed, drift }`

- [ ] **Step 1: Write failing model tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceRainField, calculateParticleCount, createRainField } from '../prototype/rain-canvas/rain-model.js';

const fixedRandom = () => 0.5;

test('particle count scales with area inside conservative bounds', () => {
    assert.equal(calculateParticleCount(320, 480), 72);
    assert.equal(calculateParticleCount(1920, 1080), 244);
    assert.equal(calculateParticleCount(3840, 2160), 320);
});

test('rain field retains far, mid, and near depth layers', () => {
    const drops = createRainField({ width: 1920, height: 1080, random: fixedRandom });
    assert.deepEqual(new Set(drops.map(drop => drop.layer)), new Set(['far', 'mid', 'near']));
    assert.ok(drops.find(drop => drop.layer === 'near').length > drops.find(drop => drop.layer === 'far').length);
    assert.ok(drops.find(drop => drop.layer === 'near').speed > drops.find(drop => drop.layer === 'far').speed);
});

test('drops recycle above the viewport without changing pool size', () => {
    const drops = [{ layer: 'mid', x: 20, y: 520, length: 40, width: 1, opacity: 0.5, speed: 900, drift: 100 }];
    const result = advanceRainField(drops, 0.1, { width: 320, height: 480, random: fixedRandom });
    assert.equal(result.length, 1);
    assert.ok(result[0].y < 0);
    assert.equal(result[0].layer, 'mid');
});
```

- [ ] **Step 2: Run the tests and verify the missing module failure**

Run: `node --test tests/rain-canvas-model.test.js`

Expected: FAIL because `prototype/rain-canvas/rain-model.js` does not exist.

- [ ] **Step 3: Implement the particle model**

Create layer configuration for far, mid, and near rain with weights `0.48`, `0.39`, and `0.13`. Use `Math.round(width * height / 8500)` clamped to `72..320`. Assign layers by normalized pool index so every supported viewport retains all layers. Generate randomized values inside these ranges:

```js
const LAYERS = {
    far:  { length: [10, 24],  width: [0.45, 0.8], opacity: [0.16, 0.32], speed: [500, 850] },
    mid:  { length: [22, 54],  width: [0.7, 1.35], opacity: [0.28, 0.52], speed: [850, 1300] },
    near: { length: [60, 125], width: [1.2, 2.25], opacity: [0.38, 0.68], speed: [1300, 1900] },
};
```

Each drop starts between `-height` and `height`, gets horizontal drift equal to `speed * random(0.12, 0.20)`, and recycles once `y - length > height + 24`. Movement is time-based: `x += drift * deltaSeconds`, `y += speed * deltaSeconds`. Wrap x when it passes `width + length`.

- [ ] **Step 4: Run the model tests**

Run: `node --test tests/rain-canvas-model.test.js`

Expected: 3 tests pass.

- [ ] **Step 5: Commit the model**

```powershell
git add prototype/rain-canvas/rain-model.js tests/rain-canvas-model.test.js
git commit -m "Add canvas rain particle model"
```

### Task 2: Canvas renderer with one GSAP ticker callback

**Files:**
- Create: `prototype/rain-canvas/rain-renderer.js`
- Create: `tests/rain-canvas-renderer.test.js`

**Interfaces:**
- Consumes: `createRainField()` and `advanceRainField()` from Task 1.
- Produces: `createRainRenderer(options) => { start, resize, destroy, getParticleCount }`
- `options`: `{ canvas, ticker, viewport, random?, reducedMotion?, documentRef? }`
- `ticker`: GSAP-compatible `{ add(callback), remove(callback) }`

- [ ] **Step 1: Write failing renderer lifecycle tests**

Use a fake Canvas context implementing `setTransform`, `clearRect`, `beginPath`, `moveTo`, `lineTo`, and `stroke`. Verify:

```js
const renderer = createRainRenderer({ canvas, ticker, viewport, random: () => 0.5, documentRef: null });
renderer.start();
assert.equal(ticker.callbacks.size, 1);
assert.equal(canvas.width, 1600);
assert.equal(canvas.height, 1200);
assert.ok(renderer.getParticleCount() > 0);
renderer.destroy();
assert.equal(ticker.callbacks.size, 0);
```

Add a second test with `reducedMotion: true` and assert that no ticker callback is registered while one static frame is drawn.

- [ ] **Step 2: Run the renderer tests and verify the missing module failure**

Run: `node --test tests/rain-canvas-renderer.test.js`

Expected: FAIL because `prototype/rain-canvas/rain-renderer.js` does not exist.

- [ ] **Step 3: Implement the renderer**

`resize()` must read the injected viewport once, cap DPR with `Math.min(2, dpr)`, set the backing dimensions, call `context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)`, and rebuild the fixed pool. The ticker callback converts GSAP's `deltaTime` milliseconds to seconds capped at `0.05`, advances the model, then renders.

For every drop, draw two rounded strokes using the same endpoints: a faint outer body at `width * 1.8`, then a brighter core at `width * 0.62`. Compute the endpoint from `length` and the normalized `(drift, speed)` direction. Use blue-gray `rgb(174 204 224)` and vary only `globalAlpha` and `lineWidth`; do not use Canvas shadows or filters.

`start()` registers the ticker once, adds resize and visibility listeners, and draws immediately. When hidden, remove the callback; when visible, add it once. In reduced-motion mode draw once without registering the ticker. `destroy()` removes the ticker callback and all listeners.

- [ ] **Step 4: Run focused renderer tests**

Run: `node --test tests/rain-canvas-renderer.test.js`

Expected: all renderer tests pass.

- [ ] **Step 5: Run all tests**

Run: `npm test`

Expected: existing 52 tests plus the new model and renderer tests pass.

- [ ] **Step 6: Commit the renderer**

```powershell
git add prototype/rain-canvas/rain-renderer.js tests/rain-canvas-renderer.test.js
git commit -m "Render layered rain through GSAP ticker"
```

### Task 3: Bare full-screen demo page

**Files:**
- Create: `prototype/rain-canvas/index.html`
- Create: `prototype/rain-canvas/demo.css`
- Create: `prototype/rain-canvas/rain-demo.js`
- Create: `tests/rain-canvas-page.test.js`

**Interfaces:**
- Consumes: `createRainRenderer()` from Task 2.
- Imports: GSAP Core from `https://cdn.jsdelivr.net/npm/gsap@3.13.0/+esm`.

- [ ] **Step 1: Write the failing page-structure test**

Read `index.html` and assert it contains exactly one `<canvas id="rain-canvas">`, references `demo.css` and `rain-demo.js`, and contains no controls. Read `rain-demo.js` and assert it imports GSAP 3.13.0 and calls `createRainRenderer` with `ticker: gsap.ticker`. Read all three demo source files and assert they contain no `requestAnimationFrame` or particle `createElement` call.

- [ ] **Step 2: Run the page test and verify failure**

Run: `node --test tests/rain-canvas-page.test.js`

Expected: FAIL because the demo page files do not exist.

- [ ] **Step 3: Create the bare page**

`index.html` contains only metadata, the stylesheet, one accessible decorative canvas, and the module script. `demo.css` makes `html`, `body`, and Canvas fill the viewport; uses `overflow: hidden`; gives the page a restrained gradient from `#111820` to `#05080c`; and sets Canvas `display: block`.

`rain-demo.js` must:

```js
import { gsap } from 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/+esm';
import { createRainRenderer } from './rain-renderer.js';

const canvas = document.getElementById('rain-canvas');
const renderer = createRainRenderer({
    canvas,
    ticker: gsap.ticker,
    viewport: () => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio }),
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    documentRef: document,
});

renderer.start();
addEventListener('pagehide', () => renderer.destroy(), { once: true });
```

- [ ] **Step 4: Run all prototype and repository checks**

Run: `node --test tests/rain-canvas-model.test.js tests/rain-canvas-renderer.test.js tests/rain-canvas-page.test.js`

Expected: all prototype tests pass.

Run: `npm test`

Expected: entire repository suite passes with zero failures.

Run: `node --check prototype/rain-canvas/rain-model.js; node --check prototype/rain-canvas/rain-renderer.js; node --check prototype/rain-canvas/rain-demo.js; git diff --check`

Expected: every command exits with code 0.

- [ ] **Step 5: Serve and visually inspect the isolated demo**

Run a static server from the repository root and open `/prototype/rain-canvas/`. Confirm that rain fills the viewport, all three depth layers remain readable, resizing does not stretch the Canvas, and the page contains no interface elements.

- [ ] **Step 6: Commit the demo page**

```powershell
git add prototype/rain-canvas/index.html prototype/rain-canvas/demo.css prototype/rain-canvas/rain-demo.js tests/rain-canvas-page.test.js
git commit -m "Add isolated GSAP canvas rain demo"
```
