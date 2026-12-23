import { EXAMPLE_REQUESTS } from '../examples.js';
import { navigate } from '../router.js';
import {
  BRIEF_SECTIONS,
  applyQuestionReply,
  formatBriefAsText,
  formatFullReportAsText,
  getActiveRequest,
  getClarityScore,
  getCurrentUser,
  getVisibleRequestsForUser,
  selectRequest,
  setShowAllQuestions,
  signOut,
  submitClientRequest,
  undoQuestionReply,
} from '../state/store.js';
import { h, icon, priorityBadge, renderEmptyState, showToast, statusBadge } from '../utils/dom.js';
import { copyText, downloadTxt } from '../utils/export.js';

export function renderClientDashboard() {
  const user = getCurrentUser();
  const wrapper = h('div', { class: 'stack view-enter' });
  const myRequests = getVisibleRequestsForUser(user);
  const activeReq = getActiveRequest();

  // Signed-in summary + switch user
  wrapper.appendChild(
    h(
      'section',
      { class: 'card card-subtle' },
      h(
        'div',
        { class: 'meta-row' },
        h(
          'div',
          {},
          h('h2', { class: 'card-title', text: `Signed in as ${user?.email || ''}` }),
          h('p', {
            class: 'card-subtitle',
            text: 'Demo simulation, not a real login. You can submit requests, view read-only briefs, and answer questions sent by your freelancer.',
          })
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-secondary btn-sm',
            onClick: () => {
              signOut();
              navigate('landing');
            },
          },
          icon('logout', 14),
          'Switch user'
        )
      )
    )
  );

  // Submit new request to common pool
  const titleInput = h('input', {
    id: 'client-request-title',
    type: 'text',
    class: 'input',
    placeholder: 'Short project title (e.g., College Fest Registration Site)',
  });
  const textArea = h('textarea', {
    id: 'client-request-text',
    class: 'textarea',
    placeholder: 'Describe what you need, budget in rupees (if known), deadline, and any requirements...',
  });

  wrapper.appendChild(
    h(
      'form',
      {
        class: 'card stack-sm',
        onSubmit: (e) => {
          e.preventDefault();
          if (!textArea.value.trim()) {
            showToast('Please describe your request before submitting.', 'error');
            textArea.focus();
            return;
          }
          const created = submitClientRequest({ title: titleInput.value, text: textArea.value });
          if (created) {
            showToast('Request submitted to the common pool.', 'success');
          }
        },
      },
      h(
        'div',
        { class: 'card-header' },
        h(
          'div',
          {},
          h('h2', { class: 'card-title', text: 'Submit Request to Common Pool' }),
          h('p', { class: 'card-subtitle', text: 'New requests enter the shared pool until one freelancer accepts them.' })
        )
      ),
      h('div', { class: 'field' }, h('label', { for: 'client-request-title', class: 'field-label', text: 'Project Title (optional)' }), titleInput),
      h('div', { class: 'field' }, h('label', { for: 'client-request-text', class: 'field-label', text: 'Request Details' }), textArea),
      h(
        'div',
        { class: 'meta-row' },
        h(
          'div',
          { class: 'btn-group' },
          ...EXAMPLE_REQUESTS.slice(0, 3).map((ex) =>
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-ghost btn-sm',
                onClick: () => {
                  titleInput.value = ex.title;
                  textArea.value = ex.text;
                  textArea.focus();
                },
              },
              `Try: ${ex.title}`
            )
          )
        ),
        h('button', { type: 'submit', class: 'btn btn-primary' }, icon('plus', 16), 'Submit to Pool')
      )
    )
  );

  // My requests list (strictly isolated to current client)
  const listCard = h(
    'section',
    { class: 'card stack-sm' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: `My Requests (${myRequests.length})` }),
        h('p', { class: 'card-subtitle', text: 'Only requests submitted by your account appear here.' })
      )
    )
  );

  if (myRequests.length === 0) {
    listCard.appendChild(h('p', { class: 'item-card-body', text: 'You have not submitted any requests yet.' }));
  } else {
    for (const req of myRequests) {
      const clarity = getClarityScore(req.workspace);
      const isSelected = activeReq?.id === req.id;
      listCard.appendChild(
        h(
          'article',
          { class: `item-card ${isSelected ? 'is-active-target' : ''}` },
          h(
            'div',
            { class: 'item-card-header' },
            h(
              'div',
              { class: 'btn-group' },
              req.freelancerEmail
                ? h('span', { class: 'badge badge-confirmed', text: `Assigned: ${req.freelancerEmail}` })
                : h('span', { class: 'badge badge-unclear', text: 'In Common Pool' }),
              req.isDemo ? h('span', { class: 'badge badge-neutral', text: 'Demo data' }) : null,
              h('span', { class: 'badge badge-neutral', text: `Clarity: ${clarity.settled}/${clarity.total}` })
            ),
            isSelected ? h('span', { class: 'badge badge-confirmed', text: 'Selected' }) : null
          ),
          h('h3', { class: 'item-card-title', text: req.title }),
          h('blockquote', { class: 'evidence-quote', text: req.workspace.rawText }),
          h(
            'div',
            { class: 'item-card-footer' },
            h(
              'span',
              { class: 'field-hint', text: req.sentQuestionsToClient ? 'Questions available to answer' : 'Awaiting freelancer questions' }
            ),
            h(
              'div',
              { class: 'btn-group' },
              h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-secondary btn-sm',
                  onClick: () => {
                    selectRequest(req.id);
                    navigate('client-brief');
                  },
                },
                'View Brief'
              ),
              h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-primary btn-sm',
                  onClick: () => {
                    selectRequest(req.id);
                    navigate('client-questions');
                  },
                },
                'Questions & Replies'
              ),
              h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-ghost btn-sm',
                  onClick: () => {
                    selectRequest(req.id);
                    navigate('client-updates');
                  },
                },
                `Updates (${req.sentUpdatesToClient.length})`
              )
            )
          )
        )
      );
    }
  }

  wrapper.appendChild(listCard);
  return wrapper;
}

