import {
  getDefaultRouteForUser,
  getRouteFromHash,
  getRouteMeta,
  getVisibleRoutesForUser,
  isRouteAllowed,
  navigate,
} from './router.js';
import { getCounts, getCurrentUser, getState, hasUnsavedWork, signOut, subscribe } from './state/store.js';
import { clear, h, icon, renderEmptyState, showToast } from './utils/dom.js';
import { renderClientLogin, renderFreelancerLogin, renderLanding } from './views/auth.js';
import { renderOverview } from './views/overview.js';
import { renderNewRequest } from './views/newRequest.js';
import { renderAnalysis } from './views/analysis.js';
import { renderMissingDetails } from './views/missingDetails.js';
import { renderBrief } from './views/brief.js';
import { renderChecklist } from './views/checklist.js';
import { renderQuestions } from './views/questions.js';
import { renderProgressUpdate } from './views/progressUpdate.js';
import { renderHelpPrivacy } from './views/helpPrivacy.js';

// In-memory theme state (no localStorage, sessionStorage, or cookies).
let currentTheme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
  ? 'dark'
  : 'light';

let currentRoute = getRouteFromHash();
let lastMenuTrigger = null;

const renderDemoPlaceholder = (title, desc) => () =>
  h(
    'div',
    { class: 'stack view-enter' },
    renderEmptyState({
      iconName: 'overview',
      title,
      description: desc,
    })
  );

const VIEW_RENDERERS = {
  landing: renderLanding,
  'client-login': renderClientLogin,
  'freelancer-login': renderFreelancerLogin,
  'client-dashboard': renderDemoPlaceholder('Client Dashboard', 'Client pool submission and project view.'),
  'client-brief': renderDemoPlaceholder('Project Brief', 'Read-only client brief.'),
  'client-questions': renderDemoPlaceholder('Questions & Replies', 'Answer freelancer questions.'),
  'client-updates': renderDemoPlaceholder('Progress Updates', 'View updates sent by freelancer.'),
  'freelancer-dashboard': renderDemoPlaceholder('Pool & Projects', 'Accept requests from the common pool.'),
  overview: renderOverview,
  'new-request': renderNewRequest,
  analysis: renderAnalysis,
  'missing-details': renderMissingDetails,
  brief: renderBrief,
  checklist: renderChecklist,
  questions: renderQuestions,
  'progress-update': renderProgressUpdate,
  help: renderHelpPrivacy,
};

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
  const appMain = document.querySelector('.app-main');
  const skipLink = document.querySelector('.skip-link');
  if (!sidebar || !backdrop || !menuBtn) return;

  sidebar.classList.toggle('is-open', open);
  backdrop.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));
  if (appMain) appMain.inert = open;
  if (skipLink) skipLink.inert = open;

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

  const user = getCurrentUser();
  const state = getState();
  const counts = getCounts();
  const badgeFor = (id) => {
    if (!user || user.role !== 'freelancer' || !state.analyzed) return null;
    if (id === 'analysis') return counts.confirmed + counts.unclear;
    if (id === 'missing-details') return counts.missing;
    if (id === 'checklist') return counts.tasksTotal;
    if (id === 'questions') return counts.openQuestions;
    return null;
  };

  for (const route of getVisibleRoutesForUser(user)) {
    const badgeVal = badgeFor(route.id);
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
      ),
      badgeVal !== null ? h('span', { class: 'nav-badge', text: String(badgeVal) }) : null
    );
    nav.appendChild(link);
  }

  if (user) {
    nav.appendChild(
      h(
        'button',
        {
          type: 'button',
          class: 'nav-item',
          style: 'background:transparent;border:0;cursor:pointer;text-align:left;margin-top:8px;',
          onClick: () => {
            setDrawerOpen(false);
            signOut();
            showToast('Signed out. Demo session data preserved in memory.');
            navigate('landing');
          },
        },
        h(
          'span',
          { class: 'nav-item-main' },
          h('span', { class: 'nav-item-icon' }, icon('logout', 17)),
          h('span', { class: 'nav-item-label', text: 'Switch user / Sign out' })
        )
      )
    );
  }
}

function updateSessionIndicator() {
  const indicator = document.getElementById('session-indicator');
  if (!indicator) return;
  const user = getCurrentUser();
  const state = getState();
  if (!user) {
    indicator.classList.remove('is-active');
    indicator.textContent = 'Demo simulation · Signed out';
    return;
  }
  const roleTag = user.role === 'client' ? 'Client' : 'Freelancer';
  if (user.role === 'freelancer' && state.analyzed) {
    const c = getCounts();
    indicator.classList.add('is-active');
    indicator.textContent = `${roleTag}: ${user.email} · ${c.confirmed} confirmed`;
  } else {
    indicator.classList.add('is-active');
    indicator.textContent = `${roleTag}: ${user.email}`;
  }
}

