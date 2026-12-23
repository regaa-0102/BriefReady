const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Icon path definitions (all drawn strictly via createElementNS — never innerHTML).
 */
const ICONS = {
  brand: [
    ['path', { d: 'M4 7h16M4 12h11M4 17h7' }],
    ['circle', { cx: '17.5', cy: '16.5', r: '3.5' }],
    ['path', { d: 'M16.2 16.5l1 1 2-2' }],
  ],
  overview: [
    ['rect', { x: '3', y: '3', width: '7', height: '7', rx: '1.5' }],
    ['rect', { x: '14', y: '3', width: '7', height: '7', rx: '1.5' }],
    ['rect', { x: '3', y: '14', width: '7', height: '7', rx: '1.5' }],
    ['rect', { x: '14', y: '14', width: '7', height: '7', rx: '1.5' }],
  ],
  newRequest: [
    ['path', { d: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z' }],
    ['path', { d: 'M14 3v6h6M12 12v6M9 15h6' }],
  ],
  analysis: [
    ['circle', { cx: '11', cy: '11', r: '7' }],
    ['path', { d: 'M20 20l-3.5-3.5M8 11h6M11 8v6' }],
  ],
  missing: [
    ['path', { d: 'M12 3l9 16H3z' }],
    ['path', { d: 'M12 10v4M12 17h.01' }],
  ],
  brief: [
    ['path', { d: 'M6 3h9l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z' }],
    ['path', { d: 'M14 3v5h5M8 13h8M8 17h6' }],
  ],
  checklist: [
    ['rect', { x: '3', y: '4', width: '18', height: '16', rx: '2' }],
    ['path', { d: 'M7 9l1.5 1.5L11 8M13 9.5h4M7 14.5l1.5 1.5 2.5-2.5M13 15h4' }],
  ],
  questions: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M9.5 9.2a2.6 2.6 0 1 1 4.2 2c-.9.7-1.7 1.1-1.7 2.3M12 17h.01' }],
  ],
  update: [
    ['path', { d: 'M21 15a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z' }],
    ['path', { d: 'M8 9h8M8 13h5' }],
  ],
  help: [
    ['path', { d: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' }],
    ['path', { d: 'M9.5 12l1.8 1.8L15 10' }],
  ],
  menu: [
    ['path', { d: 'M4 7h16M4 12h16M4 17h16' }],
  ],
  close: [
    ['path', { d: 'M6 6l12 12M18 6L6 18' }],
  ],
  sun: [
    ['circle', { cx: '12', cy: '12', r: '4' }],
    ['path', { d: 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' }],
  ],
  moon: [
    ['path', { d: 'M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z' }],
  ],
  copy: [
    ['rect', { x: '9', y: '9', width: '11', height: '11', rx: '2' }],
    ['path', { d: 'M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1' }],
  ],
  download: [
    ['path', { d: 'M12 3v12M7 10l5 5 5-5M5 20h14' }],
  ],
  print: [
    ['path', { d: 'M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2' }],
    ['rect', { x: '6', y: '14', width: '12', height: '7', rx: '1' }],
  ],
  plus: [
    ['path', { d: 'M12 5v14M5 12h14' }],
  ],
  trash: [
    ['path', { d: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6' }],
  ],
  edit: [
    ['path', { d: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z' }],
  ],
  lock: [
    ['rect', { x: '5', y: '11', width: '14', height: '10', rx: '2' }],
    ['path', { d: 'M8 11V7a4 4 0 0 1 8 0v4' }],
  ],
  check: [
    ['path', { d: 'M5 12.5l4.5 4.5L19 7.5' }],
  ],
  alert: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M12 8v4M12 16h.01' }],
  ],
  refresh: [
    ['path', { d: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5' }],
  ],
  arrowRight: [
    ['path', { d: 'M5 12h14M13 6l6 6-6 6' }],
  ],
  ban: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M6 6l12 12' }],
  ],
  spark: [
    ['path', { d: 'M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z' }],
  ],
  user: [
    ['circle', { cx: '12', cy: '8', r: '4' }],
    ['path', { d: 'M4 20a8 8 0 0 1 16 0' }],
  ],
  logout: [
    ['path', { d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9' }],
  ],
  inbox: [
    ['path', { d: 'M4 4h16l2 9v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-7z' }],
    ['path', { d: 'M2 13h6l2 3h4l2-3h6' }],
  ],
};

/**
 * Create an inline SVG icon element safely.
 */
export function icon(name, size = 18, className = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (className) {
    svg.setAttribute('class', className);
  }

  const shapes = ICONS[name] || ICONS.alert;
  for (const [tag, attrs] of shapes) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) {
      node.setAttribute(key, String(value));
    }
    svg.appendChild(node);
  }
  return svg;
}

/**
 * Safe DOM element builder. Text is always assigned via text nodes (never innerHTML).
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);

  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;

      if (key === 'class' || key === 'className') {
        el.className = String(value);
      } else if (key === 'text') {
        el.textContent = String(value);
      } else if (key === 'dataset' && typeof value === 'object') {
        for (const [dk, dv] of Object.entries(value)) {
          if (dv !== undefined && dv !== null) {
            el.dataset[dk] = String(dv);
          }
        }
      } else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === 'checked' || key === 'disabled' || key === 'selected' || key === 'hidden' || key === 'required' || key === 'readOnly') {
        el[key] = Boolean(value);
      } else if (key === 'value') {
        el.value = String(value);
      } else {
        el.setAttribute(key, value === true ? '' : String(value));
      }
    }
  }

  appendChildren(el, children);
  return el;
}

export function appendChildren(parent, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) {
      appendChildren(parent, child);
    } else if (child instanceof Node) {
      parent.appendChild(child);
    } else {
      parent.appendChild(document.createTextNode(String(child)));
    }
  }
}

export function clear(el) {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

export function statusBadge(status, labelOverride = '') {
  const map = {
    confirmed: { cls: 'badge-confirmed', text: 'Confirmed', iconName: 'check' },
    unclear: { cls: 'badge-unclear', text: 'Unclear', iconName: 'alert' },
    missing: { cls: 'badge-missing', text: 'Missing', iconName: 'missing' },
    excluded: { cls: 'badge-excluded', text: 'Excluded', iconName: 'ban' },
    vague: { cls: 'badge-vague', text: 'Vague wording', iconName: 'spark' },
  };
  const cfg = map[status] || { cls: 'badge-neutral', text: status, iconName: 'alert' };
  return h(
    'span',
    { class: `badge ${cfg.cls}` },
    icon(cfg.iconName, 12),
    labelOverride || cfg.text
  );
}

export function priorityBadge(priority) {
  const key = String(priority || 'Medium').toLowerCase();
  const cls = key === 'high' ? 'badge-high' : key === 'low' ? 'badge-low' : 'badge-medium';
  return h('span', { class: `badge ${cls}` }, `${priority} priority`);
}

let toastTimerCount = 0;

export function showToast(message, variant = 'info') {
  const region = document.getElementById('toast-region');
  if (!region) return;

  const toast = h('div', {
    class: `toast ${variant === 'success' ? 'toast-success' : variant === 'error' ? 'toast-error' : ''}`,
    role: 'status',
    text: message,
  });
  region.appendChild(toast);
  toastTimerCount += 1;
  const delay = 2800 + Math.min(toastTimerCount, 2) * 200;
  window.setTimeout(() => {
    toast.remove();
    toastTimerCount = Math.max(0, toastTimerCount - 1);
  }, delay);
}

/**
 * Accessible confirmation modal (avoids native window.confirm styling issues).
 */
export function showConfirmDialog({ title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    if (!root) {
      resolve(false);
      return;
    }

    const previousFocus = document.activeElement;
    const appShell = document.querySelector('.app-shell');
    const skipLink = document.querySelector('.skip-link');
    const prevShellInert = appShell ? appShell.inert : false;
    const prevSkipInert = skipLink ? skipLink.inert : false;

    if (appShell) appShell.inert = true;
    if (skipLink) skipLink.inert = true;

    clear(root);
    root.hidden = false;

    const cleanup = (result) => {
      root.hidden = true;
      clear(root);
      root.removeEventListener('click', onBackdropClick);
      document.removeEventListener('keydown', onKeyDown);
      if (appShell) appShell.inert = prevShellInert;
      if (skipLink) skipLink.inert = prevSkipInert;
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }
      resolve(result);
    };

    const onBackdropClick = (e) => {
      if (e.target === root) cleanup(false);
    };

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cleanup(false);
      }
    };

    const cancelBtn = h('button', {
      type: 'button',
      class: 'btn btn-secondary',
      onClick: () => cleanup(false),
    }, cancelLabel);

    const confirmBtn = h('button', {
      type: 'button',
      class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`,
      onClick: () => cleanup(true),
    }, confirmLabel);

    const card = h(
      'div',
      {
        class: 'modal-card',
        role: 'alertdialog',
        'aria-modal': 'true',
        'aria-labelledby': 'modal-dialog-title',
        'aria-describedby': 'modal-dialog-desc',
      },
      h('h2', { id: 'modal-dialog-title', class: 'modal-title', text: title }),
      h('p', { id: 'modal-dialog-desc', class: 'item-card-body', text: message }),
      h('div', { class: 'modal-actions' }, cancelBtn, confirmBtn)
    );

    root.addEventListener('click', onBackdropClick);
    document.addEventListener('keydown', onKeyDown);
    root.appendChild(card);
    cancelBtn.focus();
  });
}

export function renderEmptyState({ iconName = 'newRequest', title, description, actionLabel, onAction }) {
  const children = [
    h('div', { class: 'empty-icon' }, icon(iconName, 28)),
    h('h2', { class: 'empty-title', text: title }),
    h('p', { class: 'empty-description', text: description }),
  ];
  if (actionLabel && typeof onAction === 'function') {
    children.push(
      h(
        'button',
        { type: 'button', class: 'btn btn-primary btn-lg', onClick: onAction },
        actionLabel,
        icon('arrowRight', 16)
      )
    );
  }
  return h('section', { class: 'empty-state' }, ...children);
}
