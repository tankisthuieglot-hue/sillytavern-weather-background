import test from 'node:test';
import assert from 'node:assert/strict';
import { createRainRenderer } from '../src/effects/rain-renderer.js';

function createFixture({ reducedMotion = false, documentRef = null, mode = 'rain' } = {}) {
    const calls = {
        cloudCurves: 0,
        cloudFills: 0,
        cloudPaints: 0,
        cloudRadials: 0,
        cloudTextures: 0,
        draws: 0,
        flashes: 0,
        strokes: 0,
        transforms: [],
        wraps: 0,
    };
    const gradient = { addColorStop() {} };
    const cloudContext = {
        clearRect() {},
        createLinearGradient() {
            return gradient;
        },
        createRadialGradient() {
            calls.cloudRadials += 1;
            return gradient;
        },
        beginPath() {},
        moveTo() {},
        lineTo() {},
        bezierCurveTo() {
            calls.cloudCurves += 1;
        },
        closePath() {},
        fill() {
            calls.cloudFills += 1;
        },
        fillRect() {
            calls.cloudPaints += 1;
        },
    };
    const context = {
        globalAlpha: 1,
        lineCap: 'butt',
        lineWidth: 1,
        strokeStyle: '',
        setTransform(...values) {
            calls.transforms.push(values);
        },
        clearRect() {},
        fillRect() {
            calls.flashes += 1;
        },
        drawImage() {
            calls.draws += 1;
        },
        beginPath() {},
        moveTo() {},
        lineTo() {},
        stroke() {
            calls.strokes += 1;
        },
    };
    const canvas = {
        width: 0,
        height: 0,
        getContext(type) {
            assert.equal(type, '2d');
            return context;
        },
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
    const utils = {
        clamp(minimum, maximum, value) {
            const clampValue = input => Math.min(maximum, Math.max(minimum, input));
            return arguments.length < 3 ? clampValue : clampValue(value);
        },
        wrap(minimum, maximum, value) {
            const range = maximum - minimum;
            const wrapValue = input => {
                calls.wraps += 1;
                return ((input - minimum) % range + range) % range + minimum;
            };
            return arguments.length < 3 ? wrapValue : wrapValue(value);
        },
    };
    const renderer = createRainRenderer({
        canvas,
        canvasFactory(width, height) {
            calls.cloudTextures += 1;
            return {
                width,
                height,
                getContext: () => cloudContext,
            };
        },
        ticker,
        utils,
        viewport: () => ({ width: 800, height: 600, dpr: 3 }),
        random: () => 0.5,
        mode,
        reducedMotion,
        documentRef,
    });

    return { calls, canvas, context, renderer, ticker };
}

test('renderer uses one GSAP ticker callback and caps canvas DPR', () => {
    const { calls, canvas, renderer, ticker } = createFixture();

    renderer.start();
    renderer.start();

    assert.equal(ticker.callbacks.size, 1);
    assert.equal(canvas.width, 1600);
    assert.equal(canvas.height, 1200);
    assert.deepEqual(calls.transforms.at(-1), [2, 0, 0, 2, 0, 0]);
    assert.ok(renderer.getParticleCount() > 0);
    assert.ok(calls.strokes > 0);

    renderer.destroy();
    assert.equal(ticker.callbacks.size, 0);
});

test('reduced-motion mode renders one static frame without starting ticker', () => {
    const { calls, renderer, ticker } = createFixture({ reducedMotion: true });

    renderer.start();

    assert.equal(ticker.callbacks.size, 0);
    assert.ok(calls.strokes > 0);
    renderer.destroy();
});

test('renderer caches a cloud texture and reuses it while GSAP advances the scene', () => {
    const { calls, renderer, ticker } = createFixture();
    renderer.start();

    assert.equal(calls.cloudTextures, 1);
    assert.ok(calls.cloudPaints >= 1);
    assert.ok(calls.cloudCurves >= 18);
    assert.ok(calls.cloudFills >= 3);
    assert.equal(calls.cloudRadials, 0);
    assert.ok(calls.draws >= 2);

    const tick = [...ticker.callbacks][0];
    tick(0, 16.67);

    assert.equal(calls.cloudTextures, 1);
    assert.ok(calls.draws >= 4);
    assert.ok(calls.wraps > 0);
    renderer.destroy();
});

test('thunderstorm renders an in-scene canvas strike after its storm delay', () => {
    const { calls, renderer, ticker } = createFixture({ mode: 'thunderstorm' });
    renderer.start();
    const tick = [...ticker.callbacks][0];

    for (let index = 0; index < 100; index += 1) tick(index, 50);

    assert.ok(calls.flashes > 0);
    renderer.destroy();
});

test('visibility changes pause and resume the existing ticker callback', () => {
    const listeners = new Map();
    const documentRef = {
        hidden: false,
        addEventListener(type, callback) {
            listeners.set(type, callback);
        },
        removeEventListener(type) {
            listeners.delete(type);
        },
    };
    const { renderer, ticker } = createFixture({ documentRef });
    renderer.start();

    documentRef.hidden = true;
    listeners.get('visibilitychange')();
    assert.equal(ticker.callbacks.size, 0);

    documentRef.hidden = false;
    listeners.get('visibilitychange')();
    assert.equal(ticker.callbacks.size, 1);

    renderer.destroy();
    assert.equal(listeners.size, 0);
});
