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
  getSentQuestionsForRequest,
  getUnreadQuestionsCountForRequest,
  getVisibleRequestsForUser,
  respondToBriefConfirmation,
  selectRequest,
  setShowAllQuestions,
  signOut,
  submitClientRequest,
  undoQuestionReply,
} from '../state/store.js';
import { h, icon, priorityBadge, renderEmptyState, showToast, statusBadge } from '../utils/dom.js';
import { copyText, downloadTxt } from '../utils/export.js';

function briefStatusBadge(bc) {
  if (!bc || bc.status === 'not_sent') return null;
  if (bc.status === 'pending') return h('span', { class: 'badge badge-unclear', text: 'Brief awaiting confirmation' });
  if (bc.status === 'confirmed') return h('span', { class: 'badge badge-confirmed', text: 'Brief confirmed' });
  if (bc.status === 'changes_requested') return h('span', { class: 'badge badge-missing', text: 'Changes requested' });
  return h('span', { class: 'badge badge-unclear', text: 'Needs confirmation again' });
}

function renderClientQuestionListCard(req, { headingPrefix = 'Questions from freelancer', allowEmptyAction = false } = {}) {
  const sentQuestions = getSentQuestionsForRequest(req);
  const unreadCount = getUnreadQuestionsCountForRequest(req);
  const ws = req.workspace;

  const listCard = h(
    'section',
    { class: 'card stack-sm', 'aria-label': 'Questions from freelancer' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: `${headingPrefix} (${sentQuestions.length})` }),
        h('p', {
          class: 'card-subtitle',
          text: req.freelancerEmail
            ? `From ${req.freelancerEmail}. Your replies are marked "Client reply" without altering your original request.`
            : 'Questions sent by your assigned freelancer will appear here.',
        })
      ),
      h(
        'div',
        { class: 'btn-group' },
        h('span', {
          class: `badge ${unreadCount > 0 ? 'badge-high' : 'badge-confirmed'}`,
          text: `${unreadCount} unread`,
        }),
        req.isDemo ? h('span', { class: 'badge badge-neutral', text: 'Demo data' }) : null
      )
    )
  );

  if (sentQuestions.length === 0) {
    listCard.appendChild(
      h('p', {
        class: 'item-card-body',
        text: req.freelancerEmail
          ? `${req.freelancerEmail} has accepted your request and has not sent questions yet.`
          : 'Your request is in the common pool waiting for a freelancer to accept it and send questions.',
      })
    );
    if (allowEmptyAction) {
      listCard.appendChild(
        h(
          'div',
          {},
          h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => navigate('client-dashboard') }, 'Back to Client Dashboard')
        )
      );
    }
    return listCard;
  }

  const visible = ws.showAllQuestions || sentQuestions.length <= 5 ? sentQuestions : sentQuestions.slice(0, 5);
  for (const q of visible) {
    const card = h(
      'article',
      { class: 'item-card' },
      h(
        'div',
        { class: 'item-card-header' },
        h(
          'div',
          { class: 'btn-group' },
          priorityBadge(q.priority),
          h('span', { class: 'badge badge-neutral', text: q.sourceType }),
          q.reply
            ? h('span', { class: 'badge badge-confirmed', text: 'Answered' })
            : h('span', { class: 'badge badge-unclear', text: 'Unread' })
        )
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
            'Send reply'
          )
        )
      );
    }

    listCard.appendChild(card);
  }

  if (sentQuestions.length > 5) {
    listCard.appendChild(
      h(
        'div',
        { class: 'meta-row' },
        h('span', { class: 'field-hint', text: ws.showAllQuestions ? `Showing all ${sentQuestions.length} questions.` : `Showing top 5 of ${sentQuestions.length} questions.` }),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-secondary btn-sm',
            'data-focus-id': 'client-questions-toggle-more',
            onClick: () => setShowAllQuestions(!ws.showAllQuestions),
          },
          ws.showAllQuestions ? 'Show top 5 only' : `Show more (${sentQuestions.length - 5})`
        )
      )
    );
  }

  return listCard;
}

