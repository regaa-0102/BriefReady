import { getState } from '../state/store.js';
import { navigate } from '../router.js';
import { h, icon, priorityBadge, renderEmptyState, statusBadge } from '../utils/dom.js';

export function renderMissingDetails() {
  const state = getState();
  const wrapper = h('div', { class: 'stack view-enter' });

  if (!state.analyzed) {
    wrapper.appendChild(
      renderEmptyState({
        iconName: 'missing',
        title: 'No missing-detail checks yet',
        description: 'Analyse a client request to check all 11 essential project details (pages, features, users, deadline, budget, content, design, hosting, revisions, testing, and acceptance criteria).',
        actionLabel: 'Go to New Request',
        onAction: () => navigate('new-request'),
      })
    );
    return wrapper;
  }

  const missing = state.missingChecks.filter((c) => c.status === 'missing');
  const unclear = state.missingChecks.filter((c) => c.status === 'unclear');
  const confirmed = state.missingChecks.filter((c) => c.status === 'confirmed');

  wrapper.appendChild(
    h(
      'div',
      { class: 'grid-3' },
      h('div', { class: 'kpi-card' }, h('span', { class: 'kpi-label', text: 'Missing (Not mentioned)' }), h('span', { class: 'kpi-value', text: String(missing.length) })),
      h('div', { class: 'kpi-card' }, h('span', { class: 'kpi-label', text: 'Mentioned but Unclear' }), h('span', { class: 'kpi-value', text: String(unclear.length) })),
      h('div', { class: 'kpi-card' }, h('span', { class: 'kpi-label', text: 'Confirmed' }), h('span', { class: 'kpi-value', text: String(confirmed.length) }))
    )
  );

  const renderGroup = (title, subtitle, items, badgeStatus, emptyText) => {
    const section = h(
      'section',
      { class: 'card stack-sm' },
      h(
        'div',
        { class: 'card-header' },
        h('div', {}, h('h2', { class: 'card-title', text: `${title} (${items.length})` }), h('p', { class: 'card-subtitle', text: subtitle })),
        badgeStatus === 'missing'
          ? h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => navigate('questions') }, 'Open Client Questions', icon('arrowRight', 14))
          : null
      )
    );

    if (items.length === 0) {
      section.appendChild(h('p', { class: 'item-card-body', text: emptyText }));
      return section;
    }

    const grid = h('div', { class: 'grid-2' });
    for (const check of items) {
      const card = h(
        'article',
        { class: 'item-card' },
        h(
          'div',
          { class: 'item-card-header' },
          statusBadge(check.status),
          priorityBadge(check.priority)
        ),
        h('h3', { class: 'item-card-title', text: check.label }),
        h('p', { class: 'item-card-body', text: check.reason }),
        check.evidence
          ? h('blockquote', {
              class: 'evidence-quote',
              text: `${check.evidenceSource === 'Client reply' ? 'Client reply' : 'Evidence'}: "${check.evidence}"`,
            })
          : null,
        check.status !== 'confirmed'
          ? h('p', { class: 'item-card-body' }, h('strong', { text: 'Suggested question: ' }), check.question)
          : null
      );
      grid.appendChild(card);
    }
    section.appendChild(grid);
    return section;
  };

  wrapper.appendChild(
    renderGroup(
      'Missing Details',
      'Essential items not mentioned anywhere in the request.',
      missing,
      'missing',
      'Every essential detail was at least mentioned in this request.'
    )
  );
  wrapper.appendChild(
    renderGroup(
      'Mentioned but Unclear',
      'Details hinted at vaguely or uncertainly that still need confirmation.',
      unclear,
      'unclear',
      'No partially mentioned items need clarification right now.'
    )
  );
  wrapper.appendChild(
    renderGroup(
      'Confirmed Details',
      'Checklist areas explicitly covered by the request.',
      confirmed,
      'confirmed',
      'None of the 11 checklist areas are confirmed yet.'
    )
  );

  return wrapper;
}
