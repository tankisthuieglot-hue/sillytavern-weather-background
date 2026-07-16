const DEPTHS = [
    { name: 'far', weight: 0.44, speed: 1.45, size: 0.58, opacity: 0.34 },
    { name: 'mid', weight: 0.38, speed: 1, size: 1, opacity: 0.56 },
    { name: 'near', weight: 0.18, speed: 0.62, size: 1.72, opacity: 0.72 },
];

const PARTICLE_COUNTS = Object.freeze({
    rain: 96,
    thunderstorm: 110,
    snow: 82,
    blizzard: 112,
    hail: 68,
});

const CLOUD_COUNTS = Object.freeze({
    rain: 5,
    thunderstorm: 6,
    snow: 4,
    blizzard: 5,
    cloudy: 6,
    sunny: 2,
    hail: 5,
});

function mulberry32(seed) {
    let value = seed >>> 0;
    return () => {
        value += 0x6d2b79f5;
        let result = value;
        result = Math.imul(result ^ result >>> 15, result | 1);
        result ^= result + Math.imul(result ^ result >>> 7, result | 61);
        return ((result ^ result >>> 14) >>> 0) / 4294967296;
    };
}

function between(random, min, max, precision = 2) {
    return Number((min + random() * (max - min)).toFixed(precision));
}

function pickDepth(random) {
    const roll = random();
    let total = 0;
    return DEPTHS.find(depth => {
        total += depth.weight;
        return roll <= total;
    }) ?? DEPTHS[1];
}

function createParticle(random, state, index, forcedDepth = null) {
    const depth = forcedDepth ?? pickDepth(random);
    const isSnow = state === 'snow' || state === 'blizzard';
    const isBlizzard = state === 'blizzard';
    const isHail = state === 'hail';
    const baseDuration = isBlizzard
        ? between(random, 2.2, 4.8)
        : isSnow
            ? between(random, 7.5, 17)
            : isHail
                ? between(random, 0.42, 0.82)
                : between(random, 0.46, 1.22);
    const size = isSnow ? between(random, 2.2, 8.5) * depth.size : isHail ? between(random, 3, 7) * depth.size : between(random, 0.65, 1.8) * depth.size;

    return {
        id: `${state}-${index}`,
        depth: depth.name,
        x: between(random, -8, 108),
        y: between(random, -28, 5),
        length: isSnow || isHail ? size : between(random, 14, 92) * depth.size,
        width: isSnow || isHail ? size : between(random, 0.55, 1.8) * depth.size,
        duration: Number((baseDuration * depth.speed).toFixed(3)),
        delay: between(random, -16, 0, 3),
        drift: isBlizzard
            ? between(random, -320, -135)
            : between(random, isSnow ? -85 : -30, isSnow ? 105 : 20),
        opacity: Number((depth.opacity * between(random, 0.55, 1)).toFixed(2)),
        spin: between(random, -180, 180, 0),
        angle: isBlizzard ? between(random, 58, 74) : isSnow || isHail ? 0 : between(random, 8, 19),
    };
}

export function createParticleDescriptor(state, random = Math.random, index = 0, depthName = null) {
    const forcedDepth = DEPTHS.find(depth => depth.name === depthName) ?? null;
    return createParticle(random, state, index, forcedDepth);
}

function createCloud(random, state, index) {
    const storm = state === 'thunderstorm';
    const cloudy = state === 'cloudy';
    return {
        id: `${state}-cloud-${index}`,
        depth: index % 3,
        x: between(random, -28, 94),
        y: between(random, -18, 42),
        width: cloudy ? between(random, 55, 104) : between(random, 32, storm ? 78 : 68),
        height: cloudy ? between(random, 20, 42) : between(random, 12, 31),
        duration: between(random, cloudy ? 48 : 32, cloudy ? 92 : 78),
        delay: between(random, -70, 0),
        opacity: between(random, state === 'sunny' ? 0.08 : 0.16, storm ? 0.46 : 0.34),
        blur: between(random, cloudy ? 4 : 14, cloudy ? 11 : 36),
        scale: between(random, 0.9, 1.24),
        lightX: between(random, 18, 42),
        darkX: between(random, 58, 84),
    };
}

function buildLightningBranch(origin, random) {
    const direction = random() < 0.5 ? -1 : 1;
    const segments = 3 + Math.floor(random() * 3);
    const reach = 7 + random() * 13;
    return Array.from({ length: segments }, (_, index) => {
        const progress = index / (segments - 1);
        return {
            x: Number((origin.x + direction * reach * progress + (random() - 0.5) * 3).toFixed(2)),
            y: Number((origin.y + reach * 0.62 * progress + (random() - 0.5) * 2).toFixed(2)),
        };
    });
}

export function createLightningGeometry(random = Math.random) {
    const start = { x: 12 + random() * 76, y: -4 };
    const target = { x: 10 + random() * 80, y: 60 + random() * 30 };
    const segments = 9 + Math.floor(random() * 5);
    const main = Array.from({ length: segments + 1 }, (_, index) => {
        const progress = index / segments;
        const endPoint = index === 0 || index === segments;
        return {
            x: Number((start.x + (target.x - start.x) * progress + (endPoint ? 0 : (random() - 0.5) * 10)).toFixed(2)),
            y: Number((start.y + (target.y - start.y) * progress).toFixed(2)),
        };
    });
    const branchCount = 2 + Math.floor(random() * 4);
    const branches = Array.from({ length: branchCount }, () => {
        const originIndex = 2 + Math.floor(random() * Math.max(1, main.length - 5));
        return buildLightningBranch(main[originIndex], random);
    });

    return { main, branches, targetY: target.y };
}

export function createWeatherScene(state, seedOrOptions = 9734) {
    const options = typeof seedOrOptions === 'object' ? seedOrOptions : { seed: seedOrOptions };
    const seed = options.seed ?? 9734;
    const random = options.random ?? mulberry32((seed ^ [...String(state)].reduce((sum, char) => sum + char.charCodeAt(0), 0)) >>> 0);
    const requestedDensity = Number(options.density ?? 1);
    const density = Number.isFinite(requestedDensity) && requestedDensity > 0 ? Math.min(1, requestedDensity) : 1;
    const desktopParticleCount = PARTICLE_COUNTS[state] ?? 0;
    const desktopCloudCount = CLOUD_COUNTS[state] ?? 0;
    const cloudDensity = density < 1 ? Math.max(density, 0.66) : 1;
    const particleCount = desktopParticleCount ? Math.max(1, Math.round(desktopParticleCount * density)) : 0;
    const cloudCount = desktopCloudCount ? Math.max(1, Math.round(desktopCloudCount * cloudDensity)) : 0;

    return {
        state,
        particles: Array.from({ length: particleCount }, (_, index) => createParticle(random, state, index, index < DEPTHS.length ? DEPTHS[index] : null)),
        clouds: Array.from({ length: cloudCount }, (_, index) => createCloud(random, state, index)),
        lighting: state === 'sunny' ? {
            x: between(random, 58, 88),
            y: between(random, 6, 24),
            rayAngle: between(random, -13, 8),
        } : null,
    };
}
