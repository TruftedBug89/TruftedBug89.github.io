// ============================================
// CHINESE MASTER - Main Application
// ============================================

const App = {
 // Current state
 currentModule: 'dashboard',
 isInitialized: false,
 DEBUG: false, // set true to surface diagnostic logs in console
 _navInProgress: false,
 _navQueue: [],
 _errorBuffer: [],
 _maxErrors: 50,

 // Accept previous bookmarks as well as current install shortcuts.
 routeModule() {
   const name = location.hash.replace(/^#(?:module-)?/, '');
   return /^[a-z]+$/.test(name) && document.getElementById('module-' + name) ? name : null;
 },

 restoreRoute() {
   const name = this.routeModule() || (!location.hash ? 'dashboard' : null);
   if (name && name !== this.currentModule) this.navigateTo(name);
 },

 // Navigate to a module
 navigateTo(module) {
 // --- NAVIGATION GUARD: queue if already in progress ---
 if (this._navInProgress) {
 // Replace pending queued nav with latest request (only one queued)
 this._navQueue[0] = module;
 return;
 }
 this._navInProgress = true;

 try {
 var targetModule = document.getElementById('module-' + module);

 // Abort gracefully if target module element doesn't exist
 if (!targetModule) {
 console.warn('navigateTo: module "' + module + '" not found in DOM');
 this._navInProgress = false;
 return;
 }

 var oldModuleEl = document.querySelector('.module.active');
 var isSameModule = !!(oldModuleEl && targetModule && oldModuleEl === targetModule);

 // Update nav-link active states (before DOM mutations, so active state matches target)
 var navLinks = document.querySelectorAll('.nav-link');
 if (navLinks && navLinks.length) {
 navLinks.forEach(function(link) {
 link.setAttribute('aria-current', link.dataset.module === module ? 'page' : 'false');
 if (link.classList) link.classList.remove('active');
 if (link.dataset && link.dataset.module === module && link.classList) {
 link.classList.add('active');
 }
 });
 }

 // Only toggle .active if switching modules (avoids animation replay on back-button)
 if (!isSameModule) {
 // Clean up exiting module BEFORE activating new one
 if (typeof InkAnimations !== 'undefined' && InkAnimations.moduleExit && oldModuleEl) {
 InkAnimations.moduleExit(oldModuleEl);
 }

 var allModules = document.querySelectorAll('.module');
 if (allModules && allModules.length) {
 allModules.forEach(function(m) {
 if (m.classList) m.classList.remove('active');
 });
 }
 if (targetModule && targetModule.classList) {
 targetModule.classList.add('active');
 targetModule.removeAttribute('hidden');
 }

 if (typeof InkAnimations !== 'undefined' && InkAnimations.pageTransition && oldModuleEl) {
 InkAnimations.pageTransition(oldModuleEl, targetModule);
 }
 // moduleEnter is deferred until after populateModule so it fires once on populated DOM
 }

 // --- FORCE-HIDE LOADING SCREEN after module switch ---
 var loadingScreen = document.getElementById('loading-screen');
 if (loadingScreen) {
 if (loadingScreen.style) loadingScreen.style.display = 'none';
 if (loadingScreen.classList) loadingScreen.classList.add('fade-out');
 // Also clear any pending hideLoader fallback timer stored on the App
 if (this._hideLoaderTimer) {
 clearTimeout(this._hideLoaderTimer);
 this._hideLoaderTimer = null;
 }
 }

 // Reset any sub-containers that might be stuck in an exercise view
 this.resetModuleSubviews(module);

 this.currentModule = module;
 if (!isSameModule && this.routeModule() !== module && !(module === 'dashboard' && !location.hash)) {
   history.pushState(null, '', '#module-' + module);
 }

 // Sync mobile tab bar active state
 if (typeof MobileTabBar !== 'undefined' && typeof MobileTabBar.setActive === 'function') {
 MobileTabBar.setActive(module);
 }

 // Close mobile nav on navigation
 if (typeof this.closeMobileNav === 'function') this.closeMobileNav();

 // Auto-populate module content on first navigation
 this.populateModule(module);

 // Update dashboard if needed
 if (module === 'dashboard' && typeof Dashboard !== 'undefined' && Dashboard.update) {
 Dashboard.update();
 }

 // Launch adaptive placement test
 if (module === 'placement') {
 var loadPromise = typeof LazyLoader !== 'undefined' ? LazyLoader.loadComponent(module) : Promise.resolve();
 loadPromise.then(() => {
 if (typeof PlacementTest !== 'undefined' && PlacementTest.showIntro) {
 PlacementTest.showIntro();
 }
 });
 }

 // Trigger module enter after lazy content populated (only for different module)
 // Use setTimeout to let DOM settle after populateModule before re-entering
 if (!isSameModule) {
 var modEl = document.getElementById('module-' + module);
 if (modEl && modEl.classList) {
 if (typeof InkAnimations !== 'undefined' && InkAnimations.moduleEnter) {
 InkAnimations.moduleEnter(modEl, module);
 }
 // Bind scroll-reveals + re-bind tilt/magnetic on freshly-populated DOM (single entrance)
 if (typeof InkAnimations !== 'undefined' && InkAnimations.revealModule) {
 InkAnimations.revealModule(modEl);
 }
 if (typeof InkAnimations !== 'undefined' && InkAnimations.refreshInteractions) {
 InkAnimations.refreshInteractions(modEl);
 }
 }
 // Reset scroll to top of new module (Lenis-aware) so user starts fresh
 if (typeof InkAnimations !== 'undefined' && InkAnimations.scrollTo && InkAnimations.getLenis?.()) {
 InkAnimations.scrollTo(0, { immediate: true });
 } else {
 window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
 }
 }

 // Trigger scroll-reveal on new module's gsap-reveal elements (debounced)
 if (typeof ScrollTrigger !== 'undefined') {
 if (this._scrollRefreshTimer) clearTimeout(this._scrollRefreshTimer);
 this._scrollRefreshTimer = setTimeout(function() {
 ScrollTrigger.refresh();
 }, 100);
 }
 } catch (e) {
 console.error('navigateTo: transition failed for module "' + module + '"', e);
 } finally {
 this._navInProgress = false;

 // --- PROCESS QUEUED NAVIGATION ---
 if (this._navQueue.length > 0) {
 var nextModule = this._navQueue.shift();
 // Use setTimeout to prevent stack overflow from recursive calls
 var self = this;
 setTimeout(function() {
 self.navigateTo(nextModule);
 }, 0);
 }
 }
 },

 // Reset sub-view containers when entering a module fresh
 resetModuleSubviews(module) {
 var loadPromise = typeof LazyLoader !== 'undefined' ? LazyLoader.loadComponent(module) : Promise.resolve();
 loadPromise.then(() => {
 try {
 if (module === 'listening') {
 const menu = document.getElementById('listening-menu');
 const ex = document.getElementById('listening-exercise');
 if (menu) menu.classList.remove('hidden');
 if (ex) ex.classList.add('hidden');
 } else if (module === 'reading') {
 const menu = document.getElementById('reading-menu');
 const ex = document.getElementById('reading-exercise');
 if (menu) menu.classList.remove('hidden');
 if (ex) ex.classList.add('hidden');
 } else if (module === 'grammar') {
 const menu = document.getElementById('grammar-menu');
 const lesson = document.getElementById('grammar-lesson');
 const practice = document.getElementById('grammar-practice');
 const search = document.getElementById('grammar-search');
 if (menu) menu.classList.remove('hidden');
 if (lesson) lesson.classList.add('hidden');
 if (practice) practice.classList.add('hidden');
 if (search) search.value = '';
 if (typeof GrammarModule !== 'undefined' && GrammarModule._renderProgress) {
 GrammarModule._renderProgress();
 }
 } else if (module === 'speaking') {
 const menu = document.getElementById('speaking-menu');
 const ex = document.getElementById('speaking-exercise');
 if (menu) menu.classList.remove('hidden');
 if (ex) ex.classList.add('hidden');
 } else if (module === 'vocabulary') {
 if (typeof VocabularyLearner !== 'undefined') {
 // Make sure VocabularyLearner is initialized when its component loads
 if (typeof VocabularyLearner.init === 'function' && !VocabularyLearner._initialized) {
 VocabularyLearner.init();
 VocabularyLearner._initialized = true;
 }
 if (VocabularyLearner.showLevelSelector) {
 const container = document.getElementById('vocabulary-learner');
 if (container && !container.querySelector('.level-selector')) {
 VocabularyLearner.showLevelSelector();
 }
 }
 }
 } else if (module === 'achievements') {
 if (typeof Achievements !== 'undefined' && Achievements.render) {
 Achievements.render();
 }
 }
 } catch (e) {
 console.warn('resetModuleSubviews error:', module, e);
 }
 });
 },

 // Populate module content (idempotent - safe to call multiple times)
 populateModule(module) {
 var loadPromise = typeof LazyLoader !== 'undefined' ? LazyLoader.loadComponent(module) : Promise.resolve();

 loadPromise.then(() => {
 try {
 if (module === 'grammar' && typeof GrammarModule !== 'undefined' && GrammarModule.showMenu) {
 GrammarModule.showMenu();
 } else if (module === 'listening' && typeof ListeningModule !== 'undefined' && ListeningModule.setupTypeCards) {
 ListeningModule.setupTypeCards();
 } else if (module === 'reading' && typeof ReadingModule !== 'undefined' && ReadingModule.setupTypeCards) {
 ReadingModule.setupTypeCards();
 } else if (module === 'speaking' && typeof SpeakingModule !== 'undefined' && SpeakingModule.setupTypeCards) {
 SpeakingModule.setupTypeCards();
 } else if (module === 'achievements' && typeof Achievements !== 'undefined' && Achievements.render) {
 Achievements.render();
 } else if (module === 'analytics' && typeof AnalyticsDashboard !== 'undefined' && typeof AnalyticsDashboard.render === 'function') {
 AnalyticsDashboard.render();
 }
 } catch (e) {
 console.warn('populateModule error:', module, e);
 }
 });
 },

 // Handle quick actions
 handleQuickAction(action) {
 switch(action) {
 case 'listening-challenge':
 this.navigateTo('listening');
 break;
 case 'vocab-review':
 this.navigateTo('vocabulary');
 break;
 case 'reading-quiz':
 this.navigateTo('reading');
 break;
 case 'grammar-practice':
 this.navigateTo('grammar');
 if (typeof GrammarModule !== 'undefined' && GrammarModule.continueNextIncomplete) {
 GrammarModule.continueNextIncomplete();
 }
 break;
 case 'placement-test':
 this.navigateTo('placement');
 break;
 }
 },

 // Handle back button
 handleBack(target) {
 const module = target.replace('-menu', '').replace('-lesson', '').replace('-practice', '');
 this.navigateTo(module);

 // Reset specific module views
 if (target.includes('menu')) {
 this.showModuleMenu(module);
 }
 },

 // Show module menu
 showModuleMenu(module) {
 var loadPromise = typeof LazyLoader !== 'undefined' ? LazyLoader.loadComponent(module) : Promise.resolve();

 loadPromise.then(() => {
 switch(module) {
 case 'listening':
 if (typeof ListeningModule !== 'undefined' && ListeningModule.showMenu) ListeningModule.showMenu();
 break;
 case 'reading':
 if (typeof ReadingModule !== 'undefined' && ReadingModule.showMenu) ReadingModule.showMenu();
 break;
 case 'vocabulary':
 if (typeof VocabularyLearner !== 'undefined' && VocabularyLearner.showLevelSelector) VocabularyLearner.showLevelSelector();
 break;
 case 'grammar':
 if (typeof GrammarModule !== 'undefined' && GrammarModule.showMenu) GrammarModule.showMenu();
 break;
 case 'speaking':
 if (typeof SpeakingModule !== 'undefined' && SpeakingModule.showMenu) SpeakingModule.showMenu();
 break;
 }
 });
 },

 // Get current module
 getCurrentModule() {
 return this.currentModule;
 },

 // Populate #main-nav with links matching mobile tabbar structure
 populateDesktopNav() {
 var nav = document.getElementById('main-nav');
 if (!nav) return;

 var items = [
 { id: 'dashboard', label: i18n.t('nav.home'), icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>' },
 { id: 'listening', label: i18n.t('nav.listen'), icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11h2a2 2 0 012 2v2a2 2 0 01-2 2H3a2 2 0 01-2-2v-2a2 2 0 012-2z"/><path d="M9 17a5 5 0 005-5V5a5 5 0 00-5-5"/><path d="M14 17a8 8 0 008-8V5"/></svg>' },
 { id: 'reading', label: i18n.t('nav.read'), icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/><line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="11" x2="14" y2="11"/></svg>' },
 { id: 'vocabulary', label: i18n.t('nav.vocab'), icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="12" y1="6" x2="12" y2="18"/><line x1="8" y1="12" x2="16" y2="12"/></svg>' },
 { id: 'grammar', label: i18n.t('nav.grammar'), icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>' },
 { id: 'speaking', label: i18n.t('nav.speak'), icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>' },
 { id: 'achievements', label: i18n.t('nav.goals'), icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89L17 22l-5-3-5 3 1.523-9.11"/></svg>' },
 { id: 'placement', label: i18n.t('nav.test'), icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>' }
 ];

 var html =
 '<a class="nav-menu-back" href="./" aria-label="Back to main menu">&#8592; Main menu</a>' +
 '<a class="nav-brand" href="#module-dashboard" data-module="dashboard" aria-label="ZHI Studio Dashboard">' +
 '<span class="nav-brand__seal" lang="zh">知</span>' +
 '<span class="nav-brand__copy"><strong>ZHI STUDIO</strong><span>LANGUAGE SYSTEM</span></span>' +
 '</a>' +
 '<div class="nav-divider"></div>' +
 '<div class="nav-cluster-label">LEARNING MODES</div>' +
 '<div class="nav-links">';
 for (var i = 0; i < items.length; i++) {
 var it = items[i];
 var activeClass = it.id === 'dashboard' ? ' active' : '';
 html += '<a href="#module-' + it.id + '" class="nav-link' + activeClass + '" data-module="' + it.id + '" aria-current="' + (it.id === 'dashboard' ? 'page' : 'false') + '">';
 html += '<span class="nav-icon">' + it.icon + '</span>';
 html += '<span class="nav-label">' + it.label + '</span>';
 html += '<span class="nav-key">' + String(i + 1) + '</span>';
 html += '</a>';
 }
 html += '</div>';
 html +=
 '<div class="nav-footer">' +
 '<button type="button" class="nav-user" id="profile-btn" aria-label="Open learner profile">' +
 '<span class="nav-avatar" id="profile-name">L</span>' +
 '<span><strong id="profile-name-text">Learner</strong><small>Local profile</small></span>' +
 '</button>' +
 '<div class="nav-status"><span>PROGRESS SAVED</span><b>LOCAL</b></div>' +
 '</div>';
 nav.innerHTML = html;
 }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
 App.init();
 window.addEventListener('hashchange', () => App.restoreRoute());
});

// Export for use in other modules
window.App = App;
