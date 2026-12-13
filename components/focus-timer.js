const FocusTimer = {
    remainingMs: 25 * 60 * 1000,
    deadline: null,
    interval: null,
    isPlaying: false,

    init() {
        if (document.getElementById('floating-timer')) return;
        this.render();
        this.setupEventListeners();
        this.makeDraggable();
    },

    render() {
        const html = `
            <div id="floating-timer" class="floating-timer hidden" role="group" aria-label="Focus timer">
                <div class="timer-drag-handle" aria-hidden="true" title="Drag timer">≡</div>
                <div class="timer-display" role="timer">
                    <span id="timer-mins">25</span>:<span id="timer-secs">00</span>
                </div>
                <div class="timer-controls">
                    <button id="timer-play-pause" class="btn btn-primary btn-icon" aria-label="Play timer">▶</button>
                    <button id="timer-reset" class="btn btn-secondary btn-icon" aria-label="Reset timer">↻</button>
                    <button id="timer-close" class="btn btn-secondary btn-icon" aria-label="Close timer">✕</button>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', html);

        // Add toggle button to nav or dashboard (we'll do dashboard for now)
        const dashboardHero = document.querySelector('.neo-hero__actions');
        if (dashboardHero) {
            dashboardHero.insertAdjacentHTML('beforeend', `
                <button class="neo-ghost-button" type="button" id="toggle-focus-timer" aria-expanded="false" aria-controls="floating-timer">
                    ⏱️ Focus Timer
                </button>
            `);
        }
    },

    setupEventListeners() {
        const toggleBtn = document.getElementById('toggle-focus-timer');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                const timer = document.getElementById('floating-timer');
                if (timer) {
                    const isHidden = timer.classList.toggle('hidden');
                    toggleBtn.setAttribute('aria-expanded', !isHidden);
                    if (!isHidden) {
                        this.keepInView();
                        playBtn?.focus();
                    }
                }
            });
        }

        const playBtn = document.getElementById('timer-play-pause');
        if (playBtn) {
            playBtn.addEventListener('click', () => {
                if (this.isPlaying) this.pause();
                else this.start();
            });
        }

        const resetBtn = document.getElementById('timer-reset');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                this.reset();
            });
        }

        const closeBtn = document.getElementById('timer-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                const timer = document.getElementById('floating-timer');
                if (timer) {
                    timer.classList.add('hidden');
                    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
                }
                this.pause();
                toggleBtn?.focus();
            });
        }
    },

    start() {
        if (this.isPlaying) return;
        if (!this.remainingMs) this.reset();
        this.deadline = Date.now() + this.remainingMs;
        this.setPlaying(true);
        this.interval = setInterval(() => this.tick(), 250);
    },

    // Reconcile delayed browser callbacks against the original finish time.
    tick() {
        if (!this.isPlaying) return;
        const previous = Math.ceil(this.remainingMs / 1000);
        this.remainingMs = Math.max(0, this.deadline - Date.now());
        if (previous !== Math.ceil(this.remainingMs / 1000)) this.updateDisplay();
        if (this.remainingMs === 0) {
            this.setPlaying(false);
            Utils.playSound('correct');
            Utils.showToast('Focus session complete!', 'success');
        }
    },

    setPlaying(playing) {
        this.isPlaying = playing;
        if (!playing) {
            clearInterval(this.interval);
            this.interval = null;
            this.deadline = null;
        }
        const button = document.getElementById('timer-play-pause');
        if (button) {
            button.textContent = playing ? '⏸' : '▶';
            button.setAttribute('aria-label', playing ? 'Pause timer' : 'Play timer');
        }
    },

    pause() {
        this.tick();
        if (this.isPlaying) this.setPlaying(false);
    },

    reset() {
        this.setPlaying(false);
        this.remainingMs = 25 * 60 * 1000;
        this.updateDisplay();
    },

    updateDisplay() {
        const seconds = Math.ceil(this.remainingMs / 1000);
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        const minsEl = document.getElementById('timer-mins');
        const secsEl = document.getElementById('timer-secs');
        if (minsEl) minsEl.textContent = mins.toString().padStart(2, '0');
        if (secsEl) secsEl.textContent = secs.toString().padStart(2, '0');
    },

    keepInView(x, y) {
        const timer = document.getElementById('floating-timer');
        if (!timer || timer.classList.contains('hidden')) return;
        if (x === undefined && !timer.style.left) return;
        const rect = timer.getBoundingClientRect();
        const clamp = (value, limit) => Math.max(0, Math.min(value, limit));
        timer.style.left = clamp(x ?? rect.left, window.innerWidth - rect.width) + 'px';
        timer.style.top = clamp(y ?? rect.top, window.innerHeight - rect.height) + 'px';
        timer.style.bottom = timer.style.right = 'auto';
    },

    makeDraggable() {
        const timer = document.getElementById('floating-timer');
        const handle = timer?.querySelector('.timer-drag-handle');
        if (!handle) return;

        let offsetX, offsetY;
        handle.addEventListener('pointerdown', event => {
            if (!event.isPrimary || event.button !== 0) return;
            const rect = timer.getBoundingClientRect();
            offsetX = event.clientX - rect.left;
            offsetY = event.clientY - rect.top;
            handle.setPointerCapture(event.pointerId);
        });
        handle.addEventListener('pointermove', event => {
            if (!handle.hasPointerCapture(event.pointerId)) return;
            this.keepInView(event.clientX - offsetX, event.clientY - offsetY);
        });
        window.addEventListener('resize', () => this.keepInView());
    }
};

window.FocusTimer = FocusTimer;
