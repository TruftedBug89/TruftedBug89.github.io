Object.assign(window.VocabularyLearner ??= {}, {
    // Build cloze sentence (replace word with blank)
    buildClozeSentence(card) {
        var examples = card.back.examples || [];
        var sentence = '';
        if (examples.length > 0) {
            sentence = typeof examples[0] === 'string' ? examples[0] : (examples[0].cn || '');
        }
        if (!sentence) {
            var wordData = this.findWordData(card);
            if (wordData && wordData.examples && wordData.examples.length) {
                var ex = wordData.examples[0];
                sentence = typeof ex === 'string' ? ex : (ex.cn || '');
            }
        }
        if (!sentence) sentence = card.front.character;
        var char = card.front.character;
        var blanked = sentence.split(char).join('____');
        if (blanked === sentence) blanked = '____';
        return Utils.escapeHtml(blanked);
    },

    // Show current card
    showCurrentCard() {
        if (this.sessionIndex >= this.sessionCards.length) {
            this.showSessionComplete();
            return;
        }

        // Remove previous keydown listener if any
        if (this._keydownHandler) {
            document.removeEventListener('keydown', this._keydownHandler);
            this._keydownHandler = null;
        }

        const card = this.sessionCards[this.sessionIndex];
        this.currentCard = card;
        this.isFlipped = false;

        const container = document.getElementById('vocabulary-learner');
        const safeChar = Utils.escapeHtml(card.front.character);
        const safePy = Utils.escapeHtml(card.front.pinyin);
        const safeMeaning = Utils.escapeHtml(card.back.meaning);
        const safeExample = card.back.examples && card.back.examples[0] ? Utils.escapeHtml(card.back.examples[0]) : '';
        const idx = this.sessionIndex + 1;
        const total = this.sessionCards.length;
        const remaining = total - this.sessionIndex;
        const lvl = this.currentLevel || 1;
        var mode = this.mode || 'front';

        // HSK badge
        const wordData = this.findWordData(card);
        const hskBadge = wordData && wordData.hsk ? '<span class="hsk-card-badge">HSK ' + Utils.escapeHtml(wordData.hsk) + '</span>' : '';

        // Build front/back based on mode
        var frontPinyinHtml = this.hidePinyin ? '' : '<div class="flashcard-pinyin pinyin-element">' + safePy + '</div>';
        var backPinyinHtml = '<div class="flashcard-pinyin pinyin-element">' + safePy + '</div>';

        var frontContent = '';
        var backContent = '';

        if (mode === 'front') {
            frontContent = '\
                        <div class="flashcard-character-wrapper" style="display:flex;align-items:center;gap:8px;justify-content:center;">\
                            <div class="flashcard-character" lang="zh">' + safeChar + '</div>\
                            <button class="audio-btn" id="audio-play-btn" aria-label="Play audio" style="background:none;border:none;cursor:pointer;font-size:1.2em;padding:4px;" type="button">\ud83d\udd0a</button>\
                        </div>\
                        ' + frontPinyinHtml + '\
                        <div class="flashcard-hint">Click or press space to reveal answer</div>';
            backContent = '\
                        ' + (this.hidePinyin ? backPinyinHtml : '') + '\
                        <div class="flashcard-meaning">' + safeMeaning + '</div>\
                        ' + (card.back.examples && card.back.examples[0] ? '\
                            <div class="flashcard-example">\
                                <div class="example-text" lang="zh">' + safeExample + '</div>\
                            </div>\
                        ' : '') + '';
        } else if (mode === 'back') {
            frontContent = '\
                        <div class="flashcard-meaning" style="font-size:1.5em;">' + safeMeaning + '</div>\
                        <div class="flashcard-hint">Click or press space to reveal character</div>';
            backContent = '\
                        <div class="flashcard-character" lang="zh" style="font-size:2.5em;">' + safeChar + '</div>\
                        <div class="flashcard-pinyin pinyin-element">' + safePy + '</div>\
                        ' + (card.back.examples && card.back.examples[0] ? '\
                            <div class="flashcard-example">\
                                <div class="example-text" lang="zh">' + safeExample + '</div>\
                            </div>\
                        ' : '') + '';
        } else if (mode === 'audio') {
            frontContent = '\
                        <div class="flashcard-character-wrapper" style="display:flex;align-items:center;gap:8px;justify-content:center;">\
                            <div class="flashcard-character" lang="zh">' + safeChar + '</div>\
                            <button class="audio-btn" id="audio-play-btn" aria-label="Play audio" style="background:none;border:none;cursor:pointer;font-size:1.2em;padding:4px;" type="button">\ud83d\udd0a</button>\
                        </div>\
                        <div class="flashcard-hint">Listen and recall the meaning</div>';
            backContent = '\
                        <div class="flashcard-meaning">' + safeMeaning + '</div>\
                        <div class="flashcard-pinyin pinyin-element">' + safePy + '</div>\
                        ' + (card.back.examples && card.back.examples[0] ? '\
                            <div class="flashcard-example">\
                                <div class="example-text" lang="zh">' + safeExample + '</div>\
                            </div>\
                        ' : '') + '';
        } else if (mode === 'cloze') {
            var clozeText = this.buildClozeSentence(card);
            frontContent = '\
                        <div class="flashcard-cloze" style="font-size:1.5em;line-height:1.6;">' + clozeText + '</div>\
                        <div class="flashcard-hint">What word is missing?</div>';
            backContent = '\
                        <div class="flashcard-character" lang="zh" style="font-size:2.5em;">' + safeChar + '</div>\
                        <div class="flashcard-pinyin pinyin-element">' + safePy + '</div>\
                        <div class="flashcard-meaning">' + safeMeaning + '</div>\
                        ' + (card.back.examples && card.back.examples[0] ? '\
                            <div class="flashcard-example">\
                                <div class="example-text" lang="zh">' + safeExample + '</div>\
                            </div>\
                        ' : '') + '';
        } else if (mode === 'typing') {
            frontContent = '\
                        <div class="flashcard-meaning" style="font-size:1.2em;">' + safeMeaning + '</div>\
                        ' + frontPinyinHtml + '\
                        <div class="flashcard-hint">Type the character</div>\
                        <div style="margin-top:16px;">\
                            <input type="text" id="typing-input" aria-label="Type the Chinese character" style="font-size:1.5em;text-align:center;width:150px;padding:8px;border:2px solid var(--color-primary);border-radius:8px;" placeholder="Type here..." autofocus lang="zh">\
                        </div>';
            backContent = '\
                        <div class="flashcard-character" lang="zh" style="font-size:2.5em;">' + safeChar + '</div>\
                        ' + backPinyinHtml + '\
                        <div class="flashcard-meaning">' + safeMeaning + '</div>';
        }

        container.innerHTML = '\
            <div class="review-header">\
                <button class="back-btn" data-cm-action="back-levels">\u2190 Back</button>\
                <div class="review-progress">\
                    <span id="review-current">' + Utils.escapeHtml(idx) + '</span> / <span id="review-total">' + Utils.escapeHtml(total) + '</span>\
                </div>\
                <div class="review-stats">\
                    <span class="stat-correct">\u2713 ' + Utils.escapeHtml(this.sessionStats.correct) + '</span>\
                    <span class="stat-incorrect">\u2717 ' + Utils.escapeHtml(this.sessionStats.incorrect) + '</span>\
                </div>\
            </div>\
\
            <div class="flashcard-container">\
                ' + hskBadge + '\
                <div id="flashcard" class="flashcard" role="button" tabindex="0" aria-label="Flashcard - click or press space to flip">\
                    <div class="flashcard-front">' + frontContent + '\
                    </div>\
                    <div class="flashcard-back">' + backContent + '\
                    </div>\
                </div>\
            </div>\
\
            <div id="learning-details" class="learning-details-panel" style="display: none;"></div>\
\
            <div class="rating-buttons" id="rating-buttons" style="display: none;">\
                <p class="rating-label">How well did you know this?</p>\
                <div class="rating-grid">\
                    <button class="rating-btn rating-1" data-rate="1" title="Complete blackout">\
                        <span class="rating-number">1</span>\
                        <span class="rating-text">Forgot</span>\
                    </button>\
                    <button class="rating-btn rating-2" data-rate="2" title="Wrong, but remembered after seeing answer">\
                        <span class="rating-number">2</span>\
                        <span class="rating-text">Hard</span>\
                    </button>\
                    <button class="rating-btn rating-3" data-rate="3" title="Correct with difficulty">\
                        <span class="rating-number">3</span>\
                        <span class="rating-text">Okay</span>\
                    </button>\
                    <button class="rating-btn rating-4" data-rate="4" title="Correct after hesitation">\
                        <span class="rating-number">4</span>\
                        <span class="rating-text">Good</span>\
                    </button>\
                    <button class="rating-btn rating-5" data-rate="5" title="Perfect response">\
                        <span class="rating-number">5</span>\
                        <span class="rating-text">Easy</span>\
                    </button>\
                </div>\
            </div>\
\
            <div class="session-info">\
                <p>' + (this.isEasyMode ? '<span class="easy-badge">\ud83c\udf1f Easy Mode</span>' : '') + ' Deck: HSK ' + Utils.escapeHtml(lvl) + ' | Cards due: ' + Utils.escapeHtml(remaining) + '</p>\
            </div>\
        ';

        // Wire up handlers via addEventListener (CSP-safe, no inline onclick)
        const flashcard = document.getElementById('flashcard');
        if (flashcard) {
            flashcard.addEventListener('click', function() { VocabularyLearner.flipCard(); });
            flashcard.addEventListener('keydown', function(e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); VocabularyLearner.flipCard(); }
            });
            // Touch events for swipe
            flashcard.addEventListener('touchstart', function(e) {
                VocabularyLearner._touchStartX = e.touches[0].clientX;
                VocabularyLearner._touchStartY = e.touches[0].clientY;
            }, { passive: true });
            flashcard.addEventListener('touchend', function(e) {
                if (VocabularyLearner._touchStartX === 0) return;
                var deltaX = e.changedTouches[0].clientX - VocabularyLearner._touchStartX;
                var deltaY = e.changedTouches[0].clientY - VocabularyLearner._touchStartY;
                VocabularyLearner._touchStartX = 0;
                VocabularyLearner._touchStartY = 0;
                // Only treat as horizontal swipe if horizontal delta is larger than vertical
                if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 80) {
                    if (deltaX < -80) {
                        // Swipe left: Forgot (rate 1)
                        if (VocabularyLearner.isFlipped) VocabularyLearner.rateCard(1);
                    } else if (deltaX > 80) {
                        // Swipe right: Good (rate 4)
                        if (VocabularyLearner.isFlipped) VocabularyLearner.rateCard(4);
                    }
                }
            }, { passive: true });
        }

        // Wire audio button
        var audioBtn = document.getElementById('audio-play-btn');
        if (audioBtn) {
            audioBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                if (typeof AudioManager !== 'undefined') {
                    AudioManager.speak(VocabularyLearner.currentCard.front.character);
                }
            });
        }

        // Auto-play audio for audio mode
        if (mode === 'audio' && typeof AudioManager !== 'undefined') {
            setTimeout(function() {
                AudioManager.speak(VocabularyLearner.currentCard.front.character);
            }, 300);
        }

        // Wire typing input check for typing mode
        if (mode === 'typing') {
            var typingInput = document.getElementById('typing-input');
            if (typingInput) {
                typingInput.addEventListener('blur', function() { VocabularyLearner.checkTypingAnswer(); });
                typingInput.addEventListener('keydown', function(e) {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        VocabularyLearner.checkTypingAnswer();
                    }
                });
            }
            // No auto-flip for typing - just show rating after check
        }

        container.querySelectorAll('[data-rate]').forEach(function(btn) {
            var q = parseInt(btn.dataset.rate);
            btn.addEventListener('click', function() { VocabularyLearner.rateCard(q); });
        });
        var backBtn = container.querySelector('[data-cm-action="back-levels"]');
        if (backBtn) {
            backBtn.addEventListener('click', function() { VocabularyLearner.showLevelSelector(); });
        }

        // Add keyboard hotkeys
        var handler = function(e) {
            if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) return;
            // Keys 1-5: rate card (only when flipped)
            if (e.key >= '1' && e.key <= '5') {
                if (VocabularyLearner.isFlipped) {
                    e.preventDefault();
                    VocabularyLearner.rateCard(parseInt(e.key));
                }
                return;
            }
            // Space: toggle flip (only when not already in rating transition)
            if (e.key === ' ' || e.key === 'Spacebar') {
                var ratingBtns = document.getElementById('rating-buttons');
                if (!ratingBtns || ratingBtns.style.display !== 'block') {
                    e.preventDefault();
                    VocabularyLearner.flipCard();
                }
                return;
            }
            // 'u' or 'U': undo last rating
            if (e.key === 'u' || e.key === 'U') {
                if (VocabularyLearner._lastCardSnapshot) {
                    var elapsed = Date.now() - VocabularyLearner._lastCardTime;
                    if (elapsed < 3000) {
                        e.preventDefault();
                        VocabularyLearner.undoLastRating();
                    }
                }
                return;
            }
            // 'a' or 'A': play audio
            if (e.key === 'a' || e.key === 'A') {
                if (VocabularyLearner.currentCard && typeof AudioManager !== 'undefined') {
                    e.preventDefault();
                    AudioManager.speak(VocabularyLearner.currentCard.front.character);
                }
                return;
            }
        };
        document.addEventListener('keydown', handler);
        this._keydownHandler = handler;
    },
});
