import { advanceCloudField, createCloudField, drawCloudField } from './cloud-field.js';
import { advanceHailField, createHailField } from './hail-model.js';

const MAX_DELTA_SECONDS = 0.05;
const MAX_IMPACTS = 18;

function defaultCanvasFactory(width, height) {
    if (typeof OffscreenCanvas !== 'function') throw new TypeError('OffscreenCanvas is required for cached clouds.');
    return new OffscreenCanvas(width, height);
}

function drawPellet(context, pellet) {
    context.globalAlpha = pellet.opacity;
    context.fillStyle = 'rgb(169 198 215)';
    context.beginPath();
    context.arc(pellet.x, pellet.y, pellet.radius, 0, Math.PI * 2);
    context.fill();

    context.globalAlpha = pellet.opacity * 0.78;
    context.fillStyle = 'rgb(244 251 255)';
    context.beginPath();
    context.arc(
        pellet.x - pellet.radius * 0.28,
        pellet.y - pellet.radius * 0.3,
        Math.max(0.38, pellet.radius * 0.26),
        0,
        Math.PI * 2,
    );
    context.fill();
}

function drawImpacts(context, impacts) {
    context.strokeStyle = 'rgb(205 231 244)';
    context.lineCap = 'round';
    for (const impact of impacts) {
        const progress = impact.age / impact.duration;
        const spread = impact.radius * (1.5 + progress * 3.2);
        context.globalAlpha = impact.opacity * (1 - progress) * 0.68;
        context.lineWidth = Math.max(0.5, impact.radius * 0.18);
        context.beginPath();
        context.moveTo(impact.x - spread, impact.y);
        context.lineTo(impact.x - spread * 0.32, impact.y - spread * 0.42);
        context.moveTo(impact.x + spread, impact.y);
        context.lineTo(impact.x + spread * 0.32, impact.y - spread * 0.42);
        context.stroke();
    }
}

export function createHailRenderer({
    canvas,
    canvasFactory = defaultCanvasFactory,
    ticker,
    utils,
    viewport,
    random = Math.random,
    reducedMotion = false,
    documentRef = globalThis.document ?? null,
}) {
    const context = canvas?.getContext?.('2d');
    if (!context) throw new TypeError('A Canvas 2D context is required.');
    if (!ticker?.add || !ticker?.remove) throw new TypeError('A GSAP-compatible ticker is required.');
    if (!utils?.clamp) throw new TypeError('GSAP utilities are required.');
    if (typeof viewport !== 'function') throw new TypeError('A viewport reader is required.');

    let clouds = [];
    let pellets = [];
    let impacts = [];
    let width = 1;
    let height = 1;
    let started = false;
    let tickerActive = false;
    const clampDelta = utils.clamp(0, MAX_DELTA_SECONDS);
    const clampPixelRatio = utils.clamp(1, 2);

    const render = () => {
        context.clearRect(0, 0, width, height);
        drawCloudField(context, clouds);
        for (const pellet of pellets) drawPellet(context, pellet);
        drawImpacts(context, impacts);
        context.globalAlpha = 1;
    };
    const addImpact = (x, y, radius, opacity) => {
        if (impacts.length >= MAX_IMPACTS) impacts.shift();
        impacts.push({ x, y, radius, opacity, age: 0, duration: 0.28 });
    };
    const tick = (_time, deltaTime = 16.67) => {
        const deltaSeconds = clampDelta(deltaTime / 1000);
        advanceCloudField(clouds, deltaSeconds, width, random);
        advanceHailField(pellets, deltaSeconds, {
            width,
            height,
            random,
            onImpact: reducedMotion ? null : addImpact,
        });
        for (const impact of impacts) impact.age += deltaSeconds;
        impacts = impacts.filter(impact => impact.age < impact.duration);
        render();
    };
    const startTicker = () => {
        if (reducedMotion || tickerActive) return;
        ticker.add(tick);
        tickerActive = true;
    };
    const stopTicker = () => {
        if (!tickerActive) return;
        ticker.remove(tick);
        tickerActive = false;
    };
    const resize = () => {
        const nextViewport = viewport();
        width = Math.max(1, Math.round(nextViewport.width));
        height = Math.max(1, Math.round(nextViewport.height));
        const pixelRatio = clampPixelRatio(Number(nextViewport.dpr) || 1);
        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        clouds = createCloudField({ canvasFactory, width, height, mode: 'hail', random });
        pellets = createHailField({ width, height, random });
        impacts = [];
        render();
    };
    const handleVisibility = () => {
        if (documentRef?.hidden) stopTicker();
        else startTicker();
    };
    const handleResize = () => resize();
    const start = () => {
        if (started) return;
        started = true;
        resize();
        globalThis.addEventListener?.('resize', handleResize);
        documentRef?.addEventListener?.('visibilitychange', handleVisibility);
        if (!documentRef?.hidden) startTicker();
    };
    const destroy = () => {
        stopTicker();
        globalThis.removeEventListener?.('resize', handleResize);
        documentRef?.removeEventListener?.('visibilitychange', handleVisibility);
        started = false;
    };

    return { start, resize, destroy, getParticleCount: () => pellets.length };
}
