import {
  addQuestion,
  applyQuestionReply,
  clearEditDraft,
  deleteQuestion,
  formatQuestionsAsText,
  getActiveRequest,
  getEditDraft,
  getState,
  sendQuestionToClient,
  sendQuestionsToClient,
  setEditDraft,
  setShowAllQuestions,
  undoQuestionReply,
  updateEditDraft,
  updateQuestion,
} from '../state/store.js';
import { navigate } from '../router.js';
import { h, icon, priorityBadge, renderEmptyState, showConfirmDialog, showToast, statusBadge } from '../utils/dom.js';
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

  const activeReq = getActiveRequest();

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
          'div',
          { class: 'btn-group' },
          activeReq
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-primary btn-sm',
                  disabled: state.questions.length === 0 || state.questions.every((q) => q.sentToClient),
                  'data-focus-id': 'send-questions-to-client',
                  onClick: () => {
                    sendQuestionsToClient(activeReq.id);
                    showToast(`All questions sent to ${activeReq.clientEmail} (demo simulation, no real email sent).`, 'success');
                  },
                },
                icon('arrowRight', 14),
                state.questions.length > 0 && state.questions.every((q) => q.sentToClient)
                  ? 'All Sent'
                  : 'Send all'
              )
            : null,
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
        )
      ),
      h(
        'div',
        { class: 'meta-row' },
        h('div', { class: 'field', style: 'flex:1;min-width:220px;' }, h('label', { for: 'new-question-text', class: 'sr-only', text: 'Question text' }), qTextInput),
        h('div', { class: 'field', style: 'width:130px;' }, h('label', { for: 'new-question-priority', class: 'sr-only', text: 'Priority' }), qPrioritySelect),
        h('button', { type: 'submit', class: 'btn btn-primary', 'data-focus-id': 'add-question-submit' }, icon('plus', 16), 'Add')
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
        h('h2', { id: 'questions-list-heading', tabindex: '-1', class: 'card-title', text: `Open Questions (${state.questions.length})` }),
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
    const visibleQuestions = state.showAllQuestions || state.questions.length <= 5
      ? state.questions
      : state.questions.slice(0, 5);
    for (const q of visibleQuestions) {
      listCard.appendChild(renderQuestionCard(q, activeReq));
    }
    if (state.questions.length > 5) {
      const remaining = state.questions.length - 5;
      listCard.appendChild(
        h(
          'div',
          { class: 'meta-row' },
          h('span', {
            class: 'field-hint',
            text: state.showAllQuestions
              ? `Showing all ${state.questions.length} questions.`
              : `Showing top 5 of ${state.questions.length} questions.`,
          }),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-secondary btn-sm',
              'data-focus-id': 'questions-toggle-more',
              onClick: () => setShowAllQuestions(!state.showAllQuestions),
            },
            state.showAllQuestions ? 'Show top 5 only' : `Show more (${remaining})`
          )
        )
      );
    }
  }

  wrapper.appendChild(listCard);
  return wrapper;
}

function questionDeliveryBadge(q) {
  if (q.reply) return h('span', { class: 'badge badge-confirmed', text: 'Answered' });
  if (q.sentToClient) return h('span', { class: 'badge badge-unclear', text: 'Sent' });
  return h('span', { class: 'badge badge-neutral', text: 'Not sent' });
}

