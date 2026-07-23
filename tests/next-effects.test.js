import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { calculateHailCount, createHailField } from '../src/effects/hail-model.js';
import { createHailRenderer } from '../src/effects/hail-renderer.js';
import { createSkyRenderer } from '../src/effects/sky-renderer.js';

const fixedRandom = () => 0.5;

function createRendererFixture() {
    const calls = { arcs: 0, draws: 0, sprites: 0, strokes: 0, transforms: [] };
    const gradient = { addColorStop() {} };
    const spriteContext = {
        fillStyle: '',
        createLinearGradient: () => gradient,
        createRadialGradient: () => gradient,
        fillRect() {},
        beginPath() {},
        moveTo() {},
        bezierCurveTo() {},
        closePath() {},
        arc() {},
        fill() {},
    };
    const context = {
        globalAlpha: 1,
        fillStyle: '',
        strokeStyle: '',
        lineCap: '',
        lineWidth: 1,
        clearRect() {},
        drawImage() {
            calls.draws += 1;
        },
        setTransform(...values) {
            calls.transforms.push(values);
        },
        beginPath() {},
        arc() {
            calls.arcs += 1;
        },
        fill() {},
        moveTo() {},
        lineTo() {},
        stroke() {
            calls.strokes += 1;
        },
    };
    const canvas = { width: 0, height: 0, getContext: () => context };
    const canvasFactory = (width, height) => {
        calls.sprites += 1;
        return { width, height, getContext: () => spriteContext };
    };
    const ticker = {
        callbacks: new Set(),
        add(callback) {
            this.callbacks.add(callback);
        },
        remove(callback) {
            this.callbacks.delete(callback);
        },
    };
    const clamp = (minimum, maximum) => value => Math.min(maximum, Math.max(minimum, value));
    const base = {
        canvas,
        canvasFactory,
        ticker,
        utils: { clamp },
        viewport: () => ({ width: 800, height: 600, dpr: 3 }),
        random: fixedRandom,
        documentRef: null,
    };
    return { base, calls, canvas, ticker };
}

test('hail stays visible on a phone while falling slower than the legacy effect', () => {
    const pellets = createHailField({ width: 384, height: 640, random: fixedRandom });
    const near = pellets.filter(pellet => pellet.layer === 'near');

    assert.equal(pellets.length, calculateHailCount(384, 640));
    assert.equal(pellets.length, 48);
    assert.ok(Math.max(...near.map(pellet => pellet.radius)) >= 3);
    assert.ok(Math.max(...pellets.map(pellet => pellet.speed)) <= 560);
});

test('sunny cloudy and hail renderers each use one GSAP ticker and cached sprites', () => {
    for (const mode of ['cloudy', 'sunny', 'hail']) {
        const { base, calls, canvas, ticker } = createRendererFixture();
        const renderer = mode === 'hail'
            ? createHailRenderer(base)
            : createSkyRenderer({ ...base, mode });
        renderer.start();

        assert.equal(ticker.callbacks.size, 1);
        assert.equal(canvas.width, 1600);
        assert.equal(canvas.height, 1200);
        assert.ok(calls.sprites >= 3);
        assert.ok(calls.draws >= 3);
        if (mode === 'hail') assert.ok(calls.arcs > 0);
        renderer.destroy();
        assert.equal(ticker.callbacks.size, 0);
    }
});

test('next effects demo switches modes without particle DOM or independent RAF', async () => {
    const demoUrl = new URL('../prototype/next-effects/', import.meta.url);
    const [html, demo, sky, hail] = await Promise.all([
        readFile(new URL('index.html', demoUrl), 'utf8'),
        readFile(new URL('demo.js', demoUrl), 'utf8'),
        readFile(new URL('../../src/effects/sky-renderer.js', demoUrl), 'utf8'),
        readFile(new URL('../../src/effects/hail-renderer.js', demoUrl), 'utf8'),
    ]);
    const source = `${demo}\n${sky}\n${hail}`;

    assert.equal(html.match(/<canvas\b[^>]*id=["']weather-canvas["'][^>]*>/gi)?.length, 1);
    assert.match(demo, /\['cloudy',\s*'sunny',\s*'hail'\]/);
    assert.match(demo, /ticker:\s*gsap\.ticker/);
    assert.doesNotMatch(source, /requestAnimationFrame|createElement\s*\(/);
});
