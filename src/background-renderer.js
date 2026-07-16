import { createLightningGeometry, createParticleDescriptor, createWeatherScene } from './weather-scene.js';

const ROOT_ID = 'st-weather-background';
const MOBILE_QUERY = '(max-width: 600px)';
const MOBILE_HOST_CLASS = 'st-weather-mobile-host';
const SVG_NS = 'http://www.w3.org/2000/svg';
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

function renderParticle(particle, state, signal, random, recycle = true) {
    const type = state === 'snow' || state === 'blizzard' ? 'snow' : state === 'hail' ? 'hail' : 'rain';
    const element = createElement(`weather-particle weather-${type} weather-depth-${particle.depth}`);
    applyParticleVariables(element, particle, state);
    if (recycle) {
        element.addEventListener('animationiteration', () => {
            applyParticleVariables(element, createParticleDescriptor(state, random, 0, particle.depth), state);
        }, { signal });
    }
    return element;
}

function pointsToString(points) {
    return points.map(point => `${point.x},${point.y}`).join(' ');
}

function createPolyline(className, points) {
    const line = document.createElementNS(SVG_NS, 'polyline');
    line.setAttribute('class', className);
    line.setAttribute('points', pointsToString(points));
    line.setAttribute('vector-effect', 'non-scaling-stroke');
    return line;
}

export function renderLightningSvg(geometry) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'weather-bolt');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.append(
        createPolyline('weather-bolt-glow', geometry.main),
        createPolyline('weather-bolt-main', geometry.main),
        ...geometry.branches.map(branch => createPolyline('weather-bolt-branch', branch)),
    );
    return svg;
}

function scheduleLightning(root, signal, random) {
    const liveBolts = new Set();
    const timers = new Set();

    const schedule = (callback, delay) => {
        let timer = null;
        timer = setTimeout(() => {
            timers.delete(timer);
            callback();
        }, delay);
        timers.add(timer);
        return timer;
    };

    const showBolt = geometry => {
        const svg = renderLightningSvg(geometry);
        liveBolts.add(svg);
        root.append(svg);
        schedule(() => {
            liveBolts.delete(svg);
            svg.remove();
        }, 680);
    };

    const strike = () => {
        if (signal.aborted || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
        const geometry = createLightningGeometry(random);
        showBolt(geometry);
        if (random() < 0.24) {
            schedule(() => !signal.aborted && showBolt(geometry), 120 + random() * 110);
        }
        schedule(strike, 4000 + random() * 11000);
    };

    schedule(strike, 1800 + random() * 3800);
    signal.addEventListener('abort', () => {
        for (const timer of timers) clearTimeout(timer);
        timers.clear();
        for (const bolt of liveBolts) bolt.remove();
        liveBolts.clear();
    }, { once: true });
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

    const random = Math.random;
    const mobileViewport = globalThis.matchMedia?.(MOBILE_QUERY).matches ?? false;
    const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const density = reducedMotion ? 0.25 : mobileMode ? 0.4 : mobileViewport ? 0.55 : 1;
    const scene = createWeatherScene(nextState, { random, density });
    const lighting = scene.lighting ?? { x: 78, y: 12, rayAngle: -8 };
    root.style.setProperty('--sun-x', `${lighting.x}%`);
    root.style.setProperty('--sun-y', `${lighting.y}%`);
    root.style.setProperty('--ray-angle', `${lighting.rayAngle}deg`);
    const atmosphere = createElement('weather-atmosphere');
    const glow = createElement('weather-glow');
    const clouds = scene.clouds.map(renderCloud);
    const particles = scene.particles.map(particle => renderParticle(particle, nextState, controller.signal, random, !reducedMotion));
    root.replaceChildren(atmosphere, glow, ...clouds, ...particles);
    if (nextState === 'thunderstorm' && !reducedMotion) scheduleLightning(root, controller.signal, random);
}
