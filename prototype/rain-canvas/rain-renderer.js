import { advanceRainField, createRainField } from './rain-model.js';

const MAX_DELTA_SECONDS = 0.05;
const CLOUD_DRIFT_PER_SECOND = 2.4;
const RAIN_STYLES = Object.freeze({
    far: Object.freeze({ color: 'rgb(124 144 157)', coreOpacity: 0.72, coreWidth: 0.54 }),
    mid: Object.freeze({ color: 'rgb(151 174 188)', coreOpacity: 0.78, coreWidth: 0.58, outerOpacity: 0.08, outerWidth: 1.24 }),
    near: Object.freeze({ color: 'rgb(171 191 203)', coreOpacity: 0.72, coreWidth: 0.56, outerOpacity: 0.07, outerWidth: 1.34 }),
});

function defaultCanvasFactory(width, height) {
    if (typeof OffscreenCanvas !== 'function') throw new TypeError('OffscreenCanvas is required for the cloud texture.');
    return new OffscreenCanvas(width, height);
}

function paintCloudFront(context, width, height, random, {
    baseline,
    variation,
    segments,
    color,
    opacity,
}) {
    const baselineY = height * baseline;
    const edge = Array.from(
        { length: segments },
        () => baselineY + (random() - 0.5) * height * variation,
    );
    const segmentWidth = width / segments;
    const fadeEnd = Math.min(0.96, baseline + variation * 1.35);
    const gradient = context.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, `rgb(${color} / ${opacity * 0.72})`);
    gradient.addColorStop(Math.max(0.08, baseline - variation), `rgb(${color} / ${opacity})`);
    gradient.addColorStop(fadeEnd, `rgb(${color} / 0)`);
    context.fillStyle = gradient;

    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, edge[0]);

    for (let index = 0; index < segments; index += 1) {
        const previousY = edge[(index - 1 + segments) % segments];
        const currentY = edge[index];
        const nextY = edge[(index + 1) % segments];
        const followingY = edge[(index + 2) % segments];
        const startX = index * segmentWidth;
        const endX = (index + 1) * segmentWidth;

        context.bezierCurveTo(
            startX + segmentWidth / 3,
            currentY + (nextY - previousY) / 6,
            endX - segmentWidth / 3,
            nextY - (followingY - currentY) / 6,
            endX,
            nextY,
        );
    }

    context.lineTo(width, 0);
    context.closePath();
    context.fill();
}

function createCloudTexture(canvasFactory, width, height, random) {
    const textureWidth = Math.max(480, Math.ceil(width * 1.35));
    const textureHeight = Math.max(220, Math.ceil(height * 0.62));
    const texture = canvasFactory(textureWidth, textureHeight);
    const context = texture.getContext('2d');
    const canopy = context.createLinearGradient(0, 0, 0, textureHeight);
    canopy.addColorStop(0, 'rgb(37 50 60 / 0.5)');
    canopy.addColorStop(0.46, 'rgb(26 37 45 / 0.3)');
    canopy.addColorStop(1, 'rgb(15 23 29 / 0)');
    context.fillStyle = canopy;
    context.fillRect(0, 0, textureWidth, textureHeight);

    paintCloudFront(context, textureWidth, textureHeight, random, {
        baseline: 0.26,
        variation: 0.09,
        segments: 7,
        color: '54 68 78',
        opacity: 0.2,
    });
    paintCloudFront(context, textureWidth, textureHeight, random, {
        baseline: 0.38,
        variation: 0.14,
        segments: 9,
        color: '42 56 66',
        opacity: 0.24,
    });
    paintCloudFront(context, textureWidth, textureHeight, random, {
        baseline: 0.5,
        variation: 0.18,
        segments: 11,
        color: '31 44 53',
        opacity: 0.28,
    });
    return texture;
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
    reducedMotion = false,
    documentRef = globalThis.document ?? null,
}) {
    const context = canvas?.getContext?.('2d');
    if (!context) throw new TypeError('A Canvas 2D context is required.');
    if (!ticker?.add || !ticker?.remove) throw new TypeError('A GSAP-compatible ticker is required.');
    if (!utils?.clamp || !utils?.wrap) throw new TypeError('GSAP utilities are required.');
    if (typeof viewport !== 'function') throw new TypeError('A viewport reader is required.');

    let drops = [];
    let cloudTexture = null;
    let cloudOffset = 0;
    let wrapCloudOffset = value => value;
    let width = 1;
    let height = 1;
    let started = false;
    let tickerActive = false;
    const clampDelta = utils.clamp(0, MAX_DELTA_SECONDS);
    const clampPixelRatio = utils.clamp(1, 2);

    const render = () => {
        context.clearRect(0, 0, width, height);
        if (cloudTexture) {
            const cloudY = -cloudTexture.height * 0.08;
            context.globalAlpha = 0.82;
            context.drawImage(cloudTexture, -cloudOffset, cloudY);
            context.drawImage(cloudTexture, cloudTexture.width - cloudOffset, cloudY);
        }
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
        cloudOffset = wrapCloudOffset(cloudOffset + CLOUD_DRIFT_PER_SECOND * deltaSeconds);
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
        const pixelRatio = clampPixelRatio(Number(nextViewport.dpr) || 1);

        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        cloudTexture = createCloudTexture(canvasFactory, width, height, random);
        cloudOffset = 0;
        wrapCloudOffset = utils.wrap(0, cloudTexture.width);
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
