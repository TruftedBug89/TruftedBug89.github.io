Object.assign(App, {
 // Show toast notification
 showToast(message, type = 'info') {
 Utils.showToast(message, type);
 },

 // Show a polished exercise completion modal.
 // onBack / onRetry must be FUNCTIONS (not strings) - interpolating strings
 // into onclick is an eval-equivalent XSS / code-injection sink.
 showCompletionModal(opts) {
 const {
 title = 'Exercise Complete!',
 score,
 total,
 percentage,
 xp = 0,
 isPerfect = false,
 onBack = null,
 onRetry = null,
 backLabel = 'Back to Menu',
 retryLabel = 'Try Again'
 } = opts;

 let emoji, message;
 if (isPerfect) {
 emoji = '🏆';
 message = 'Perfect score! You nailed every question.';
 } else if (percentage >= 80) {
 emoji = '🌟';
 message = 'Great work! You really know your stuff.';
 } else if (percentage >= 60) {
 emoji = '👍';
 message = 'Good effort! A little more practice will help.';
 } else if (percentage >= 40) {
 emoji = '💪';
 message = 'Keep at it - repetition makes perfect.';
 } else {
 emoji = '🌱';
 message = 'Every expert started here. Try again!';
 }

 const scoreColor = isPerfect ? '#d4952b' :
 percentage >= 80 ? '#5aab8a' :
 percentage >= 60 ? '#6095c0' :
 percentage >= 40 ? '#d4952b' : '#d4432d';

 const safeTitle = Utils.escapeHtml(title);
 const safeMessage = Utils.escapeHtml(message);
 const safeBackLabel = Utils.escapeHtml(backLabel);
 const safeRetryLabel = Utils.escapeHtml(retryLabel);
 const safeEmoji = Utils.escapeHtml(emoji);
 const pctNum = Number(percentage) || 0;
 const scoreNum = Number(score) || 0;
 const totalNum = Number(total) || 0;
 const xpNum = Number(xp) || 0;

 const modal = document.getElementById('modal');
 const modalBody = document.getElementById('modal-body');
 if (!modal || !modalBody) return;
 modalBody.innerHTML = `
 <div class="activity-card" style="text-align:center; max-width:460px;">
 <div style="font-size:64px; margin-bottom:8px;" class="completion-emoji">${safeEmoji}</div>
 <h2 style="margin:0 0 6px; color:var(--text-primary); font-size:24px;">${safeTitle}</h2>
 <p style="color:var(--text-secondary); margin:0 0 18px; font-size:14px;">${safeMessage}</p>
 <div class="completion-ring" style="margin:18px auto;width:140px;height:140px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-direction:column;
 background:conic-gradient(${scoreColor} 0deg, rgba(255,255,255,0.08) 0deg);
 box-shadow:0 0 30px ${scoreColor}40;--pct:0;">
 <div style="width:110px;height:110px;border-radius:50%;background:rgba(20,20,30,0.9);display:flex;align-items:center;justify-content:center;">
 <div>
 <div class="completion-pct" style="font-size:36px;font-weight:800;color:${scoreColor};line-height:1;">0%</div>
 <div class="completion-score" style="font-size:12px;color:rgba(255,255,255,0.55);margin-top:4px;" data-score="${scoreNum}">0/${totalNum}</div>
 </div>
 </div>
 </div>
 ${xpNum > 0 ? '<div style="display:inline-flex;align-items:center;gap:6px;padding:8px 18px;background:rgba(241,196,15,0.12);border:1px solid rgba(241,196,15,0.3);border-radius:999px;color:#ffd86b;font-weight:600;font-size:14px;">⭐ +' + xpNum + ' XP earned</div>' : ''}
 <div class="completion-actions" style="display:flex;gap:10px;justify-content:center;margin-top:22px;flex-wrap:wrap;">
 ${onBack ? '<button type="button" class="btn btn-primary" data-cm-action="back">' + safeBackLabel + '</button>' : ''}
 ${onRetry ? '<button type="button" class="btn btn-secondary" data-cm-action="retry">' + safeRetryLabel + '</button>' : ''}
 </div>
 </div>
 `;
 modal.classList.remove('hidden');

 /* GSAP ring fill animation */
 var ringEl = modalBody.querySelector('.completion-ring');
 if (ringEl && typeof InkAnimations !== 'undefined' && InkAnimations.animateCompletionRing) {
 InkAnimations.animateCompletionRing(ringEl, pctNum, scoreColor);
 } else if (ringEl) {
 ringEl.style.background = 'conic-gradient(' + scoreColor + ' ' + (pctNum * 3.6) + 'deg, rgba(255,255,255,0.08) ' + (pctNum * 3.6) + 'deg)';
 var pctDisplay = ringEl.querySelector('.completion-pct');
 if (pctDisplay) pctDisplay.textContent = pctNum + '%';
 var scDisplay = ringEl.querySelector('.completion-score');
 if (scDisplay) scDisplay.textContent = scoreNum + '/' + totalNum;
 }

 /* Emoji entrance */
 var emojiEl = modalBody.querySelector('.completion-emoji');
 if (emojiEl && typeof InkAnimations !== 'undefined') {
 var gs = window.gsap;
 if (gs) gs.fromTo(emojiEl, { scale: 0, rotation: -20 }, { scale: 1, rotation: 0, duration: 0.6, ease: 'back.out(2)', delay: 0.2 });
 }

 /* Confetti on perfect or >80% */
 if (isPerfect || pctNum >= 80) {
 Utils.showConfetti({ count: isPerfect ? 120 : 60 });
 }

 /* Play appropriate sound */
 if (isPerfect) {
 Utils.playSound('levelup');
 } else if (pctNum >= 60) {
 Utils.playSound('correct');
 }

 // Wire button handlers via addEventListener (no inline onclick → CSP-safe)
 if (onBack) {
 const btn = modalBody.querySelector('[data-cm-action="back"]');
 if (btn) btn.addEventListener('click', () => {
 App.closeModal();
 try { onBack(); } catch (e) { if (App.DEBUG) console.error(e); }
 });
 }
 if (onRetry) {
 const btn = modalBody.querySelector('[data-cm-action="retry"]');
 if (btn) btn.addEventListener('click', () => {
 App.closeModal();
 try { onRetry(); } catch (e) { if (App.DEBUG) console.error(e); }
 });
 }

 // Standard close handlers are attached once in _setupModalChrome
 this._trapModalFocus(modal);
 },

 showCompletionModalEnd() {},

 // Show modal
 showModal(content) {
 const modal = document.getElementById('modal');
 const modalBody = document.getElementById('modal-body');
 if (!modal || !modalBody) return;

 this._previousActiveElement = document.activeElement;

 modalBody.innerHTML = content;
 modal.classList.remove('hidden');

 this._trapModalFocus(modal);
 },

 // Focus trap - Tab cycling + Escape-to-close for modal accessibility
 _trapModalFocus(modal) {
 if (!modal) return;
 modal.setAttribute('role', 'dialog');
 modal.setAttribute('aria-modal', 'true');
 if (!modal.getAttribute('aria-label')) modal.setAttribute('aria-label', 'Dialog');

 if (this._modalKeyHandler) {
 document.removeEventListener('keydown', this._modalKeyHandler);
 }

 var self = this;
 this._modalKeyHandler = function(e) {
 if (e.key === 'Escape') {
 self.closeModal();
 return;
 }
 if (e.key !== 'Tab') return;

 var focusable = modal.querySelectorAll(
 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
 );
 if (focusable.length === 0) return;

 var first = focusable[0];
 var last = focusable[focusable.length - 1];

 if (e.shiftKey) {
 if (document.activeElement === first) { e.preventDefault(); last.focus(); }
 } else {
 if (document.activeElement === last) { e.preventDefault(); first.focus(); }
 }
 };
 document.addEventListener('keydown', this._modalKeyHandler);

 // Move focus into the modal
 var firstFocusable = modal.querySelector('button, [tabindex], input, [role="button"]');
 if (firstFocusable) { try { firstFocusable.focus(); } catch (_) {} }
 },

 // Close modal
 closeModal() {
 var modal = document.getElementById('modal');
 if (modal) modal.classList.add('hidden');
 if (this._modalKeyHandler) {
 document.removeEventListener('keydown', this._modalKeyHandler);
 this._modalKeyHandler = null;
 }
 if (this._previousActiveElement && typeof this._previousActiveElement.focus === 'function') {
 try { this._previousActiveElement.focus(); } catch (e) {}
 this._previousActiveElement = null;
 }
 },

 // Attach modal close handlers once (avoid listener leak on .modal-close / .modal-overlay)
 _setupModalChrome() {
 var modal = document.getElementById('modal');
 if (!modal || this._modalChromeReady) return;
 this._modalChromeReady = true;
 var closeBtn = modal.querySelector('.modal-close');
 var overlay = modal.querySelector('.modal-overlay');
 if (closeBtn) closeBtn.addEventListener('click', () => App.closeModal());
 if (overlay) overlay.addEventListener('click', () => App.closeModal());
 },

});

