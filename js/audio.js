// ============================================
// CHINESE MASTER - Audio Manager
// ============================================

const AudioManager = {
    // Speech synthesis instance
    synth: window.speechSynthesis,
    
    // Current utterance
    currentUtterance: null,
    
    // Audio state
    isPlaying: false,
    isPaused: false,
    
    // Chinese voice
    chineseVoice: null,
    
    // Initialize audio manager
    init() {
        if (!this.isSupported()) return;
        this.loadVoices();
        if ('onvoiceschanged' in this.synth) {
            this.synth.onvoiceschanged = () => this.loadVoices();
        }
    },

    loadVoices() {
        const voices = this.getVoices();
        const language = voice => voice.lang.toLowerCase().replace(/_/g, '-');
        this.chineseVoice = voices.find(v => /^(zh|cmn)(-hans)?-cn$/.test(language(v)))
            || voices.find(v => /^(cmn|zh-hans|zh-sg|zh-tw)(-|$)/.test(language(v)))
            || voices.find(v => language(v) === 'zh')
            || null;
    },

    // Awaiting callers can distinguish cancellation from natural completion.
    speak(text, options = {}) {
        this.stop();
        const playback = new Promise((resolve, reject) => {
            if (!this.isSupported()) {
                const error = new Error('Speech synthesis unavailable');
                reject(error);
                options.onError?.(error);
                return;
            }

            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = options.lang || 'zh-CN';
            if (utterance.lang === 'zh-CN' && this.chineseVoice) {
                utterance.voice = this.chineseVoice;
            }
            utterance.rate = options.rate || this.getSpeed();
            utterance.pitch = options.pitch ?? 1;
            utterance.volume = options.volume ?? 1;

            utterance.onstart = () => {
                if (this.currentUtterance !== utterance) return;
                this.isPlaying = true;
                this.isPaused = false;
                options.onStart?.();
            };
            utterance.onend = () => {
                if (this.currentUtterance !== utterance) return;
                this.clearPlayback();
                resolve();
                options.onEnd?.();
            };
            utterance.onerror = event => {
                if (this.currentUtterance !== utterance) return;
                this.clearPlayback();
                reject(event);
                options.onError?.(event);
            };

            this.currentUtterance = utterance;
            this.rejectPlayback = reject;
            try {
                this.synth.speak(utterance);
            } catch (error) {
                utterance.onerror(error);
            }
        });
        // Most listen buttons start playback without awaiting the result.
        playback.catch(() => {});
        return playback;
    },

    clearPlayback() {
        this.isPlaying = false;
        this.isPaused = false;
        this.currentUtterance = null;
        this.rejectPlayback = null;
    },

    stop() {
        this.sequenceId++;
        const reject = this.rejectPlayback;
        const wasPaused = this.isPaused;
        this.clearPlayback();
        if (reject) {
            const error = new Error('Playback stopped');
            error.name = 'AbortError';
            reject(error);
        }
        if (reject || this.synth?.speaking) this.synth.cancel();
        if (wasPaused) this.synth.resume();
    },

    sequenceId: 0,

    // Pause speech
    pause() {
        if (this.synth?.speaking && !this.isPaused) {
            this.synth.pause();
            this.isPaused = true;
        }
    },
    
    // Resume speech
    resume() {
        if (this.isPaused) {
            this.synth.resume();
            this.isPaused = false;
        }
    },
    
    // A newer request also interrupts the silence between repetitions.
    async playSequence(items, gap) {
        for (let i = 0; i < items.length; i++) {
            const { text, rate } = items[i];
            const playback = this.speak(text, { rate });
            const id = this.sequenceId;
            try {
                await playback;
            } catch (error) {
                if (error.name === 'AbortError') return;
                throw error;
            }
            if (i + 1 === items.length || id !== this.sequenceId) return;
            await this.delay(gap);
            if (id !== this.sequenceId) return;
        }
    },

    speakSlow(text, charDelay = 500) {
        const chars = [...text].filter(char => /[\u4e00-\u9fff]/.test(char));
        return this.playSequence(chars.map(text => ({ text, rate: 0.5 })), charDelay);
    },

    speakWithRepetition(text, repetitions = 2, delayBetween = 1000) {
        return this.playSequence(Array.from({ length: repetitions }, () => ({ text })), delayBetween);
    },

    speakAtSpeeds(text, speeds = [0.5, 0.8, 1.0]) {
        return this.playSequence(speeds.map(rate => ({ text, rate })), 500);
    },

    // Delay helper
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    },
    
    // Get available voices
    getVoices() {
        return this.synth?.getVoices() || [];
    },
    
    // Set audio speed
    setSpeed(speed) {
        StorageManager.updateUserData('settings.audioSpeed', speed);
    },
    
    // Get current speed
    getSpeed() {
        var userData = typeof StorageManager !== 'undefined' && StorageManager.getUserData();
        return (userData && userData.settings && userData.settings.audioSpeed) || 0.8;
    },
    
    // Check if speech synthesis is supported
    isSupported() {
        return typeof this.synth?.speak === 'function' && typeof SpeechSynthesisUtterance === 'function';
    },
    
    // Speak English text
    speakEnglish(text, options = {}) {
        return this.speak(text, {
            ...options,
            lang: 'en-US',
            rate: options.rate || 1.0
        });
    },
    
    // Speak pinyin (as English approximation)
    speakPinyin(pinyin, options = {}) {
        // Convert pinyin to approximate English pronunciation
        const approximations = {
            'ā': 'a', 'á': 'a', 'ǎ': 'a', 'à': 'a',
            'ē': 'e', 'é': 'e', 'ě': 'e', 'è': 'e',
            'ī': 'i', 'í': 'i', 'ǐ': 'i', 'ì': 'i',
            'ō': 'o', 'ó': 'o', 'ǒ': 'o', 'ò': 'o',
            'ū': 'u', 'ú': 'u', 'ǔ': 'u', 'ù': 'u',
            'ǖ': 'v', 'ǘ': 'v', 'ǚ': 'v', 'ǜ': 'v'
        };
        
        let approx = pinyin;
        Object.entries(approximations).forEach(([toned, plain]) => {
            approx = approx.replace(new RegExp(toned, 'g'), plain);
        });
        
        return this.speak(approx, {
            ...options,
            lang: 'en-US',
            rate: options.rate || 0.7
        });
    },
    
    // Create audio visualization
    createVisualization(container) {
        const bars = [];
        for (let i = 0; i < 7; i++) {
            const bar = document.createElement('div');
            bar.className = 'wave-bar';
            container.appendChild(bar);
            bars.push(bar);
        }
        
        return {
            start() {
                container.classList.remove('paused');
            },
            stop() {
                container.classList.add('paused');
            }
        };
    }
};

// Export for use in other modules
window.AudioManager = AudioManager;
