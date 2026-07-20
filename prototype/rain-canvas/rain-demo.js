import { gsap } from './gsap-core.js';
import { createRainRenderer } from './rain-renderer.js';

const canvas = document.getElementById('rain-canvas');
const random = gsap.utils.random(0, 1, 0.0001, true);
const renderer = createRainRenderer({
    canvas,
    random,
    ticker: gsap.ticker,
    utils: gsap.utils,
    viewport: () => ({
        width: globalThis.innerWidth,
        height: globalThis.innerHeight,
        dpr: globalThis.devicePixelRatio,
    }),
    reducedMotion: globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches,
    documentRef: document,
});

renderer.start();
globalThis.addEventListener('pagehide', () => renderer.destroy(), { once: true });
