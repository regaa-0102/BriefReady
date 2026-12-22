import {
  TASK_STATUSES,
  addTask,
  deleteTask,
  getState,
  updateTask,
} from '../state/store.js';
import { navigate } from '../router.js';
import { h, icon, renderEmptyState, showConfirmDialog, showToast } from '../utils/dom.js';

function statusBadgeClass(status) {
  if (status === 'Done') return 'badge-confirmed';
  if (status === 'In Progress') return 'badge-unclear';
  if (status === 'Waiting on Client') return 'badge-missing';
  return 'badge-neutral';
}

export function renderChecklist() {
  const state = getState();
  const wrapper = h('div', { class: 'stack view-enter' });

  if (!state.analyzed && state.checklist.length === 0) {
    wrapper.appendChild(
      renderEmptyState({
        iconName: 'checklist',
        title: 'No checklist tasks yet',
        description: 'Analyse a client request to turn confirmed requirements into trackable tasks.',
        actionLabel: 'Go to New Request',
        onAction: () => navigate('new-request'),
      })
    );
    return wrapper;
  }

  const total = state.checklist.length;
  const doneCount = state.checklist.filter((t) => t.status === 'Done').length;
  const inProgressCount = state.checklist.filter((t) => t.status === 'In Progress').length;
  const waitingCount = state.checklist.filter((t) => t.status === 'Waiting on Client').length;
  const todoCount = state.checklist.filter((t) => t.status === 'To Do').length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  // Progress summary card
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
          h('h2', { class: 'card-title', text: 'Task Progress' }),
          h('p', { class: 'card-subtitle', text: `${doneCount} of ${total} tasks completed (${pct}%)` })
        ),
        h(
          'div',
          { class: 'btn-group' },
          h('span', { class: 'badge badge-neutral', text: `To Do: ${todoCount}` }),
          h('span', { class: 'badge badge-unclear', text: `In Progress: ${inProgressCount}` }),
          h('span', { class: 'badge badge-missing', text: `Waiting on Client: ${waitingCount}` }),
          h('span', { class: 'badge badge-confirmed', text: `Done: ${doneCount}` })
        )
      ),
      h(
        'div',
        {
          class: 'progress-track',
          role: 'progressbar',
          'aria-valuenow': String(pct),
          'aria-valuemin': '0',
          'aria-valuemax': '100',
          'aria-label': 'Checklist progress',
        },
        (() => {
          const fill = h('div', { class: 'progress-fill' });
          fill.style.width = `${pct}%`;
          return fill;
        })()
      )
    )
  );

  // Add task form
  const titleInput = h('input', { type: 'text', id: 'new-task-title', class: 'input', placeholder: 'Task title (e.g., Confirm page structure)' });
  const ownerInput = h('input', { type: 'text', id: 'new-task-owner', class: 'input', placeholder: 'Owner (e.g., Team, Client)', value: 'Team' });
  const statusInput = h(
    'select',
    { id: 'new-task-status', class: 'select' },
    ...TASK_STATUSES.map((s) => h('option', { value: s, text: s }))
  );
  const descInput = h('input', { type: 'text', id: 'new-task-desc', class: 'input', placeholder: 'Short description (optional)' });

  const addForm = h(
    'form',
    {
      class: 'card stack-sm',
      onSubmit: (e) => {
        e.preventDefault();
        if (!titleInput.value.trim()) {
          showToast('Please enter a task title.', 'error');
          titleInput.focus();
          return;
        }
        addTask({
          title: titleInput.value,
          description: descInput.value,
          owner: ownerInput.value,
          status: statusInput.value,
        });
        showToast('Task added to checklist.', 'success');
      },
    },
    h('h2', { class: 'card-title', text: 'Add Task' }),
    h(
      'div',
      { class: 'grid-3' },
      h('div', { class: 'field' }, h('label', { for: 'new-task-title', class: 'field-label', text: 'Title' }), titleInput),
      h('div', { class: 'field' }, h('label', { for: 'new-task-owner', class: 'field-label', text: 'Owner' }), ownerInput),
      h('div', { class: 'field' }, h('label', { for: 'new-task-status', class: 'field-label', text: 'Status' }), statusInput)
    ),
    h(
      'div',
      { class: 'meta-row' },
      h('div', { class: 'field', style: 'flex:1;min-width:220px;' }, h('label', { for: 'new-task-desc', class: 'sr-only', text: 'Description' }), descInput),
      h('button', { type: 'submit', class: 'btn btn-primary' }, icon('plus', 16), 'Add Task')
    )
  );
  wrapper.appendChild(addForm);

  // Task list
  const listCard = h('section', { class: 'card stack-sm' });
  listCard.appendChild(
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: `Checklist Tasks (${total})` }),
        h('p', { class: 'card-subtitle', text: 'Status changes update the Progress Update automatically unless you edited it manually.' })
      ),
      h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => navigate('progress-update') }, 'Open Progress Update', icon('arrowRight', 14))
    )
  );

  if (state.checklist.length === 0) {
    listCard.appendChild(
      h('p', {
        class: 'item-card-body',
        text: 'No confirmed items generated tasks yet. Confirm items in Analysis or add a task above.',
      })
    );
  } else {
    for (const task of state.checklist) {
      listCard.appendChild(renderTaskCard(task));
    }
  }

  wrapper.appendChild(listCard);
  return wrapper;
}

