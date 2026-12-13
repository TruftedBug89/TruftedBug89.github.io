// ============================================
// Word of the Day - daily vocabulary spotlight
// ============================================
const WordOfTheDay = {
 init() {
 this._render();
 },

 _isValidWord(w) {
  return Boolean(
    w &&
    typeof w.character === 'string' && w.character.trim() &&
    typeof w.pinyin === 'string' && w.pinyin.trim() && w.pinyin.trim() !== '?' &&
    typeof w.meaning === 'string' && w.meaning.trim() &&
    w.meaning.trim() !== w.character.trim()
  );
 },

 _parseExample(example) {
  if (!example) return null;
  if (typeof example === 'string') {
   const parts = example.split(/\s+-\s+/);
   const cn = (parts[0] || '').trim();
   const en = parts.slice(1).join(' - ').trim();
   return (cn || en) ? { cn, en } : null;
  }
  const cn = typeof example.cn === 'string' ? example.cn.trim() : '';
  const en = typeof example.en === 'string' ? example.en.trim() : '';
  return (cn || en) ? { cn, en } : null;
 },

 _getDailyWord() {
  var allWords = [];
  var sources = [
  { data: window.VocabularyData, name: 'vocabulary' },
  { data: window.HSK1, name: 'hsk1' },
  { data: window.HSK2, name: 'hsk2' },
  { data: window.HSK3, name: 'hsk3' },
  { data: window.HSK1_2, name: 'hsk1-2' }
  ];

  var self = this;
  sources.forEach(function (src) {
  if (src.data && src.data.words && src.data.words.length) {
  allWords = allWords.concat(src.data.words.filter(function (w) { return self._isValidWord(w); }));
  }
  });

  if (allWords.length === 0) return null;

  // Deterministic daily word based on date
  var now = new Date();
  var seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  var index = seed % allWords.length;
  return allWords[index];
 },

 _render() {
  var container = document.getElementById('word-of-the-day');
  if (!container) return;

  var word = this._getDailyWord();
  if (!word) {
  container.textContent = '';
  return;
  }

  var escape = (typeof Utils !== 'undefined' && Utils.escapeHtml) ? Utils.escapeHtml : function (v) { return String(v || ''); };
  var cn = escape(word.character || '');
  var py = escape(word.pinyin || '');
  var en = escape(word.meaning || '');
  var hsk = word.hsk ? 'HSK ' + word.hsk : '';
  var ex = word.examples && word.examples[0] ? this._parseExample(word.examples[0]) : null;

  container.innerHTML =
  '<div class="wotd-card">' +
  '<div class="wotd-badge">\uD83D\uDCD6 Word of the Day' + (hsk ? ' \u2022 ' + escape(hsk) : '') + '</div>' +
  '<div class="wotd-character" lang="zh">' + cn + '</div>' +
  '<div class="wotd-pinyin">' + py + '</div>' +
  '<div class="wotd-meaning">' + en + '</div>' +
  (ex ?
  '<div class="wotd-example"><span lang="zh">' + escape(ex.cn) + '</span>' + (ex.en ? '<br><span style="color:var(--text-muted);font-size:12px;">' + escape(ex.en) + '</span>' : '') + '</div>'
  : '') +
  '<button class="wotd-speak-btn" type="button" aria-label="Pronounce ' + cn + '">\uD83D\uDD0A Listen</button>' +
  '</div>';

 var speakBtn = container.querySelector('.wotd-speak-btn');
 if (speakBtn) {
 speakBtn.addEventListener('click', function () {
 if (typeof AudioManager !== 'undefined' && AudioManager.speak) {
 AudioManager.speak(word.character);
 }
 if (typeof InkAnimations !== 'undefined' && InkAnimations.feedbackPulse) {
 InkAnimations.feedbackPulse(speakBtn, 'correct');
 }
 });
 }

 if (typeof InkAnimations !== 'undefined') {
 var card = container.querySelector('.wotd-card');
 if (card && InkAnimations.slideInPanel) {
 InkAnimations.slideInPanel(card, 'up');
 }
 var character = container.querySelector('.wotd-character');
 if (character && InkAnimations.textSplitReveal) {
 setTimeout(function() { InkAnimations.textSplitReveal(character); }, 100);
 }
 }
 }
};
