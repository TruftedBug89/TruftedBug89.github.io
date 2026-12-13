Object.assign(window.VocabularyLearner ??= {}, {
    // Current state
    currentDeck: null,
    currentCard: null,
    isFlipped: false,
    isEasyMode: false,
    hidePinyin: false,
    mode: 'front',
    _keydownHandler: null,
    _touchStartX: 0,
    _touchStartY: 0,
    _lastCardSnapshot: null,
    _lastCardTime: 0,
    sessionCards: [],
    sessionIndex: 0,
    sessionStats: { correct: 0, incorrect: 0, total: 0 },

    // HSK level selection
    hskLevels: {
        1: { name: 'HSK 1', description: 'Beginner - 150 words', data: 'HSK1' },
        2: { name: 'HSK 2', description: 'Elementary - 150 words', data: 'HSK2' },
        3: { name: 'HSK 3', description: 'Intermediate - 200 words', data: 'HSK3' },
        4: { name: 'HSK 4', description: 'Upper Intermediate - 200 words', data: 'HSK4Words' },
        5: { name: 'HSK 5', description: 'Advanced - 150 words', data: 'HSK5Words' }
    },

    // Initialize
    init() {
        this.hidePinyin = Utils.storage.get('vocabHidePinyin', false);
        this.showLevelSelector();
    },

    // Show level selector
    showLevelSelector() {
        // Remove keydown listener when leaving review screen
        if (this._keydownHandler) {
            document.removeEventListener('keydown', this._keydownHandler);
            this._keydownHandler = null;
        }

        const container = document.getElementById('vocabulary-learner');
        if (!container) return;

        const userData = (typeof StorageManager !== 'undefined') ? StorageManager.getUserData() : null;
        const selectedLevel = this.currentLevel;
        const mastered = userData && userData.progress && userData.progress.vocabulary
            ? (userData.progress.vocabulary.mastered || []).length : 0;

        container.innerHTML = `
            <div class="vocab-seal-banner">
                <img src="assets/vocab-mastery-card.jpg" alt="Vocabulary Mastery Jade Seal" class="vocab-seal-img">
                <div>
                    <h2 style="font-size:1.4rem; font-weight:800; color:#fff; margin:0 0 6px 0;">📚 Vocabulary Learner & SRS Engine</h2>
                    <p style="color:#a0a0c0; margin:0; font-size:0.9rem;">Master Chinese words with SM-2 spaced repetition · ${Utils.escapeHtml(mastered)} words mastered</p>
                </div>
            </div>

            <div class="level-selector">
                <h3>Select HSK Level</h3>
                <div class="level-cards">
                    ${Object.entries(this.hskLevels).map(([level, info]) => {
                        const lvl = parseInt(level);
                        return `
                        <div class="level-card ${lvl === selectedLevel ? 'selected' : ''}" data-level="${Utils.escapeAttr(level)}" role="button" tabindex="0">
                            <div class="level-number">${Utils.escapeHtml(level)}</div>
                            <div class="level-name">${Utils.escapeHtml(info.name)}</div>
                            <div class="level-desc">${Utils.escapeHtml(info.description)}</div>
                            <div class="level-count">${Utils.escapeHtml(this.getWordCount(lvl))} words</div>
                        </div>
                    `;}).join('')}
                </div>
            </div>

            <div class="easy-mode-toggle">
                <label class="easy-mode-label" for="easy-mode-checkbox">
                    <span class="easy-mode-icon">🛝</span>
                    <span class="easy-mode-text">Easy Mode</span>
                    <span class="easy-mode-desc">HSK 1 only · 5 cards per session</span>
                </label>
                <div class="toggle-switch">
                    <input type="checkbox" id="easy-mode-checkbox" ${this.isEasyMode ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                </div>
            </div>

            <div class="easy-mode-toggle" style="margin-top:8px;">
                <label class="easy-mode-label" for="hide-pinyin-checkbox">
                    <span class="easy-mode-icon">拼</span>
                    <span class="easy-mode-text">Hide Pinyin</span>
                    <span class="easy-mode-desc">Hide pinyin on flashcard fronts</span>
                </label>
                <div class="toggle-switch">
                    <input type="checkbox" id="hide-pinyin-checkbox" ${this.hidePinyin ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                </div>
            </div>

            <div class="vocab-actions">
                <button id="start-review-btn" class="btn btn-primary">▶ Start Review Session</button>
                <button id="browse-words-btn" class="btn btn-secondary">📖 Browse All Words</button>
            </div>

            <div class="srs-stats-panel" style="margin-top:24px;padding-top:20px;border-top:1px solid var(--bg-hover);" id="srs-stats-panel">
                <h3 style="margin-bottom:12px;">📊 SRS Progress</h3>
                <div id="srs-stats-content" style="color:var(--text-muted);">${this.getSRSStatsHTML(selectedLevel)}</div>
            </div>

            <div class="mode-selector" style="margin-top:24px;padding-top:20px;border-top:1px solid var(--bg-hover);">
                <h3 style="margin-bottom:12px;">🎯 Study Mode</h3>
                <div class="mode-options" style="display:flex;flex-wrap:wrap;gap:8px;">
                    <button class="mode-btn btn ${this.mode === 'front' ? 'btn-primary' : 'btn-secondary'}" data-mode="front" aria-pressed="${this.mode === 'front' ? 'true' : 'false'}">Front → Back</button>
                    <button class="mode-btn btn ${this.mode === 'back' ? 'btn-primary' : 'btn-secondary'}" data-mode="back" aria-pressed="${this.mode === 'back' ? 'true' : 'false'}">Back → Front</button>
                    <button class="mode-btn btn ${this.mode === 'audio' ? 'btn-primary' : 'btn-secondary'}" data-mode="audio" aria-pressed="${this.mode === 'audio' ? 'true' : 'false'}">Audio Only</button>
                    <button class="mode-btn btn ${this.mode === 'cloze' ? 'btn-primary' : 'btn-secondary'}" data-mode="cloze" aria-pressed="${this.mode === 'cloze' ? 'true' : 'false'}">Cloze</button>
                    <button class="mode-btn btn ${this.mode === 'typing' ? 'btn-primary' : 'btn-secondary'}" data-mode="typing" aria-pressed="${this.mode === 'typing' ? 'true' : 'false'}">Typing</button>
                </div>
            </div>

            <div class="topic-drills-section" style="margin-top:24px;padding-top:20px;border-top:1px solid var(--bg-hover);">
                <h3 style="margin-bottom:12px;">📂 Topic Vocabulary Drills</h3>
                <p style="color:var(--text-muted);margin-bottom:12px;">Study words organized by real-world topic</p>
                <div class="topic-chips" style="display:flex;flex-wrap:wrap;gap:8px;">
                    ${this.getTopicChipsHTML()}
                </div>
            </div>
        `;

        // Add event listeners
        document.querySelectorAll('.level-card').forEach(card => {
            card.addEventListener('click', () => {
                const level = parseInt(card.dataset.level);
                this.selectLevel(level);
            });
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); }
            });
        });

        const easyCheckbox = document.getElementById('easy-mode-checkbox');
        if (easyCheckbox) {
            easyCheckbox.addEventListener('change', () => {
                this.isEasyMode = easyCheckbox.checked;
            });
        }

        const hidePinyinCheckbox = document.getElementById('hide-pinyin-checkbox');
        if (hidePinyinCheckbox) {
            hidePinyinCheckbox.addEventListener('change', () => {
                this.hidePinyin = hidePinyinCheckbox.checked;
                Utils.storage.set('vocabHidePinyin', this.hidePinyin);
            });
        }

        const startBtn = document.getElementById('start-review-btn');
        if (startBtn) startBtn.addEventListener('click', () => this.startReviewSession());

        const browseBtn = document.getElementById('browse-words-btn');
        if (browseBtn) browseBtn.addEventListener('click', () => this.showWordBrowser());

        document.querySelectorAll('.topic-chip-btn').forEach(chip => {
            chip.addEventListener('click', () => {
                this.showTopicDrills(chip.dataset.topic);
            });
        });

        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                var newMode = btn.dataset.mode;
                this.mode = newMode;
                this.showLevelSelector();
            });
        });
    },

    // Get word count for HSK level (DataLoader JSONL preferred, legacy globals fallback)
    getWordCount(level) {
        if (typeof DataLoader !== 'undefined' && typeof DataLoader.getWordCount === 'function') {
            var dlCount = DataLoader.getWordCount('hsk' + level);
            if (dlCount > 0) return dlCount;
            if (level === 4) {
                dlCount = DataLoader.getWordCount('hsk4');
                if (dlCount) return dlCount;
            }
            if (level === 5) {
                dlCount = DataLoader.getWordCount('hsk5');
                if (dlCount) return dlCount;
            }
        }
        const dataMap = {
            1: typeof HSK1 !== 'undefined' ? HSK1.count : 0,
            2: typeof HSK2 !== 'undefined' ? HSK2.count : 0,
            3: typeof HSK3 !== 'undefined' ? HSK3.count : 0,
            4: typeof HSK4Words !== 'undefined' ? HSK4Words.count : 0,
            5: typeof HSK5Words !== 'undefined' ? HSK5Words.count : 0
        };
        return dataMap[level] || 0;
    },

    // Get SRS stats HTML for level selector
    getSRSStatsHTML(level) {
        if (!level) return '<p>Select a level to see stats.</p>';
        var deckName = 'hsk' + level;
        var cards;
        try {
            cards = (typeof SM2 !== 'undefined') ? SM2.loadCards(deckName) : [];
        } catch (e) {
            cards = [];
        }
        if (!cards || cards.length === 0) return '<p>No cards studied yet for this level.</p>';
        var stats = (typeof SM2 !== 'undefined') ? SM2.getDeckStats(deckName) : { total: 0, new: 0, learning: 0, mastered: 0, dueToday: 0, retentionRate: 0 };
        return '<div style="display:flex;flex-wrap:wrap;gap:8px;font-size:0.9em;">' +
            '<span class="stat-chip" style="padding:4px 10px;background:var(--bg-card);border-radius:6px;">Total: <strong>' + stats.total + '</strong></span>' +
            '<span class="stat-chip" style="padding:4px 10px;background:var(--bg-card);border-radius:6px;color:var(--color-info);">New: <strong>' + stats.new + '</strong></span>' +
            '<span class="stat-chip" style="padding:4px 10px;background:var(--bg-card);border-radius:6px;color:var(--color-warning);">Learning: <strong>' + stats.learning + '</strong></span>' +
            '<span class="stat-chip" style="padding:4px 10px;background:var(--bg-card);border-radius:6px;color:var(--color-success);">Mastered: <strong>' + stats.mastered + '</strong></span>' +
            '<span class="stat-chip" style="padding:4px 10px;background:var(--bg-card);border-radius:6px;color:var(--color-danger);">Due: <strong>' + stats.dueToday + '</strong></span>' +
            '<span class="stat-chip" style="padding:4px 10px;background:var(--bg-card);border-radius:6px;">Retention: <strong>' + stats.retentionRate + '%</strong></span>' +
            '</div>';
    },

    // Select HSK level
    selectLevel(level) {
        this.currentLevel = level;

        // Highlight selected level
        document.querySelectorAll('.level-card').forEach(card => {
            const isSelected = parseInt(card.dataset.level) === level;
            card.classList.toggle('selected', isSelected);
            if (isSelected && typeof InkAnimations !== 'undefined' && InkAnimations.attentionPulse) {
                InkAnimations.attentionPulse(card);
            }
        });

        // Dynamic lazy loading of selected HSK level
        if (typeof DataLoader !== 'undefined' && typeof DataLoader.loadLevel === 'function') {
            DataLoader.loadLevel('hsk' + level).then(() => {
                const card = document.querySelector(`.level-card[data-level="${level}"]`);
                if (card) {
                    const countEl = card.querySelector('.level-count');
                    if (countEl && typeof this.getWordCount === 'function') {
                        countEl.textContent = this.getWordCount(level) + ' words';
                    }
                }
            }).catch(function(e) {
                console.warn('Failed to load level on-demand:', e);
            });
        }
    },

    // Get words for current level (DataLoader JSONL preferred, legacy globals fallback)
    getWordsForLevel(level) {
        if (typeof DataLoader !== 'undefined' && typeof DataLoader.getWords === 'function') {
            var dlWords = DataLoader.getWords('hsk' + level);
            if (dlWords && dlWords.length > 0) return dlWords;
            if (level === 4) {
                dlWords = DataLoader.getWords('hsk4');
                if (dlWords && dlWords.length > 0) return dlWords;
            }
            if (level === 5) {
                dlWords = DataLoader.getWords('hsk5');
                if (dlWords && dlWords.length > 0) return dlWords;
            }
        }
        switch(level) {
            case 1: return typeof HSK1 !== 'undefined' ? HSK1.words : [];
            case 2: return typeof HSK2 !== 'undefined' ? HSK2.words : [];
            case 3: return typeof HSK3 !== 'undefined' ? HSK3.words : [];
            case 4: return typeof HSK4Words !== 'undefined' ? HSK4Words.words : [];
            case 5: return typeof HSK5Words !== 'undefined' ? HSK5Words.words : [];
            default: return [];
        }
    },

    // Start review session
    startReviewSession() {
        const level = this.isEasyMode ? 1 : (this.currentLevel || 1);
        const words = this.getWordsForLevel(level);

        if (words.length === 0) {
            Utils.showToast('No words available for this level', 'error');
            return;
        }

        const deckName = this.isEasyMode ? 'hsk1-easy' : ('hsk' + level);
        this.sessionDeckName = deckName;
        this.sessionLevel = level;
        let cards = (typeof SM2 !== 'undefined') ? SM2.loadCards(deckName) : [];

        if (cards.length === 0) {
            cards = words.map(word => (typeof SM2 !== 'undefined') ? SM2.createCard(
                word.id,
                { character: word.character, pinyin: word.pinyin },
                { meaning: word.meaning, examples: word.examples || [] }
            ) : { id: word.id, front: { character: word.character, pinyin: word.pinyin }, back: { meaning: word.meaning, examples: word.examples || [] } });
            SM2.saveCards(deckName, cards);
        }

        const sessionSize = this.isEasyMode ? { maxNew: 5, maxReview: 10 } : { maxNew: 10, maxReview: 20 };
        const session = SM2.generateSession(cards, sessionSize);
        this.sessionCards = session.cards;
        this.sessionIndex = 0;
        this.sessionStats = { correct: 0, incorrect: 0, total: 0 };
        this.lowQualityWords = [];

        if (this.sessionCards.length === 0) {
            Utils.showToast('All caught up! No cards are due for this level.', 'info');
            return;
        }

        this.showCurrentCard();
    },
});
