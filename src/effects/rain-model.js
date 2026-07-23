const MIN_PARTICLES = 72;
const MAX_PARTICLES = 320;
const PIXELS_PER_PARTICLE = 8500;

const LAYERS = Object.freeze({
    far: Object.freeze({
        length: [8, 20],
        width: [0.4, 0.7],
        opacity: [0.09, 0.2],
        speed: [430, 700],
    }),
    mid: Object.freeze({
        length: [18, 45],
        width: [0.6, 1.1],
        opacity: [0.18, 0.38],
        speed: [700, 1100],
    }),
    near: Object.freeze({
        length: [48, 92],
        width: [1, 1.75],
        opacity: [0.28, 0.48],
        speed: [1100, 1550],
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
    if (position < 0.52) return 'far';
    if (position < 0.93) return 'mid';
    return 'near';
}

function resetDrop(drop, { width, height, random, initial, mode }) {
    const layer = LAYERS[drop.layer];
    const storm = mode === 'thunderstorm';
    const speedScale = storm ? 1.38 : 1;
    const lengthScale = storm ? 1.12 : 1;
    drop.x = between(random, width * -0.08, width * 1.08);
    drop.length = between(random, ...layer.length) * lengthScale;
    drop.width = between(random, ...layer.width);
    drop.opacity = between(random, ...layer.opacity);
    drop.speed = between(random, ...layer.speed) * speedScale;
    drop.drift = drop.speed * between(random, storm ? 0.22 : 0.12, storm ? 0.32 : 0.2);
    drop.y = initial
        ? between(random, -height, height)
        : -drop.length - between(random, 12, height * 0.35 + 12);
    return drop;
}

export function calculateParticleCount(width, height, mode = 'rain') {
    const area = Math.max(0, Number(width)) * Math.max(0, Number(height));
    const intensity = mode === 'thunderstorm' ? 1.12 : 1;
    return clamp(Math.round(area / PIXELS_PER_PARTICLE * intensity), MIN_PARTICLES, MAX_PARTICLES);
}

export function createRainField({ width, height, random = Math.random, mode = 'rain' }) {
    const count = calculateParticleCount(width, height, mode);
    return Array.from({ length: count }, (_, index) => resetDrop(
        { layer: layerForIndex(index, count) },
        { width, height, random, initial: true, mode },
    ));
}

export function advanceRainField(drops, deltaSeconds, { width, height, random = Math.random, mode = 'rain' }) {
    const elapsed = Math.max(0, Number(deltaSeconds) || 0);
    for (const drop of drops) {
        drop.x += drop.drift * elapsed;
        drop.y += drop.speed * elapsed;

        if (drop.y - drop.length > height + 24) {
            resetDrop(drop, { width, height, random, initial: false, mode });
        } else if (drop.x > width + drop.length) {
            drop.x = -drop.length;
        }
    }
    return drops;
}
