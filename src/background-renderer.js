import { createHailRenderer } from './effects/hail-renderer.js';
import { createRainRenderer } from './effects/rain-renderer.js';
import { createSkyRenderer } from './effects/sky-renderer.js';
import { createSnowRenderer } from './effects/snow-renderer.js';
import { gsap } from '../vendor/gsap-core.js';

const ROOT_ID = 'st-weather-background';
const MOBILE_HOST_CLASS = 'st-weather-mobile-host';
let activeSession = null;

function syncBackgroundHost(root, mobileMode) {
    const sheld = document.getElementById('sheld');
    const chat = document.getElementById('chat');
    const useShell = Boolean(sheld && mobileMode);
    const host = useShell ? sheld : document.body;
    sheld?.classList.toggle(MOBILE_HOST_CLASS, useShell);
    chat?.classList.toggle(MOBILE_HOST_CLASS, false);
    if (root.parentElement !== host) host.prepend(root);
}

function getBackgroundRoot(mobileMode) {
    let root = document.getElementById(ROOT_ID);
    if (!root) {
        root = document.createElement('div');
        root.id = ROOT_ID;
        root.setAttribute('aria-hidden', 'true');
    }
    syncBackgroundHost(root, mobileMode);
    return root;
}

function createElement(className) {
    const element = document.createElement('div');
    element.className = className;
    return element;
}

function readRootViewport(root) {
    const bounds = root.getBoundingClientRect?.();
    return {
        width: bounds?.width || root.clientWidth || globalThis.innerWidth || 1,
        height: bounds?.height || root.clientHeight || globalThis.innerHeight || 1,
        dpr: globalThis.devicePixelRatio || 1,
    };
}

function renderCanvasRain(root, controller, reducedMotion, mode) {
    const atmosphere = createElement('weather-atmosphere');
    const canvas = document.createElement('canvas');
    canvas.className = 'weather-rain-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    root.replaceChildren(atmosphere, canvas);

    if (typeof canvas.getContext !== 'function' || typeof globalThis.OffscreenCanvas !== 'function') return;

    const renderer = createRainRenderer({
        canvas,
        ticker: gsap.ticker,
        utils: gsap.utils,
        viewport: () => readRootViewport(root),
        random: gsap.utils.random(0, 1, 0.0001, true),
        mode,
        reducedMotion,
        documentRef: document,
    });
    renderer.start();
    controller.signal.addEventListener('abort', () => renderer.destroy(), { once: true });
}

function renderCanvasSnow(root, controller, reducedMotion, mode) {
    const atmosphere = createElement('weather-atmosphere');
    const canvas = document.createElement('canvas');
    canvas.className = 'weather-snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    root.replaceChildren(atmosphere, canvas);

    if (typeof canvas.getContext !== 'function' || typeof globalThis.OffscreenCanvas !== 'function') return;

    const renderer = createSnowRenderer({
        canvas,
        ticker: gsap.ticker,
        utils: gsap.utils,
        viewport: () => readRootViewport(root),
        random: gsap.utils.random(0, 1, 0.0001, true),
        mode,
        reducedMotion,
        documentRef: document,
    });
    renderer.start();
    controller.signal.addEventListener('abort', () => renderer.destroy(), { once: true });
}

function renderCanvasSky(root, controller, reducedMotion, mode) {
    const atmosphere = createElement('weather-atmosphere');
    const canvas = document.createElement('canvas');
    canvas.className = 'weather-sky-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    root.replaceChildren(atmosphere, canvas);

    if (typeof canvas.getContext !== 'function' || typeof globalThis.OffscreenCanvas !== 'function') return;

    const renderer = createSkyRenderer({
        canvas,
        ticker: gsap.ticker,
        utils: gsap.utils,
        viewport: () => readRootViewport(root),
        random: gsap.utils.random(0, 1, 0.0001, true),
        mode,
        reducedMotion,
        documentRef: document,
    });
    renderer.start();
    controller.signal.addEventListener('abort', () => renderer.destroy(), { once: true });
}

function renderCanvasHail(root, controller, reducedMotion) {
    const atmosphere = createElement('weather-atmosphere');
    const canvas = document.createElement('canvas');
    canvas.className = 'weather-hail-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    root.replaceChildren(atmosphere, canvas);

    if (typeof canvas.getContext !== 'function' || typeof globalThis.OffscreenCanvas !== 'function') return;

    const renderer = createHailRenderer({
        canvas,
        ticker: gsap.ticker,
        utils: gsap.utils,
        viewport: () => readRootViewport(root),
        random: gsap.utils.random(0, 1, 0.0001, true),
        reducedMotion,
        documentRef: document,
    });
    renderer.start();
    controller.signal.addEventListener('abort', () => renderer.destroy(), { once: true });
}

export function setWeatherEffect(state, { mobileMode = false } = {}) {
    activeSession?.abort();
    const controller = new AbortController();
    activeSession = controller;
    const nextState = state ?? 'none';
    const root = getBackgroundRoot(mobileMode && nextState !== 'none');
    root.dataset.weather = nextState;

    if (nextState === 'none' || nextState === 'clear') {
        root.replaceChildren();
        return;
    }

    const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    if (nextState === 'rain' || nextState === 'thunderstorm') {
        renderCanvasRain(root, controller, reducedMotion, nextState);
        return;
    }
    if (nextState === 'snow' || nextState === 'blizzard') {
        renderCanvasSnow(root, controller, reducedMotion, nextState);
        return;
    }
    if (nextState === 'cloudy' || nextState === 'sunny') {
        renderCanvasSky(root, controller, reducedMotion, nextState);
        return;
    }
    if (nextState === 'hail') {
        renderCanvasHail(root, controller, reducedMotion);
        return;
    }

    root.replaceChildren(createElement('weather-atmosphere'));
}