export function renderClientBrief() {
  const req = getActiveRequest();
  const wrapper = h('div', { class: 'stack view-enter' });

  if (!req) {
    wrapper.appendChild(
      renderEmptyState({
        iconName: 'brief',
        title: 'No project selected',
        description: 'Select or submit a request on Client Dashboard to view its read-only project brief.',
        actionLabel: 'Go to Client Dashboard',
        onAction: () => navigate('client-dashboard'),
      })
    );
    return wrapper;
  }

  const ws = req.workspace;
  const clarity = getClarityScore(ws);

  wrapper.appendChild(
    h(
      'section',
      { class: 'card stack-sm' },
      h(
        'div',
        { class: 'meta-row' },
        h(
          'div',
          {},
          h('h2', { class: 'card-title', text: `${req.title} (Read-Only Brief)` }),
          h('p', {
            class: 'card-subtitle',
            text: `${clarity.settled} of ${clarity.total} important decisions settled. Clients cannot edit labels or the checklist.`,
          })
        ),
        h(
          'div',
          { class: 'btn-group' },
          req.isDemo ? h('span', { class: 'badge badge-neutral', text: 'Demo data' }) : null,
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-secondary btn-sm',
              onClick: () => copyText(formatBriefAsText(ws), 'Project brief copied.'),
            },
            icon('copy', 14),
            'Copy Brief'
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-primary btn-sm',
              onClick: () => downloadTxt('briefready-full-report.txt', formatFullReportAsText(ws)),
            },
            icon('download', 14),
            'Download full report'
          )
        )
      ),
      h(
        'div',
        {
          class: 'progress-track',
          role: 'progressbar',
          'aria-valuenow': String(clarity.pct),
          'aria-valuemin': '0',
          'aria-valuemax': '100',
          'aria-label': 'Clarity Score progress',
        },
        (() => {
          const fill = h('div', { class: 'progress-fill' });
          fill.style.width = `${clarity.pct}%`;
          return fill;
        })()
      )
    )
  );

  const doc = h('div', { class: 'brief-doc' });
  for (const section of BRIEF_SECTIONS) {
    const data = ws.briefSections[section.id];
    doc.appendChild(
      h(
        'section',
        { class: 'brief-section-card card' },
        h('h3', { class: 'brief-section-title', text: section.label }),
        h('p', { class: 'item-card-body', style: 'white-space:pre-wrap;', text: data?.value || 'To be confirmed' })
      )
    );
  }
  wrapper.appendChild(doc);
  return wrapper;
}

