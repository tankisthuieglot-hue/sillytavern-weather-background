import { createWeatherScene } from './weather-scene.js';
import { createRainRenderer } from './effects/rain-renderer.js';
import { createSnowRenderer } from './effects/snow-renderer.js';
import { gsap } from '../vendor/gsap-core.js';

const ROOT_ID = 'st-weather-background';
const MOBILE_QUERY = '(max-width: 600px)';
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

function createElement(className, variables = {}) {
    const element = document.createElement('div');
    element.className = className;
    for (const [name, value] of Object.entries(variables)) {
        element.style.setProperty(name, value);
    }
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

function renderCloud(cloud) {
    return createElement(`weather-cloud weather-cloud-depth-${cloud.depth}`, {
        '--x': `${cloud.x}vw`,
        '--y': `${cloud.y}vh`,
        '--cloud-width': `${cloud.width}vw`,
        '--cloud-height': `${cloud.height}vh`,
        '--cloud-duration': `${cloud.duration}s`,
        '--delay': `${cloud.delay}s`,
        '--cloud-opacity': cloud.opacity,
        '--cloud-blur': `${cloud.blur}px`,
        '--cloud-scale': cloud.scale,
        '--light-x': `${cloud.lightX}%`,
        '--dark-x': `${cloud.darkX}%`,
    });
}

function applyParticleVariables(element, particle, state) {
    const midDriftFactor = state === 'blizzard' ? 0.46 : -0.35;
    const variables = {
        '--x': `${particle.x}vw`,
        '--y': `${particle.y}vh`,
        '--length': `${particle.length}px`,
        '--particle-width': `${particle.width}px`,
        '--duration': `${particle.duration}s`,
        '--delay': `${particle.delay}s`,
        '--drift': `${particle.drift}px`,
        '--drift-mid': `${Number((particle.drift * midDriftFactor).toFixed(2))}px`,
        '--particle-opacity': particle.opacity,
        '--spin': `${particle.spin}deg`,
        '--spin-end': `${particle.spin * 2}deg`,
        '--angle': `${particle.angle}deg`,
    };
    for (const [name, value] of Object.entries(variables)) {
        element.style.setProperty(name, value);
    }
}

function renderParticle(particle, state) {
    const type = state === 'snow' || state === 'blizzard' ? 'snow' : state === 'hail' ? 'hail' : 'rain';
    const element = createElement(`weather-particle weather-${type} weather-depth-${particle.depth}`);
    applyParticleVariables(element, particle, state);
    return element;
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

    const mobileViewport = globalThis.matchMedia?.(MOBILE_QUERY).matches ?? false;
    const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const random = Math.random;

    if (nextState === 'rain' || nextState === 'thunderstorm') {
        renderCanvasRain(root, controller, reducedMotion, nextState);
        return;
    }
    if (nextState === 'snow' || nextState === 'blizzard') {
        renderCanvasSnow(root, controller, reducedMotion, nextState);
        return;
    }

    const density = reducedMotion ? 0.25 : mobileMode ? 0.4 : mobileViewport ? 0.55 : 1;
    const scene = createWeatherScene(nextState, { random, density });
    const lighting = scene.lighting ?? { x: 78, y: 12, rayAngle: -8 };
    root.style.setProperty('--sun-x', `${lighting.x}%`);
    root.style.setProperty('--sun-y', `${lighting.y}%`);
    root.style.setProperty('--ray-angle', `${lighting.rayAngle}deg`);
    const atmosphere = createElement('weather-atmosphere');
    const glow = createElement('weather-glow');
    const clouds = scene.clouds.map(renderCloud);
    const particles = scene.particles.map(particle => renderParticle(particle, nextState));
    root.replaceChildren(atmosphere, glow, ...clouds, ...particles);
}
