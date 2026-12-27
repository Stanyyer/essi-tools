(function () {
  'use strict';

  const root = document.documentElement;
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('backdrop');
  const btnMenu = document.getElementById('btn-mobile-menu');
  const btnTheme = document.getElementById('btn-theme');
  const searchInput = document.getElementById('toc-search');
  const tocEmpty = document.getElementById('toc-empty');
  const tocLinks = Array.from(document.querySelectorAll('.toc-link'));
  const tocGroups = Array.from(document.querySelectorAll('.toc-group'));

  function setTheme(theme) {
    const mode = theme === 'dark' ? 'dark' : 'light';
    root.setAttribute('data-theme', mode);
    if (btnTheme) btnTheme.textContent = mode === 'dark' ? 'Tema claro' : 'Tema oscuro';
    try { localStorage.setItem('essi_manual_theme', mode); } catch {}
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem('essi_manual_theme'); } catch {}
    if (saved === 'dark' || saved === 'light') {
      setTheme(saved);
    }
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      try {
        chrome.storage.local.get(['suite_skin'], (res) => {
          const skin = res && res.suite_skin;
          if (!saved && (skin === 'studio' || skin === 'teal')) setTheme('dark');
        });
      } catch {}
    }
  }

  function closeSidebar() {
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
  }

  if (btnMenu) {
    btnMenu.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      backdrop.classList.toggle('open');
    });
  }
  if (backdrop) backdrop.addEventListener('click', closeSidebar);
  tocLinks.forEach(a => a.addEventListener('click', closeSidebar));

  if (btnTheme) {
    btnTheme.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      setTheme(next);
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim().toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      let visibleCount = 0;

      tocGroups.forEach(group => {
        const links = Array.from(group.querySelectorAll('.toc-link'));
        let groupHit = false;
        links.forEach(link => {
          const targetId = (link.getAttribute('href') || '').replace(/^#/, '');
          const targetEl = targetId ? document.getElementById(targetId) : null;
          const haystack = ((link.textContent || '') + ' ' + (targetEl ? targetEl.textContent.slice(0, 4000) : ''))
            .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const match = !q || haystack.includes(q);
          link.classList.toggle('sec-hidden', !match);
          if (match) groupHit = true;
        });
        group.classList.toggle('sec-hidden', !groupHit);
        if (groupHit) visibleCount++;
      });

      if (tocEmpty) tocEmpty.style.display = visibleCount === 0 ? 'block' : 'none';
    });
  }

  function updateActiveLink() {
    const scrollPos = window.scrollY + 88;
    let activeId = '';
    const anchors = Array.from(document.querySelectorAll('section.doc-sec[id], section.doc-sec h3[id]'));
    for (const el of anchors) {
      if (el.offsetTop <= scrollPos) activeId = el.id;
    }
    if (!activeId && anchors.length) activeId = anchors[0].id;
    tocLinks.forEach(a => {
      const hrefId = (a.getAttribute('href') || '').replace(/^#/, '');
      a.classList.toggle('active', hrefId === activeId);
    });
  }

  const supportBtn = document.getElementById('btn-toggle-support');
  const supportDrawer = document.getElementById('support-drawer');
  function setSupportOpen(open) {
    if (!supportBtn || !supportDrawer) return;
    supportDrawer.hidden = !open;
    supportBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    supportBtn.textContent = open ? 'Ocultar QR y enlaces' : 'Apoyar el proyecto';
  }
  if (supportBtn && supportDrawer) {
    supportBtn.addEventListener('click', () => setSupportOpen(supportDrawer.hidden));
  }
  function syncSupportFromHash() {
    if (location.hash === '#apoyar') {
      setSupportOpen(true);
      const sec = document.getElementById('apoyar');
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  window.addEventListener('scroll', updateActiveLink, { passive: true });
  window.addEventListener('hashchange', () => {
    updateActiveLink();
    syncSupportFromHash();
  });
  initTheme();
  updateActiveLink();
  syncSupportFromHash();
})();
