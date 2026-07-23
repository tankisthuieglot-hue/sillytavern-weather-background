import { advanceSnowField, createSnowField } from './snow-model.js';
import { advanceCloudField, createCloudField, drawCloudField } from './cloud-field.js';

const MAX_DELTA_SECONDS = 0.05;
const TAU = Math.PI * 2;

function defaultCanvasFactory(width, height) {
    if (typeof OffscreenCanvas !== 'function') throw new TypeError('OffscreenCanvas is required for the cloud texture.');
    return new OffscreenCanvas(width, height);
}

function drawRoundFlake(context, flake) {
    context.globalAlpha = flake.opacity;
    context.beginPath();
    context.arc(flake.x, flake.y, flake.radius, 0, TAU);
    context.fill();
}

function drawCrystalFlake(context, flake) {
    context.globalAlpha = flake.opacity;
    context.lineWidth = Math.max(0.45, flake.radius * 0.18);
    context.beginPath();
    const armCount = flake.layer === 'near' ? 6 : 3;
    for (let arm = 0; arm < armCount; arm += 1) {
        const angle = flake.rotation + arm * Math.PI / armCount;
        const dx = Math.cos(angle) * flake.radius;
        const dy = Math.sin(angle) * flake.radius;
        context.moveTo(flake.x - dx, flake.y - dy);
        context.lineTo(flake.x + dx, flake.y + dy);
    }
    context.stroke();
}

function drawBlizzardFlake(context, flake) {
    if (flake.layer === 'near' && flake.radius > 2.5) {
        drawCrystalFlake(context, flake);
        return;
    }
    const trail = Math.min(8, 2.5 + flake.radius * 2.2);
    context.globalAlpha = flake.opacity * 0.82;
    context.lineWidth = Math.max(0.5, flake.radius * 0.42);
    context.beginPath();
    context.moveTo(flake.x, flake.y);
    context.lineTo(flake.x + trail, flake.y - trail * 0.2);
    context.stroke();
}

export function createSnowRenderer({
    canvas,
    canvasFactory = defaultCanvasFactory,
    ticker,
    utils,
    viewport,
    random = Math.random,
    mode = 'snow',
    reducedMotion = false,
    documentRef = globalThis.document ?? null,
}) {
    const context = canvas?.getContext?.('2d');
    if (!context) throw new TypeError('A Canvas 2D context is required.');
    if (!ticker?.add || !ticker?.remove) throw new TypeError('A GSAP-compatible ticker is required.');
    if (!utils?.clamp) throw new TypeError('GSAP utilities are required.');
    if (typeof viewport !== 'function') throw new TypeError('A viewport reader is required.');

    let flakes = [];
    let clouds = [];
    let width = 1;
    let height = 1;
    let elapsedTime = 0;
    let started = false;
    let tickerActive = false;
    const clampDelta = utils.clamp(0, MAX_DELTA_SECONDS);
    const clampPixelRatio = utils.clamp(1, 2);

    const render = () => {
        context.clearRect(0, 0, width, height);
        drawCloudField(context, clouds);
        context.fillStyle = 'rgb(225 237 245)';
        context.strokeStyle = 'rgb(230 242 249)';
        context.lineCap = 'round';

        for (const flake of flakes) {
            if (mode === 'blizzard') drawBlizzardFlake(context, flake);
            else if (flake.layer === 'far' || flake.radius < 1.65) drawRoundFlake(context, flake);
            else drawCrystalFlake(context, flake);
        }
        context.globalAlpha = 1;
    };

    const tick = (_time, deltaTime = 16.67) => {
        const deltaSeconds = clampDelta(deltaTime / 1000);
        elapsedTime += deltaSeconds;
        const wind = mode === 'blizzard'
            ? -142 + Math.sin(elapsedTime * 0.22) * 28 + Math.sin(elapsedTime * 0.047) * 16
            : Math.sin(elapsedTime * 0.105) * 5.5 + Math.sin(elapsedTime * 0.031) * 3.5;
        advanceCloudField(clouds, deltaSeconds, width, random);
        advanceSnowField(flakes, deltaSeconds, { width, height, wind, mode, random });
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
        clouds = createCloudField({ canvasFactory, width, height, mode, random });
        flakes = createSnowField({ width, height, random, mode });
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

    return {
        start,
        resize,
        destroy,
        getParticleCount: () => flakes.length,
    };
}
