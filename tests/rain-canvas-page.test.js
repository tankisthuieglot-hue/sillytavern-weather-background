import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const demoUrl = new URL('../prototype/rain-canvas/', import.meta.url);

test('rain demo is a bare one-canvas page wired to GSAP core', async () => {
    const [html, script] = await Promise.all([
        readFile(new URL('index.html', demoUrl), 'utf8'),
        readFile(new URL('rain-demo.js', demoUrl), 'utf8'),
    ]);

    assert.equal(html.match(/<canvas\b[^>]*id=["']rain-canvas["'][^>]*>/gi)?.length, 1);
    assert.match(html, /href=["']\.\/demo\.css["']/);
    assert.match(html, /src=["']\.\/rain-demo\.js["']/);
    assert.doesNotMatch(html, /<(?:button|input|select|textarea)\b/i);
    assert.match(script, /gsap@3\.13\.0\/\+esm/);
    assert.match(script, /ticker:\s*gsap\.ticker/);
});

test('rain prototype has no independent animation loop or particle DOM creation', async () => {
    const sources = await Promise.all([
        'rain-model.js',
        'rain-renderer.js',
        'rain-demo.js',
    ].map(file => readFile(new URL(file, demoUrl), 'utf8')));
    const combined = sources.join('\n');

    assert.doesNotMatch(combined, /requestAnimationFrame/);
    assert.doesNotMatch(combined, /createElement\s*\(/);
});
