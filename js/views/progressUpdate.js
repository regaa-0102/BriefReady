import { getActiveRequest, getState, resetProgressUpdate, sendUpdateToClient, updateProgressText } from '../state/store.js';
import { navigate } from '../router.js';
import { h, icon, renderEmptyState, showToast } from '../utils/dom.js';
import { copyText } from '../utils/export.js';

export function renderProgressUpdate() {
  const state = getState();
  const wrapper = h('div', { class: 'stack view-enter' });

  if (!state.analyzed && state.checklist.length === 0) {
    wrapper.appendChild(
      renderEmptyState({
        iconName: 'update',
        title: 'No progress update yet',
        description: 'Analyse a request and track checklist tasks to build a factual client progress update.',
        actionLabel: 'Go to New Request',
        onAction: () => navigate('new-request'),
      })
    );
    return wrapper;
  }

  const activeReq = getActiveRequest();
  const done = state.checklist.filter((t) => t.status === 'Done').length;
  const inProgress = state.checklist.filter((t) => t.status === 'In Progress').length;
  const waiting = state.checklist.filter((t) => t.status === 'Waiting on Client').length;
  const todo = state.checklist.filter((t) => t.status === 'To Do').length;

  const isOutOfSync =
    state.progressUpdate.userEdited &&
    state.progressUpdate.text.trim() !== state.progressUpdate.autoText.trim();

  const area = h('textarea', {
    id: 'progress-update-text',
    class: 'textarea',
    style: 'min-height:300px;font-family:var(--font-sans);',
    value: state.progressUpdate.text,
    'aria-label': 'Editable client progress update message',
  });

  const editedBadge = h('span', {
    class: 'badge badge-neutral',
    text: 'Edited manually',
    hidden: !state.progressUpdate.userEdited,
  });

  area.addEventListener('input', () => {
    updateProgressText(area.value);
    editedBadge.hidden = false;
  });

  wrapper.appendChild(
    h(
      'div',
      { class: 'grid-kpi' },
      h('div', { class: 'kpi-card' }, h('span', { class: 'kpi-label', text: 'Done (Completed)' }), h('span', { class: 'kpi-value', text: String(done) }), h('span', { class: 'kpi-meta', text: 'Only these are marked completed' })),
      h('div', { class: 'kpi-card' }, h('span', { class: 'kpi-label', text: 'In Progress' }), h('span', { class: 'kpi-value', text: String(inProgress) }), h('span', { class: 'kpi-meta', text: 'Currently being worked on' })),
      h('div', { class: 'kpi-card' }, h('span', { class: 'kpi-label', text: 'Waiting on Client' }), h('span', { class: 'kpi-value', text: String(waiting) }), h('span', { class: 'kpi-meta', text: 'Blocked on client input' })),
      h('div', { class: 'kpi-card' }, h('span', { class: 'kpi-label', text: 'To Do' }), h('span', { class: 'kpi-value', text: String(todo) }), h('span', { class: 'kpi-meta', text: 'Not started yet' }))
    )
  );

  wrapper.appendChild(
    h(
      'section',
      { class: 'card stack-sm' },
      h(
        'div',
        { class: 'card-header' },
        h(
          'div',
          {},
          h('h2', { class: 'card-title', text: 'Client Progress Update' }),
          h('p', {
            class: 'card-subtitle',
            text: 'Generated strictly from real checklist statuses. Only tasks marked "Done" are described as completed.',
          })
        ),
        h(
          'div',
          { class: 'btn-group' },
          editedBadge,
          state.progressUpdate.userEdited
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-secondary btn-sm',
                  'data-focus-id': 'progress-reset',
                  'data-focus-fallback': 'progress-update-text',
                  onClick: () => resetProgressUpdate(),
                },
                icon('refresh', 14),
                'Reset to Latest'
              )
            : null,
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-secondary btn-sm',
              onClick: () => copyText(area.value, 'Progress update copied.'),
            },
            icon('copy', 15),
            'Copy Update'
          ),
          activeReq
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-primary btn-sm',
                  'data-focus-id': 'send-update-to-client',
                  onClick: () => {
                    sendUpdateToClient(activeReq.id);
                    showToast(`Update shared with ${activeReq.clientEmail} (demo simulation, no real email sent).`, 'success');
                  },
                },
                icon('arrowRight', 14),
                `Send Update to Client (${activeReq.sentUpdatesToClient.length})`
              )
            : null
        )
      ),
      isOutOfSync
        ? h(
            'div',
            { class: 'notice notice-warning' },
            icon('alert', 16),
            h(
              'div',
              { class: 'notice-content' },
              'You edited this message manually, so newer checklist changes were not overwritten. Click "Reset to Latest" to regenerate from current task statuses.'
            )
          )
        : null,
      h('div', { class: 'field' }, h('label', { for: 'progress-update-text', class: 'sr-only', text: 'Progress update message' }), area),
      h(
        'div',
        { class: 'meta-row' },
        h('span', { class: 'field-hint', text: 'Need to change a task status first? Update it in Checklist.' }),
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onClick: () => navigate('checklist') }, 'Go to Checklist', icon('arrowRight', 14))
      )
    )
  );

  return wrapper;
}
