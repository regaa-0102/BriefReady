import { ROUTES, getRouteFromHash, getRouteMeta, navigate } from './router.js';
import { clear, h, icon, renderEmptyState } from './utils/dom.js';

// In-memory theme state (no localStorage, sessionStorage, or cookies).
let currentTheme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
  ? 'dark'
  : 'light';

let currentRoute = getRouteFromHash();
let hasUnsavedWork = false;
let lastMenuTrigger = null;

function applyTheme(theme) {
  currentTheme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', currentTheme);

  const isDark = currentTheme === 'dark';
  const sidebarToggle = document.getElementById('theme-toggle');
  if (sidebarToggle) {
    sidebarToggle.setAttribute('aria-pressed', String(isDark));
    sidebarToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    clear(sidebarToggle);
    sidebarToggle.appendChild(
      h(
        'span',
        { class: 'theme-toggle-inner' },
        icon(isDark ? 'sun' : 'moon', 16),
        isDark ? 'Light mode' : 'Dark mode'
      )
    );
    sidebarToggle.appendChild(h('span', { class: 'badge badge-neutral', text: isDark ? 'Dark' : 'Light' }));
  }

  const topbarToggle = document.getElementById('topbar-theme-toggle');
  if (topbarToggle) {
    topbarToggle.setAttribute('aria-pressed', String(isDark));
    topbarToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    clear(topbarToggle);
    topbarToggle.appendChild(icon(isDark ? 'sun' : 'moon', 18));
  }
}

function toggleTheme() {
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
}

function setDrawerOpen(open) {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('drawer-backdrop');
  const menuBtn = document.getElementById('menu-toggle');
  if (!sidebar || !backdrop || !menuBtn) return;

  sidebar.classList.toggle('is-open', open);
  backdrop.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));

  if (open) {
    lastMenuTrigger = document.activeElement;
    const closeBtn = document.getElementById('sidebar-close');
    if (closeBtn) closeBtn.focus();
  } else if (lastMenuTrigger && typeof lastMenuTrigger.focus === 'function') {
    lastMenuTrigger.focus();
    lastMenuTrigger = null;
  }
}

function renderStaticChrome() {
  const brandMark = document.getElementById('brand-mark');
  if (brandMark) {
    clear(brandMark);
    brandMark.appendChild(icon('brand', 20));
  }

  const sidebarClose = document.getElementById('sidebar-close');
  if (sidebarClose) {
    clear(sidebarClose);
    sidebarClose.appendChild(icon('close', 18));
  }

  const menuToggle = document.getElementById('menu-toggle');
  if (menuToggle) {
    clear(menuToggle);
    menuToggle.appendChild(icon('menu', 18));
  }

  const privacyPill = document.getElementById('privacy-pill');
  if (privacyPill) {
    clear(privacyPill);
    privacyPill.appendChild(icon('lock', 14));
    privacyPill.appendChild(document.createTextNode('Local-only · Memory only'));
  }
}

function renderSidebarNav() {
  const nav = document.getElementById('sidebar-nav');
  if (!nav) return;
  clear(nav);

  for (const route of ROUTES) {
    const link = h(
      'a',
      {
        href: `#/${route.id}`,
        class: 'nav-item',
        'aria-current': route.id === currentRoute ? 'page' : null,
        onClick: () => setDrawerOpen(false),
      },
      h(
        'span',
        { class: 'nav-item-main' },
        h('span', { class: 'nav-item-icon' }, icon(route.icon, 17)),
        h('span', { class: 'nav-item-label', text: route.label })
      )
    );
    nav.appendChild(link);
  }
}

function renderCurrentView() {
  currentRoute = getRouteFromHash();
  const meta = getRouteMeta(currentRoute);

  const titleEl = document.getElementById('page-title');
  const subtitleEl = document.getElementById('page-subtitle');
  if (titleEl) titleEl.textContent = meta.label;
  if (subtitleEl) subtitleEl.textContent = meta.subtitle;
  document.title = `${meta.label} · BriefReady – Project Brief Review`;

  renderSidebarNav();

  const main = document.getElementById('main-content');
  if (!main) return;
  clear(main);

  const wrapper = h('div', { class: 'stack view-enter' });
  wrapper.appendChild(
    renderEmptyState({
      iconName: meta.icon,
      title: meta.label,
      description: 'App shell ready. Views will be connected in the upcoming build phases.',
      actionLabel: 'Go to New Request',
      onAction: () => navigate('new-request'),
    })
  );
  main.appendChild(wrapper);
}

function bindEvents() {
  const themeBtn = document.getElementById('theme-toggle');
  const topbarThemeBtn = document.getElementById('topbar-theme-toggle');
  const menuToggle = document.getElementById('menu-toggle');
  const sidebarClose = document.getElementById('sidebar-close');
  const backdrop = document.getElementById('drawer-backdrop');

  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
  if (topbarThemeBtn) topbarThemeBtn.addEventListener('click', toggleTheme);
  if (menuToggle) menuToggle.addEventListener('click', () => setDrawerOpen(true));
  if (sidebarClose) sidebarClose.addEventListener('click', () => setDrawerOpen(false));
  if (backdrop) backdrop.addEventListener('click', () => setDrawerOpen(false));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const sidebar = document.getElementById('sidebar');
      if (sidebar && sidebar.classList.contains('is-open')) {
        setDrawerOpen(false);
      }
    }
  });

  window.addEventListener('hashchange', () => {
    renderCurrentView();
    const main = document.getElementById('main-content');
    if (main) main.focus({ preventScroll: true });
  });

  window.addEventListener('beforeunload', (e) => {
    if (!hasUnsavedWork) return;
    e.preventDefault();
    e.returnValue = '';
  });
}

renderStaticChrome();
applyTheme(currentTheme);
bindEvents();
if (!window.location.hash) {
  window.location.replace('#/overview');
}
renderCurrentView();
