Object.assign(App, {
 logError(errStr) {
 const timestamp = new Date().toISOString();
 const entry = `[${timestamp}] ${errStr}`;
 this._errorBuffer.push(entry);
 if (this._errorBuffer.length > this._maxErrors) {
 this._errorBuffer.shift();
 }
 if (this.DEBUG) {
 console.error('[App Error]', entry);
 }
 },

 getErrors() {
 return [...this._errorBuffer];
 },

 // Initialize the app
 init() {
 var _initStart = Date.now();

 // Set dynamic footer year
 var footerYear = document.getElementById('footer-year');
 if (footerYear) footerYear.textContent = new Date().getFullYear();

 // Each init step wrapped in its own try/catch - one failure doesn't block later steps

 try {
 if (typeof ErrorLogger !== 'undefined' && typeof ErrorLogger.install === 'function') {
 ErrorLogger.install();
 }
 } catch (e) { console.warn('ErrorLogger init failed:', e); }

 try {
 if (typeof AnalyticsEngine !== 'undefined' && typeof AnalyticsEngine.init === 'function') {
 AnalyticsEngine.init();
 }
 } catch (e) { console.warn('AnalyticsEngine init failed:', e); }

 try {
 if (typeof NetworkStatus !== 'undefined' && typeof NetworkStatus.init === 'function') {
 NetworkStatus.init();
 }
 } catch (e) { console.warn('NetworkStatus init failed:', e); }

 // Modal chrome close handlers - attach once, not per-open
 try { this._setupModalChrome(); } catch (e) { console.warn('_setupModalChrome failed:', e); }

 // Initialize storage (which in turn initializes SessionManager)
 // ponytail: guard against localStorage failure so buttons still work
 try { StorageManager.init(); } catch (e) { console.warn('Storage init failed:', e); }

 // Initialize audio (non-critical - failure must not cascade)
 try { AudioManager.init(); } catch (e) { console.warn('Audio init failed:', e); }

 // SM-2, PinyinToggle, DailyStreak, TonePractice, AdvancedLearning, LevelTracker, VocabularyLearner
 if (typeof SM2 !== 'undefined') { /* SM-2 is stateless */ }
 if (typeof TonePractice !== 'undefined') { /* loaded */ }

 try {
 if (typeof PinyinToggle !== 'undefined') PinyinToggle.init();
 } catch (e) { console.warn('PinyinToggle init failed:', e); }

 try {
 if (typeof DailyStreak !== 'undefined') DailyStreak.init();
 } catch (e) { console.warn('DailyStreak init failed:', e); }

 try {
 if (typeof AdvancedLearning !== 'undefined') AdvancedLearning.init();
 } catch (e) { console.warn('AdvancedLearning init failed:', e); }

 try {
 if (typeof FocusTimer !== 'undefined') FocusTimer.init();
 } catch (e) { console.warn('FocusTimer init failed:', e); }

 try {
 if (typeof LevelTracker !== 'undefined') LevelTracker.init();
 } catch (e) { console.warn('LevelTracker init failed:', e); }



 try {
 if (typeof AITutor !== 'undefined') AITutor.init();
 } catch (e) { console.warn('AITutor init failed:', e); }

 try {
 if (typeof WordOfTheDay !== 'undefined') WordOfTheDay.init();
 } catch (e) { console.warn('WordOfTheDay init failed:', e); }

 try {
 if (typeof CharacterTooltip !== 'undefined') CharacterTooltip.init();
 } catch (e) { console.warn('CharacterTooltip init failed:', e); }

 try {
 if (typeof Missions !== 'undefined') Missions.init();
 } catch (e) { console.warn('Missions init failed:', e); }

 try {
 if (typeof RecurringRewards !== 'undefined') {
 RecurringRewards.init();
 var loginResult = RecurringRewards.checkLogin();
 if (loginResult) {
 setTimeout(function() {
 if (App.currentModule === 'dashboard' && !document.querySelector('.cm-consent, #modal:not(.hidden)')) {
 RecurringRewards.showLoginRewardPopup(loginResult);
 }
 }, 2000);
 }
 }
 } catch (e) { console.warn('RecurringRewards init failed:', e); }

 // Background-load JSONL vocabulary (overwrites legacy globals when ready)
 try {
 if (typeof DataLoader !== 'undefined' && typeof DataLoader.populateGlobals === 'function') {
 DataLoader.populateGlobals();
 }
 } catch (e) { console.warn('DataLoader init failed:', e); }

 try { if (this.DEBUG) this.logDataStats(); } catch (e) { console.warn('logDataStats failed:', e); }

 // Global error capture (production-grade)
 try { this._installGlobalErrorHandlers(); } catch (e) { console.warn('_installGlobalErrorHandlers failed:', e); }

 // Populate desktop nav before binding listeners
 try { this.populateDesktopNav(); } catch (e) { console.warn('populateDesktopNav failed:', e); }

 // Set up event listeners
 try { this.setupEventListeners(); } catch (e) { console.warn('setupEventListeners failed:', e); }

 // Init mobile shell (≤844px) - noop on desktop
 try {
 if (typeof MobileShell !== 'undefined' && typeof MobileShell.init === 'function') {
 MobileShell.init();
 }
 } catch (e) { console.warn('MobileShell init failed:', e); }

 // Load user preferences
 try { this.loadPreferences(); } catch (e) { console.warn('loadPreferences failed:', e); }

 try {
 window.dispatchEvent(new CustomEvent('app-ready'));
 } catch (e) { console.warn('app-ready event failed:', e); }

 this.isInitialized = true;

 // Always hide loading screen
 this.hideLoadingScreen();

 // Hard deadline: loading screen MUST be gone within 3s from init start
 var _initRemaining = Math.max(0, 3000 - (Date.now() - _initStart));
 this._initDeadlineTimer = setTimeout(function() {
 var ls = document.getElementById('loading-screen');
 if (ls && ls.style.display !== 'none') {
 ls.classList.add('fade-out');
 ls.style.display = 'none';
 }
 // Force-reveal GSAP elements if animations never ran
 var revealEls = document.querySelectorAll('.gsap-reveal, .gsap-reveal-left, .gsap-reveal-right, .gsap-reveal-scale, .gsap-reveal-fade');
 for (var ri = 0; ri < revealEls.length; ri++) {
 revealEls[ri].classList.add('gsap-reveal-visible');
 }
 var staggerEls = document.querySelectorAll('.stagger-children > *, .ink-stagger > *');
 for (var si = 0; si < staggerEls.length; si++) {
 staggerEls[si].style.opacity = '1';
 staggerEls[si].style.transform = 'none';
 staggerEls[si].style.filter = 'none';
 }
 // Force onHidden if never called
 if (typeof Dashboard !== 'undefined' && !Dashboard._initialized) {
 try { Dashboard.init(); Dashboard._initialized = true; } catch (e) {}
 }
 var mn = document.getElementById('main-nav');
 if (mn && window.innerWidth > 844) { mn.classList.remove('hidden'); mn.classList.add('fade-in'); }

 }, _initRemaining);

 // Fail-safe: force-initialize any modules that haven't started yet
 this._startFailSafe();
 },

 // Surface uncaught errors to the user instead of failing silently
 _installGlobalErrorHandlers() {
 window.addEventListener('error', (e) => {
 const errStr = (e.error && e.error.stack) ? e.error.stack : (e.error || e.message || 'Unknown error');
 this.logError(`Uncaught error: ${errStr}`);
 if (this.DEBUG) console.error('Uncaught error:', e.error || e.message);
 if (typeof Utils !== 'undefined' && Utils.showToast) {
 try { Utils.showToast('Something went wrong - your progress is safe.', 'warning'); } catch (_) {}
 }
 });
 window.addEventListener('unhandledrejection', (e) => {
 // Speech synthesis rejections are common and non-fatal - swallow quietly
 const reason = e && e.reason;
 const msg = (reason && (reason.message || String(reason))) || '';
 if (/speech|synthesis|audio|abort/i.test(msg)) return;

 const errStr = (reason && reason.stack) ? reason.stack : msg;
 this.logError(`Unhandled rejection: ${errStr}`);
 if (this.DEBUG) console.error('Unhandled rejection:', reason);
 });
 },

 // Get total vocabulary count
 getTotalVocab() {
 let total = 0;
 if (typeof HSK1Massive !== 'undefined') total += HSK1Massive.count;
 if (typeof HSK2Massive !== 'undefined') total += HSK2Massive.count;
 if (typeof HSK3Massive !== 'undefined') total += HSK3Massive.count;
 if (typeof HSK4Massive !== 'undefined') total += HSK4Massive.count;
 if (typeof VocabularyMega !== 'undefined') total += VocabularyMega.count;
 if (typeof VocabularyData !== 'undefined') total += VocabularyData.count;
 return total;
 },

 // Log data statistics
 logDataStats() {
 const stats = {
 'HSK 1': typeof HSK1 !== 'undefined' ? HSK1.count : 0,
 'HSK 2': typeof HSK2 !== 'undefined' ? HSK2.count : 0,
 'HSK 3': typeof HSK3 !== 'undefined' ? HSK3.count : 0,
 'HSK 4-5': typeof HSK4_5 !== 'undefined' ? HSK4_5.count : 0,
 'Vocabulary': typeof VocabularyData !== 'undefined' ? VocabularyData.count : 0,
 'Listening': typeof ListeningData !== 'undefined' ? ListeningData.totalCount : 0,
 'Reading': typeof ReadingData !== 'undefined' ? ReadingData.totalCount : 0,
 'Grammar': typeof GrammarData !== 'undefined' ? GrammarData.totalCount : 0,
 'Dialogues': typeof DialoguesData !== 'undefined' ? DialoguesData.totalCount : 0,
 'Cultural': typeof CulturalData !== 'undefined' ? CulturalData.totalCount : 0,
 'Phrases': typeof RealWorldPhrases !== 'undefined' ? RealWorldPhrases.totalCount : 0,
 'HSK Reading': typeof HSKReadingMassive !== 'undefined' ? HSKReadingMassive.totalCount : 0
 };
 },

 // Load user preferences
 loadPreferences() {
 if (typeof StorageManager === 'undefined') return;
 const userData = StorageManager.getUserData();

 // Update user name
 const userNameElement = document.getElementById('user-name');
 if (userNameElement) {
 userNameElement.textContent = userData.name || 'Learner';
 }
 },

 // Hide loading screen
 hideLoadingScreen() {
 const loadingScreen = document.getElementById('loading-screen');
 const mainNav = document.getElementById('main-nav');
 const mobileToggle = document.getElementById('mobile-nav-toggle');

 // On mobile (≤844px), keep nav hidden (tab bar owns nav); on desktop, show it
 if (window.innerWidth > 844) {
 if (mainNav) mainNav.classList.remove('hidden');
 } else {
 if (mainNav) mainNav.classList.add('hidden');
 if (mobileToggle) mobileToggle.style.display = 'flex';
 }

 // Use GSAP-powered loader if available, otherwise fall back to CSS
 const onHidden = () => {
 if (mainNav && window.innerWidth > 844) {
 mainNav.classList.add('fade-in');
 }
 this.restoreRoute();
 // Initialize dashboard widgets even when a lesson was opened directly.
 if (typeof Dashboard !== 'undefined' && !Dashboard._initialized) {
 Dashboard.init();
 Dashboard._initialized = true;
 }
 };

 if (loadingScreen) {
 var hiddenFired = false;
 var safeOnHidden = function() {
 if (hiddenFired) return;
 hiddenFired = true;
 onHidden();
 };
 // Belt-and-suspenders: if hideLoader tween never completes, force after 2.5s
 if (typeof InkAnimations !== 'undefined' && InkAnimations.hideLoader) {
 this._hideLoaderTimer = setTimeout(function() {
 loadingScreen.classList.add('fade-out');
 loadingScreen.style.display = 'none';
 safeOnHidden();
 }, 2500);
 InkAnimations.hideLoader(function() {
 clearTimeout(this._hideLoaderTimer);
 this._hideLoaderTimer = null;
 safeOnHidden();
 }.bind(this));
 } else {
 loadingScreen.classList.add('fade-out');
 setTimeout(function() {
 loadingScreen.style.display = 'none';
 safeOnHidden();
 }, 500);
 }
 } else {
 onHidden();
 }
 },

 // Fail-safe: force-initialize any modules that haven't started yet.
 // Runs 2.5s after init() called, catches modules skipped by earlier failures.
 _startFailSafe() {
 setTimeout(function() {
 // Force-reveal GSAP elements if GSAP/InkAnimations never loaded
 if (typeof InkAnimations === 'undefined' || !window.gsap) {
 var revealEls = document.querySelectorAll('.gsap-reveal, .gsap-reveal-left, .gsap-reveal-right, .gsap-reveal-scale, .gsap-reveal-fade');
 for (var ri = 0; ri < revealEls.length; ri++) {
 revealEls[ri].classList.add('gsap-reveal-visible');
 }
 var staggerEls = document.querySelectorAll('.stagger-children > *, .ink-stagger > *');
 for (var si = 0; si < staggerEls.length; si++) {
 staggerEls[si].style.opacity = '1';
 staggerEls[si].style.transform = 'none';
 staggerEls[si].style.filter = 'none';
 }
 }

 // Force-init feature modules that may have been skipped
 if (typeof Dashboard !== 'undefined' && !Dashboard._initialized) {
 try { Dashboard.init(); Dashboard._initialized = true; } catch (e) { console.warn('Fail-safe Dashboard:', e); }
 }
 if (typeof PinyinToggle !== 'undefined') {
 try { PinyinToggle.init(); } catch (e) {}
 }
 if (typeof DailyStreak !== 'undefined') {
 try { DailyStreak.init(); } catch (e) {}
 }
 if (typeof AdvancedLearning !== 'undefined') {
 try { AdvancedLearning.init(); } catch (e) {}
 }
 if (typeof LevelTracker !== 'undefined') {
 try { LevelTracker.init(); } catch (e) {}
 }
 if (typeof VocabularyLearner !== 'undefined') {
 try { VocabularyLearner.init(); } catch (e) {}
 }
 if (typeof WordOfTheDay !== 'undefined') {
 try { WordOfTheDay.init(); } catch (e) {}
 }
 if (typeof CharacterTooltip !== 'undefined') {
 try { CharacterTooltip.init(); } catch (e) {}
 }
 if (typeof Missions !== 'undefined') {
 try { Missions.init(); } catch (e) {}
 }
 if (typeof RecurringRewards !== 'undefined') {
 try { RecurringRewards.init(); } catch (e) {}
 }
 if (typeof MobileShell !== 'undefined' && typeof MobileShell.init === 'function') {
 try { MobileShell.init(); } catch (e) {}
 }
 if (typeof StorageManager !== 'undefined' && typeof StorageManager.init === 'function') {
 try { StorageManager.init(); } catch (e) {}
 }
 if (typeof AudioManager !== 'undefined' && typeof AudioManager.init === 'function') {
 try { AudioManager.init(); } catch (e) {}
 }
 if (typeof ErrorLogger !== 'undefined' && typeof ErrorLogger.install === 'function') {
 try { ErrorLogger.install(); } catch (e) {}
 }
 if (typeof AnalyticsEngine !== 'undefined' && typeof AnalyticsEngine.init === 'function') {
 try { AnalyticsEngine.init(); } catch (e) {}
 }
 if (typeof NetworkStatus !== 'undefined' && typeof NetworkStatus.init === 'function') {
 try { NetworkStatus.init(); } catch (e) {}
 }
 if (typeof DataLoader !== 'undefined' && typeof DataLoader.populateGlobals === 'function') {
 try { DataLoader.populateGlobals(); } catch (e) {}
 }
 if (typeof AITutor !== 'undefined' && typeof AITutor.init === 'function') {
 try { AITutor.init(); } catch (e) {}
 }

 // Restore visibility without rebuilding controls or registering duplicate events.
 var mn = document.getElementById('main-nav');
 if (mn && window.innerWidth > 844) { mn.classList.remove('hidden'); mn.classList.add('fade-in'); }

 }, 2500);
 },

});
