const MIN_PELLETS = 48;
const MAX_PELLETS = 150;
const PIXELS_PER_PELLET = 14000;

const LAYERS = Object.freeze({
    far: Object.freeze({ radius: [0.9, 1.5], opacity: [0.18, 0.32], speed: [260, 350] }),
    mid: Object.freeze({ radius: [1.7, 2.7], opacity: [0.4, 0.62], speed: [330, 450] }),
    near: Object.freeze({ radius: [3, 4.8], opacity: [0.62, 0.86], speed: [400, 560] }),
});

function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
}

function between(random, minimum, maximum) {
    return minimum + random() * (maximum - minimum);
}

function layerForIndex(index, count) {
    const position = (index + 0.5) / count;
    if (position < 0.5) return 'far';
    if (position < 0.9) return 'mid';
    return 'near';
}

function resetPellet(pellet, { width, height, random, initial }) {
    const layer = LAYERS[pellet.layer];
    pellet.x = between(random, -width * 0.06, width * 1.06);
    pellet.y = initial ? between(random, -height * 0.15, height) : -between(random, 12, height * 0.25 + 12);
    pellet.radius = between(random, ...layer.radius);
    pellet.opacity = between(random, ...layer.opacity);
    pellet.speed = between(random, ...layer.speed);
    pellet.drift = between(random, 18, 52);
    return pellet;
}

export function calculateHailCount(width, height) {
    const area = Math.max(0, Number(width)) * Math.max(0, Number(height));
    return clamp(Math.round(area / PIXELS_PER_PELLET), MIN_PELLETS, MAX_PELLETS);
}

export function createHailField({ width, height, random = Math.random }) {
    const count = calculateHailCount(width, height);
    return Array.from({ length: count }, (_, index) => resetPellet(
        { layer: layerForIndex(index, count) },
        { width, height, random, initial: true },
    ));
}

export function advanceHailField(pellets, deltaSeconds, {
    width,
    height,
    random = Math.random,
    onImpact = null,
}) {
    const elapsed = Math.max(0, Number(deltaSeconds) || 0);
    for (const pellet of pellets) {
        pellet.x += pellet.drift * elapsed;
        pellet.y += pellet.speed * elapsed;
        if (pellet.y + pellet.radius >= height) {
            onImpact?.(pellet.x, height - pellet.radius, pellet.radius, pellet.opacity);
            resetPellet(pellet, { width, height, random, initial: false });
        } else if (pellet.x > width + 20) {
            pellet.x = -20;
        }
    }
    return pellets;
}
