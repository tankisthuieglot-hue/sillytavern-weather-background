import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceCloudField, createCloudField, drawCloudField } from '../src/effects/cloud-field.js';

test('cloud field uses cached contoured sprites instead of radial spots or full-width bands', () => {
    const calls = { curves: 0, draws: 0, gradients: 0, sprites: 0 };
    const gradient = { addColorStop() {} };
    const spriteContext = {
        fillStyle: '',
        createLinearGradient() {
            calls.gradients += 1;
            return gradient;
        },
        beginPath() {},
        moveTo() {},
        bezierCurveTo() {
            calls.curves += 1;
        },
        closePath() {},
        fill() {},
    };
    const canvasFactory = (width, height) => {
        calls.sprites += 1;
        return { width, height, getContext: () => spriteContext };
    };
    const clouds = createCloudField({
        canvasFactory,
        width: 1280,
        height: 720,
        mode: 'cloudy',
        random: () => 0.5,
    });
    const context = {
        globalAlpha: 1,
        drawImage() {
            calls.draws += 1;
        },
    };

    drawCloudField(context, clouds);
    advanceCloudField(clouds, 1, 1280, () => 0.5);

    assert.equal(clouds.length, 7);
    assert.equal(calls.sprites, 7);
    assert.ok(calls.curves >= 35);
    assert.equal(calls.gradients, 7);
    assert.equal(calls.draws, 7);
    assert.ok(clouds.every(cloud => cloud.sprite.width < 1280 * 0.5));
});
