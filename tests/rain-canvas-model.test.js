import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceRainField, calculateParticleCount, createRainField } from '../src/effects/rain-model.js';

const fixedRandom = () => 0.5;

test('particle count scales with area inside conservative bounds', () => {
    assert.equal(calculateParticleCount(320, 480), 72);
    assert.equal(calculateParticleCount(1920, 1080), 244);
    assert.equal(calculateParticleCount(3840, 2160), 320);
});

test('rain field retains far, mid, and near depth layers', () => {
    const drops = createRainField({ width: 1920, height: 1080, random: fixedRandom });

    assert.deepEqual(new Set(drops.map(drop => drop.layer)), new Set(['far', 'mid', 'near']));
    assert.ok(drops.find(drop => drop.layer === 'near').length > drops.find(drop => drop.layer === 'far').length);
    assert.ok(drops.find(drop => drop.layer === 'near').speed > drops.find(drop => drop.layer === 'far').speed);
});

test('near rain stays a restrained accent instead of dominating the scene', () => {
    const drops = createRainField({ width: 1920, height: 1080, random: fixedRandom });
    const nearDrops = drops.filter(drop => drop.layer === 'near');

    assert.ok(nearDrops.length / drops.length <= 0.08);
    assert.ok(Math.max(...nearDrops.map(drop => drop.opacity)) <= 0.5);
    assert.ok(Math.max(...nearDrops.map(drop => drop.length)) <= 100);
});

test('drops recycle above the viewport without changing pool size', () => {
    const drops = [{ layer: 'mid', x: 20, y: 520, length: 40, width: 1, opacity: 0.5, speed: 900, drift: 100 }];
    const result = advanceRainField(drops, 0.1, { width: 320, height: 480, random: fixedRandom });

    assert.equal(result.length, 1);
    assert.ok(result[0].y < 0);
    assert.equal(result[0].layer, 'mid');
});

test('thunderstorm rain is faster and more wind-driven than regular rain', () => {
    const rain = createRainField({ width: 1280, height: 720, random: fixedRandom });
    const storm = createRainField({ width: 1280, height: 720, random: fixedRandom, mode: 'thunderstorm' });
    const mean = (items, property) => items.reduce((sum, item) => sum + item[property], 0) / items.length;

    assert.ok(mean(storm, 'speed') > mean(rain, 'speed') * 1.3);
    assert.ok(mean(storm, 'drift') > mean(rain, 'drift') * 2);
    assert.ok(storm.length > rain.length);
});
