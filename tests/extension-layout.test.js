import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';

test('ships the settings template at the extension root', async () => {
    await assert.doesNotReject(access(new URL('../settings.html', import.meta.url)));
});

test('settings no longer expose fog as a permanent effect', async () => {
    const settings = await readFile(new URL('../settings.html', import.meta.url), 'utf8');

    assert.doesNotMatch(settings, /value="fog"/);
});

test('settings changes preserve the last weather received from the tracker', async () => {
    const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');

    assert.match(source, /let activeTrackerState = null;/);
    assert.match(source, /activeTrackerState = parsed\.state;/);
    assert.match(source, /applyWeatherEffect\(resolveState\(activeTrackerState\)\);/);
});

test('manual mobile compatibility mode is persisted and passed to the renderer', async () => {
    const settings = await readFile(new URL('../settings.html', import.meta.url), 'utf8');
    const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
    const english = JSON.parse(await readFile(new URL('../i18n/en-us.json', import.meta.url), 'utf8'));
    const russian = JSON.parse(await readFile(new URL('../i18n/ru-ru.json', import.meta.url), 'utf8'));

    assert.match(settings, /id="weather-background-mobile-mode"/);
    assert.match(source, /mobileMode:\s*false/);
    assert.match(source, /function applyWeatherEffect\(state\)/);
    assert.match(source, /setWeatherEffect\(state,\s*\{\s*mobileMode:\s*getSettings\(\)\.mobileMode\s*\}\)/);
    assert.match(source, /settings\.mobileMode = \$\('#weather-background-mobile-mode'\)\.prop\('checked'\)/);
    assert.equal(english['Mobile compatibility mode'], 'Mobile compatibility mode');
    assert.equal(russian['Mobile compatibility mode'], 'Мобильный режим');
});

test('settings expose live runtime diagnostics that can be copied on the phone', async () => {
    const settings = await readFile(new URL('../settings.html', import.meta.url), 'utf8');
    const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
    const manifest = JSON.parse(await readFile(new URL('../manifest.json', import.meta.url), 'utf8'));

    assert.match(settings, /id="weather-background-diagnostics"/);
    assert.match(settings, /id="weather-background-copy-diagnostics"/);
    assert.match(source, /function collectWeatherDiagnostics\(\)/);
    assert.match(source, /root\.getBoundingClientRect\(\)/);
    assert.match(source, /root\.children\.length/);
    assert.match(source, /root\.querySelector\('\.weather-particle'\)/);
    assert.match(source, /chatBackground/);
    assert.match(source, /navigator\.clipboard\?\.writeText/);
    assert.equal(manifest.version, '0.1.2');
    assert.match(source, /`version=\$\{EXTENSION_VERSION\}/);
});

test('extension settings stack controls vertically on narrow screens', async () => {
    const stylesheet = await readFile(new URL('../style.css', import.meta.url), 'utf8');

    assert.match(stylesheet, /\.weather-background-settings\s+\.inline-drawer-content\s*>\s*label\s*\{[^}]*display:\s*block[^}]*width:\s*100%/s);
    assert.match(stylesheet, /#weather-background-opacity[^}]*width:\s*100%/s);
    assert.match(stylesheet, /#weather-background-permanent[^}]*width:\s*100%/s);
});

test('extension reads tracker tags without deleting the stored source', async () => {
    const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');

    assert.doesNotMatch(source, /message\.mes = parsed\.cleanText/);
});

test('settings expose the checked-by-default permanent reset policy', async () => {
    const settings = await readFile(new URL('../settings.html', import.meta.url), 'utf8');
    const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');

    assert.match(settings, /id="weather-background-clear-permanent"/);
    assert.match(source, /clearPermanentOnChatChange:\s*true/);
});

test('unsupported tracker values do not clear the active weather', async () => {
    const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');

    assert.match(source, /if \(!parsed\.found \|\| !parsed\.state\) return;/);
});

test('opacity input updates CSS without rebuilding the weather scene', async () => {
    const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');
    const start = source.indexOf("$('#weather-background-opacity').on('input'");
    const end = source.indexOf('\n    });', start);
    const opacityHandler = start >= 0 && end > start ? source.slice(start, end) : '';

    assert.notEqual(start, -1);
    assert.match(opacityHandler, /applyOpacity\(\)/);
    assert.match(opacityHandler, /updateDiagnostics\(\)/);
    assert.doesNotMatch(opacityHandler, /setWeatherEffect/);
});

test('swipes edits and deletions recompute weather from current chat history', async () => {
    const source = await readFile(new URL('../index.js', import.meta.url), 'utf8');

    assert.match(source, /event_types\.MESSAGE_SWIPED, syncWeatherFromCurrentChat/);
    assert.match(source, /event_types\.MESSAGE_EDITED, syncWeatherFromCurrentChat/);
    assert.match(source, /event_types\.MESSAGE_DELETED, syncWeatherFromCurrentChat/);
});
