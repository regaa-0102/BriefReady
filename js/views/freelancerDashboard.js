import { navigate } from '../router.js';
import {
  acceptPoolRequest,
  getActiveRequest,
  getClarityScore,
  getCounts,
  getCurrentUser,
  getPoolRequests,
  getSentQuestionsForRequest,
  getVisibleRequestsForUser,
  selectRequest,
  signOut,
} from '../state/store.js';
import { h, icon, showToast } from '../utils/dom.js';

export function renderFreelancerDashboard() {
  const user = getCurrentUser();
  const pool = getPoolRequests();
  const accepted = getVisibleRequestsForUser(user);
  const activeReq = getActiveRequest();
  const wrapper = h('div', { class: 'stack view-enter' });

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
            text: 'Demo simulation, not a real login. Accept a request from the common pool to map it exclusively to you and its client.',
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

  // KPI strip
  wrapper.appendChild(
    h(
      'div',
      { class: 'grid-2' },
      h('div', { class: 'kpi-card' }, h('span', { class: 'kpi-label', text: 'Common Request Pool' }), h('span', { class: 'kpi-value', text: String(pool.length) }), h('span', { class: 'kpi-meta', text: 'Unassigned client requests' })),
      h('div', { class: 'kpi-card' }, h('span', { class: 'kpi-label', text: 'My Accepted Projects' }), h('span', { class: 'kpi-value', text: String(accepted.length) }), h('span', { class: 'kpi-meta', text: 'Visible only to you and each client' }))
    )
  );

  // Common Pool
  const poolCard = h(
    'section',
    { class: 'card stack-sm' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: `Common Request Pool (${pool.length})` }),
        h('p', { class: 'card-subtitle', text: 'Once you accept a request, it leaves the pool and is hidden from other freelancers.' })
      )
    )
  );

  if (pool.length === 0) {
    poolCard.appendChild(h('p', { class: 'item-card-body', text: 'No unassigned requests remain in the common pool.' }));
  } else {
    for (const req of pool) {
      const clarity = getClarityScore(req.workspace);
      const counts = getCounts(req.workspace);
      poolCard.appendChild(
        h(
          'article',
          { class: 'item-card' },
          h(
            'div',
            { class: 'item-card-header' },
            h(
              'div',
              { class: 'btn-group' },
              h('span', { class: 'badge badge-unclear', text: 'In Common Pool' }),
              h('span', { class: 'badge badge-neutral', text: `Client: ${req.clientEmail}` }),
              req.isDemo ? h('span', { class: 'badge badge-neutral', text: 'Demo data' }) : null
            ),
            h('span', { class: 'badge badge-neutral', text: `Clarity: ${clarity.settled}/${clarity.total}` })
          ),
          h('h3', { class: 'item-card-title', text: req.title }),
          h('blockquote', { class: 'evidence-quote', text: req.workspace.rawText }),
          h(
            'div',
            { class: 'item-card-footer' },
            h('span', { class: 'field-hint', text: `${counts.confirmed} confirmed · ${counts.unclear} unclear · ${counts.missing} missing` }),
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-primary btn-sm',
                onClick: () => {
                  const res = acceptPoolRequest(req.id);
                  if (!res.ok) {
                    showToast(res.error, 'error');
                    return;
                  }
                  showToast(`Accepted "${req.title}". Moved out of common pool.`, 'success');
                  navigate('overview');
                },
              },
              icon('check', 14),
              'Accept Request'
            )
          )
        )
      );
    }
  }
  wrapper.appendChild(poolCard);

  // My Accepted Requests
  const mineCard = h(
    'section',
    { class: 'card stack-sm' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: `My Accepted Requests (${accepted.length})` }),
        h('p', { class: 'card-subtitle', text: 'Each project keeps its own isolated brief, checklist, questions, and updates.' })
      )
    )
  );

  if (accepted.length === 0) {
    mineCard.appendChild(h('p', { class: 'item-card-body', text: 'Accept a request from the common pool above to start reviewing it.' }));
  } else {
    for (const req of accepted) {
      const clarity = getClarityScore(req.workspace);
      const isSelected = activeReq?.id === req.id;
      const sentCount = getSentQuestionsForRequest(req).length;
      const answeredCount = getSentQuestionsForRequest(req).filter((q) => Boolean(q.reply)).length;
      const bc = req.briefConfirmation;
      const briefBadge = !bc || bc.status === 'not_sent'
        ? null
        : bc.status === 'confirmed'
          ? h('span', { class: 'badge badge-confirmed', text: 'Brief confirmed' })
          : bc.status === 'changes_requested'
            ? h('span', { class: 'badge badge-missing', text: 'Brief changes requested' })
            : bc.status === 'needs_reconfirmation'
              ? h('span', { class: 'badge badge-unclear', text: 'Brief needs re-confirmation' })
              : h('span', { class: 'badge badge-unclear', text: 'Brief awaiting confirmation' });
      mineCard.appendChild(
        h(
          'article',
          { class: `item-card ${isSelected ? 'is-active-target' : ''}` },
          h(
            'div',
            { class: 'item-card-header' },
            h(
              'div',
              { class: 'btn-group' },
              h('span', { class: 'badge badge-confirmed', text: `Client: ${req.clientEmail}` }),
              req.isDemo ? h('span', { class: 'badge badge-neutral', text: 'Demo data' }) : null,
              h('span', { class: 'badge badge-neutral', text: `Clarity: ${clarity.settled}/${clarity.total}` }),
              sentCount > 0 ? h('span', { class: 'badge badge-neutral', text: `Questions: ${answeredCount}/${sentCount} answered` }) : null,
              briefBadge
            ),
            isSelected ? h('span', { class: 'badge badge-confirmed', text: 'Active workspace' }) : null
          ),
          h('h3', { class: 'item-card-title', text: req.title }),
          bc?.status === 'changes_requested' && bc.clientComment
            ? h('p', { class: 'item-card-body' }, h('strong', { text: 'Client brief comment: ' }), `"${bc.clientComment}"`)
            : null,
          h('blockquote', { class: 'evidence-quote', text: req.workspace.rawText }),
          h(
            'div',
            { class: 'item-card-footer' },
            h('span', { class: 'field-hint', text: `Updates sent: ${req.sentUpdatesToClient.length}` }),
            h(
              'div',
              { class: 'btn-group' },
              h(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-primary btn-sm',
                  onClick: () => {
                    selectRequest(req.id);
                    navigate('overview');
                  },
                },
                'Open Workspace',
                icon('arrowRight', 14)
              )
            )
          )
        )
      );
    }
  }
  wrapper.appendChild(mineCard);

  return wrapper;
}
