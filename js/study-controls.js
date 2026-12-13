Object.assign(App, {
 // Set up event listeners
 setupEventListeners() {
 // Navigation links
 document.querySelectorAll('.nav-link').forEach(link => {
 link.addEventListener('click', (e) => {
 if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
 e.preventDefault();
 const module = link.dataset.module;
 this.navigateTo(module);
 });
 });

 // Mobile nav toggle
 this.setupMobileNav();

 // Profile switcher
 const profileBtn = document.getElementById('profile-btn');
 if (profileBtn) profileBtn.addEventListener('click', () => {
 if (typeof SessionManagerUI !== 'undefined') SessionManagerUI.open();
 });

 // Quick action cards
 document.querySelectorAll('.action-card').forEach(card => {
 card.addEventListener('click', () => {
 const action = card.dataset.action;
 this.handleQuickAction(action);
 });

 });

 // Back buttons
 document.querySelectorAll('.back-btn').forEach(btn => {
 btn.addEventListener('click', () => {
 const target = btn.dataset.back;
 this.handleBack(target);
 });
 });

 // Keyboard shortcuts
 document.addEventListener('keydown', (e) => {
 this.handleKeyboardShortcut(e);
 });

 // Scroll progress bar is GSAP-scrub-driven (see InkAnimations.initScrollProgressBar).
 // No manual scroll listener here to avoid a double-driver on #scroll-progress-fill.
 },

 // Mobile nav (legacy hamburger - disabled when tab bar active ≤844px)
 setupMobileNav() {
 if (window.matchMedia('(max-width: 844px)').matches) return;

 const toggle = document.getElementById('mobile-nav-toggle');
 const overlay = document.getElementById('mobile-nav-overlay');
 const nav = document.getElementById('main-nav');

 if (!toggle || !nav) return;

 const closeNav = () => {
 nav.classList.remove('mobile-open');
 nav.classList.add('hidden');
 if (overlay) overlay.classList.remove('visible');
 toggle.setAttribute('aria-expanded', 'false');
 document.body.style.overflow = '';
 };

 const openNav = () => {
 nav.classList.add('mobile-open');
 nav.classList.remove('hidden');
 if (overlay) overlay.classList.add('visible');
 toggle.setAttribute('aria-expanded', 'true');
 document.body.style.overflow = 'hidden';
 };

 toggle.addEventListener('click', () => {
 if (nav.classList.contains('mobile-open')) {
 closeNav();
 } else {
 openNav();
 }
 });

 if (overlay) {
 overlay.addEventListener('click', closeNav);
 }
 },

 // Close mobile nav (called on navigate)
 closeMobileNav() {
 const nav = document.getElementById('main-nav');
 if (nav && nav.classList.contains('mobile-open')) {
 document.getElementById('mobile-nav-toggle')?.click();
 }
 },

 // Handle keyboard shortcuts
 handleKeyboardShortcut(e) {
 // Shift+? opens keyboard shortcut help
 if ((e.key === '?' || e.key === '/') && e.shiftKey) {
 e.preventDefault();
 this.showShortcutHelp();
 return;
 }

 // Ctrl/Cmd + number for navigation
 if (e.ctrlKey || e.metaKey) {
 const shortcuts = {
 '1': 'dashboard',
 '2': 'listening',
 '3': 'reading',
 '4': 'vocabulary',
 '5': 'grammar',
 '6': 'speaking',
 '7': 'achievements',
 '8': 'placement'
 };

 if (shortcuts[e.key]) {
 e.preventDefault();
 this.navigateTo(shortcuts[e.key]);
 }
 }
 },

 showShortcutHelp() {
 this.showModal(`
 <div style="text-align:center; max-width:440px;">
 <h2 style="margin:0 0 16px; color:var(--text-primary);">Keyboard Shortcuts</h2>
 <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; text-align:left; font-size:14px;">
 <div><kbd>Ctrl+1</kbd></div><div>Dashboard</div>
 <div><kbd>Ctrl+2</kbd></div><div>Listening</div>
 <div><kbd>Ctrl+3</kbd></div><div>Reading</div>
 <div><kbd>Ctrl+4</kbd></div><div>Vocabulary</div>
 <div><kbd>Ctrl+5</kbd></div><div>Grammar</div>
 <div><kbd>Ctrl+6</kbd></div><div>Speaking</div>
 <div><kbd>Ctrl+7</kbd></div><div>Achievements</div>
 <div><kbd>Shift+?</kbd></div><div>This help</div>
 <div><kbd>Esc</kbd></div><div>Close modal</div>
 </div>
 <button type="button" class="btn btn-primary" data-cm-action="close-help" style="margin-top:16px;">Got it</button>
 </div>
 `);
 const modal = document.getElementById('modal');
 if (!modal) return;
 const closeBtn = modal.querySelector('[data-cm-action="close-help"]');
 if (closeBtn) closeBtn.addEventListener('click', () => App.closeModal());
 },

});
