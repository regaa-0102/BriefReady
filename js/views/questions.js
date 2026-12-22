import {
  addQuestion,
  deleteQuestion,
  formatQuestionsAsText,
  getState,
  updateQuestion,
} from '../state/store.js';
import { navigate } from '../router.js';
import { h, icon, priorityBadge, renderEmptyState, showConfirmDialog, showToast } from '../utils/dom.js';
import { copyText } from '../utils/export.js';

export function renderQuestions() {
  const state = getState();
  const wrapper = h('div', { class: 'stack view-enter' });

  if (!state.analyzed && state.questions.length === 0) {
    wrapper.appendChild(
      renderEmptyState({
        iconName: 'questions',
        title: 'No client questions yet',
        description: 'Analyse a client request to generate prioritized, deduplicated questions from unclear and missing details.',
        actionLabel: 'Go to New Request',
        onAction: () => navigate('new-request'),
      })
    );
    return wrapper;
  }

  // Add custom question form
  const qTextInput = h('input', {
    type: 'text',
    id: 'new-question-text',
    class: 'input',
    placeholder: 'Ask a clarification question (e.g., Will SSO login be required?)',
  });
  const qPrioritySelect = h(
    'select',
    { id: 'new-question-priority', class: 'select' },
    h('option', { value: 'High', text: 'High' }),
    h('option', { value: 'Medium', text: 'Medium', selected: true }),
    h('option', { value: 'Low', text: 'Low' })
  );

  wrapper.appendChild(
    h(
      'form',
      {
        class: 'card stack-sm',
        onSubmit: (e) => {
          e.preventDefault();
          if (!qTextInput.value.trim()) {
            showToast('Please enter a question.', 'error');
            qTextInput.focus();
            return;
          }
          const added = addQuestion({ text: qTextInput.value, priority: qPrioritySelect.value });
          if (added === false) {
            showToast('That question already exists in the list.', 'error');
            return;
          }
          showToast('Question added.', 'success');
        },
      },
      h(
        'div',
        { class: 'meta-row' },
        h('h2', { class: 'card-title', text: 'Add Custom Question' }),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-secondary btn-sm',
            disabled: state.questions.length === 0,
            onClick: () => copyText(formatQuestionsAsText(), 'All questions copied.'),
          },
          icon('copy', 15),
          'Copy All Questions'
        )
      ),
      h(
        'div',
        { class: 'meta-row' },
        h('div', { class: 'field', style: 'flex:1;min-width:220px;' }, h('label', { for: 'new-question-text', class: 'sr-only', text: 'Question text' }), qTextInput),
        h('div', { class: 'field', style: 'width:130px;' }, h('label', { for: 'new-question-priority', class: 'sr-only', text: 'Priority' }), qPrioritySelect),
        h('button', { type: 'submit', class: 'btn btn-primary' }, icon('plus', 16), 'Add')
      )
    )
  );

  // List grouped visually but strictly sorted High -> Medium -> Low
  const listCard = h('section', { class: 'card stack-sm' });
  const counts = {
    High: state.questions.filter((q) => q.priority === 'High').length,
    Medium: state.questions.filter((q) => q.priority === 'Medium').length,
    Low: state.questions.filter((q) => q.priority === 'Low').length,
  };

  listCard.appendChild(
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: `Open Questions (${state.questions.length})` }),
        h('p', { class: 'card-subtitle', text: 'Sorted High → Medium → Low with duplicates removed automatically.' })
      ),
      h(
        'div',
        { class: 'btn-group' },
        h('span', { class: 'badge badge-high', text: `High: ${counts.High}` }),
        h('span', { class: 'badge badge-medium', text: `Medium: ${counts.Medium}` }),
        h('span', { class: 'badge badge-low', text: `Low: ${counts.Low}` })
      )
    )
  );

  if (state.questions.length === 0) {
    listCard.appendChild(h('p', { class: 'item-card-body', text: 'No open client questions right now.' }));
  } else {
    for (const q of state.questions) {
      listCard.appendChild(renderQuestionCard(q));
    }
  }

  wrapper.appendChild(listCard);
  return wrapper;
}

function renderQuestionCard(q) {
  const card = h('article', { class: 'item-card' });

  const renderView = () => {
    while (card.firstChild) card.removeChild(card.firstChild);

    card.appendChild(
      h(
        'div',
        { class: 'item-card-header' },
        h(
          'div',
          { class: 'btn-group' },
          priorityBadge(q.priority),
          h('span', { class: 'badge badge-neutral', text: q.sourceType }),
          q.sourceOutdated ? h('span', { class: 'badge badge-confirmed', text: 'Source resolved' }) : null
        ),
        h(
          'div',
          { class: 'btn-group' },
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-secondary btn-sm',
              onClick: () => copyText(q.text, 'Question copied.'),
            },
            icon('copy', 14),
            'Copy'
          ),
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
              'aria-label': 'Delete question',
              onClick: async () => {
                const ok = await showConfirmDialog({
                  title: 'Delete question?',
                  message: 'Remove this question from your client list?',
                  confirmLabel: 'Delete',
                  danger: true,
                });
                if (!ok) return;
                deleteQuestion(q.id);
                showToast('Question deleted.');
              },
            },
            icon('trash', 14),
            'Delete'
          )
        )
      )
    );
    card.appendChild(h('h3', { class: 'item-card-title', text: q.text }));
    if (q.reason) {
      card.appendChild(h('p', { class: 'item-card-body', text: q.reason }));
    }
    if (q.evidence) {
      card.appendChild(h('blockquote', { class: 'evidence-quote', text: `From request: "${q.evidence}"` }));
    }
    if (q.sourceOutdated) {
      card.appendChild(
        h(
          'div',
          { class: 'notice notice-warning' },
          icon('alert', 15),
          h('div', {
            class: 'notice-content',
            text: 'The linked item in Analysis was updated, but this question was kept because you edited it manually.',
          })
        )
      );
    }
  };

  const renderEdit = () => {
    while (card.firstChild) card.removeChild(card.firstChild);

    const textArea = h('textarea', { class: 'textarea', style: 'min-height:80px;', value: q.text, 'aria-label': 'Question text' });
    const pSelect = h(
      'select',
      { class: 'select', style: 'max-width:180px;', 'aria-label': 'Question priority' },
      h('option', { value: 'High', text: 'High', selected: q.priority === 'High' }),
      h('option', { value: 'Medium', text: 'Medium', selected: q.priority === 'Medium' }),
      h('option', { value: 'Low', text: 'Low', selected: q.priority === 'Low' })
    );

    card.appendChild(
      h('div', { class: 'field' }, h('label', { class: 'field-label', text: 'Question' }), textArea),
      h('div', { class: 'field' }, h('label', { class: 'field-label', text: 'Priority' }), pSelect),
      h(
        'div',
        { class: 'item-card-footer' },
        h('span', { class: 'field-hint', text: 'Edited questions are kept when Analysis changes.' }),
        h(
          'div',
          { class: 'btn-group' },
          h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => renderView() }, 'Cancel'),
          h('button', {
            type: 'button',
            class: 'btn btn-primary btn-sm',
            onClick: () => {
              if (!textArea.value.trim()) {
                showToast('Question text cannot be empty.', 'error');
                textArea.focus();
                return;
              }
              updateQuestion(q.id, { text: textArea.value, priority: pSelect.value });
              showToast('Question updated.', 'success');
            },
          }, 'Save')
        )
      )
    );
    textArea.focus();
  };

  renderView();
  return card;
}