function findFocusTarget(container, key) {
  if (!key) return null;
  const byId = document.getElementById(key);
  if (byId && container.contains(byId) && !byId.disabled) return byId;
  for (const el of container.querySelectorAll('[data-focus-id]')) {
    if (el.dataset.focusId === key && !el.disabled) return el;
  }
  return null;
}

function renderCurrentView({ preserveUI = false } = {}) {
  const user = getCurrentUser();
  const requestedRoute = getRouteFromHash();
  if (!isRouteAllowed(requestedRoute, user)) {
    const fallback = getDefaultRouteForUser(user);
    if (user && requestedRoute !== 'landing' && requestedRoute !== 'client-login' && requestedRoute !== 'freelancer-login') {
      showToast('Access restricted for your role.', 'error');
    }
    window.location.replace(`#/${fallback}`);
    currentRoute = fallback;
  } else {
    currentRoute = requestedRoute;
  }

  const brandLink = document.getElementById('brand-link');
  if (brandLink) {
    brandLink.setAttribute('href', `#/${getDefaultRouteForUser(user)}`);
  }

  const meta = getRouteMeta(currentRoute);

  const titleEl = document.getElementById('page-title');
  const subtitleEl = document.getElementById('page-subtitle');
  if (titleEl) titleEl.textContent = meta.label;
  if (subtitleEl) subtitleEl.textContent = meta.subtitle;
  document.title = `${meta.label} · BriefReady – Project Brief Review`;

  renderSidebarNav();
  updateSessionIndicator();

  const main = document.getElementById('main-content');
  if (!main) return;

  let savedScrollX = 0;
  let savedScrollY = 0;
  let focusKey = '';
  let fallbackKey = '';
  let selStart = null;
  let selEnd = null;
  let activeTag = '';

  if (preserveUI) {
    savedScrollX = window.scrollX;
    savedScrollY = window.scrollY;
    const active = document.activeElement;
    if (active && main.contains(active)) {
      focusKey = active.dataset?.focusId || active.id || '';
      fallbackKey = active.dataset?.focusFallback || '';
      activeTag = active.tagName;
      if (typeof active.selectionStart === 'number') {
        selStart = active.selectionStart;
        selEnd = active.selectionEnd;
      }
    }
  }

  clear(main);

  const renderer = VIEW_RENDERERS[currentRoute];
  if (renderer) {
    const viewEl = renderer();
    if (preserveUI && viewEl.classList) {
      viewEl.classList.remove('view-enter');
    }
    main.appendChild(viewEl);
  } else {
    const wrapper = h('div', { class: preserveUI ? 'stack' : 'stack view-enter' });
    wrapper.appendChild(
      renderEmptyState({
        iconName: meta.icon,
        title: meta.label,
        description: 'View not found.',
        actionLabel: 'Back to Analysis',
        onAction: () => navigate('analysis'),
      })
    );
    main.appendChild(wrapper);
  }

  if (preserveUI) {
    window.scrollTo(savedScrollX, savedScrollY);
    const target = findFocusTarget(main, focusKey) || findFocusTarget(main, fallbackKey);
    if (target) {
      target.focus({ preventScroll: true });
      if (selStart !== null && target.tagName === activeTag && typeof target.setSelectionRange === 'function') {
        try {
          target.setSelectionRange(selStart, selEnd);
        } catch {
          // Ignore for non-selectable input types
        }
      }
    }
  }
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

  if (window.matchMedia) {
    const desktopMq = window.matchMedia('(min-width: 861px)');
    const onViewportChange = (e) => {
      if (e.matches) {
        const sidebar = document.getElementById('sidebar');
        if (sidebar && sidebar.classList.contains('is-open')) {
          setDrawerOpen(false);
        }
      }
    };
    if (typeof desktopMq.addEventListener === 'function') {
      desktopMq.addEventListener('change', onViewportChange);
    }
  }

  window.addEventListener('hashchange', () => {
    renderCurrentView();
    const main = document.getElementById('main-content');
    if (main) main.focus({ preventScroll: true });
  });

  window.addEventListener('beforeunload', (e) => {
    if (!hasUnsavedWork()) return;
    e.preventDefault();
    e.returnValue = '';
  });

  subscribe(() => {
    renderCurrentView({ preserveUI: true });
  });
}

renderStaticChrome();
applyTheme(currentTheme);
bindEvents();
if (!window.location.hash) {
  window.location.replace(`#/${getDefaultRouteForUser(getCurrentUser())}`);
}
renderCurrentView();
