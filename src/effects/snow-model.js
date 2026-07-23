const MIN_FLAKES = 58;
const MAX_FLAKES = 230;
const PIXELS_PER_FLAKE = 10800;

const LAYERS = Object.freeze({
    far: Object.freeze({
        radius: [0.45, 1.05],
        opacity: [0.1, 0.24],
        speed: [16, 30],
        sway: [5, 12],
        frequency: [0.42, 0.72],
        spin: [-0.16, 0.16],
    }),
    mid: Object.freeze({
        radius: [1.05, 2.35],
        opacity: [0.22, 0.46],
        speed: [27, 49],
        sway: [11, 25],
        frequency: [0.34, 0.62],
        spin: [-0.3, 0.3],
    }),
    near: Object.freeze({
        radius: [2.4, 4.7],
        opacity: [0.38, 0.68],
        speed: [38, 68],
        sway: [20, 43],
        frequency: [0.25, 0.48],
        spin: [-0.46, 0.46],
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
    if (position < 0.55) return 'far';
    if (position < 0.92) return 'mid';
    return 'near';
}

function resetFlake(flake, { width, height, random, initial, mode }) {
    const layer = LAYERS[flake.layer];
    const blizzard = mode === 'blizzard';
    flake.x = between(random, -width * 0.08, width * 1.08);
    flake.y = initial
        ? between(random, -height * 0.1, height)
        : -between(random, 8, height * 0.22 + 8);
    flake.radius = between(random, ...layer.radius) * (blizzard ? 0.92 : 1);
    flake.opacity = Math.min(0.76, between(random, ...layer.opacity) * (blizzard ? 1.12 : 1));
    flake.speed = between(random, ...layer.speed) * (blizzard ? 1.38 : 1);
    flake.sway = between(random, ...layer.sway) * (blizzard ? 0.42 : 1);
    flake.frequency = between(random, ...layer.frequency);
    flake.phase = between(random, 0, Math.PI * 2);
    flake.rotation = between(random, 0, Math.PI * 2);
    flake.spin = between(random, ...layer.spin);
    return flake;
}

export function calculateSnowflakeCount(width, height, mode = 'snow') {
    const area = Math.max(0, Number(width)) * Math.max(0, Number(height));
    const intensity = mode === 'blizzard' ? 1.2 : 1;
    return clamp(Math.round(area / PIXELS_PER_FLAKE * intensity), MIN_FLAKES, MAX_FLAKES);
}

export function createSnowField({ width, height, random = Math.random, mode = 'snow' }) {
    const count = calculateSnowflakeCount(width, height, mode);
    return Array.from({ length: count }, (_, index) => resetFlake(
        { layer: layerForIndex(index, count) },
        { width, height, random, initial: true, mode },
    ));
}

export function advanceSnowField(flakes, deltaSeconds, {
    width,
    height,
    wind = 0,
    mode = 'snow',
    random = Math.random,
}) {
    const elapsed = Math.max(0, Number(deltaSeconds) || 0);
    for (const flake of flakes) {
        flake.phase += flake.frequency * elapsed;
        flake.x += (wind + Math.cos(flake.phase) * flake.sway) * elapsed;
        flake.y += flake.speed * elapsed;
        flake.rotation += flake.spin * elapsed;

        if (flake.y - flake.radius > height + 10) {
            resetFlake(flake, { width, height, random, initial: false, mode });
        } else if (flake.x < -24) {
            flake.x = width + 20;
        } else if (flake.x > width + 24) {
            flake.x = -20;
        }
    }
    return flakes;
}
