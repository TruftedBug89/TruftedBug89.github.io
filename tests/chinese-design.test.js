import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('both offline shells ship their complete edition and theme control', () => {
    for (const [prefix, paths] of [
        ['', ['css/edition.css', 'css/studio.css', 'css/practice.css', 'js/appearance.js', 'assets/river-study.svg']],
        ['mobile/', ['../css/edition.css', 'edition.css', '../js/appearance.js']]
    ]) {
        const html = read(prefix ? 'mobile/index.html' : 'chinese.html');
        const worker = read(prefix + 'sw.js');
        for (const path of paths) {
            assert.ok(read(prefix + path).length > 0);
            assert.ok(html.includes('="' + path + '"'), path);
            assert.ok(worker.includes("'" + (prefix ? '' : '/') + path + "'"), path);
        }
        assert.match(html, /<select class="appearance" aria-label="Color theme"/);
        assert.match(read('css/edition.css'), /prefers-reduced-motion: reduce/);
    }
    assert.ok(read('mobile/edition.css').includes('.skill-head { display: flex;'));
    for (const p of ['/news.html', '/css/news.css', '/js/news.js']) {
        assert.ok(read('sw.js').includes("'" + p + "'"), p);
    }
});

test('theme follows the system until overridden, including with storage unavailable', () => {
    for (const blocked of [true, false]) {
        const root = { dataset: {} };
        const classes = new Set();
        const field = {};
        const saved = new Map();
        const system = { matches: false, addEventListener(_, fn) { this.change = fn; } };
        const context = {
            window: { matchMedia: () => system },
            localStorage: {
                getItem(key) { if (blocked) throw Error(); return saved.get(key); },
                setItem(key, value) { if (blocked) throw Error(); saved.set(key, value); }
            },
            document: {
                documentElement: root,
                body: { classList: { toggle: (k, on) => on ? classes.add(k) : classes.delete(k) } },
                querySelector: key => key === '.appearance' ? field : {},
                addEventListener() {}
            },
            getComputedStyle: () => ({ getPropertyValue: () => '#fff' })
        };
        runInNewContext(read('js/appearance.js'), context);
        assert.equal(root.dataset.edition, 'light');
        system.matches = true;
        system.change();
        assert.deepEqual([...classes], ['theme-dark']);
        field.value = 'light';
        field.onchange();
        system.change();
        assert.deepEqual([...classes], ['theme-light']);
        assert.deepEqual([...saved.keys()], blocked ? [] : ['zhi.appearance']);
        runInNewContext(read('js/appearance.js'), context);
        assert.equal(root.dataset.edition, blocked ? 'dark' : 'light');
        field.value = 'system';
        field.onchange();
        assert.equal(root.dataset.edition, 'dark');
    }
});

function luminance(hex) {
    return hex.match(/[0-9a-f]{2}/g).reduce((sum, pair, index) => {
        const x = parseInt(pair, 16) / 255;
        const linear = x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
        return sum + linear * [.2126, .7152, .0722][index];
    }, 0);
}

test('small text and primary action colors meet 4.5 to 1 in both editions', () => {
    const palettes = read('css/edition.css').match(/:root[^{]*\{[^}]+\}/g);
    assert.equal(palettes.length, 2);
    for (const block of palettes) {
        const colors = Object.fromEntries([...block.matchAll(/--(\w+): (#[a-f0-9]{6})/g)]
            .map(([, name, value]) => [name, luminance(value)]));
        for (const bg of ['paper', 'sheet', 'wash']) {
            for (const fg of ['ink', 'muted', 'faint', 'jade', 'red', 'gold']) {
                const [low, high] = [colors[bg], colors[fg]].sort((a, b) => a - b);
                assert.ok((high + .05) / (low + .05) >= 4.5, fg + ' on ' + bg);
            }
        }
        assert.ok(1.05 / (colors.seal + .05) >= 4.5);
    }
});
