/* Set the theme before the first view renders. Study data belongs to each client. */
(() => {
    const key = 'zhi.appearance';
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    let preference = 'system';
    try {
        const stored = localStorage.getItem(key);
        if (stored === 'light' || stored === 'dark') preference = stored;
    } catch {}

    function apply() {
        const dark = preference === 'dark' || (preference === 'system' && system.matches);
        const root = document.documentElement;
        root.dataset.edition = dark ? 'dark' : 'light';
        document.body.classList.toggle('theme-light', !dark);
        document.body.classList.toggle('theme-dark', dark);
        const schemeMeta = document.querySelector('meta[name="color-scheme"]');
        if (schemeMeta) schemeMeta.content = root.dataset.edition;
        const themeMeta = document.querySelector('meta[name="theme-color"]');
        if (themeMeta) themeMeta.content = getComputedStyle(root).getPropertyValue('--paper').trim();
        const selector = document.querySelector('.appearance');
        if (!selector) return;
        selector.value = preference;
        selector.onchange = () => {
            preference = selector.value;
            try { localStorage.setItem(key, preference); } catch {}
            apply();
        };
    }

    apply();
    document.addEventListener('DOMContentLoaded', apply);
    system.addEventListener?.('change', apply);
})();
