import { CATEGORIES } from '../engine/rules.js';
import {
  clearEditDraft,
  getEditDraft,
  getState,
  setAnalysisFilters,
  setEditDraft,
  updateEditDraft,
  updateItemDetails,
  updateItemStatus,
} from '../state/store.js';
import { navigate } from '../router.js';
import { h, icon, renderEmptyState, showToast, statusBadge } from '../utils/dom.js';

/**
 * Safely build highlighted DOM nodes from rawText using exact span offsets.
 * Priority when spans overlap: vague > excluded > unclear > confirmed.
 */
function buildHighlightedRequest(rawText, items, vagueWords, onSelectSpan) {
  const container = h('div', { class: 'request-preview', 'aria-label': 'Original client request with highlights' });
  if (!rawText) return container;

  const boundaries = new Set([0, rawText.length]);
  const spans = [];

  for (const item of items) {
    if (typeof item.start === 'number' && typeof item.end === 'number' && item.end > item.start) {
      boundaries.add(item.start);
      boundaries.add(item.end);
      spans.push({
        start: item.start,
        end: item.end,
        targetKind: 'item',
        targetId: item.id,
        type: item.status === 'excluded' ? 'excluded' : item.status === 'unclear' ? 'unclear' : 'confirmed',
        priority: item.status === 'excluded' ? 3 : item.status === 'unclear' ? 2 : 1,
        label: `${item.status.toUpperCase()} (${item.categoryLabel}): ${item.title}`,
      });
    }
  }

  for (const v of vagueWords) {
    if (typeof v.start === 'number' && typeof v.end === 'number' && v.end > v.start) {
      boundaries.add(v.start);
      boundaries.add(v.end);
      spans.push({
        start: v.start,
        end: v.end,
        targetKind: 'vague',
        targetId: v.id,
        type: 'vague',
        priority: 4,
        label: `VAGUE WORD "${v.term}": ${v.why}`,
      });
    }
  }

  const points = Array.from(boundaries).filter((p) => p >= 0 && p <= rawText.length).sort((a, b) => a - b);

  for (let i = 0; i < points.length - 1; i += 1) {
    const segStart = points[i];
    const segEnd = points[i + 1];
    if (segEnd <= segStart) continue;

    const segText = rawText.slice(segStart, segEnd);
    const covering = spans
      .filter((s) => s.start <= segStart && s.end >= segEnd)
      .sort((a, b) => b.priority - a.priority);

    if (!covering.length) {
      container.appendChild(document.createTextNode(segText));
    } else {
      const top = covering[0];
      const titleTip = covering.map((c) => c.label).join(' | ');
      const mark = h('mark', {
        class: `hl hl-${top.type}`,
        role: 'button',
        tabindex: '0',
        title: titleTip,
        'aria-label': `${segText}. ${top.label}. Activate to show matching item.`,
        text: segText,
        onClick: (e) => {
          e.preventDefault();
          if (typeof onSelectSpan === 'function') onSelectSpan(top);
        },
        onKeyDown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (typeof onSelectSpan === 'function') onSelectSpan(top);
          }
        },
      });
      container.appendChild(mark);
    }
  }

  return container;
}

