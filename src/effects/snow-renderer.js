import { advanceSnowField, createSnowField } from './snow-model.js';

const MAX_DELTA_SECONDS = 0.05;
const TAU = Math.PI * 2;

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

export function createSnowRenderer({
    canvas,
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

    let flakes = [];
    let width = 1;
    let height = 1;
    let elapsedTime = 0;
    let started = false;
    let tickerActive = false;
    const clampDelta = utils.clamp(0, MAX_DELTA_SECONDS);
    const clampPixelRatio = utils.clamp(1, 2);

    const render = () => {
        context.clearRect(0, 0, width, height);
        context.fillStyle = 'rgb(225 237 245)';
        context.strokeStyle = 'rgb(230 242 249)';
        context.lineCap = 'round';

        for (const flake of flakes) {
            if (flake.layer === 'far' || flake.radius < 1.65) drawRoundFlake(context, flake);
            else drawCrystalFlake(context, flake);
        }
        context.globalAlpha = 1;
    };

    const tick = (_time, deltaTime = 16.67) => {
        const deltaSeconds = clampDelta(deltaTime / 1000);
        elapsedTime += deltaSeconds;
        const wind = Math.sin(elapsedTime * 0.105) * 5.5 + Math.sin(elapsedTime * 0.031) * 3.5;
        advanceSnowField(flakes, deltaSeconds, { width, height, wind, random });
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
        flakes = createSnowField({ width, height, random });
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
