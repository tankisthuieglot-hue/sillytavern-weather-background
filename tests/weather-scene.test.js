import test from 'node:test';
import assert from 'node:assert/strict';

import { createLightningGeometry, createParticleDescriptor, createWeatherScene } from '../src/weather-scene.js';

test('legacy DOM scene no longer creates rain snow or blizzard particles', () => {
    for (const mode of ['rain', 'snow', 'blizzard']) {
        const scene = createWeatherScene(mode, 9734);
        assert.equal(scene.particles.length, 0);
        assert.equal(scene.clouds.length, 0);
    }
});

test('weather scene generation is stable for the same seed', () => {
    assert.deepEqual(createWeatherScene('hail', 42), createWeatherScene('hail', 42));
    assert.notDeepEqual(createWeatherScene('hail', 42), createWeatherScene('hail', 43));
});

test('cloudy weather uses a small number of broad crisp fronts', () => {
    const scene = createWeatherScene('cloudy', 17);

    assert.equal(scene.particles.length, 0);
    assert.ok(scene.clouds.length >= 4 && scene.clouds.length <= 6);
    assert.ok(scene.clouds.every(cloud => cloud.width >= 55));
    assert.ok(scene.clouds.every(cloud => cloud.blur <= 12));
});

test('injected randomness changes recycled particle geometry', () => {
    const first = createParticleDescriptor('rain', () => 0.1, 0);
    const second = createParticleDescriptor('rain', () => 0.9, 0);

    assert.notDeepEqual(first, second);
});

test('recycled particle geometry can be pinned to its existing depth plane', () => {
    const particle = createParticleDescriptor('rain', () => 0.99, 0, 'far');

    assert.equal(particle.depth, 'far');
});

test('lightning reaches into the scene with two to five branches', () => {
    const bolt = createLightningGeometry(() => 0.5);

    assert.ok(bolt.targetY >= 60 && bolt.targetY <= 90);
    assert.ok(bolt.main.length >= 10);
    assert.ok(bolt.branches.length >= 2 && bolt.branches.length <= 5);
    assert.ok(bolt.branches.every(branch => branch.length >= 3));
});

test('sunny scene has directional light and restrained clouds', () => {
    const scene = createWeatherScene('sunny', 31);

    assert.ok(scene.lighting.x >= 58 && scene.lighting.x <= 88);
    assert.ok(scene.lighting.y >= 6 && scene.lighting.y <= 24);
    assert.ok(scene.clouds.length <= 2);
});

test('mobile density lowers DOM counts while retaining all depth layers', () => {
    const desktop = createWeatherScene('hail', { seed: 9734, density: 1 });
    const mobile = createWeatherScene('hail', { seed: 9734, density: 0.55 });

    assert.equal(desktop.particles.length, 68);
    assert.equal(desktop.clouds.length, 5);
    assert.equal(mobile.particles.length, 37);
    assert.equal(mobile.clouds.length, 3);
    assert.deepEqual(new Set(mobile.particles.map(item => item.depth)), new Set(['far', 'mid', 'near']));
});
