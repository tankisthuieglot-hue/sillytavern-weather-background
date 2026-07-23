const CLOUD_PRESETS = Object.freeze({
    rain: Object.freeze({
        count: 3,
        width: [0.7, 0.96],
        y: [-0.08, 0.2],
        speed: [0.55, 1.2],
        opacity: [0.12, 0.2],
        colors: ['91 106 118', '65 80 93', '44 58 70'],
    }),
    thunderstorm: Object.freeze({
        count: 3,
        width: [0.76, 1.02],
        y: [-0.1, 0.21],
        speed: [1.2, 2.6],
        opacity: [0.17, 0.28],
        colors: ['65 78 91', '45 58 71', '28 40 52'],
    }),
    snow: Object.freeze({
        count: 3,
        width: [0.68, 0.92],
        y: [-0.06, 0.22],
        speed: [0.35, 0.75],
        opacity: [0.1, 0.18],
        colors: ['165 178 187', '137 153 164', '108 126 139'],
    }),
    blizzard: Object.freeze({
        count: 3,
        width: [0.72, 1],
        y: [-0.08, 0.24],
        speed: [3.5, 6],
        opacity: [0.15, 0.25],
        colors: ['120 136 148', '91 108 121', '61 79 94'],
    }),
    cloudy: Object.freeze({
        count: 4,
        width: [0.62, 0.9],
        y: [-0.05, 0.48],
        speed: [0.35, 0.9],
        opacity: [0.21, 0.34],
        colors: ['139 153 164', '108 124 137', '78 95 109'],
    }),
    sunny: Object.freeze({
        count: 2,
        width: [0.5, 0.72],
        y: [0.12, 0.48],
        speed: [0.3, 0.7],
        opacity: [0.07, 0.13],
        colors: ['220 224 220', '194 204 205', '166 181 187'],
    }),
    hail: Object.freeze({
        count: 3,
        width: [0.7, 0.98],
        y: [-0.08, 0.24],
        speed: [1.2, 2.5],
        opacity: [0.15, 0.25],
        colors: ['116 133 146', '86 104 118', '57 75 90'],
    }),
});

function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
}

function between(random, minimum, maximum) {
    return minimum + random() * (maximum - minimum);
}

function traceCloud(context, width, height, random) {
    const base = height * between(random, 0.68, 0.75);
    const upper = height * between(random, 0.35, 0.43);
    const lower = height * between(random, 0.76, 0.84);

    context.beginPath();
    context.moveTo(width * 0.01, base);
    context.bezierCurveTo(width * 0.06, upper, width * 0.17, height * 0.46, width * 0.25, height * 0.48);
    context.bezierCurveTo(width * 0.34, height * 0.32, width * 0.46, height * 0.36, width * 0.54, height * 0.46);
    context.bezierCurveTo(width * 0.65, height * 0.3, width * 0.78, height * 0.38, width * 0.85, height * 0.5);
    context.bezierCurveTo(width * 0.93, height * 0.43, width * 0.985, height * 0.53, width * 0.99, base);
    context.bezierCurveTo(width * 0.88, lower, width * 0.67, height * 0.78, width * 0.54, height * 0.8);
    context.bezierCurveTo(width * 0.39, height * 0.9, width * 0.12, lower, width * 0.01, base);
    context.closePath();
}

function createCloudSprite(canvasFactory, width, random, colors) {
    const spriteWidth = Math.round(width);
    const spriteHeight = Math.round(clamp(width * between(random, 0.14, 0.2), 72, 180));
    const sprite = canvasFactory(spriteWidth, spriteHeight);
    const context = sprite.getContext('2d');
    const gradient = context.createLinearGradient(0, 0, 0, spriteHeight);
    gradient.addColorStop(0, `rgb(${colors[0]} / 0.44)`);
    gradient.addColorStop(0.48, `rgb(${colors[1]} / 0.58)`);
    gradient.addColorStop(1, `rgb(${colors[2]} / 0.2)`);
    context.fillStyle = gradient;
    traceCloud(context, spriteWidth, spriteHeight, random);
    context.fill();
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
        const depth = index % 3;
        const widthRatio = between(random, ...preset.width) * (0.82 + depth * 0.12);
        const spriteWidth = clamp(width * widthRatio, 240, 1100);
        const sprite = createCloudSprite(canvasFactory, spriteWidth, random, preset.colors);
        const section = (width + sprite.width) / preset.count;
        return {
            sprite,
            depth,
            x: index * section - sprite.width * 0.45 + between(random, -section * 0.25, section * 0.25),
            y: between(random, height * preset.y[0], height * preset.y[1]),
            speed: between(random, ...preset.speed) * (0.78 + depth * 0.18),
            opacity: between(random, ...preset.opacity) * (0.78 + depth * 0.11),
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
