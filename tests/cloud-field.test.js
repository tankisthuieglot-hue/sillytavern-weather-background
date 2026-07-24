import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceCloudField, createCloudField, drawCloudField } from '../src/effects/cloud-field.js';

test('cloud field uses varied cached fronts in separated upper-screen lanes', () => {
    const calls = { curves: 0, draws: 0, fills: 0, gradients: 0, sprites: 0 };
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
        fill() {
            calls.fills += 1;
        },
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

    assert.equal(clouds.length, 3);
    assert.equal(calls.sprites, 3);
    assert.ok(calls.curves >= 90);
    assert.equal(calls.gradients, 6);
    assert.equal(calls.fills, 9);
    assert.equal(calls.draws, 3);
    assert.equal(new Set(clouds.map(cloud => cloud.profile)).size, 3);
    assert.ok(clouds.every(cloud => cloud.sprite.width >= 1280 * 0.5));
    assert.ok(clouds.every(cloud => cloud.sprite.height <= 180));
    assert.ok(clouds.every(cloud => cloud.y + cloud.sprite.height <= 720 * 0.34));
    assert.ok(clouds.every(cloud => cloud.opacity < 0.33));
});
