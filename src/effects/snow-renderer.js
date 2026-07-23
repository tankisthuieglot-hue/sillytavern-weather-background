import { advanceSnowField, createSnowField } from './snow-model.js';

const MAX_DELTA_SECONDS = 0.05;
const TAU = Math.PI * 2;
const CLOUD_SPEED = Object.freeze({ snow: 0.75, blizzard: 7.5 });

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
    const gradient = context.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, `rgb(${color} / ${opacity * 0.72})`);
    gradient.addColorStop(Math.max(0.06, baseline - variation), `rgb(${color} / ${opacity})`);
    gradient.addColorStop(Math.min(0.96, baseline + variation * 1.5), `rgb(${color} / 0)`);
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

function createCloudTexture(canvasFactory, width, height, random, mode) {
    const blizzard = mode === 'blizzard';
    const textureWidth = Math.max(520, Math.ceil(width * 1.45));
    const textureHeight = Math.max(210, Math.ceil(height * 0.54));
    const texture = canvasFactory(textureWidth, textureHeight);
    const context = texture.getContext('2d');

    paintCloudFront(context, textureWidth, textureHeight, random, {
        baseline: blizzard ? 0.25 : 0.2,
        variation: 0.1,
        segments: 7,
        color: blizzard ? '73 89 103' : '126 145 158',
        opacity: blizzard ? 0.28 : 0.2,
    });
    paintCloudFront(context, textureWidth, textureHeight, random, {
        baseline: blizzard ? 0.38 : 0.31,
        variation: 0.14,
        segments: 9,
        color: blizzard ? '52 68 82' : '91 111 125',
        opacity: blizzard ? 0.34 : 0.24,
    });
    paintCloudFront(context, textureWidth, textureHeight, random, {
        baseline: blizzard ? 0.52 : 0.43,
        variation: 0.18,
        segments: 11,
        color: blizzard ? '33 48 62' : '62 80 94',
        opacity: blizzard ? 0.42 : 0.28,
    });
    return texture;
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
    if (!utils?.clamp || !utils?.wrap) throw new TypeError('GSAP utilities are required.');
    if (typeof viewport !== 'function') throw new TypeError('A viewport reader is required.');

    let flakes = [];
    let cloudTexture = null;
    let cloudOffset = 0;
    let wrapCloudOffset = value => value;
    let width = 1;
    let height = 1;
    let elapsedTime = 0;
    let started = false;
    let tickerActive = false;
    const clampDelta = utils.clamp(0, MAX_DELTA_SECONDS);
    const clampPixelRatio = utils.clamp(1, 2);

    const render = () => {
        context.clearRect(0, 0, width, height);
        if (cloudTexture) {
            const cloudY = -cloudTexture.height * 0.06;
            context.globalAlpha = mode === 'blizzard' ? 0.88 : 0.72;
            context.drawImage(cloudTexture, -cloudOffset, cloudY);
            context.drawImage(cloudTexture, cloudTexture.width - cloudOffset, cloudY);
        }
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
        cloudOffset = wrapCloudOffset(cloudOffset + CLOUD_SPEED[mode] * deltaSeconds);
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
        cloudTexture = createCloudTexture(canvasFactory, width, height, random, mode);
        cloudOffset = 0;
        wrapCloudOffset = utils.wrap(0, cloudTexture.width);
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
