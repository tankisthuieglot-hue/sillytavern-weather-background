import { gsap } from 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/+esm';
import { createRainRenderer } from './rain-renderer.js';

const canvas = document.getElementById('rain-canvas');
const renderer = createRainRenderer({
    canvas,
    ticker: gsap.ticker,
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