function renderQuestionCard(q, activeReq) {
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
          activeReq ? questionDeliveryBadge(q) : null,
          q.sourceOutdated ? h('span', { class: 'badge badge-confirmed', text: 'Source resolved' }) : null
        ),
        h(
          'div',
          { class: 'btn-group' },
          activeReq && !q.sentToClient
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-primary btn-sm',
                  'data-focus-id': `q-send-${q.id}`,
                  'data-focus-fallback': `q-edit-${q.id}`,
                  onClick: () => {
                    sendQuestionToClient(q.id, activeReq.id);
                    showToast(`Sent question to ${activeReq.clientEmail}.`, 'success');
                  },
                },
                icon('arrowRight', 14),
                'Send to client'
              )
            : null,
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
            {
              type: 'button',
              class: 'btn btn-ghost btn-sm',
              'data-focus-id': `q-edit-${q.id}`,
              onClick: () => {
                const draft = setEditDraft('questions', q.id, { text: q.text, priority: q.priority });
                renderEdit(draft, true);
              },
            },
            icon('edit', 14),
            'Edit'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-ghost btn-sm',
              'aria-label': 'Delete question',
              'data-focus-id': `q-delete-${q.id}`,
              'data-focus-fallback': 'questions-list-heading',
              onClick: async () => {
                const ok = await showConfirmDialog({
                  title: 'Delete question?',
                  message: 'Remove this question from your client list?',
                  confirmLabel: 'Delete',
                  danger: true,
                });
                if (!ok) return;
                deleteQuestion(q.id);
                const heading = document.getElementById('questions-list-heading');
                if (heading) heading.focus({ preventScroll: true });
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

    if (q.reply) {
      card.appendChild(
        h(
          'div',
          { class: 'item-card-footer' },
          h(
            'div',
            { class: 'stack-sm', style: 'flex:1;min-width:220px;' },
            h(
              'div',
              { class: 'btn-group' },
              statusBadge(q.reply.outcomeStatus),
              h('span', { class: 'badge badge-neutral', text: 'Client reply' }),
              h('span', { class: 'field-hint', text: q.reply.summary })
            ),
            h('blockquote', { class: 'evidence-quote', text: `Client reply: "${q.reply.text}"` })
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-secondary btn-sm',
              'data-focus-id': `q-reply-undo-${q.id}`,
              'data-focus-fallback': `q-reply-input-${q.id}`,
              onClick: () => {
                undoQuestionReply(q.id);
                showToast('Client reply undone.', 'info');
              },
            },
            icon('refresh', 14),
            'Undo'
          )
        )
      );
    } else {
      const replyInput = h('input', {
        type: 'text',
        class: 'input',
        placeholder: 'Paste client reply (e.g. "5", "₹50,000", "by 25 December")...',
        'aria-label': `Client reply for ${q.text}`,
        'data-focus-id': `q-reply-input-${q.id}`,
      });
      card.appendChild(
        h(
          'form',
          {
            class: 'item-card-footer',
            onSubmit: (e) => {
              e.preventDefault();
              if (!replyInput.value.trim()) {
                showToast('Please enter a client reply first.', 'error');
                replyInput.focus();
                return;
              }
              const res = applyQuestionReply(q.id, replyInput.value);
              if (res) {
                showToast(res.summary, res.outcomeStatus === 'confirmed' ? 'success' : 'info');
              }
            },
          },
          h('div', { style: 'flex:1;min-width:200px;' }, replyInput),
          h(
            'button',
            {
              type: 'submit',
              class: 'btn btn-primary btn-sm',
              'data-focus-id': `q-reply-apply-${q.id}`,
              'data-focus-fallback': `q-reply-undo-${q.id}`,
            },
            'Apply Reply'
          )
        )
      );
    }
  };

  const renderEdit = (draft, shouldFocus = false) => {
    while (card.firstChild) card.removeChild(card.firstChild);

    const textArea = h('textarea', {
      class: 'textarea',
      style: 'min-height:80px;',
      value: draft.text,
      'aria-label': 'Question text',
      'data-focus-id': `q-edit-text-${q.id}`,
      onInput: (e) => updateEditDraft('questions', q.id, { text: e.target.value }),
    });
    const pSelect = h(
      'select',
      {
        class: 'select',
        style: 'max-width:180px;',
        'aria-label': 'Question priority',
        'data-focus-id': `q-edit-priority-${q.id}`,
        onChange: (e) => updateEditDraft('questions', q.id, { priority: e.target.value }),
      },
      h('option', { value: 'High', text: 'High', selected: draft.priority === 'High' }),
      h('option', { value: 'Medium', text: 'Medium', selected: draft.priority === 'Medium' }),
      h('option', { value: 'Low', text: 'Low', selected: draft.priority === 'Low' })
    );

    card.append(
      h('div', { class: 'field' }, h('label', { class: 'field-label', text: 'Question' }), textArea),
      h('div', { class: 'field' }, h('label', { class: 'field-label', text: 'Priority' }), pSelect),
      h(
        'div',
        { class: 'item-card-footer' },
        h('span', { class: 'field-hint', text: 'Edited questions are kept when Analysis changes.' }),
        h(
          'div',
          { class: 'btn-group' },
          h('button', {
            type: 'button',
            class: 'btn btn-secondary btn-sm',
            'data-focus-id': `q-edit-cancel-${q.id}`,
            onClick: () => {
              clearEditDraft('questions', q.id);
              renderView();
              const editBtn = card.querySelector(`[data-focus-id="q-edit-${q.id}"]`);
              if (editBtn) editBtn.focus({ preventScroll: true });
            },
          }, 'Cancel'),
          h('button', {
            type: 'button',
            class: 'btn btn-primary btn-sm',
            'data-focus-id': `q-edit-save-${q.id}`,
            'data-focus-fallback': `q-edit-${q.id}`,
            onClick: () => {
              if (!textArea.value.trim()) {
                showToast('Question text cannot be empty.', 'error');
                textArea.focus();
                return;
              }
              clearEditDraft('questions', q.id);
              updateQuestion(q.id, { text: textArea.value, priority: pSelect.value });
              showToast('Question updated.', 'success');
            },
          }, 'Save')
        )
      )
    );
    if (shouldFocus) textArea.focus();
  };

  const existingDraft = getEditDraft('questions', q.id);
  if (existingDraft) {
    renderEdit(existingDraft, false);
  } else {
    renderView();
  }
  return card;
}
