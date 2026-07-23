import { advanceCloudField, createCloudField, drawCloudField } from './cloud-field.js';

const MAX_DELTA_SECONDS = 0.05;

function defaultCanvasFactory(width, height) {
    if (typeof OffscreenCanvas !== 'function') throw new TypeError('OffscreenCanvas is required for cached sky sprites.');
    return new OffscreenCanvas(width, height);
}

function createSunSprite(canvasFactory, size) {
    const sprite = canvasFactory(size, size);
    const context = sprite.getContext('2d');
    const center = size / 2;
    const corona = context.createRadialGradient(center, center, size * 0.08, center, center, size * 0.48);
    corona.addColorStop(0, 'rgb(255 249 224 / 1)');
    corona.addColorStop(0.16, 'rgb(255 226 151 / 0.96)');
    corona.addColorStop(0.32, 'rgb(244 188 91 / 0.38)');
    corona.addColorStop(1, 'rgb(233 169 72 / 0)');
    context.fillStyle = corona;
    context.fillRect(0, 0, size, size);

    context.fillStyle = 'rgb(255 244 207)';
    context.beginPath();
    context.arc(center, center, size * 0.095, 0, Math.PI * 2);
    context.fill();
    return sprite;
}

export function createSkyRenderer({
    canvas,
    canvasFactory = defaultCanvasFactory,
    ticker,
    utils,
    viewport,
    random = Math.random,
    mode = 'cloudy',
    reducedMotion = false,
    documentRef = globalThis.document ?? null,
}) {
    const context = canvas?.getContext?.('2d');
    if (!context) throw new TypeError('A Canvas 2D context is required.');
    if (!ticker?.add || !ticker?.remove) throw new TypeError('A GSAP-compatible ticker is required.');
    if (!utils?.clamp) throw new TypeError('GSAP utilities are required.');
    if (typeof viewport !== 'function') throw new TypeError('A viewport reader is required.');

    let clouds = [];
    let sunSprite = null;
    let width = 1;
    let height = 1;
    let elapsedTime = 0;
    let started = false;
    let tickerActive = false;
    const clampDelta = utils.clamp(0, MAX_DELTA_SECONDS);
    const clampPixelRatio = utils.clamp(1, 2);

    const render = () => {
        context.clearRect(0, 0, width, height);
        if (sunSprite) {
            const pulse = reducedMotion ? 0.86 : 0.82 + Math.sin(elapsedTime * 0.55) * 0.06;
            context.globalAlpha = pulse;
            context.drawImage(sunSprite, width * 0.68, -sunSprite.height * 0.18);
        }
        drawCloudField(context, clouds);
    };

    const tick = (_time, deltaTime = 16.67) => {
        const deltaSeconds = clampDelta(deltaTime / 1000);
        elapsedTime += deltaSeconds;
        advanceCloudField(clouds, deltaSeconds, width, random);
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
        sunSprite = mode === 'sunny'
            ? createSunSprite(canvasFactory, Math.round(Math.max(150, Math.min(280, Math.min(width, height) * 0.38))))
            : null;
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

    return { start, resize, destroy };
}
