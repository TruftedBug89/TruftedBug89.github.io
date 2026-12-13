Object.assign(window.VocabularyLearner ??= {}, {
    // Show word browser
    showWordBrowser() {
        const level = this.currentLevel || 1;
        const words = this.getWordsForLevel(level);

        const container = document.getElementById('vocabulary-learner');
        container.innerHTML = `
            <div class="browser-header">
                <button class="back-btn" data-cm-action="back-levels-3">← Back</button>
                <h2>HSK ${Utils.escapeHtml(level)} Vocabulary</h2>
                <p>${Utils.escapeHtml(words.length)} words · tap any card to hear it</p>
            </div>

            <div class="browser-search">
                <input type="text" id="word-search" placeholder="Search characters, pinyin, or meaning..." maxlength="60" aria-label="Search vocabulary">
            </div>

            <div class="browser-grid" id="word-grid">
                ${words.map(word => `
                    <div class="word-card" data-id="${Utils.escapeAttr(word.id)}" data-character="${Utils.escapeAttr(word.character)}" role="button" tabindex="0">
                        ${word.hsk ? `<span class="word-card-hsk">HSK ${Utils.escapeHtml(word.hsk)}</span>` : ''}
                        <div class="word-card-character" lang="zh">${Utils.escapeHtml(word.character)}</div>
                        <div class="word-card-pinyin pinyin-element">${Utils.escapeHtml(word.pinyin)}</div>
                        <div class="word-card-meaning translation-element">${Utils.escapeHtml(word.meaning)}</div>
                        <div class="word-card-category">${Utils.escapeHtml(word.category || '')}</div>
                        ${word.frequency ? `<div class="word-card-freq">Top ${Utils.escapeHtml(word.frequency)}</div>` : ''}
                    </div>
                `).join('')}
            </div>
            <div id="vocab-stroke-canvas-mount" style="margin-top:24px;"></div>
        `;

        // Wire up search
        const searchEl = document.getElementById('word-search');
        if (searchEl) {
            // ⚡ Bolt optimization: Debounce search input to reduce DOM manipulations and reflows
            const debouncedSearch = Utils.debounce((query) => this.filterWords(query), 300);
            searchEl.addEventListener('input', (e) => debouncedSearch(e.target.value));
        }

        // Tap any card to hear it (CSP-safe addEventListener + keyboard)
        document.querySelectorAll('.word-card').forEach(card => {
            card.addEventListener('click', () => {
                const char = card.dataset.character;
                if (char && typeof AudioManager !== 'undefined') {
                    AudioManager.speak(char);
                }
                if (char && typeof StrokeCanvas !== 'undefined' && StrokeCanvas.setChar) {
                    StrokeCanvas.setChar(char);
                }
            });
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    const char = card.dataset.character;
                    if (char && typeof AudioManager !== 'undefined') AudioManager.speak(char);
                }
            });
        });

        // Entrance stagger animation
        const browserGrid = document.getElementById('word-grid');
        if (browserGrid && typeof InkAnimations !== 'undefined' && InkAnimations.entranceStagger) {
            InkAnimations.entranceStagger(browserGrid);
        }

        const strokeMount = document.getElementById('vocab-stroke-canvas-mount');
        if (strokeMount && typeof StrokeCanvas !== 'undefined') {
            const firstChar = words[0] ? words[0].character : '水';
            StrokeCanvas.mount(strokeMount, firstChar);
        }

        const backBtn = container.querySelector('[data-cm-action="back-levels-3"]');
        if (backBtn) backBtn.addEventListener('click', () => VocabularyLearner.showLevelSelector());
    },

    // Filter words
    filterWords(query) {
        const grid = document.getElementById('word-grid');
        if (!grid) return;

        const cards = grid.querySelectorAll('.word-card');
        const lowerQuery = query.toLowerCase();

        cards.forEach(card => {
            const character = card.querySelector('.word-card-character')?.textContent || '';
            const pinyin = card.querySelector('.word-card-pinyin')?.textContent || '';
            const meaning = card.querySelector('.word-card-meaning')?.textContent || '';

            const matches = character.includes(query) ||
                           pinyin.toLowerCase().includes(lowerQuery) ||
                           meaning.toLowerCase().includes(lowerQuery);

            card.style.display = matches ? 'block' : 'none';
        });
    },

    // Topic vocabulary chips HTML
    getTopicChipsHTML() {
        var topics = [
            { id: 'daily', name: 'Daily Life', icon: '\ud83c\udfe0', global: 'TopicDaily' },
            { id: 'food', name: 'Food & Drink', icon: '\ud83c\udf5c', global: 'TopicFood' },
            { id: 'travel', name: 'Travel', icon: '\u2708\ufe0f', global: 'TopicTravel' },
            { id: 'business', name: 'Business', icon: '\ud83d\udcbc', global: 'TopicBusiness' },
            { id: 'health', name: 'Health', icon: '\ud83c\udfe5', global: 'TopicHealth' },
            { id: 'technology', name: 'Technology', icon: '\ud83d\udcf1', global: 'TopicTechnology' },
            { id: 'nature', name: 'Nature', icon: '\ud83c\udf3f', global: 'TopicNature' },
            { id: 'emotions', name: 'Emotions', icon: '\ud83d\ude0a', global: 'TopicEmotions' },
            { id: 'entertainment', name: 'Entertainment', icon: '\ud83c\udfac', global: 'TopicEntertainment' },
            { id: 'education', name: 'Education', icon: '\ud83c\udf93', global: 'TopicEducation' },
            { id: 'sports', name: 'Sports', icon: '\u26bd', global: 'TopicSports' }
        ];

        return topics.map(function(t) {
            var count = 0;
            if (typeof window[t.global] !== 'undefined' && window[t.global].words) {
                count = window[t.global].words.length;
            }
            return '<button class="btn btn-secondary topic-chip-btn" data-topic="' + t.id + '" style="font-size:0.85em;">' +
                t.icon + ' ' + t.name + ' (' + count + ')</button>';
        }).join('');
    },

    // Show topic vocabulary drill (routed through SM2 SRS)
    showTopicDrills(topicId) {
        var container = document.getElementById('vocabulary-learner');
        if (!container) return;

        var topicMap = {
            'daily': { name: 'Daily Life', global: 'TopicDaily' },
            'food': { name: 'Food & Drink', global: 'TopicFood' },
            'travel': { name: 'Travel', global: 'TopicTravel' },
            'business': { name: 'Business', global: 'TopicBusiness' },
            'health': { name: 'Health', global: 'TopicHealth' },
            'technology': { name: 'Technology', global: 'TopicTechnology' },
            'nature': { name: 'Nature', global: 'TopicNature' },
            'emotions': { name: 'Emotions', global: 'TopicEmotions' },
            'entertainment': { name: 'Entertainment', global: 'TopicEntertainment' },
            'education': { name: 'Education', global: 'TopicEducation' },
            'sports': { name: 'Sports', global: 'TopicSports' }
        };

        var info = topicMap[topicId];
        if (!info) return;
        this._currentTopic = topicId;

        var words = [];
        if (typeof window[info.global] !== 'undefined' && window[info.global].words) {
            words = window[info.global].words;
        }

        if (!words.length) {
            container.innerHTML = '<div class="vocab-header"><h2>' + Utils.escapeHtml(info.name) + '</h2><p>No words available for this topic.</p>' +
                '<button class="btn" id="back-topic-btn">\u2190 Back</button></div>';
            document.getElementById('back-topic-btn').addEventListener('click', function() { VocabularyLearner.showLevelSelector(); });
            return;
        }

        // Initialize SM2 deck for topic
        var deckName = 'topic-' + topicId;
        this.sessionDeckName = deckName;
        this.sessionLevel = 1;
        var cards = SM2.loadCards(deckName);

        if (cards.length === 0) {
            cards = words.map(function(word) {
                return SM2.createCard(
                    word.id,
                    { character: word.character, pinyin: word.pinyin },
                    { meaning: word.meaning, examples: word.examples || [] }
                );
            });
            SM2.saveCards(deckName, cards);
        }

        var session = SM2.generateSession(cards, { maxNew: 10, maxReview: 20 });
        this.sessionCards = session.cards;
        this.sessionIndex = 0;
        this.sessionStats = { correct: 0, incorrect: 0, total: 0 };
        this.lowQualityWords = [];

        if (this.sessionCards.length === 0) {
            this.sessionCards = cards.slice(0, 10);
            this.sessionIndex = 0;
            this.sessionStats = { correct: 0, incorrect: 0, total: 0 };
            this.lowQualityWords = [];
        }

        this.showCurrentCard();
    },
});