export function renderAnalysis() {
  const state = getState();
  const wrapper = h('div', { class: 'stack view-enter' });

  if (!state.analyzed) {
    wrapper.appendChild(
      renderEmptyState({
        iconName: 'analysis',
        title: 'No request analysed yet',
        description: 'Paste a client request on the New Request view to inspect highlights, extracted items, and vague wording.',
        actionLabel: 'Go to New Request',
        onAction: () => navigate('new-request'),
      })
    );
    return wrapper;
  }

  const counts = {
    all: state.items.length,
    confirmed: state.items.filter((i) => i.status === 'confirmed').length,
    unclear: state.items.filter((i) => i.status === 'unclear').length,
    excluded: state.items.filter((i) => i.status === 'excluded').length,
  };

  // Two-column layout: original highlighted request on left, results on right
  const layout = h('div', { class: 'grid-analysis' });

  const revealMatchingCard = (span) => {
    const main = document.getElementById('main-content') || wrapper;
    const findTarget = () => {
      const attr = span.targetKind === 'vague' ? 'data-vague-id' : 'data-item-id';
      for (const el of main.querySelectorAll(`[${attr}]`)) {
        if (el.getAttribute(attr) === span.targetId) return el;
      }
      return null;
    };

    let target = findTarget();
    if (!target && span.targetKind === 'item') {
      setAnalysisFilters({ status: 'all', category: 'all' });
      target = findTarget();
    }
    if (!target) return;

    for (const active of main.querySelectorAll('.item-card.is-active-target')) {
      active.classList.remove('is-active-target');
    }
    target.classList.add('is-active-target');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    target.focus({ preventScroll: true });
  };

  // Left panel
  const leftCol = h('div', { class: 'stack-sm' });
  leftCol.appendChild(
    h(
      'section',
      { class: 'card' },
      h(
        'div',
        { class: 'card-header' },
        h(
          'div',
          {},
          h('h2', { class: 'card-title', text: 'Original Request' }),
          h('p', { class: 'card-subtitle', text: 'Click, tap, or press Enter on any highlighted phrase to show its matching item.' })
        ),
        h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => navigate('new-request') }, 'Edit Request')
      ),
      buildHighlightedRequest(state.rawText, state.items, state.vagueWords, revealMatchingCard),
      h(
        'div',
        { class: 'legend-row', 'aria-label': 'Highlight legend' },
        statusBadge('confirmed'),
        statusBadge('unclear'),
        statusBadge('excluded'),
        statusBadge('vague')
      )
    )
  );

  // Vague wording explanations
  const vagueCard = h(
    'section',
    { class: 'card stack-sm' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: `Vague Wording (${state.vagueWords.length})` }),
        h('p', { class: 'card-subtitle', text: 'Subjective words that should be clarified before starting work.' })
      )
    )
  );

  if (state.vagueWords.length === 0) {
    vagueCard.appendChild(h('p', { class: 'item-card-body', text: 'No common vague trigger words were detected.' }));
  } else {
    for (const v of state.vagueWords) {
      vagueCard.appendChild(
        h(
          'article',
          { class: 'item-card', 'data-vague-id': v.id, tabindex: '-1' },
          h(
            'div',
            { class: 'item-card-header' },
            statusBadge('vague', `"${v.exactPhrase}"`),
            h('span', { class: 'field-hint', text: `Rule: ${v.term}` })
          ),
          h('p', { class: 'item-card-body' }, h('strong', { text: 'Why it is vague: ' }), v.why),
          h('p', { class: 'item-card-body' }, h('strong', { text: 'What to ask: ' }), v.question)
        )
      );
    }
  }
  leftCol.appendChild(vagueCard);

  if (state.contradictions && state.contradictions.length > 0) {
    const conflictCard = h(
      'section',
      { class: 'card stack-sm' },
      h(
        'div',
        { class: 'card-header' },
        h(
          'div',
          {},
          h('h2', { class: 'card-title', text: `Contradictions (${state.contradictions.length})` }),
          h('p', { class: 'card-subtitle', text: 'Conflicting statements are flagged for client clarification without choosing a winner.' })
        ),
        h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => navigate('questions') }, 'Open Questions', icon('arrowRight', 14))
      )
    );
    for (const c of state.contradictions) {
      conflictCard.appendChild(
        h(
          'article',
          { class: 'item-card' },
          h(
            'div',
            { class: 'item-card-header' },
            statusBadge('missing', 'Conflict'),
            h('span', { class: 'badge badge-neutral', text: c.label })
          ),
          h('blockquote', { class: 'evidence-quote', text: `Statement A: "${c.phraseA}"` }),
          h('blockquote', { class: 'evidence-quote', text: `Statement B: "${c.phraseB}"` }),
          h('p', { class: 'item-card-body' }, h('strong', { text: 'Question added: ' }), c.question)
        )
      );
    }
    leftCol.appendChild(conflictCard);
  }

  // Right panel: filterable extracted items
  const rightCol = h('section', { class: 'card stack-sm' });

  const statusFilters = [
    { id: 'all', label: `All (${counts.all})` },
    { id: 'confirmed', label: `Confirmed (${counts.confirmed})` },
    { id: 'unclear', label: `Unclear (${counts.unclear})` },
    { id: 'excluded', label: `Excluded (${counts.excluded})` },
  ];

  const categorySelect = h(
    'select',
    {
      id: 'analysis-category-filter',
      class: 'select',
      'aria-label': 'Filter by category',
      onChange: (e) => setAnalysisFilters({ category: e.target.value }),
    },
    h('option', { value: 'all', text: 'All categories', selected: state.analysisCategoryFilter === 'all' }),
    ...CATEGORIES.map((c) =>
      h('option', {
        value: c.id,
        text: c.label,
        selected: state.analysisCategoryFilter === c.id,
      })
    )
  );

  rightCol.appendChild(
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: 'Extracted Items' }),
        h('p', {
          class: 'card-subtitle',
          text: 'Changing a label updates Brief, Checklist, Questions, Missing Details, and Overview.',
        })
      ),
      h('div', { style: 'min-width:190px;' }, categorySelect)
    )
  );

  rightCol.appendChild(
    h(
      'div',
      { class: 'filter-bar', role: 'group', 'aria-label': 'Filter extracted items by status' },
      ...statusFilters.map((f) =>
        h('button', {
          type: 'button',
          class: `filter-pill ${state.analysisFilter === f.id ? 'is-active' : ''}`,
          'aria-pressed': String(state.analysisFilter === f.id),
          'data-focus-id': `analysis-filter-${f.id}`,
          text: f.label,
          onClick: () => setAnalysisFilters({ status: f.id }),
        })
      )
    )
  );

  const filtered = state.items.filter((item) => {
    const okStatus = state.analysisFilter === 'all' || item.status === state.analysisFilter;
    const okCat = state.analysisCategoryFilter === 'all' || item.category === state.analysisCategoryFilter;
    return okStatus && okCat;
  });

  if (filtered.length === 0) {
    rightCol.appendChild(
      h('p', { class: 'item-card-body', text: 'No extracted items match the current filters.' })
    );
  } else {
    const list = h('div', { class: 'stack-sm' });
    for (const item of filtered) {
      list.appendChild(renderAnalysisItemCard(item));
    }
    rightCol.appendChild(list);
  }

  layout.appendChild(leftCol);
  layout.appendChild(rightCol);
  wrapper.appendChild(layout);
  return wrapper;
}

