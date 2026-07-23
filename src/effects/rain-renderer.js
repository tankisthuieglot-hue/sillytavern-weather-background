import { advanceRainField, createRainField } from './rain-model.js';
import { advanceCloudField, createCloudField, drawCloudField } from './cloud-field.js';

const MAX_DELTA_SECONDS = 0.05;
const RAIN_STYLES = Object.freeze({
    far: Object.freeze({ color: 'rgb(124 144 157)', coreOpacity: 0.72, coreWidth: 0.54 }),
    mid: Object.freeze({ color: 'rgb(151 174 188)', coreOpacity: 0.78, coreWidth: 0.58, outerOpacity: 0.08, outerWidth: 1.24 }),
    near: Object.freeze({ color: 'rgb(171 191 203)', coreOpacity: 0.72, coreWidth: 0.56, outerOpacity: 0.07, outerWidth: 1.34 }),
});

function defaultCanvasFactory(width, height) {
    if (typeof OffscreenCanvas !== 'function') throw new TypeError('OffscreenCanvas is required for the cloud texture.');
    return new OffscreenCanvas(width, height);
}

function createLightningStrike(width, height, random) {
    const start = { x: width * (0.18 + random() * 0.64), y: -12 };
    const target = {
        x: width * (0.08 + random() * 0.84),
        y: height * (0.58 + random() * 0.34),
    };
    const segmentCount = 11 + Math.floor(random() * 5);
    const main = Array.from({ length: segmentCount + 1 }, (_, index) => {
        const progress = index / segmentCount;
        const taper = Math.sin(progress * Math.PI);
        return {
            x: start.x + (target.x - start.x) * progress + (random() - 0.5) * width * 0.055 * taper,
            y: start.y + (target.y - start.y) * progress,
        };
    });
    const branches = Array.from({ length: 2 + Math.floor(random() * 3) }, () => {
        const originIndex = 3 + Math.floor(random() * Math.max(1, segmentCount - 6));
        const origin = main[originIndex];
        const direction = random() < 0.5 ? -1 : 1;
        const reach = width * (0.035 + random() * 0.06);
        return [
            origin,
            {
                x: origin.x + direction * reach * 0.45,
                y: origin.y + height * (0.025 + random() * 0.025),
            },
            {
                x: origin.x + direction * reach,
                y: origin.y + height * (0.07 + random() * 0.05),
            },
        ];
    });
    return { main, branches, elapsed: 0, duration: 0.58 };
}

function strokePolyline(context, points) {
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < points.length; index += 1) {
        context.lineTo(points[index].x, points[index].y);
    }
    context.stroke();
}

function drawLightning(context, strike, width, height) {
    const progress = strike.elapsed / strike.duration;
    const life = Math.max(0, 1 - progress);
    const intensity = progress < 0.1 ? 1 : progress < 0.2 ? 0.12 : progress < 0.36 ? 0.78 : life * 0.42;

    context.globalAlpha = intensity * 0.085;
    context.fillStyle = 'rgb(177 208 239)';
    context.fillRect(0, 0, width, height);
    context.lineCap = 'round';
    context.lineJoin = 'round';

    context.globalAlpha = intensity * 0.24;
    context.strokeStyle = 'rgb(126 174 224)';
    context.lineWidth = 5.2;
    strokePolyline(context, strike.main);

    context.globalAlpha = intensity;
    context.strokeStyle = 'rgb(231 244 255)';
    context.lineWidth = 1.15;
    strokePolyline(context, strike.main);

    context.globalAlpha = intensity * 0.7;
    context.strokeStyle = 'rgb(193 222 250)';
    context.lineWidth = 0.72;
    for (const branch of strike.branches) strokePolyline(context, branch);
}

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
    canvasFactory = defaultCanvasFactory,
    ticker,
    utils,
    viewport,
    random = Math.random,
    mode = 'rain',
    reducedMotion = false,
    documentRef = globalThis.document ?? null,
}) {
    const context = canvas?.getContext?.('2d');
    if (!context) throw new TypeError('A Canvas 2D context is required.');
    if (!ticker?.add || !ticker?.remove) throw new TypeError('A GSAP-compatible ticker is required.');
    if (!utils?.clamp) throw new TypeError('GSAP utilities are required.');
    if (typeof viewport !== 'function') throw new TypeError('A viewport reader is required.');

    let drops = [];
    let clouds = [];
    let lightning = null;
    let lightningDelay = 2.5 + random() * 3.5;
    let width = 1;
    let height = 1;
    let started = false;
    let tickerActive = false;
    const clampDelta = utils.clamp(0, MAX_DELTA_SECONDS);
    const clampPixelRatio = utils.clamp(1, 2);

    const render = () => {
        context.clearRect(0, 0, width, height);
        drawCloudField(context, clouds);
        if (lightning) drawLightning(context, lightning, width, height);
        context.lineCap = 'round';
        let activeLayer = null;

        for (const drop of drops) {
            const style = RAIN_STYLES[drop.layer];
            if (drop.layer !== activeLayer) {
                context.strokeStyle = style.color;
                activeLayer = drop.layer;
            }
            if (style.outerWidth) drawStreak(context, drop, style.outerWidth, style.outerOpacity);
            drawStreak(context, drop, style.coreWidth, style.coreOpacity);
        }
        context.globalAlpha = 1;
    };

    const tick = (_time, deltaTime = 16.67) => {
        const deltaSeconds = clampDelta(deltaTime / 1000);
        advanceCloudField(clouds, deltaSeconds, width, random);
        advanceRainField(drops, deltaSeconds, { width, height, random, mode });
        if (mode === 'thunderstorm') {
            lightningDelay -= deltaSeconds;
            if (lightningDelay <= 0 && !lightning) {
                lightning = createLightningStrike(width, height, random);
                lightningDelay = 4 + random() * 8;
            }
            if (lightning) {
                lightning.elapsed += deltaSeconds;
                if (lightning.elapsed >= lightning.duration) lightning = null;
            }
        }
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
        drops = createRainField({ width, height, random, mode });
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
