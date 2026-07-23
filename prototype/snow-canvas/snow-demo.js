import { gsap } from '../../vendor/gsap-core.js';
import { createSnowRenderer } from '../../src/effects/snow-renderer.js';

const canvas = document.getElementById('snow-canvas');
const mode = new URLSearchParams(globalThis.location.search).get('mode') === 'blizzard'
    ? 'blizzard'
    : 'snow';
document.body.dataset.mode = mode;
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
    mode,
    reducedMotion: globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches,
    documentRef: document,
});

renderer.start();
globalThis.addEventListener('pagehide', () => renderer.destroy(), { once: true });
