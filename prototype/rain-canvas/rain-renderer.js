import { advanceRainField, createRainField } from './rain-model.js';

const RAIN_COLOR = 'rgb(174 204 224)';
const MAX_DELTA_SECONDS = 0.05;

function drawStreak(context, drop, widthScale, opacityScale) {
    const magnitude = Math.hypot(drop.drift, drop.speed) || 1;
    const endX = drop.x - drop.length * drop.drift / magnitude;
    const endY = drop.y - drop.length * drop.speed / magnitude;

    context.globalAlpha = drop.opacity * opacityScale;
    context.lineWidth = drop.width * widthScale;
    context.beginPath();
    context.moveTo(drop.x, drop.y);
    context.lineTo(endX, endY);
    context.stroke();
}

export function createRainRenderer({
    canvas,
    ticker,
    viewport,
    random = Math.random,
    reducedMotion = false,
    documentRef = globalThis.document ?? null,
}) {
    const context = canvas?.getContext?.('2d');
    if (!context) throw new TypeError('A Canvas 2D context is required.');
    if (!ticker?.add || !ticker?.remove) throw new TypeError('A GSAP-compatible ticker is required.');
    if (typeof viewport !== 'function') throw new TypeError('A viewport reader is required.');

    let drops = [];
    let width = 1;
    let height = 1;
    let started = false;
    let tickerActive = false;

    const render = () => {
        context.clearRect(0, 0, width, height);
        context.lineCap = 'round';
        context.strokeStyle = RAIN_COLOR;

        for (const drop of drops) {
            drawStreak(context, drop, 1.8, 0.22);
            drawStreak(context, drop, 0.62, 1);
        }
        context.globalAlpha = 1;
    };

    const tick = (_time, deltaTime = 16.67) => {
        const deltaSeconds = Math.min(MAX_DELTA_SECONDS, Math.max(0, deltaTime / 1000));
        advanceRainField(drops, deltaSeconds, { width, height, random });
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
        const pixelRatio = Math.min(2, Math.max(1, Number(nextViewport.dpr) || 1));

        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        drops = createRainField({ width, height, random });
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
        getParticleCount: () => drops.length,
    };
}
