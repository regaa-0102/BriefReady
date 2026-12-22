import { clearAll, hasUnsavedWork } from '../state/store.js';
import { navigate } from '../router.js';
import { h, icon, showConfirmDialog, showToast, statusBadge } from '../utils/dom.js';

export function renderHelpPrivacy() {
  const wrapper = h('div', { class: 'stack view-enter' });

  wrapper.appendChild(
    h(
      'section',
      { class: 'card stack-sm' },
      h('h2', { class: 'card-title', text: 'How BriefReady Works' }),
      h('p', {
        class: 'item-card-body',
        text: 'BriefReady – Project Brief Review ("Clarity Before Commitment.") helps freelancers, student teams, and small agencies review short or unclear client requests before committing to work.',
      }),
      h(
        'ul',
        { class: 'clean-list' },
        h('li', { text: 'Paste a client request on New Request and click Analyse Request.' }),
        h('li', { text: 'Inspect exact quotes, vague wording warnings, and rule-based labels on Analysis.' }),
        h('li', { text: 'Change any label (Confirmed / Unclear / Excluded) or edit items — downstream views stay in sync without overwriting text you edited manually.' }),
        h('li', { text: 'Export your Project Brief (Copy, TXT, or Print/PDF), track work in Checklist, send Client Questions, and copy factual Progress Updates.' })
      ),
      h(
        'div',
        { class: 'legend-row' },
        statusBadge('confirmed'),
        statusBadge('unclear'),
        statusBadge('missing'),
        statusBadge('excluded'),
        statusBadge('vague')
      )
    )
  );

  wrapper.appendChild(
    h(
      'div',
      { class: 'grid-2' },
      h(
        'section',
        { class: 'card stack-sm' },
        h(
          'div',
          { class: 'btn-group' },
          icon('lock', 18),
          h('h2', { class: 'card-title', text: 'Privacy Guarantees' })
        ),
        h(
          'ul',
          { class: 'clean-list' },
          h('li', { text: '100% client-side processing in your browser using plain JavaScript.' }),
          h('li', { text: 'No backend server, database, analytics, login, external API, or AI service.' }),
          h('li', { text: 'All request data stays in memory only — no localStorage, sessionStorage, or cookies are used.' }),
          h('li', { text: 'User-entered text is always rendered safely via textContent and DOM nodes (never innerHTML).' }),
          h('li', { text: 'The browser warns you before refreshing or closing the tab while you have unsaved work.' })
        ),
        h(
          'div',
          { style: 'padding-top:8px;' },
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-danger btn-sm',
              onClick: async () => {
                if (!hasUnsavedWork()) {
                  showToast('There is no active session data to clear.');
                  return;
                }
                const ok = await showConfirmDialog({
                  title: 'Clear all session data?',
                  message: 'All pasted request text, analysis items, brief edits, tasks, questions, and logs will be cleared from memory.',
                  confirmLabel: 'Clear All',
                  danger: true,
                });
                if (!ok) return;
                clearAll();
                showToast('Session cleared.', 'success');
                navigate('overview');
              },
            },
            icon('trash', 14),
            'Clear Session Data'
          )
        )
      ),
      h(
        'section',
        { class: 'card stack-sm' },
        h(
          'div',
          { class: 'btn-group' },
          icon('alert', 18),
          h('h2', { class: 'card-title', text: 'Limitations to Know' })
        ),
        h(
          'ul',
          { class: 'clean-list' },
          h('li', { text: 'Analysis uses deterministic pattern rules, not an AI language model. Unusual phrasing may be placed in Unclassified Statement as Unclear instead of being dropped.' }),
          h('li', { text: 'The engine never invents requirements, prices, or timelines. Always review labels with human judgment.' }),
          h('li', { text: 'Because nothing is persisted to storage, refreshing or closing the tab clears your session. Export your brief or copy questions before leaving.' }),
          h('li', { text: 'Best suited for reviewing one English client request at a time.' })
        )
      )
    )
  );

  wrapper.appendChild(
    h(
      'section',
      { class: 'card card-subtle stack-sm' },
      h('h2', { class: 'card-title', text: 'Accessibility & Design Notes' }),
      h(
        'ul',
        { class: 'clean-list' },
        h('li', { text: 'Every status label pairs text and an icon with colour so meaning never depends on colour alone.' }),
        h('li', { text: 'All interactive controls support keyboard navigation with visible focus indicators and a Skip to main content link.' }),
        h('li', { text: 'Switch between Light and Dark mode at any time from the sidebar (or top bar on mobile).' })
      )
    )
  );

  return wrapper;
}
