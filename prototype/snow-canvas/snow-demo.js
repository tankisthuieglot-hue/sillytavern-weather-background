import { gsap } from '../../vendor/gsap-core.js';
import { createSnowRenderer } from '../../src/effects/snow-renderer.js';

const canvas = document.getElementById('snow-canvas');
const renderer = createSnowRenderer({
    canvas,
    ticker: gsap.ticker,
    utils: gsap.utils,
    viewport: () => ({
        width: globalThis.innerWidth,
        height: globalThis.innerHeight,
        dpr: globalThis.devicePixelRatio,
    }),
    random: gsap.utils.random(0, 1, 0.0001, true),
    reducedMotion: globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches,
    documentRef: document,
});

renderer.start();
globalThis.addEventListener('pagehide', () => renderer.destroy(), { once: true });
