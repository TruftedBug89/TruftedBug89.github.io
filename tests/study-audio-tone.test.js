import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function load(name, globals = {}) {
    const source = readFileSync(new URL('../js/' + name + '.js', import.meta.url), 'utf8');
    const window = {};
    runInNewContext(source, { window, ...globals }, { filename: name + '.js' });
    return window;
}

function audio() {
    const clips = [];
    const synth = {
        voices: [{ lang: 'en-US' }, { lang: 'zh-HK' }],
        getVoices() { return this.voices; },
        onvoiceschanged: null,
        speak(clip) { clips.push(clip); },
        cancellations: 0,
        cancel() { this.cancellations++; }
    };
    class SpeechSynthesisUtterance {
        constructor(text) { this.text = text; }
    }
    const manager = load('audio', { SpeechSynthesisUtterance }).AudioManager;
    manager.synth = synth;
    manager.init();
    return { manager, synth, clips };
}

test('voice selection respects language and late Mandarin voice loading', async () => {
    const { manager, synth, clips } = audio();
    const first = manager.speak('你好');
    assert.equal(clips[0].lang, 'zh-CN');
    assert.equal(clips[0].voice, undefined);
    clips[0].onend();
    await first;
    const preferred = { lang: 'zh_CN' };
    synth.voices.push({ lang: 'zh-TW' }, preferred);
    synth.onvoiceschanged();
    const second = manager.speak('早', { volume: 0 });
    assert.equal(clips[1].voice, preferred);
    assert.equal(clips[1].volume, 0);
    clips[1].onend();
    await second;
    const english = manager.speakEnglish('morning');
    assert.equal(clips[2].lang, 'en-US');
    assert.equal(clips[2].voice, undefined);
    clips[2].onend();
    await english;
});

test('replacing queued speech settles it even without a native cancel event', async () => {
    const { manager, synth, clips } = audio();
    let callbacks = 0;
    const stale = () => callbacks++;
    const first = manager.speak('一', { onStart: stale, onEnd: stale, onError: stale });
    const second = manager.speak('二');
    await assert.rejects(first, { name: 'AbortError' });
    assert.equal(synth.cancellations, 1);
    clips[1].onstart();
    clips[0].onstart();
    clips[0].onerror({ error: 'interrupted' });
    clips[0].onend();
    assert.equal(callbacks, 0);
    assert.equal(manager.currentUtterance, clips[1]);
    assert.equal(manager.isPlaying, true);
    clips[1].onend();
    await second;
    assert.equal(manager.isPlaying, false);
});

test('a different clip during a repetition gap keeps control of playback', async () => {
    const { manager, clips } = audio();
    let resume;
    const gapStarted = new Promise(start => {
        manager.delay = () => new Promise(resolve => {
            resume = resolve;
            start();
        });
    });
    const sequence = manager.speakWithRepetition('再见');
    clips[0].onend();
    await gapStarted;
    const next = manager.speak('你好');
    resume();
    await sequence;
    assert.deepEqual(clips.map(c => c.text), ['再见', '你好']);
    clips[1].onend();
    await next;
});

test('unsupported speech reports one error and leaves controls idle', async () => {
    const manager = load('audio').AudioManager;
    manager.init();
    let errors = 0;
    await assert.rejects(manager.speak('好', { onError: () => errors++ }), /unavailable/);
    assert.equal(errors, 1);
    assert.equal(manager.currentUtterance, null);
});

test('quiz prompts are distinct and conceal the tone for every pair', () => {
    const Utils = { randomItems: (items, n) => items.slice(0, n) };
    const tone = load('tone-practice', { Utils }).TonePractice;
    const quiz = tone.generateQuiz(100);
    const characters = new Set(tone.tonePairs.flatMap(p => [p.char1, p.char2]));
    assert.equal(quiz.length, characters.size);
    assert.equal(new Set(quiz.map(q => q.question)).size, characters.size);
    assert.equal(tone.generateQuiz().length, 10);
    for (const q of quiz) {
        assert.equal(tone.getToneFromPinyin(q.pinyin), 5);
        assert.equal(tone.addToneMarks(q.pinyin, q.correctTone), q.answerPinyin);
        assert.ok(tone.checkAnswer(q.answerPinyin, String(q.correctTone)));
        assert.ok(q.options.includes(q.correctTone));
    }
});

test('tone placement handles compound vowels, neutral tones and decomposed marks', () => {
    const tone = load('tone-practice').TonePractice;
    for (const [plain, number, expected] of [
        ['liu', 2, 'liú'], ['gui', 4, 'guì'], ['xiong', 2, 'xióng'],
        ['dou', 1, 'dōu'], ['nü', 3, 'nǚ'], ['lv', 4, 'lǜ'], ['mǎ', 5, 'ma']
    ]) {
        assert.equal(tone.addToneMarks(plain, number), expected);
        assert.equal(tone.getToneFromPinyin(expected.normalize('NFD')), number);
    }
});
