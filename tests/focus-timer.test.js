import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../components/focus-timer.js', import.meta.url), 'utf8');

function fixture() {
    let now = 0;
    let callback;
    const alerts = [];
    const elements = {
        'timer-mins': {},
        'timer-secs': {},
        'timer-play-pause': { setAttribute(key, value) { this[key] = value; } },
        'floating-timer': {
            style: {},
            classList: { contains: () => false },
            getBoundingClientRect() { return { left: 180, top: 220, width: 160, height: 190 }; }
        }
    };
    const window = { innerWidth: 400, innerHeight: 600 };
    runInNewContext(source, {
        window,
        document: { getElementById: id => elements[id] },
        Date: { now: () => now },
        setInterval(fn) { callback = fn; return 1; },
        clearInterval() { callback = null; },
        Utils: { playSound: type => alerts.push(type), showToast: msg => alerts.push(msg) }
    });
    return {
        timer: window.FocusTimer, window, elements, alerts,
        advance(ms) { now += ms; callback?.(); },
        display() { return elements['timer-mins'].textContent + ':' + elements['timer-secs'].textContent; }
    };
}

test('delayed ticks catch up, finish once at zero and allow replay', () => {
    const f = fixture();
    f.timer.start();
    f.advance(1499000);
    assert.equal(f.display(), '00:01');
    f.advance(1000);
    assert.equal(f.display(), '00:00');
    assert.equal(f.timer.isPlaying, false);
    assert.equal(f.elements['timer-play-pause']['aria-label'], 'Play timer');
    f.advance(5000);
    assert.deepEqual(f.alerts, ['correct', 'Focus session complete!']);
    f.timer.start();
    assert.equal(f.display(), '25:00');
    assert.equal(f.elements['timer-play-pause']['aria-label'], 'Pause timer');
});

test('pause preserves fractional seconds and reset stops the clock', () => {
    const f = fixture();
    f.timer.start();
    f.advance(1550);
    f.timer.pause();
    f.advance(60000);
    assert.equal(f.display(), '24:59');
    f.timer.start();
    f.advance(450);
    assert.equal(f.display(), '24:58');
    f.timer.reset();
    f.advance(1500000);
    assert.equal(f.display(), '25:00');
    assert.deepEqual(f.alerts, []);
});

test('drag and resize keep controls inside the viewport', () => {
    const f = fixture();
    const style = f.elements['floating-timer'].style;
    f.timer.keepInView(-50, 900);
    assert.equal(style.left, '0px');
    assert.equal(style.top, '410px');
    f.window.innerWidth = 300;
    f.window.innerHeight = 350;
    f.timer.keepInView();
    assert.equal(style.left, '140px');
    assert.equal(style.top, '160px');
});
