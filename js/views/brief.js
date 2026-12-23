import {
  BRIEF_SECTIONS,
  formatBriefAsText,
  getState,
  resetBriefSection,
  updateBriefSection,
} from '../state/store.js';
import { navigate } from '../router.js';
import { h, icon, renderEmptyState } from '../utils/dom.js';
import { copyText, downloadTxt, printDocument } from '../utils/export.js';

export function renderBrief() {
  const state = getState();
  const wrapper = h('div', { class: 'stack view-enter' });

  if (!state.analyzed) {
    wrapper.appendChild(
      renderEmptyState({
        iconName: 'brief',
        title: 'No project brief yet',
        description: 'Analyse a client request to generate an editable project brief built strictly from confirmed items.',
        actionLabel: 'Go to New Request',
        onAction: () => navigate('new-request'),
      })
    );
    return wrapper;
  }

  // Print-only document header
  wrapper.appendChild(
    h(
      'div',
      { class: 'print-only', style: 'margin-bottom:16px;border-bottom:2px solid #0f2342;padding-bottom:8px;' },
      h('h1', { style: 'margin:0;font-size:20pt;color:#0f2342;', text: 'BriefReady – Project Brief' }),
      h('p', { style: 'margin:4px 0 0;color:#4a5a70;font-size:10pt;', text: `Clarity Before Commitment. · Generated ${new Date().toLocaleDateString()}` }),
      h('p', { style: 'margin:4px 0 0;color:#4a5a70;font-size:9pt;', text: 'Built strictly from confirmed items. Unconfirmed details are marked "To be confirmed".' })
    )
  );

  // Action toolbar
  wrapper.appendChild(
    h(
      'section',
      { class: 'card no-print' },
      h(
        'div',
        { class: 'meta-row' },
        h(
          'div',
          {},
          h('h2', { class: 'card-title', text: 'Editable Project Brief' }),
          h('p', {
            class: 'card-subtitle',
            text: 'Built from Confirmed items only. Unconfirmed sections display "To be confirmed". Manual edits are never overwritten automatically.',
          })
        ),
        h(
          'div',
          { class: 'btn-group' },
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-secondary btn-sm',
              onClick: () => copyText(formatBriefAsText(), 'Project brief copied.'),
            },
            icon('copy', 15),
            'Copy Brief'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-secondary btn-sm',
              onClick: () => downloadTxt('briefready-project-brief.txt', formatBriefAsText()),
            },
            icon('download', 15),
            'Download TXT'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-primary btn-sm',
              onClick: () => printDocument(),
            },
            icon('print', 15),
            'Print / Save PDF'
          )
        )
      )
    )
  );

  const docContainer = h('div', { class: 'brief-doc' });

  for (const section of BRIEF_SECTIONS) {
    const data = state.briefSections[section.id];
    const isOutOfSync = data.userEdited && data.value.trim() !== data.autoValue.trim();

    const printVal = h('div', { class: 'print-value', text: data.value || 'To be confirmed' });

    const area = h('textarea', {
      id: `brief-${section.id}`,
      class: 'textarea brief-field-textarea screen-only-field',
      style: 'min-height:84px;',
      value: data.value,
      'aria-label': section.label,
    });

    area.addEventListener('input', () => {
      updateBriefSection(section.id, area.value);
      printVal.textContent = area.value || 'To be confirmed';
      editedBadge.hidden = false;
    });

    const editedBadge = h('span', {
      class: 'badge badge-neutral no-print',
      text: 'Edited manually',
      hidden: !data.userEdited,
    });

    const card = h(
      'section',
      { class: 'brief-section-card card' },
      h(
        'div',
        { class: 'brief-section-head' },
        h('label', { for: `brief-${section.id}`, class: 'brief-section-title', text: section.label }),
        h(
          'div',
          { class: 'btn-group no-print' },
          editedBadge,
          data.userEdited
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-ghost btn-sm',
                  'data-focus-id': `brief-reset-${section.id}`,
                  'data-focus-fallback': `brief-${section.id}`,
                  onClick: () => resetBriefSection(section.id),
                },
                icon('refresh', 14),
                'Reset from Analysis'
              )
            : null
        )
      ),
      isOutOfSync
        ? h(
            'div',
            { class: 'notice notice-warning no-print' },
            icon('alert', 16),
            h(
              'div',
              { class: 'notice-content' },
              'You edited this section manually, so recent Analysis label changes were not applied automatically. Click "Reset from Analysis" to replace your text with the regenerated version.'
            )
          )
        : null,
      area,
      printVal
    );

    docContainer.appendChild(card);
  }

  wrapper.appendChild(docContainer);
  return wrapper;
}
