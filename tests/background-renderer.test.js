import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const elements = new Map();
const globalListeners = {};

function prependChild(parent, element) {
    if (element.parentElement?.children) {
        element.parentElement.children = element.parentElement.children.filter(child => child !== element);
    }
    parent.children.unshift(element);
    element.parentElement = parent;
    if (element.id) elements.set(element.id, element);
}

const chat = {
    id: 'chat',
    children: [],
    classes: new Set(),
    classList: {
        toggle(name, force) {
            if (force) chat.classes.add(name);
            else chat.classes.delete(name);
        },
        contains(name) {
            return chat.classes.has(name);
        },
    },
    prepend(element) {
        prependChild(this, element);
    },
};

globalThis.document = {
    body: {
        children: [],
        prepend(element) {
            prependChild(this, element);
        },
    },
    createElement() {
        return {
            dataset: {},
            children: [],
            className: '',
            listeners: {},
            style: {
                values: {},
                setProperty(name, value) {
                    this.values[name] = value;
                },
            },
            setAttribute() {},
            addEventListener(type, listener) {
                this.listeners[type] = listener;
            },
            innerHTML: '',
            append(...children) {
                this.children.push(...children);
            },
            replaceChildren(...children) {
                this.children = children;
            },
        };
    },
    createElementNS(_namespace, tagName) {
        return {
            tagName,
            className: '',
            children: [],
            attributes: {},
            setAttribute(name, value) {
                this.attributes[name] = value;
            },
            append(...children) {
                this.children.push(...children);
            },
            addEventListener() {},
            remove() {},
        };
    },
    getElementById(id) {
        if (id === 'chat') return chat;
        return elements.get(id) ?? null;
    },
};
globalThis.addEventListener = (type, listener) => {
    globalListeners[type] = listener;
};

const { renderLightningSvg, setWeatherEffect } = await import('../src/background-renderer.js');

test('creates one background root and changes its weather state', () => {
    setWeatherEffect('rain');
    const root = elements.get('st-weather-background');

    assert.equal(root.dataset.weather, 'rain');
    assert.ok(root.children.length > 0);

    setWeatherEffect(null);
    assert.equal(root.dataset.weather, 'none');
    assert.equal(elements.size, 1);
});

test('renders individual drops and cloud masses for rain', () => {
    setWeatherEffect('rain');
    const root = elements.get('st-weather-background');
    const drops = root.children.filter(child => child.className.includes('weather-particle'));
    const clouds = root.children.filter(child => child.className.includes('weather-cloud'));

    assert.equal(drops.length, 96);
    assert.equal(clouds.length, 5);
    assert.ok(new Set(drops.map(drop => drop.style.values['--length'])).size > 20);
    assert.ok(drops.every(drop => '--angle' in drop.style.values));
});

test('animation iteration replaces particle geometry without growing the DOM', () => {
    setWeatherEffect('rain');
    const root = elements.get('st-weather-background');
    const drop = root.children.find(child => child.className.includes('weather-particle'));
    const before = { ...drop.style.values };
    const count = root.children.length;

    drop.listeners.animationiteration();

    assert.equal(root.children.length, count);
    assert.notDeepEqual(drop.style.values, before);
});

test('renders a visible SVG channel and its branches', () => {
    const svg = renderLightningSvg({
        main: [{ x: 20, y: 0 }, { x: 45, y: 70 }],
        branches: [[{ x: 30, y: 30 }, { x: 20, y: 44 }, { x: 16, y: 52 }]],
        targetY: 70,
    });

    assert.equal(svg.tagName, 'svg');
    assert.equal(svg.children.length, 3);
    assert.match(svg.children[1].attributes.points, /20,0 45,70/);
});

test('sunny weather places its light direction on the root', () => {
    setWeatherEffect('sunny');
    const root = elements.get('st-weather-background');

    assert.match(root.style.values['--sun-x'], /%$/);
    assert.match(root.style.values['--sun-y'], /%$/);
    assert.match(root.style.values['--ray-angle'], /deg$/);
});

