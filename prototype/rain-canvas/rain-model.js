const MIN_PARTICLES = 72;
const MAX_PARTICLES = 320;
const PIXELS_PER_PARTICLE = 8500;

const LAYERS = Object.freeze({
    far: Object.freeze({
        length: [10, 24],
        width: [0.45, 0.8],
        opacity: [0.16, 0.32],
        speed: [500, 850],
    }),
    mid: Object.freeze({
        length: [22, 54],
        width: [0.7, 1.35],
        opacity: [0.28, 0.52],
        speed: [850, 1300],
    }),
    near: Object.freeze({
        length: [60, 125],
        width: [1.2, 2.25],
        opacity: [0.38, 0.68],
        speed: [1300, 1900],
    }),
});

function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
}

function between(random, minimum, maximum) {
    return minimum + random() * (maximum - minimum);
}

function layerForIndex(index, count) {
    const position = (index + 0.5) / count;
    if (position < 0.48) return 'far';
    if (position < 0.87) return 'mid';
    return 'near';
}

function resetDrop(drop, { width, height, random, initial }) {
    const layer = LAYERS[drop.layer];
    drop.x = between(random, width * -0.08, width * 1.08);
    drop.length = between(random, ...layer.length);
    drop.width = between(random, ...layer.width);
    drop.opacity = between(random, ...layer.opacity);
    drop.speed = between(random, ...layer.speed);
    drop.drift = drop.speed * between(random, 0.12, 0.2);
    drop.y = initial
        ? between(random, -height, height)
        : -drop.length - between(random, 12, height * 0.35 + 12);
    return drop;
}

export function calculateParticleCount(width, height) {
    const area = Math.max(0, Number(width)) * Math.max(0, Number(height));
    return clamp(Math.round(area / PIXELS_PER_PARTICLE), MIN_PARTICLES, MAX_PARTICLES);
}

export function createRainField({ width, height, random = Math.random }) {
    const count = calculateParticleCount(width, height);
    return Array.from({ length: count }, (_, index) => resetDrop(
        { layer: layerForIndex(index, count) },
        { width, height, random, initial: true },
    ));
}

export function advanceRainField(drops, deltaSeconds, { width, height, random = Math.random }) {
    const elapsed = Math.max(0, Number(deltaSeconds) || 0);
    for (const drop of drops) {
        drop.x += drop.drift * elapsed;
        drop.y += drop.speed * elapsed;

        if (drop.y - drop.length > height + 24) {
            resetDrop(drop, { width, height, random, initial: false });
        } else if (drop.x > width + drop.length) {
            drop.x = -drop.length;
        }
    }
    return drops;
}
