const CLOUD_PRESETS = Object.freeze({
    rain: Object.freeze({
        count: 5,
        width: [0.25, 0.43],
        y: [-0.03, 0.28],
        speed: [1.1, 2.3],
        opacity: [0.42, 0.68],
        colors: ['99 116 128', '57 73 86', '25 38 49'],
    }),
    thunderstorm: Object.freeze({
        count: 6,
        width: [0.28, 0.48],
        y: [-0.06, 0.3],
        speed: [2.2, 4.6],
        opacity: [0.58, 0.82],
        colors: ['67 82 96', '35 49 63', '13 24 35'],
    }),
    snow: Object.freeze({
        count: 4,
        width: [0.24, 0.4],
        y: [-0.02, 0.27],
        speed: [0.55, 1.25],
        opacity: [0.38, 0.6],
        colors: ['166 181 191', '112 132 145', '62 81 95'],
    }),
    blizzard: Object.freeze({
        count: 5,
        width: [0.28, 0.48],
        y: [-0.05, 0.34],
        speed: [6.5, 10.5],
        opacity: [0.56, 0.78],
        colors: ['112 130 143', '68 87 101', '30 46 60'],
    }),
    cloudy: Object.freeze({
        count: 7,
        width: [0.24, 0.46],
        y: [-0.03, 0.58],
        speed: [0.45, 1.5],
        opacity: [0.48, 0.74],
        colors: ['146 161 172', '91 109 123', '43 59 72'],
    }),
    sunny: Object.freeze({
        count: 3,
        width: [0.16, 0.3],
        y: [0.12, 0.48],
        speed: [0.6, 1.2],
        opacity: [0.28, 0.48],
        colors: ['226 229 222', '181 194 196', '111 132 141'],
    }),
    hail: Object.freeze({
        count: 5,
        width: [0.26, 0.44],
        y: [-0.04, 0.32],
        speed: [2, 4.2],
        opacity: [0.5, 0.74],
        colors: ['111 130 144', '61 80 95', '24 39 53'],
    }),
});

function clamp(value, minimum, maximum) {
    return Math.min(maximum, Math.max(minimum, value));
}

function between(random, minimum, maximum) {
    return minimum + random() * (maximum - minimum);
}

function traceCloud(context, width, height, random) {
    const base = height * between(random, 0.68, 0.76);
    const crown = height * between(random, 0.17, 0.28);
    const shoulder = height * between(random, 0.36, 0.48);

    context.beginPath();
    context.moveTo(width * 0.035, base);
    context.bezierCurveTo(width * 0.045, shoulder, width * 0.13, height * 0.43, width * 0.22, height * 0.5);
    context.bezierCurveTo(width * 0.25, height * 0.3, width * 0.36, crown, width * 0.47, height * 0.37);
    context.bezierCurveTo(width * 0.54, height * 0.14, width * 0.72, height * 0.17, width * 0.77, height * 0.42);
    context.bezierCurveTo(width * 0.88, height * 0.37, width * 0.96, height * 0.48, width * 0.965, base);
    context.bezierCurveTo(width * 0.82, height * 0.84, width * 0.18, height * 0.84, width * 0.035, base);
    context.closePath();
}

function createCloudSprite(canvasFactory, width, random, colors) {
    const spriteWidth = Math.round(width);
    const spriteHeight = Math.round(width * between(random, 0.31, 0.4));
    const sprite = canvasFactory(spriteWidth, spriteHeight);
    const context = sprite.getContext('2d');
    const gradient = context.createLinearGradient(0, 0, 0, spriteHeight);
    gradient.addColorStop(0, `rgb(${colors[0]} / 0.92)`);
    gradient.addColorStop(0.5, `rgb(${colors[1]} / 0.9)`);
    gradient.addColorStop(1, `rgb(${colors[2]} / 0.82)`);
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
        const spriteWidth = clamp(width * widthRatio, 150, 540);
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