function renderTaskCard(task) {
  const card = h('article', { class: 'item-card' });

  const renderView = () => {
    while (card.firstChild) card.removeChild(card.firstChild);

    const statusSelect = h(
      'select',
      {
        class: 'select',
        style: 'width:auto;padding:0.32rem 0.6rem;font-size:0.8rem;',
        'aria-label': `Status for ${task.title}`,
        onChange: (e) => {
          updateTask(task.id, { status: e.target.value });
          showToast(`Marked "${task.title}" as ${e.target.value}.`, 'success');
        },
      },
      ...TASK_STATUSES.map((s) => h('option', { value: s, text: s, selected: task.status === s }))
    );

    card.appendChild(
      h(
        'div',
        { class: 'item-card-header' },
        h(
          'div',
          { class: 'btn-group' },
          h('span', { class: `badge ${statusBadgeClass(task.status)}`, text: task.status }),
          h('span', { class: 'badge badge-neutral', text: `Owner: ${task.owner}` }),
          task.sourceOutdated ? h('span', { class: 'badge badge-unclear', text: 'Source label changed' }) : null
        ),
        h(
          'div',
          { class: 'btn-group' },
          h(
            'button',
            { type: 'button', class: 'btn btn-ghost btn-sm', onClick: () => renderEdit() },
            icon('edit', 14),
            'Edit'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-ghost btn-sm',
              'aria-label': `Delete task ${task.title}`,
              onClick: async () => {
                const ok = await showConfirmDialog({
                  title: 'Delete task?',
                  message: `Remove "${task.title}" from the checklist?`,
                  confirmLabel: 'Delete',
                  danger: true,
                });
                if (!ok) return;
                deleteTask(task.id);
                showToast('Task deleted.');
              },
            },
            icon('trash', 14),
            'Delete'
          )
        )
      )
    );
    card.appendChild(h('h3', { class: 'item-card-title', text: task.title }));
    if (task.description) {
      card.appendChild(h('p', { class: 'item-card-body', text: task.description }));
    }
    if (task.sourceOutdated) {
      card.appendChild(
        h(
          'div',
          { class: 'notice notice-warning' },
          icon('alert', 15),
          h('div', {
            class: 'notice-content',
            text: 'The linked Analysis item is no longer Confirmed. Because you edited this task manually, it was kept for review.',
          })
        )
      );
    }
    card.appendChild(
      h(
        'div',
        { class: 'item-card-footer' },
        h('span', { class: 'field-hint', text: task.sourceItemId ? 'Linked to Analysis' : 'Custom task' }),
        h('div', { class: 'btn-group' }, h('span', { class: 'field-hint', text: 'Status:' }), statusSelect)
      )
    );
  };

  const renderEdit = () => {
    while (card.firstChild) card.removeChild(card.firstChild);

    const tInput = h('input', { type: 'text', class: 'input', value: task.title, 'aria-label': 'Task title' });
    const oInput = h('input', { type: 'text', class: 'input', value: task.owner, 'aria-label': 'Task owner' });
    const dInput = h('textarea', { class: 'textarea', style: 'min-height:70px;', value: task.description, 'aria-label': 'Task description' });
    const sSelect = h(
      'select',
      { class: 'select', 'aria-label': 'Task status' },
      ...TASK_STATUSES.map((s) => h('option', { value: s, text: s, selected: task.status === s }))
    );

    card.appendChild(
      h(
        'div',
        { class: 'grid-2' },
        h('div', { class: 'field' }, h('label', { class: 'field-label', text: 'Title' }), tInput),
        h('div', { class: 'field' }, h('label', { class: 'field-label', text: 'Owner' }), oInput)
      ),
      h('div', { class: 'field' }, h('label', { class: 'field-label', text: 'Description' }), dInput),
      h('div', { class: 'field', style: 'max-width:240px;' }, h('label', { class: 'field-label', text: 'Status' }), sSelect),
      h(
        'div',
        { class: 'item-card-footer' },
        h('span', { class: 'field-hint', text: 'Edited tasks are protected from automatic removal.' }),
        h(
          'div',
          { class: 'btn-group' },
          h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => renderView() }, 'Cancel'),
          h('button', {
            type: 'button',
            class: 'btn btn-primary btn-sm',
            onClick: () => {
              if (!tInput.value.trim()) {
                showToast('Task title cannot be empty.', 'error');
                tInput.focus();
                return;
              }
              updateTask(task.id, {
                title: tInput.value,
                owner: oInput.value,
                description: dInput.value,
                status: sSelect.value,
              });
              showToast('Task saved.', 'success');
            },
          }, 'Save')
        )
      )
    );
    tInput.focus();
  };

  renderView();
  return card;
}
