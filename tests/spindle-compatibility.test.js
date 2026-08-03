import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { createSpindleFrontend } from '../src/spindle-frontend.js';

test('repository exposes a valid Spindle frontend manifest', async () => {
    const manifest = JSON.parse(await readFile(new URL('../spindle.json', import.meta.url), 'utf8'));

    assert.equal(manifest.version, '0.1.10');
    assert.equal(manifest.identifier, 'weather_background');
    assert.equal(manifest.entry_frontend, 'dist/frontend.js');
    assert.deepEqual(manifest.permissions, []);
});

test('Spindle frontend reacts to assistant weather tags and cleans up', () => {
    const tagHandlers = new Map();
    const eventHandlers = new Map();
    const unsubscribed = [];
    const effects = [];
    let styleRemoved = false;
    let domCleaned = false;

    const ctx = {
        dom: {
            addStyle(styles) {
                assert.equal(styles, '.weather-test {}');
                return () => { styleRemoved = true; };
            },
            cleanup() {
                domCleaned = true;
            },
        },
        events: {
            on(event, handler) {
                eventHandlers.set(event, handler);
                return () => { unsubscribed.push(event); };
            },
        },
        messages: {
            registerTagInterceptor(options, handler) {
                assert.equal(options.removeFromMessage, true);
                tagHandlers.set(options.tagName, handler);
                return () => { unsubscribed.push(options.tagName); };
            },
        },
    };

    const setup = createSpindleFrontend({
        weatherStyles: '.weather-test {}',
        normalizeWeatherState: value => value === 'rain' ? 'rain' : null,
        setWeatherEffect: state => effects.push(state),
        removeWeatherRoot: () => unsubscribed.push('root'),
    });

    const cleanup = setup(ctx);

    tagHandlers.get('weather')({ content: 'rain', isUser: false });
    tagHandlers.get('weather')({ content: 'rain', isUser: true });
    eventHandlers.get('CHAT_SWITCHED')({ chatId: 'next-chat' });
    cleanup();

    assert.deepEqual(effects, ['rain', null, null]);
    assert.equal(styleRemoved, true);
    assert.equal(domCleaned, true);
    assert.deepEqual(unsubscribed.sort(), ['CHAT_SWITCHED', 'root', 'weather', 'погода'].sort());
});