// Custom in-app confirm modal (replaces blocking window.confirm).
// onConfirm should return a truthy value to consider the action performed.
// Returns a Promise that resolves to true if confirmed, false otherwise.
App.confirmModal = function (opts) {
 const {
 title = 'Are you sure?',
 message = 'This action cannot be undone.',
 confirmLabel = 'Confirm',
 cancelLabel = 'Cancel',
 destructive = false,
 onConfirm = null
 } = opts || {};

 return new Promise((resolve) => {
 const previousActiveElement = document.activeElement;
 const modal = document.getElementById('modal');
 const modalBody = document.getElementById('modal-body');
 if (!modal || !modalBody) { resolve(false); return; }

 const _escape = (typeof Utils !== 'undefined' && Utils.escapeHtml) ? Utils.escapeHtml : (str) => {
 return String(str).replace(/[&<>'"]/g, tag => ({
 '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
 }[tag]));
 };

 const safeTitle = _escape(title);
 const safeMessage = _escape(message);
 const safeConfirm = _escape(confirmLabel);
 const safeCancel = _escape(cancelLabel);
 modalBody.innerHTML = `
 <div class="activity-card" style="text-align:center; max-width:440px;">
 <h2 style="margin:0 0 10px; color:var(--text-primary);">${safeTitle}</h2>
 <p style="color:var(--text-secondary); margin:0 0 22px; line-height:1.5;">${safeMessage}</p>
 <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
 <button type="button" class="btn ${destructive ? 'btn-danger' : 'btn-primary'}" data-cm-action="confirm-yes">${safeConfirm}</button>
 <button type="button" class="btn btn-secondary" data-cm-action="confirm-no">${safeCancel}</button>
 </div>
 </div>
 `;
 modal.classList.remove('hidden');
 this._trapModalFocus(modal);

 const cleanup = () => {
 modal.classList.add('hidden');
 modalBody.textContent = '';
 modalBody.innerHTML = '';
 if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
 try { previousActiveElement.focus(); } catch (e) {}
 }
 };

 const yesBtn = modalBody.querySelector('[data-cm-action="confirm-yes"]');
 const noBtn = modalBody.querySelector('[data-cm-action="confirm-no"]');
 if (yesBtn) yesBtn.addEventListener('click', () => {
 let ok = true;
 try { ok = onConfirm ? onConfirm() !== false : true; } catch (e) { ok = false; }
 cleanup();
 resolve(!!ok);
 });
 if (noBtn) noBtn.addEventListener('click', () => { cleanup(); resolve(false); });
 // Esc closes as cancel
 const onKey = (e) => {
 if (e.key === 'Escape') {
 document.removeEventListener('keydown', onKey);
 cleanup();
 resolve(false);
 }
 };
 document.addEventListener('keydown', onKey);
 });
};
