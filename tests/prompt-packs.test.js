import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';

const CANONICAL_STATES = ['rain', 'thunderstorm', 'snow', 'blizzard', 'cloudy', 'sunny', 'hail', 'clear'];

async function readJson(relativePath) {
    return JSON.parse(await readFile(new URL(relativePath, import.meta.url), 'utf8'));
}

async function assertPromptContract(relativePath) {
    const prompt = await readFile(new URL(relativePath, import.meta.url), 'utf8');

    for (const state of CANONICAL_STATES) assert.match(prompt, new RegExp(`\\b${state}\\b`));
    assert.match(prompt, /only when the established weather genuinely changes/i);
    assert.match(prompt, /<weather>hail<\/weather>/);
    assert.match(prompt, /do not output/i);
}

function assertContextCleaner(script) {
    assert.deepEqual(script.placement, [2]);
    assert.equal(script.markdownOnly, false);
    assert.equal(script.promptOnly, true);
    assert.equal(script.minDepth, 5);
    assert.equal(script.maxDepth, null);
    assert.equal(script.replaceString, '');
}

test('hidden pack hides weather in display and removes it from old prompt context', async () => {
    await assertPromptContract('../packs/hidden/weather-prompt.md');
    const display = await readJson('../packs/hidden/display-cleaner.json');
    const context = await readJson('../packs/hidden/context-cleaner-depth-5.json');

    assert.deepEqual(display.placement, [2]);
    assert.equal(display.markdownOnly, true);
    assert.equal(display.promptOnly, false);
    assert.equal(display.replaceString, '');
    assertContextCleaner(context);
});

test('visible pack renders safe scoped HTML and removes weather from old prompt context', async () => {
    await assertPromptContract('../packs/visible-html/weather-prompt.md');
    const display = await readJson('../packs/visible-html/weather-indicator.json');
    const context = await readJson('../packs/visible-html/context-cleaner-depth-5.json');

    assert.deepEqual(display.placement, [2]);
    assert.equal(display.markdownOnly, true);
    assert.equal(display.promptOnly, false);
    assert.match(display.findRegex, /rain\|thunderstorm\|snow\|blizzard\|cloudy\|sunny\|hail\|clear/);
    assert.match(display.replaceString, /st-weather-chip/);
    assert.match(display.replaceString, /\$2/);
    assert.doesNotMatch(display.replaceString, /https?:\/\//);
    assertContextCleaner(context);
});

test('obsolete all-purpose cleaner is not shipped beside the two packs', async () => {
    await assert.rejects(access(new URL('../regex/weather-tracker-cleaner.json', import.meta.url)), { code: 'ENOENT' });
});

test('README exposes every prompt and Regex file on the repository landing page', async () => {
    const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
    const links = [
        'packs/hidden/weather-prompt.md',
        'packs/hidden/display-cleaner.json',
        'packs/hidden/context-cleaner-depth-5.json',
        'packs/visible-html/weather-prompt.md',
        'packs/visible-html/weather-indicator.json',
        'packs/visible-html/context-cleaner-depth-5.json',
    ];

    assert.match(readme, /## Tracker packs/);
    for (const link of links) assert.match(readme, new RegExp(`\\(${link.replaceAll('.', '\\.')}\\)`));
    assert.match(readme, /<weather>hail<\/weather>/);
});

test('README shows the weather extension preview', async () => {
    const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');

    await assert.doesNotReject(access(new URL('../assets/weather-background-preview.png', import.meta.url)));
    assert.match(readme, /!\[Weather Background snow effect in SillyTavern\]\(assets\/weather-background-preview\.png\)/);
});