test('uses reduced scene density on phone-sized viewports', () => {
    const originalMatchMedia = globalThis.matchMedia;
    globalThis.matchMedia = query => ({ matches: query === '(max-width: 600px)' });

    try {
        setWeatherEffect('rain');
        const root = elements.get('st-weather-background');
        const drops = root.children.filter(child => child.className.includes('weather-particle'));
        const clouds = root.children.filter(child => child.className.includes('weather-cloud'));

        assert.equal(drops.length, 53);
        assert.equal(clouds.length, 3);
    } finally {
        globalThis.matchMedia = originalMatchMedia;
    }
});

test('hosts mobile weather inside the chat background layer', () => {
    const originalMatchMedia = globalThis.matchMedia;
    globalThis.matchMedia = query => ({ matches: query === '(max-width: 600px)' });

    try {
        setWeatherEffect('rain');
        const root = elements.get('st-weather-background');

        assert.equal(root.parentElement, chat);
        assert.equal(chat.classList.contains('st-weather-mobile-host'), true);
    } finally {
        globalThis.matchMedia = originalMatchMedia;
    }
});

test('viewport changes move the existing weather scene without rebuilding it', () => {
    const originalMatchMedia = globalThis.matchMedia;
    let mobile = true;
    globalThis.matchMedia = query => ({ matches: query === '(max-width: 600px)' && mobile });

    try {
        setWeatherEffect('snow');
        const root = elements.get('st-weather-background');
        const children = root.children;
        mobile = false;

        assert.equal(typeof globalListeners.resize, 'function');
        globalListeners.resize();
        assert.equal(root.parentElement, document.body);
        assert.equal(root.children, children);
        assert.equal(chat.classList.contains('st-weather-mobile-host'), false);
    } finally {
        globalThis.matchMedia = originalMatchMedia;
    }
});

test('mobile chat host isolates the weather below message content', async () => {
    const stylesheet = await readFile(new URL('../style.css', import.meta.url), 'utf8');

    assert.match(stylesheet, /#chat\.st-weather-mobile-host\s*\{[^}]*isolation:\s*isolate/s);
    assert.match(stylesheet, /#chat\.st-weather-mobile-host\s*>\s*#st-weather-background\s*\{[^}]*z-index:\s*-1/s);
});

test('lightning owns all timers through one abort listener', async () => {
    const source = await readFile(new URL('../src/background-renderer.js', import.meta.url), 'utf8');
    const abortListeners = source.match(/signal\.addEventListener\('abort'/g) ?? [];

    assert.equal(abortListeners.length, 1);
    assert.match(source, /const timers = new Set\(\);/);
});

test('particle variables avoid CSS typed multiplication for older mobile browsers', async () => {
    setWeatherEffect('snow');
    const root = elements.get('st-weather-background');
    const flake = root.children.find(child => child.className.includes('weather-particle'));
    const stylesheet = await readFile(new URL('../style.css', import.meta.url), 'utf8');

    assert.match(flake.style.values['--drift-mid'], /px$/);
    assert.match(flake.style.values['--spin-end'], /deg$/);
    assert.doesNotMatch(stylesheet, /calc\(var\(--(?:drift|spin)\)\s*\*/);
});

test('reduced-motion mode creates a sparse static scene without recycling', () => {
    const originalMatchMedia = globalThis.matchMedia;
    globalThis.matchMedia = query => ({ matches: query === '(prefers-reduced-motion: reduce)' });

    try {
        setWeatherEffect('rain');
        const root = elements.get('st-weather-background');
        const drops = root.children.filter(child => child.className.includes('weather-particle'));

        assert.equal(drops.length, 24);
        assert.ok(drops.every(drop => drop.listeners.animationiteration === undefined));
    } finally {
        globalThis.matchMedia = originalMatchMedia;
    }
});
