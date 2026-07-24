const CLOUD_PRESETS = Object.freeze({
    rain: Object.freeze({
        count: 3,
        width: [0.62, 0.86],
        altitudes: [[-0.1, -0.06], [-0.03, 0.02], [0.05, 0.1]],
        thickness: [0.1, 0.16],
        anchors: [0.04, 0.38, 0.72],
        speed: [0.55, 1.2],
        opacity: [0.12, 0.2],
        colors: ['91 106 118', '65 80 93', '44 58 70'],
        profileOffset: 0,
    }),
    thunderstorm: Object.freeze({
        count: 3,
        width: [0.68, 0.92],
        altitudes: [[-0.1, -0.06], [-0.03, 0.02], [0.05, 0.11]],
        thickness: [0.12, 0.18],
        anchors: [0.02, 0.36, 0.7],
        speed: [1.2, 2.6],
        opacity: [0.17, 0.28],
        colors: ['65 78 91', '45 58 71', '28 40 52'],
        profileOffset: 1,
    }),
    snow: Object.freeze({
        count: 3,
        width: [0.58, 0.82],
        altitudes: [[-0.08, -0.04], [-0.01, 0.04], [0.06, 0.11]],
        thickness: [0.1, 0.16],
        anchors: [0.06, 0.4, 0.74],
        speed: [0.35, 0.75],
        opacity: [0.1, 0.18],
        colors: ['165 178 187', '137 153 164', '108 126 139'],
        profileOffset: 2,
    }),
    blizzard: Object.freeze({
        count: 3,
        width: [0.64, 0.9],
        altitudes: [[-0.09, -0.05], [-0.02, 0.03], [0.06, 0.12]],
        thickness: [0.11, 0.17],
        anchors: [0.03, 0.37, 0.71],
        speed: [3.5, 6],
        opacity: [0.15, 0.25],
        colors: ['120 136 148', '91 108 121', '61 79 94'],
        profileOffset: 1,
    }),
    cloudy: Object.freeze({
        count: 3,
        width: [0.58, 0.84],
        altitudes: [[-0.08, -0.04], [0.03, 0.06], [0.11, 0.15]],
        thickness: [0.12, 0.18],
        anchors: [0.04, 0.38, 0.72],
        speed: [0.22, 0.7],
        opacity: [0.18, 0.32],
        colors: ['139 153 164', '108 124 137', '78 95 109'],
        profileOffset: 0,
    }),
    sunny: Object.freeze({
        count: 2,
        width: [0.44, 0.66],
        altitudes: [[0, 0.05], [0.09, 0.14]],
        thickness: [0.08, 0.13],
        anchors: [0.12, 0.68],
        speed: [0.3, 0.7],
        opacity: [0.07, 0.13],
        colors: ['220 224 220', '194 204 205', '166 181 187'],
        profileOffset: 2,
    }),
    hail: Object.freeze({
        count: 3,
        width: [0.64, 0.88],
        altitudes: [[-0.09, -0.05], [-0.02, 0.03], [0.06, 0.11]],
        thickness: [0.11, 0.17],
        anchors: [0.03, 0.37, 0.71],
        speed: [1.2, 2.5],
        opacity: [0.15, 0.25],
        colors: ['116 133 146', '86 104 118', '57 75 90'],
        profileOffset: 1,
    }),
});

const CLOUD_PROFILES = Object.freeze({
    shelf: Object.freeze({
        topPoints: 8,
        top: 0.4,
        crown: 0.16,
        wave: 0.045,
        jitter: 0.035,
        bottom: 0.8,
        bottomWave: 0.035,
        tension: 0.12,
    }),
    broken: Object.freeze({
        topPoints: 10,
        top: 0.43,
        crown: 0.24,
        wave: 0.075,
        jitter: 0.05,
        bottom: 0.84,
        bottomWave: 0.055,
        tension: 0.1,
    }),
    veil: Object.freeze({
        topPoints: 7,
        top: 0.47,
        crown: 0.11,
        wave: 0.035,
        jitter: 0.025,
        bottom: 0.74,
        bottomWave: 0.025,
        tension: 0.14,
    }),
});

const PROFILE_ORDER = Object.freeze(['shelf', 'broken', 'veil']);

function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
}

function between(random, minimum, maximum) {
    return minimum + random() * (maximum - minimum);
}

function createCloudShape(width, height, random, profileName) {
    const profile = CLOUD_PROFILES[profileName];
    const margin = width * 0.025;
    const usableWidth = width - margin * 2;
    const phase = between(random, 0, Math.PI * 2);
    const top = Array.from({ length: profile.topPoints }, (_, index) => {
        const progress = index / (profile.topPoints - 1);
        const xJitter = index === 0 || index === profile.topPoints - 1
            ? 0
            : between(random, -0.025, 0.025);
        const broadCrown = Math.sin(progress * Math.PI) * profile.crown;
        const unevenness = Math.sin(progress * Math.PI * 2.4 + phase) * profile.wave
            + Math.sin(progress * Math.PI * 5.2 + phase * 0.7) * profile.wave * 0.38;
        const yRatio = clamp(
            profile.top - broadCrown + unevenness + between(random, -profile.jitter, profile.jitter),
            0.1,
            0.62,
        );
        return {
            x: margin + usableWidth * clamp(progress + xJitter, 0, 1),
            y: height * yRatio,
        };
    });
    const bottomPointCount = 6;
    const bottom = Array.from({ length: bottomPointCount }, (_, index) => {
        const progress = index / (bottomPointCount - 1);
        const xRatio = 1 - progress;
        const yRatio = profile.bottom
            + Math.sin(progress * Math.PI * 2 + phase * 0.45) * profile.bottomWave
            + between(random, -profile.bottomWave * 0.4, profile.bottomWave * 0.4);
        return {
            x: margin + usableWidth * xRatio,
            y: height * clamp(yRatio, 0.66, 0.92),
        };
    });
    return { points: [...top, ...bottom], tension: profile.tension };
}

