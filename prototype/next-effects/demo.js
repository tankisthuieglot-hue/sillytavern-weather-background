import { gsap } from '../../vendor/gsap-core.js';
import { createHailRenderer } from '../../src/effects/hail-renderer.js';
import { createSkyRenderer } from '../../src/effects/sky-renderer.js';

const requestedMode = new URLSearchParams(globalThis.location.search).get('mode');
const mode = ['cloudy', 'sunny', 'hail'].includes(requestedMode) ? requestedMode : 'cloudy';
const canvas = document.getElementById('weather-canvas');
document.body.dataset.mode = mode;
const options = {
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
};
const renderer = mode === 'hail'
    ? createHailRenderer(options)
    : createSkyRenderer({ ...options, mode });

renderer.start();
globalThis.addEventListener('pagehide', () => renderer.destroy(), { once: true });
