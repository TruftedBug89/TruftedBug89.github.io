Object.assign(window.VocabularyLearner ??= {}, {
    // Check typing answer
    checkTypingAnswer() {
        var input = document.getElementById('typing-input');
        if (!input) return;
        var answer = input.value.trim();
        var card = this.currentCard;
        if (!card) return;
        var correctChar = card.front.character;
        if (answer === correctChar) {
            // Correct - show rating buttons
            this.isFlipped = true;
            var flashcard = document.getElementById('flashcard');
            if (flashcard) {
                if (typeof InkAnimations !== 'undefined' && InkAnimations.flashcardFlip) {
                    InkAnimations.flashcardFlip(flashcard, false);
                } else {
                    flashcard.classList.add('flipped');
                }
            }
            var ratingButtons = document.getElementById('rating-buttons');
            if (ratingButtons) ratingButtons.style.display = 'block';
            input.style.borderColor = 'var(--color-success)';
            input.disabled = true;
        } else {
            // Wrong - show feedback
            input.style.borderColor = 'var(--color-danger)';
            setTimeout(function() {
                input.style.borderColor = 'var(--color-primary)';
            }, 1000);
        }
    },

    // Undo last rating by restoring snapshot
    undoLastRating() {
        if (!this._lastCardSnapshot) return;
        var deckName = this.sessionDeckName || ('hsk' + (this.currentLevel || 1));
        var snapshot = JSON.parse(JSON.stringify(this._lastCardSnapshot));
        SM2.updateCard(deckName, snapshot);
        this.sessionCards[this.sessionIndex] = snapshot;
        this.currentCard = snapshot;
        this._lastCardSnapshot = null;
        this._lastCardTime = 0;
        this.isFlipped = false;
        var flashcard = document.getElementById('flashcard');
        if (flashcard) {
            flashcard.classList.remove('flipped');
        }
        var ratingButtons = document.getElementById('rating-buttons');
        if (ratingButtons) ratingButtons.style.display = 'none';
        Utils.showToast('Rating undone', 'info');
    },

    // Flip card
    flipCard() {
        const flashcard = document.getElementById('flashcard');
        if (!flashcard) return;

        this.isFlipped = !this.isFlipped;

        if (typeof InkAnimations !== 'undefined' && InkAnimations.flashcardFlip) {
            InkAnimations.flashcardFlip(flashcard, !this.isFlipped);
        } else {
            flashcard.classList.toggle('flipped', this.isFlipped);
        }

        // Show rating buttons when flipped
        const ratingButtons = document.getElementById('rating-buttons');
        if (ratingButtons) {
            ratingButtons.style.display = this.isFlipped ? 'block' : 'none';
        }

        // Hide hint
        const hint = flashcard.querySelector('.flashcard-hint');
        if (hint) {
            hint.style.display = 'none';
        }

        // Disable typing input if flipped
        var typingInput = document.getElementById('typing-input');
        if (typingInput && this.isFlipped) {
            typingInput.disabled = true;
        } else if (typingInput && !this.isFlipped) {
            typingInput.disabled = false;
            typingInput.focus();
        }

        // Focus first rating button for keyboard access
        const firstRatingBtn = document.querySelector('.rating-btn');
        if (firstRatingBtn) {
            firstRatingBtn.focus();
        }

        // Show/hide learning details panel
        const detailsPanel = document.getElementById('learning-details');
        if (detailsPanel) {
            detailsPanel.style.display = this.isFlipped ? 'block' : 'none';
        }

        // Populate learning details when card is flipped
        if (this.isFlipped && this.currentCard) {
            this.showLearningDetails();
        }
    },

    // Show learning details after flip
    showLearningDetails() {
        const detailsContainer = document.getElementById('learning-details');
        if (!detailsContainer) return;

        const card = this.currentCard;
        const wordData = this.findWordData(card);

        let detailsHtml = '';

        // HSK level badge
        if (wordData && wordData.hsk) {
            detailsHtml += `<div class="detail-badge hsk-badge">HSK ${Utils.escapeHtml(wordData.hsk)}</div>`;
        }

        // Example sentences - check HSK1Examples first, then card data
        var examples = [];
        if (wordData && typeof HSK1Examples !== 'undefined') {
            var hskEx = HSK1Examples.examples;
            if (hskEx && hskEx[card.front.character]) {
                examples = hskEx[card.front.character].map(function(ex) {
                    return { cn: ex.cn, en: ex.en };
                });
            }
        }
        if (examples.length === 0) {
            if (wordData && wordData.examples && wordData.examples.length) {
                examples = wordData.examples;
            } else if (card.back.examples && card.back.examples.length) {
                examples = card.back.examples;
            }
        }
        if (examples && examples.length) {
            detailsHtml += `<div class="detail-section">
                <div class="detail-label">Example Sentences</div>
                <div class="detail-examples">${examples.slice(0, 3).map(ex => {
                    if (typeof ex === 'object' && ex.cn) {
                        return `<div class="example-row"><span class="example-cn" lang="zh">${Utils.escapeHtml(ex.cn)}</span><span class="example-en">${Utils.escapeHtml(ex.en)}</span></div>`;
                    }
                    return `<div class="example-row"><span class="example-cn">${Utils.escapeHtml(typeof ex === 'string' ? ex : '')}</span></div>`;
                }).join('')}</div>
            </div>`;
        }

        // Related words
        if (wordData && wordData.related && wordData.related.length) {
            detailsHtml += `<div class="detail-section">
                <div class="detail-label">Related Words</div>
                <div class="detail-related">${wordData.related.map(w => `<span class="related-chip" lang="zh">${Utils.escapeHtml(w)}</span>`).join('')}</div>
            </div>`;
        }

        detailsContainer.innerHTML = detailsHtml;

        if (detailsHtml && typeof InkAnimations !== 'undefined' && InkAnimations.slideInPanel) {
            InkAnimations.slideInPanel(detailsContainer, 'up');
        }
    },

    // Find word data from HSK sources and vocabulary data
    findWordData(card) {
        const character = card.front.character;
        const level = this.sessionLevel || this.currentLevel || 1;

        // Search in HSK word lists
        const words = this.getWordsForLevel(level);
        let match = words.find(w => w.character === character);

        // Search in extended vocabulary data
        if (!match) {
            if (typeof DataLoader !== 'undefined' && typeof DataLoader.getWords === 'function') {
                var vocabWords = DataLoader.getWords('vocabulary');
                if (vocabWords.length) {
                    match = vocabWords.find(function(w) { return w.character === character; });
                }
            }
            if (!match && typeof VocabularyData !== 'undefined') {
                match = VocabularyData.words.find(w => w.character === character);
            }
        }

        // Search in HSK1_2 data
        if (!match && typeof HSK1_2 !== 'undefined') {
            match = HSK1_2.words.find(w => w.character === character);
        }

        return match;
    },

    // Rate card
    rateCard(quality) {
        if (this._isProcessing) return;
        this._isProcessing = true;

        const card = this.currentCard;
        const deckName = this.sessionDeckName || ('hsk' + (this.currentLevel || 1));

        // Save snapshot for undo
        this._lastCardSnapshot = JSON.parse(JSON.stringify(card));
        this._lastCardTime = Date.now();

        // Animate the clicked rating button
        const clickedBtn = document.querySelector(`[data-rate="${quality}"]`);
        if (clickedBtn && typeof InkAnimations !== 'undefined' && InkAnimations.counterBounce) {
            InkAnimations.counterBounce(clickedBtn);
        }

        // Update card with SM-2
        const updatedCard = SM2.processReview(card, quality);
        SM2.updateCard(deckName, updatedCard);

        // Update session stats
        this.sessionStats.total++;
        if (quality >= 3) {
            this.sessionStats.correct++;
        } else {
            this.sessionStats.incorrect++;
        }

        // Track low-quality words for review suggestions
        if (!this.lowQualityWords) this.lowQualityWords = [];
        if (quality <= 2) {
            this.lowQualityWords.push({ character: card.front.character, pinyin: card.front.pinyin, meaning: card.back.meaning, quality: quality });
        }

        // Wire XP into ProgressTracker
        if (typeof ProgressTracker !== 'undefined') {
            var xpStatus = quality >= 3 ? 'reviewing' : 'learned';
            if (updatedCard.interval >= 21) xpStatus = 'mastered';
            ProgressTracker.trackVocabulary(card.id, xpStatus);
        }

        // Show feedback
        this.showFeedback(quality >= 3);

        // Move to next card after delay
        setTimeout(() => {
            this._isProcessing = false;
            this.sessionIndex++;
            this.showCurrentCard();
        }, 800);
    },

    // Show feedback
    showFeedback(isCorrect) {
        const flashcard = document.getElementById('flashcard');
        if (!flashcard) return;

        const feedback = document.createElement('div');
        feedback.className = 'feedback-overlay ' + (isCorrect ? 'correct' : 'incorrect');
        feedback.textContent = isCorrect ? '\u2713 Correct!' : '\u2717 Try again later';

        flashcard.appendChild(feedback);

        if (typeof InkAnimations !== 'undefined' && InkAnimations.slideInPanel) {
            InkAnimations.slideInPanel(feedback, 'up');
        }

        setTimeout(() => {
            feedback.remove();
        }, 700);
    },

    // Show session complete
    showSessionComplete() {
        // Remove keydown listener when session ends
        if (this._keydownHandler) {
            document.removeEventListener('keydown', this._keydownHandler);
            this._keydownHandler = null;
        }

        const container = document.getElementById('vocabulary-learner');
        const total = this.sessionStats.total;
        const correct = this.sessionStats.correct;
        const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;
        const lowQualityWords = this.lowQualityWords || [];

        container.innerHTML = `
            <div class="session-complete">
                <h2>🎉 Session Complete!</h2>

                <div class="session-results">
                    <div class="result-circle">
                        <span class="result-number" id="result-percentage">${Utils.escapeHtml(percentage)}%</span>
                    </div>
                    <div class="result-details">
                        <p><strong>Total cards:</strong> ${Utils.escapeHtml(total)}</p>
                        <p><strong>Correct:</strong> ${Utils.escapeHtml(correct)}</p>
                        <p><strong>Incorrect:</strong> ${Utils.escapeHtml(total - correct)}</p>
                    </div>
                </div>

                <div class="session-progress-bar" id="session-progress-bar">
                    <div class="session-progress-fill" id="session-progress-fill" style="width: 0%;"></div>
                </div>

                <div class="session-message">
                    ${percentage >= 80 ? '🌟 Great job! Keep up the good work!' :
                      percentage >= 60 ? '👍 Good effort! Review more to improve.' :
                      '💪 Keep practicing! You\'ll get better.'}
                </div>

                ${lowQualityWords.length > 0 ? `
                <div class="review-suggestions">
                    <h3>📋 Words to Review</h3>
                    <p class="review-suggestion-hint">These need more practice:</p>
                    <div class="review-word-list">
                        ${lowQualityWords.map(w => `
                            <div class="review-word-card">
                                <span class="review-word-char" lang="zh">${Utils.escapeHtml(w.character)}</span>
                                <span class="review-word-py">${Utils.escapeHtml(w.pinyin)}</span>
                                <span class="review-word-en">${Utils.escapeHtml(w.meaning)}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
                ` : ''}

                <div class="session-actions">
                    <button type="button" class="btn btn-primary" data-cm-action="review-again">
                        Review Again
                    </button>
                    <button type="button" class="btn btn-secondary" data-cm-action="back-levels-2">
                        Back to Levels
                    </button>
                </div>
            </div>
        `;

        // GSAP animations
        const percentageEl = document.getElementById('result-percentage');
        if (percentageEl && typeof InkAnimations !== 'undefined' && InkAnimations.scorePopup) {
            InkAnimations.scorePopup(percentageEl, percentage);
        }

        const progressFill = document.getElementById('session-progress-fill');
        if (progressFill && typeof InkAnimations !== 'undefined' && InkAnimations.progressBarFill) {
            InkAnimations.progressBarFill(progressFill, 0, percentage);
        }

        const reviewAgainBtn = container.querySelector('[data-cm-action="review-again"]');
        const backBtn = container.querySelector('[data-cm-action="back-levels-2"]');
        if (reviewAgainBtn) reviewAgainBtn.addEventListener('click', () => VocabularyLearner.startReviewSession());
        if (backBtn) backBtn.addEventListener('click', () => VocabularyLearner.showLevelSelector());
    },
});