function traceCloud(context, shape) {
    const { points, tension } = shape;
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (let index = 0; index < points.length; index += 1) {
        const previous = points[(index - 1 + points.length) % points.length];
        const current = points[index];
        const next = points[(index + 1) % points.length];
        const following = points[(index + 2) % points.length];
        context.bezierCurveTo(
            current.x + (next.x - previous.x) * tension,
            current.y + (next.y - previous.y) * tension,
            next.x - (following.x - current.x) * tension,
            next.y - (following.y - current.y) * tension,
            next.x,
            next.y,
        );
    }
    context.closePath();
}

function createCloudSprite(canvasFactory, width, height, random, colors, profileName) {
    const spriteWidth = Math.round(width);
    const spriteHeight = Math.round(height);
    const sprite = canvasFactory(spriteWidth, spriteHeight);
    const context = sprite.getContext('2d');
    const shape = createCloudShape(spriteWidth, spriteHeight, random, profileName);
    const gradient = context.createLinearGradient(0, 0, 0, spriteHeight);
    gradient.addColorStop(0, `rgb(${colors[0]} / 0.38)`);
    gradient.addColorStop(0.48, `rgb(${colors[1]} / 0.6)`);
    gradient.addColorStop(1, `rgb(${colors[2]} / 0.24)`);
    context.fillStyle = gradient;
    context.globalAlpha = 0.48;
    context.filter = `blur(${clamp(spriteHeight * 0.035, 2, 7).toFixed(1)}px)`;
    traceCloud(context, shape);
    context.fill();
    context.globalAlpha = 1;
    context.filter = 'none';
    traceCloud(context, shape);
    context.fill();

    const underside = context.createLinearGradient(0, spriteHeight * 0.42, 0, spriteHeight);
    underside.addColorStop(0, `rgb(${colors[1]} / 0)`);
    underside.addColorStop(0.68, `rgb(${colors[2]} / 0.14)`);
    underside.addColorStop(1, `rgb(${colors[2]} / 0.34)`);
    context.fillStyle = underside;
    context.globalAlpha = 0.72;
    traceCloud(context, shape);
    context.fill();
    context.globalAlpha = 1;
    return sprite;
}

export function createCloudField({
    canvasFactory,
    width,
    height,
    mode,
    random = Math.random,
}) {
    const preset = CLOUD_PRESETS[mode] ?? CLOUD_PRESETS.cloudy;
    return Array.from({ length: preset.count }, (_, index) => {
        const depth = Math.min(index, 2);
        const widthRatio = between(random, ...preset.width) * (0.88 + depth * 0.1);
        const spriteWidth = clamp(width * widthRatio, 240, 1100);
        const thicknessRatio = between(random, ...preset.thickness) * (0.82 + depth * 0.09);
        const spriteHeight = clamp(height * thicknessRatio, 56, Math.min(180, height * 0.18));
        const profile = PROFILE_ORDER[(index + preset.profileOffset) % PROFILE_ORDER.length];
        const sprite = createCloudSprite(
            canvasFactory,
            spriteWidth,
            spriteHeight,
            random,
            preset.colors,
            profile,
        );
        const altitude = preset.altitudes[index] ?? preset.altitudes.at(-1);
        const anchor = preset.anchors[index] ?? index / preset.count;
        return {
            sprite,
            depth,
            profile,
            x: width * anchor - sprite.width * 0.28 + between(random, width * -0.03, width * 0.03),
            y: between(random, height * altitude[0], height * altitude[1]),
            speed: between(random, ...preset.speed) * (0.72 + depth * 0.2),
            opacity: between(random, ...preset.opacity) * (0.76 + depth * 0.12),
        };
    }).sort((first, second) => first.depth - second.depth);
}

export function advanceCloudField(clouds, deltaSeconds, width, random = Math.random) {
    const elapsed = Math.max(0, Number(deltaSeconds) || 0);
    for (const cloud of clouds) {
        cloud.x += cloud.speed * elapsed;
        if (cloud.x > width + 24) {
            cloud.x = -cloud.sprite.width - between(random, 20, width * 0.16 + 20);
        }
    }
    return clouds;
}

export function drawCloudField(context, clouds) {
    for (const cloud of clouds) {
        context.globalAlpha = cloud.opacity;
        context.drawImage(cloud.sprite, cloud.x, cloud.y);
    }
    context.globalAlpha = 1;
}