function renderAnalysisItemCard(item) {
  const card = h('article', { class: 'item-card', 'data-item-id': item.id, tabindex: '-1' });

  const renderViewMode = () => {
    while (card.firstChild) card.removeChild(card.firstChild);

    const statusSelect = h(
      'select',
      {
        class: 'select',
        style: 'width:auto;padding:0.32rem 0.6rem;font-size:0.8rem;',
        'aria-label': `Label for ${item.title}`,
        'data-focus-id': `item-status-${item.id}`,
        onChange: (e) => {
          updateItemStatus(item.id, e.target.value);
          showToast(`Updated label to ${e.target.value}. Downstream views synced.`, 'success');
        },
      },
      h('option', { value: 'confirmed', text: 'Confirmed', selected: item.status === 'confirmed' }),
      h('option', { value: 'unclear', text: 'Unclear', selected: item.status === 'unclear' }),
      h('option', { value: 'excluded', text: 'Excluded', selected: item.status === 'excluded' })
    );

    card.appendChild(
      h(
        'div',
        { class: 'item-card-header' },
        h(
          'div',
          { class: 'btn-group' },
          statusBadge(item.status),
          h('span', { class: 'badge badge-neutral', text: item.categoryLabel }),
          item.evidenceSource === 'Client reply' ? h('span', { class: 'badge badge-neutral', text: 'Client reply' }) : null
        ),
        item.userEdited ? h('span', { class: 'badge badge-neutral', text: 'Edited' }) : null
      )
    );
    card.appendChild(h('h3', { class: 'item-card-title', text: item.title }));
    if (item.reason) {
      card.appendChild(h('p', { class: 'item-card-body', text: item.reason }));
    }
    if (item.evidenceSource === 'Client reply') {
      if (item.originalPhrase) {
        card.appendChild(
          h(
            'blockquote',
            { class: 'evidence-quote', 'aria-label': 'Exact phrase from original request' },
            `Original request: "${item.originalPhrase}"`
          )
        );
      }
      card.appendChild(
        h(
          'blockquote',
          { class: 'evidence-quote', 'aria-label': 'Client reply evidence' },
          `Client reply: "${item.replyText || item.exactPhrase}"`
        )
      );
    } else {
      card.appendChild(
        h(
          'blockquote',
          { class: 'evidence-quote', 'aria-label': 'Exact phrase from request' },
          `Exact phrase: "${item.exactPhrase}"`
        )
      );
    }
    const categorySelect = (item.category === 'unclassified' || item.wasUnclassified)
      ? h(
          'select',
          {
            class: 'select',
            style: 'width:auto;padding:0.32rem 0.6rem;font-size:0.8rem;',
            'aria-label': `Category for ${item.title}`,
            'data-focus-id': `item-category-${item.id}`,
            onChange: (e) => {
              updateItemDetails(item.id, { category: e.target.value });
              showToast('Category updated. Downstream views synced.', 'success');
            },
          },
          ...CATEGORIES.map((c) => h('option', { value: c.id, text: c.label, selected: item.category === c.id }))
        )
      : null;

    card.appendChild(
      h(
        'div',
        { class: 'item-card-footer' },
        h(
          'div',
          { class: 'btn-group' },
          h('span', { class: 'field-hint', text: 'Label:' }),
          statusSelect,
          categorySelect ? h('span', { class: 'field-hint', text: 'Category:' }) : null,
          categorySelect
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-ghost btn-sm',
            'data-focus-id': `item-edit-${item.id}`,
            onClick: () => {
              const draft = setEditDraft('analysis', item.id, {
                title: item.title,
                category: item.category,
                reason: item.reason || '',
              });
              renderEditMode(draft, true);
            },
          },
          icon('edit', 14),
          'Edit'
        )
      )
    );
  };

  const renderEditMode = (draft, shouldFocus = false) => {
    while (card.firstChild) card.removeChild(card.firstChild);

    const titleInput = h('input', {
      type: 'text',
      class: 'input',
      value: draft.title,
      'aria-label': 'Item title',
      'data-focus-id': `item-edit-title-${item.id}`,
      onInput: (e) => updateEditDraft('analysis', item.id, { title: e.target.value }),
    });
    const catSelect = h(
      'select',
      {
        class: 'select',
        'aria-label': 'Item category',
        'data-focus-id': `item-edit-cat-${item.id}`,
        onChange: (e) => updateEditDraft('analysis', item.id, { category: e.target.value }),
      },
      ...CATEGORIES.map((c) => h('option', { value: c.id, text: c.label, selected: draft.category === c.id }))
    );
    const reasonInput = h('textarea', {
      class: 'textarea',
      style: 'min-height:70px;',
      value: draft.reason || '',
      'aria-label': 'Explanation or note',
      'data-focus-id': `item-edit-reason-${item.id}`,
      onInput: (e) => updateEditDraft('analysis', item.id, { reason: e.target.value }),
    });

    card.append(
      h('div', { class: 'field' }, h('label', { class: 'field-label', text: 'Item Title' }), titleInput),
      h('div', { class: 'field' }, h('label', { class: 'field-label', text: 'Category' }), catSelect),
      h('div', { class: 'field' }, h('label', { class: 'field-label', text: 'Explanation / Note' }), reasonInput),
      h(
        'div',
        { class: 'item-card-footer' },
        h('span', { class: 'field-hint', text: `Evidence locked: "${item.exactPhrase}"` }),
        h(
          'div',
          { class: 'btn-group' },
          h('button', {
            type: 'button',
            class: 'btn btn-secondary btn-sm',
            'data-focus-id': `item-edit-cancel-${item.id}`,
            onClick: () => {
              clearEditDraft('analysis', item.id);
              renderViewMode();
              const editBtn = card.querySelector(`[data-focus-id="item-edit-${item.id}"]`);
              if (editBtn) editBtn.focus({ preventScroll: true });
            },
          }, 'Cancel'),
          h('button', {
            type: 'button',
            class: 'btn btn-primary btn-sm',
            'data-focus-id': `item-edit-save-${item.id}`,
            'data-focus-fallback': `item-edit-${item.id}`,
            onClick: () => {
              if (!titleInput.value.trim()) {
                showToast('Title cannot be empty.', 'error');
                titleInput.focus();
                return;
              }
              clearEditDraft('analysis', item.id);
              updateItemDetails(item.id, {
                title: titleInput.value,
                category: catSelect.value,
                reason: reasonInput.value,
              });
              showToast('Item updated.', 'success');
            },
          }, 'Save')
        )
      )
    );
    if (shouldFocus) titleInput.focus();
  };

  const existingDraft = getEditDraft('analysis', item.id);
  if (existingDraft) {
    renderEditMode(existingDraft, false);
  } else {
    renderViewMode();
  }
  return card;
}