export function renderClientQuestions() {
  const req = getActiveRequest();
  const wrapper = h('div', { class: 'stack view-enter' });

  if (!req) {
    wrapper.appendChild(
      renderEmptyState({
        iconName: 'questions',
        title: 'No project selected',
        description: 'Select a request on Client Dashboard to view and answer questions sent by your freelancer.',
        actionLabel: 'Go to Client Dashboard',
        onAction: () => navigate('client-dashboard'),
      })
    );
    return wrapper;
  }

  if (!req.sentQuestionsToClient) {
    wrapper.appendChild(
      renderEmptyState({
        iconName: 'questions',
        title: 'No questions sent yet',
        description: req.freelancerEmail
          ? `${req.freelancerEmail} has accepted your request and is reviewing the scope. Questions will appear here once sent.`
          : 'Your request is currently in the common pool waiting for a freelancer to accept it and send questions.',
        actionLabel: 'Back to Client Dashboard',
        onAction: () => navigate('client-dashboard'),
      })
    );
    return wrapper;
  }

  const ws = req.workspace;
  const listCard = h(
    'section',
    { class: 'card stack-sm' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: `Questions from ${req.freelancerEmail} (${ws.questions.length})` }),
        h('p', { class: 'card-subtitle', text: 'Your answers update the brief with "Client reply" evidence while keeping your original request unchanged.' })
      ),
      req.isDemo ? h('span', { class: 'badge badge-neutral', text: 'Demo data' }) : null
    )
  );

  if (ws.questions.length === 0) {
    listCard.appendChild(h('p', { class: 'item-card-body', text: 'No open questions right now.' }));
  } else {
    const visible = ws.showAllQuestions || ws.questions.length <= 5 ? ws.questions : ws.questions.slice(0, 5);
    for (const q of visible) {
      const card = h(
        'article',
        { class: 'item-card' },
        h(
          'div',
          { class: 'item-card-header' },
          h('div', { class: 'btn-group' }, priorityBadge(q.priority), h('span', { class: 'badge badge-neutral', text: q.sourceType }))
        ),
        h('h3', { class: 'item-card-title', text: q.text }),
        q.reason ? h('p', { class: 'item-card-body', text: q.reason }) : null
      );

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
                'data-focus-id': `client-undo-${q.id}`,
                onClick: () => {
                  undoQuestionReply(q.id);
                  showToast('Reply undone.', 'info');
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
          placeholder: 'Type your answer (e.g. "5", "₹50,000", "by 25 December")...',
          'aria-label': `Answer for ${q.text}`,
          'data-focus-id': `client-reply-input-${q.id}`,
        });
        card.appendChild(
          h(
            'form',
            {
              class: 'item-card-footer',
              onSubmit: (e) => {
                e.preventDefault();
                if (!replyInput.value.trim()) {
                  showToast('Please enter a reply first.', 'error');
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
              { type: 'submit', class: 'btn btn-primary btn-sm', 'data-focus-id': `client-reply-submit-${q.id}` },
              'Send Reply'
            )
          )
        );
      }

      listCard.appendChild(card);
    }

    if (ws.questions.length > 5) {
      listCard.appendChild(
        h(
          'div',
          { class: 'meta-row' },
          h('span', { class: 'field-hint', text: ws.showAllQuestions ? `Showing all ${ws.questions.length} questions.` : `Showing top 5 of ${ws.questions.length} questions.` }),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-secondary btn-sm',
              'data-focus-id': 'client-questions-toggle-more',
              onClick: () => setShowAllQuestions(!ws.showAllQuestions),
            },
            ws.showAllQuestions ? 'Show top 5 only' : `Show more (${ws.questions.length - 5})`
          )
        )
      );
    }
  }

  wrapper.appendChild(listCard);
  return wrapper;
}

export function renderClientUpdates() {
  const req = getActiveRequest();
  const wrapper = h('div', { class: 'stack view-enter' });

  if (!req) {
    wrapper.appendChild(
      renderEmptyState({
        iconName: 'update',
        title: 'No project selected',
        description: 'Select a request on Client Dashboard to view progress updates.',
        actionLabel: 'Go to Client Dashboard',
        onAction: () => navigate('client-dashboard'),
      })
    );
    return wrapper;
  }

  const card = h(
    'section',
    { class: 'card stack-sm' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: `Progress Updates for ${req.title}` }),
        h('p', { class: 'card-subtitle', text: 'Factual updates shared by your assigned freelancer.' })
      ),
      req.isDemo ? h('span', { class: 'badge badge-neutral', text: 'Demo data' }) : null
    )
  );

  if (req.sentUpdatesToClient.length === 0) {
    card.appendChild(h('p', { class: 'item-card-body', text: 'No progress updates have been sent by the freelancer yet.' }));
  } else {
    for (const upd of req.sentUpdatesToClient) {
      card.appendChild(
        h(
          'article',
          { class: 'item-card' },
          h(
            'div',
            { class: 'item-card-header' },
            h('span', { class: 'badge badge-confirmed', text: `From ${upd.sentBy}` }),
            h('span', { class: 'activity-time', text: upd.time })
          ),
          h('pre', { style: 'margin:0;white-space:pre-wrap;font-family:var(--font-sans);font-size:0.88rem;', text: upd.text })
        )
      );
    }
  }

  wrapper.appendChild(card);
  return wrapper;
}
