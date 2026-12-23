import { formatFullReportAsText, getActiveRequest, getClarityScore, getCounts, getCurrentUser, getState } from '../state/store.js';
import { navigate } from '../router.js';
import { h, icon, renderEmptyState } from '../utils/dom.js';
import { downloadTxt } from '../utils/export.js';

export function renderOverview() {
  const state = getState();
  const wrapper = h('div', { class: 'stack view-enter' });

  if (!state.analyzed) {
    const user = getCurrentUser();
    const isFreelancer = user?.role === 'freelancer';
    wrapper.appendChild(
      renderEmptyState({
        iconName: 'analysis',
        title: isFreelancer ? 'No active request selected' : 'Ready to review a client request',
        description: isFreelancer
          ? 'Accept a client request from the Common Pool on Pool & Projects, or paste a request on New Request.'
          : 'Paste a short or unclear client request to see what is Confirmed, Unclear, and Missing, and turn it into a clear brief, checklist, client questions, and progress update. Everything stays in your browser memory.',
        actionLabel: isFreelancer ? 'Open Pool & Projects' : 'Start Analysis',
        onAction: () => navigate(isFreelancer ? 'freelancer-dashboard' : 'new-request'),
      })
    );

    wrapper.appendChild(
      h(
        'div',
        { class: 'grid-3' },
        h(
          'div',
          { class: 'card' },
          h('h3', { class: 'card-title', text: '1. Review & label' }),
          h('p', {
            class: 'item-card-body',
            text: 'Automatically extracts project type, features, deliverables, technologies, deadlines, budget, owners, constraints, and acceptance criteria with exact quotes.',
          })
        ),
        h(
          'div',
          { class: 'card' },
          h('h3', { class: 'card-title', text: '2. Spot gaps & vague words' }),
          h('p', {
            class: 'item-card-body',
            text: 'Highlights vague terms like "modern" or "ASAP" and runs 11 missing-detail checks so nothing is assumed before work begins.',
          })
        ),
        h(
          'div',
          { class: 'card' },
          h('h3', { class: 'card-title', text: '3. Generate clear outputs' }),
          h('p', {
            class: 'item-card-body',
            text: 'Produces an editable Project Brief, Checklist, prioritized Client Questions, and a factual Progress Update built strictly from real task statuses.',
          })
        )
      )
    );

    return wrapper;
  }

  const counts = getCounts();
  const clarity = getClarityScore();
  const pct = counts.tasksTotal > 0 ? Math.round((counts.tasksDone / counts.tasksTotal) * 100) : 0;

  // KPI grid
  const kpiGrid = h(
    'section',
    { class: 'grid-kpi', 'aria-label': 'Analysis summary counts' },
    kpiCard('Confirmed', counts.confirmed, 'Explicitly stated items', 'is-confirmed', () => navigate('analysis')),
    kpiCard('Unclear', counts.unclear, `${counts.vagueWords} vague wording flag${counts.vagueWords === 1 ? '' : 's'}`, 'is-unclear', () => navigate('analysis')),
    kpiCard('Missing', counts.missing, 'Of 11 essential checks', 'is-missing', () => navigate('missing-details')),
    kpiCard('Open Questions', counts.openQuestions, 'Sorted High / Medium / Low', 'is-accent', () => navigate('questions'))
  );
  wrapper.appendChild(kpiGrid);

  // Clarity Score card
  wrapper.appendChild(
    h(
      'section',
      { class: 'card stack-sm', 'aria-label': 'Clarity Score' },
      h(
        'div',
        { class: 'card-header' },
        h(
          'div',
          {},
          h('h2', { class: 'card-title', text: 'Clarity Score' }),
          h('p', {
            class: 'card-subtitle',
            text: `${clarity.settled} of ${clarity.total} important decisions settled (Confirmed only)`,
          })
        ),
        h('span', { class: 'badge badge-confirmed', text: `${clarity.pct}%` })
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
      ),
      h(
        'div',
        { class: 'legend-row', 'aria-label': 'Counted important decisions' },
        ...clarity.decisions.map((d) =>
          h(
            'span',
            { class: `badge ${d.settled ? 'badge-confirmed' : 'badge-neutral'}` },
            icon(d.settled ? 'check' : 'alert', 12),
            d.label
          )
        )
      )
    )
  );

  // Two column section: checklist progress + session activity
  const middle = h('div', { class: 'grid-2' });

  const progressCard = h(
    'section',
    { class: 'card stack-sm' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: 'Checklist Progress' }),
        h('p', { class: 'card-subtitle', text: `${counts.tasksDone} of ${counts.tasksTotal} tasks marked Done` })
      ),
      h('span', { class: 'badge badge-confirmed', text: `${pct}% Done` })
    ),
    h(
      'div',
      {
        class: 'progress-track',
        role: 'progressbar',
        'aria-valuenow': String(pct),
        'aria-valuemin': '0',
        'aria-valuemax': '100',
        'aria-label': 'Checklist completion progress',
      },
      (() => {
        const fill = h('div', { class: 'progress-fill' });
        fill.style.width = `${pct}%`;
        return fill;
      })()
    ),
    h(
      'div',
      { class: 'legend-row' },
      h('span', { class: 'badge badge-neutral', text: `To Do: ${state.checklist.filter((t) => t.status === 'To Do').length}` }),
      h('span', { class: 'badge badge-unclear', text: `In Progress: ${state.checklist.filter((t) => t.status === 'In Progress').length}` }),
      h('span', { class: 'badge badge-missing', text: `Waiting on Client: ${state.checklist.filter((t) => t.status === 'Waiting on Client').length}` }),
      h('span', { class: 'badge badge-confirmed', text: `Done: ${counts.tasksDone}` })
    ),
    h(
      'div',
      { class: 'btn-group' },
      h('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => navigate('checklist') }, 'Open Checklist', icon('arrowRight', 14)),
      h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => navigate('brief') }, 'Open Project Brief'),
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onClick: () => navigate('new-request') }, 'Review New Request')
    )
  );

  const activityCard = h(
    'section',
    { class: 'card' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: 'Session Activity Log' }),
        h('p', { class: 'card-subtitle', text: 'Recorded in memory for this session only' })
      )
    ),
    state.activityLog.length === 0
      ? h('p', { class: 'item-card-body', text: 'No activity recorded yet.' })
      : h(
          'ul',
          { class: 'activity-list' },
          ...state.activityLog.slice(0, 8).map((entry) =>
            h(
              'li',
              { class: 'activity-item' },
              h('span', { text: entry.message }),
              h('span', { class: 'activity-time', text: entry.time })
            )
          )
        )
  );

  middle.appendChild(progressCard);
  middle.appendChild(activityCard);
  wrapper.appendChild(middle);

  // Quick workflow card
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
          h('h2', { class: 'card-title', text: 'Active Request Summary' }),
          h('p', {
            class: 'card-subtitle',
            text: `${state.rawText.length} characters analysed · ${counts.excluded} exclusion${counts.excluded === 1 ? '' : 's'} detected${counts.contradictions ? ` · ${counts.contradictions} contradiction${counts.contradictions === 1 ? '' : 's'} flagged` : ''}.`,
          }),
          h('p', {
            class: 'field-hint',
            text: 'In-memory only: data clears on refresh — download the full report to keep a copy.',
          })
        ),
        h(
          'div',
          { class: 'btn-group' },
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-primary btn-sm',
              onClick: () => downloadTxt('briefready-full-report.txt', formatFullReportAsText()),
            },
            icon('download', 14),
            'Download full report'
          ),
          h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => navigate('questions') }, 'View Questions'),
          h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => navigate('progress-update') }, 'Progress Update')
        )
      )
    )
  );

  return wrapper;
}

function kpiCard(label, value, meta, dotClass, onClick) {
  const card = h(
    'button',
    {
      type: 'button',
      class: 'kpi-card',
      style: 'text-align:left;cursor:pointer;width:100%;',
      onClick,
    },
    h('div', { class: 'kpi-top' }, h('span', { class: 'kpi-label', text: label }), h('span', { class: `kpi-dot ${dotClass}`, 'aria-hidden': 'true' })),
    h('div', { class: 'kpi-value', text: String(value) }),
    h('div', { class: 'kpi-meta', text: meta })
  );
  return card;
}
