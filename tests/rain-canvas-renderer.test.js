import test from 'node:test';
import assert from 'node:assert/strict';
import { createRainRenderer } from '../prototype/rain-canvas/rain-renderer.js';

function createFixture({ reducedMotion = false, documentRef = null } = {}) {
    const calls = { strokes: 0, transforms: [] };
    const context = {
        globalAlpha: 1,
        lineCap: 'butt',
        lineWidth: 1,
        strokeStyle: '',
        setTransform(...values) {
            calls.transforms.push(values);
        },
        clearRect() {},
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
    const renderer = createRainRenderer({
        canvas,
        ticker,
        viewport: () => ({ width: 800, height: 600, dpr: 3 }),
        random: () => 0.5,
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
