import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { advanceSnowField, calculateSnowflakeCount, createSnowField } from '../src/effects/snow-model.js';
import { createSnowRenderer } from '../src/effects/snow-renderer.js';

const fixedRandom = () => 0.5;

test('snow field keeps most flakes subtle and reserves crystals for the foreground', () => {
    const flakes = createSnowField({ width: 1920, height: 1080, random: fixedRandom });
    const near = flakes.filter(flake => flake.layer === 'near');

    assert.equal(flakes.length, calculateSnowflakeCount(1920, 1080));
    assert.ok(near.length / flakes.length <= 0.09);
    assert.ok(Math.max(...near.map(flake => flake.radius)) <= 5);
});

test('snow advances with lateral sway and recycles its fixed particle pool', () => {
    const flakes = createSnowField({ width: 800, height: 600, random: fixedRandom });
    const count = flakes.length;
    const firstX = flakes[0].x;

    advanceSnowField(flakes, 1, { width: 800, height: 600, wind: 4, random: fixedRandom });

    assert.equal(flakes.length, count);
    assert.notEqual(flakes[0].x, firstX);
});

test('snow renderer uses one GSAP ticker callback and caps DPR', () => {
    const calls = { arcs: 0, strokes: 0, transforms: [] };
    const context = {
        globalAlpha: 1,
        fillStyle: '',
        strokeStyle: '',
        lineCap: '',
        lineWidth: 1,
        clearRect() {},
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
    const renderer = createSnowRenderer({
        canvas,
        ticker,
        utils: { clamp },
        viewport: () => ({ width: 800, height: 600, dpr: 3 }),
        random: fixedRandom,
        documentRef: null,
    });

    renderer.start();

    assert.equal(ticker.callbacks.size, 1);
    assert.deepEqual(calls.transforms.at(-1), [2, 0, 0, 2, 0, 0]);
    assert.ok(calls.arcs > 0);
    assert.ok(calls.strokes > 0);
    renderer.destroy();
    assert.equal(ticker.callbacks.size, 0);
});

test('snow demo is a bare local canvas without particle DOM or its own RAF', async () => {
    const demoUrl = new URL('../prototype/snow-canvas/', import.meta.url);
    const [html, demo, model, renderer] = await Promise.all([
        readFile(new URL('index.html', demoUrl), 'utf8'),
        readFile(new URL('snow-demo.js', demoUrl), 'utf8'),
        readFile(new URL('../../src/effects/snow-model.js', demoUrl), 'utf8'),
        readFile(new URL('../../src/effects/snow-renderer.js', demoUrl), 'utf8'),
    ]);
    const source = `${demo}\n${model}\n${renderer}`;

    assert.equal(html.match(/<canvas\b[^>]*id=["']snow-canvas["'][^>]*>/gi)?.length, 1);
    assert.match(demo, /ticker:\s*gsap\.ticker/);
    assert.match(demo, /\.\.\/\.\.\/vendor\/gsap-core\.js/);
    assert.doesNotMatch(source, /requestAnimationFrame|createElement\s*\(/);
});
