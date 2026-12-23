export const ROUTES = [
  { id: 'overview', label: 'Overview', icon: 'overview', subtitle: 'Clarity Before Commitment.' },
  { id: 'new-request', label: 'New Request', icon: 'newRequest', subtitle: 'Paste a client request and run a private browser review.' },
  { id: 'analysis', label: 'Analysis', icon: 'analysis', subtitle: 'Inspect extracted items, highlights, and vague wording.' },
  { id: 'missing-details', label: 'Missing Details', icon: 'missing', subtitle: 'Check essential project details that were not mentioned.' },
  { id: 'brief', label: 'Project Brief', icon: 'brief', subtitle: 'Editable brief built strictly from confirmed items.' },
  { id: 'checklist', label: 'Checklist', icon: 'checklist', subtitle: 'Actionable tasks derived from confirmed requirements.' },
  { id: 'questions', label: 'Client Questions', icon: 'questions', subtitle: 'Prioritized questions generated from unclear and missing items.' },
  { id: 'progress-update', label: 'Progress Update', icon: 'update', subtitle: 'Shareable client update based on real task statuses.' },
  { id: 'help', label: 'Help & Privacy', icon: 'help', subtitle: 'How BriefReady works, limitations, and local-only privacy.' },
];

const ROUTE_IDS = new Set(ROUTES.map((r) => r.id));

export function getRouteFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  return raw || 'overview';
}

export function navigate(routeId) {
  const target = ROUTE_IDS.has(routeId) ? routeId : 'overview';
  if (window.location.hash !== `#/${target}`) {
    window.location.hash = `#/${target}`;
  }
}

export function getRouteMeta(routeId) {
  return (
    ROUTES.find((r) => r.id === routeId) || {
      id: routeId,
      label: 'Not Found',
      icon: 'alert',
      subtitle: 'The requested view does not exist.',
    }
  );
}
