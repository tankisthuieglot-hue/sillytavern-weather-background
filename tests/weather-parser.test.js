import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { normalizeWeatherState, parseWeatherTrackers } from '../src/weather-parser.js';

test('normalizes Russian and English weather names', () => {
    assert.equal(normalizeWeatherState('Дождь'), 'rain');
    assert.equal(normalizeWeatherState('THUNDERSTORM'), 'thunderstorm');
    assert.equal(normalizeWeatherState('Пасмурно'), 'cloudy');
    assert.equal(normalizeWeatherState('unknown'), null);
});

test('fog aliases are unsupported', () => {
    assert.equal(normalizeWeatherState('Fog'), null);
    assert.equal(normalizeWeatherState('Mist'), null);
    assert.equal(normalizeWeatherState('Туман'), null);
});

test('extracts and removes only the final valid tracker', () => {
    const result = parseWeatherTrackers('Scene text\n<погода>Туман</погода>\n<weather>Rain</weather>');

    assert.deepEqual(result, { cleanText: 'Scene text', state: 'rain', found: true });
});

test('uses the newest valid tracker when a later tracker value is unsupported', () => {
    const result = parseWeatherTrackers('<weather>Rain</weather>\n<weather>Dust storm</weather>');

    assert.equal(result.state, 'rain');
    assert.equal(result.found, true);
});

test('does not react to ordinary weather prose or invalid tags', () => {
    assert.deepEqual(parseWeatherTrackers('It is rainy today.'), {
        cleanText: 'It is rainy today.', state: null, found: false,
    });
    assert.deepEqual(parseWeatherTrackers('<погода>Dust storm</погода>'), {
        cleanText: '', state: null, found: true,
    });
});

test('keeps one paragraph break when removing a tracker-only line', () => {
    assert.equal(
        parseWeatherTrackers('First paragraph.\n\n<weather>Fog</weather>\n\nSecond paragraph.').cleanText,
        'First paragraph.\n\nSecond paragraph.',
    );
});

test('normalization is independent of the browser locale', async () => {
    const source = await readFile(new URL('../src/weather-parser.js', import.meta.url), 'utf8');

    assert.doesNotMatch(source, /toLocaleLowerCase/);
});