function renderClientBriefConfirmationCard(req) {
  const bc = req.briefConfirmation || { status: 'not_sent' };
  const ws = req.workspace;
  const commentInput = h('textarea', {
    class: 'textarea',
    style: 'min-height:70px;',
    placeholder: 'Optional comment when confirming, or required details when requesting changes...',
    'aria-label': 'Brief confirmation comment',
    'data-focus-id': `brief-confirm-comment-${req.id}`,
  });

  const card = h(
    'section',
    { class: 'card stack-sm', 'aria-label': 'Brief confirmation' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: `Project Brief Confirmation — ${req.title}` }),
        h('p', { class: 'card-subtitle', text: 'Review the read-only brief and confirm or request changes.' })
      ),
      briefStatusBadge(bc) || h('span', { class: 'badge badge-neutral', text: 'Not sent yet' })
    )
  );

  if (bc.status === 'not_sent') {
    card.appendChild(
      h('p', { class: 'item-card-body', text: 'Your freelancer has not sent the project brief for confirmation yet.' })
    );
    return card;
  }

  if (bc.status === 'confirmed') {
    card.appendChild(
      h(
        'div',
        { class: 'notice', style: 'background:var(--status-confirmed-bg);border-color:var(--status-confirmed-border);color:var(--status-confirmed-text);' },
        icon('check', 16),
        h(
          'div',
          { class: 'notice-content' },
          h('strong', { text: `Confirmed (${bc.respondedAt}).` }),
          bc.clientComment ? ` Comment: "${bc.clientComment}"` : ''
        )
      )
    );
  } else if (bc.status === 'changes_requested') {
    card.appendChild(
      h(
        'div',
        { class: 'notice notice-warning' },
        icon('alert', 16),
        h(
          'div',
          { class: 'notice-content' },
          h('strong', { text: `Changes requested (${bc.respondedAt}): ` }),
          `"${bc.clientComment}"`
        )
      )
    );
  } else if (bc.status === 'needs_reconfirmation') {
    card.appendChild(
      h(
        'div',
        { class: 'notice notice-warning' },
        icon('alert', 16),
        h(
          'div',
          { class: 'notice-content' },
          'The brief was updated after your previous confirmation and needs confirmation again.'
        )
      )
    );
  }

  // Read-only brief snapshot
  const summaryGrid = h('div', { class: 'grid-2' });
  for (const sec of BRIEF_SECTIONS) {
    const val = ws.briefSections[sec.id]?.value || 'To be confirmed';
    summaryGrid.appendChild(
      h(
        'div',
        { class: 'item-card' },
        h('h3', { class: 'item-card-title', text: sec.label }),
        h('p', { class: 'item-card-body', style: 'white-space:pre-wrap;', text: val })
      )
    );
  }
  card.appendChild(summaryGrid);

  if (bc.status === 'pending' || bc.status === 'needs_reconfirmation' || bc.status === 'changes_requested') {
    card.append(
      h('div', { class: 'field' }, h('label', { class: 'field-label', text: 'Comment (required for Request changes)' }), commentInput),
      h(
        'div',
        { class: 'btn-group' },
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-primary btn-sm',
            'data-focus-id': `brief-confirm-btn-${req.id}`,
            onClick: () => {
              const res = respondToBriefConfirmation(req.id, { decision: 'confirm', comment: commentInput.value });
              if (!res.ok) {
                showToast(res.error, 'error');
                return;
              }
              showToast('Project brief confirmed.', 'success');
            },
          },
          icon('check', 14),
          'Confirm'
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-secondary btn-sm',
            'data-focus-id': `brief-changes-btn-${req.id}`,
            onClick: () => {
              const res = respondToBriefConfirmation(req.id, { decision: 'request_changes', comment: commentInput.value });
              if (!res.ok) {
                showToast(res.error, 'error');
                commentInput.focus();
                return;
              }
              showToast('Requested brief changes sent to freelancer.', 'info');
            },
          },
          icon('edit', 14),
          'Request changes'
        )
      )
    );
  }

  return card;
}

function renderClientUpdatesCard(req) {
  const card = h(
    'section',
    { class: 'card stack-sm', 'aria-label': 'Progress updates from freelancer' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: `Progress Updates for ${req.title} (${req.sentUpdatesToClient.length})` }),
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
  return card;
}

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
            text: 'Demo simulation, not a real login. Submit requests, answer freelancer questions, confirm briefs, and view progress updates.',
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
      const unread = getUnreadQuestionsCountForRequest(req);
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
              h('span', { class: 'badge badge-neutral', text: `Clarity: ${clarity.settled}/${clarity.total}` }),
              unread > 0 ? h('span', { class: 'badge badge-high', text: `${unread} unread` }) : null,
              briefStatusBadge(req.briefConfirmation)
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
              {
                class: 'field-hint',
                text: getSentQuestionsForRequest(req).length > 0
                  ? `${getSentQuestionsForRequest(req).length} question(s) from freelancer`
                  : 'No questions sent yet',
              }
            ),
            h(
              'div',
              { class: 'btn-group' },
              !isSelected
                ? h(
                    'button',
                    {
                      type: 'button',
                      class: 'btn btn-secondary btn-sm',
                      onClick: () => selectRequest(req.id),
                    },
                    'Select'
                  )
                : null,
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
                `Questions (${unread} unread)`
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

  // Active request Questions, Brief Confirmation, and Progress Updates directly on Client Dashboard
  if (activeReq) {
    wrapper.appendChild(renderClientQuestionListCard(activeReq));
    wrapper.appendChild(renderClientBriefConfirmationCard(activeReq));
    wrapper.appendChild(renderClientUpdatesCard(activeReq));
  }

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
          briefStatusBadge(req.briefConfirmation),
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

  wrapper.appendChild(renderClientBriefConfirmationCard(req));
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

  wrapper.appendChild(renderClientQuestionListCard(req, { allowEmptyAction: true }));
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

  wrapper.appendChild(renderClientUpdatesCard(req));
  return wrapper;
}
