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
    assert.match(script, /from\s+["']\.\.\/\.\.\/vendor\/gsap-core\.js["']/);
    assert.match(script, /from\s+["']\.\.\/\.\.\/src\/effects\/rain-renderer\.js["']/);
    assert.match(script, /ticker:\s*gsap\.ticker/);
    assert.match(script, /utils:\s*gsap\.utils/);
    assert.match(script, /gsap\.utils\.random\(/);
    assert.match(script, /\bmode,\s*\n/);
});

test('rain prototype has no independent animation loop or particle DOM creation', async () => {
    const sources = await Promise.all([
        readFile(new URL('../../src/effects/rain-model.js', demoUrl), 'utf8'),
        readFile(new URL('../../src/effects/rain-renderer.js', demoUrl), 'utf8'),
        readFile(new URL('rain-demo.js', demoUrl), 'utf8'),
    ]);
    const combined = sources.join('\n');

    assert.doesNotMatch(combined, /requestAnimationFrame/);
    assert.doesNotMatch(combined, /createElement\s*\(/);
});

test('rain demo loads GSAP locally instead of depending on a remote runtime request', async () => {
    const script = await readFile(new URL('rain-demo.js', demoUrl), 'utf8');

    assert.doesNotMatch(script, /https?:\/\//);
    assert.match(script, /from\s+["']\.\.\/\.\.\/vendor\/gsap-core\.js["']/);

    const gsapSource = await readFile(new URL('../../vendor/gsap-core.js', demoUrl), 'utf8');
    assert.match(gsapSource, /export\s*\{[^}]*gsap/);
});
