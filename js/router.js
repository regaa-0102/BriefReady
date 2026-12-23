export const ROUTES = [
  { id: 'landing', label: 'Demo Sign-In', icon: 'lock', subtitle: 'Demo simulation, not a real login.', role: 'public', nav: false },
  { id: 'client-login', label: 'Client Login', icon: 'user', subtitle: 'Demo simulation, not a real login.', role: 'public', nav: true },
  { id: 'freelancer-login', label: 'Freelancer Login', icon: 'brief', subtitle: 'Demo simulation, not a real login.', role: 'public', nav: true },
  { id: 'client-dashboard', label: 'Client Dashboard', icon: 'overview', subtitle: 'Submit requests to the common pool and track your briefs.', role: 'client', nav: true },
  { id: 'client-brief', label: 'Project Brief', icon: 'brief', subtitle: 'Read-only brief built strictly from confirmed items.', role: 'client', nav: true },
  { id: 'client-questions', label: 'Questions & Replies', icon: 'questions', subtitle: 'Answer questions sent by your assigned freelancer.', role: 'client', nav: true },
  { id: 'client-updates', label: 'Progress Updates', icon: 'update', subtitle: 'Factual updates shared by your assigned freelancer.', role: 'client', nav: true },
  { id: 'freelancer-dashboard', label: 'Pool & Projects', icon: 'inbox', subtitle: 'Accept client requests from the common pool and manage work.', role: 'freelancer', nav: true },
  { id: 'overview', label: 'Overview', icon: 'overview', subtitle: 'Clarity Before Commitment.', role: 'freelancer', nav: true },
  { id: 'new-request', label: 'New Request', icon: 'newRequest', subtitle: 'Paste a client request and run a private browser review.', role: 'freelancer', nav: true },
  { id: 'analysis', label: 'Analysis', icon: 'analysis', subtitle: 'Inspect extracted items, highlights, and vague wording.', role: 'freelancer', nav: true },
  { id: 'missing-details', label: 'Missing Details', icon: 'missing', subtitle: 'Check essential project details that were not mentioned.', role: 'freelancer', nav: true },
  { id: 'brief', label: 'Project Brief', icon: 'brief', subtitle: 'Editable brief built strictly from confirmed items.', role: 'freelancer', nav: true },
  { id: 'checklist', label: 'Checklist', icon: 'checklist', subtitle: 'Actionable tasks derived from confirmed requirements.', role: 'freelancer', nav: true },
  { id: 'questions', label: 'Client Questions', icon: 'questions', subtitle: 'Prioritized questions generated from unclear and missing items.', role: 'freelancer', nav: true },
  { id: 'progress-update', label: 'Progress Update', icon: 'update', subtitle: 'Shareable client update based on real task statuses.', role: 'freelancer', nav: true },
  { id: 'help', label: 'Help & Privacy', icon: 'help', subtitle: 'How BriefReady works, limitations, and local-only privacy.', role: 'shared', nav: true },
];

const ROUTE_BY_ID = new Map(ROUTES.map((r) => [r.id, r]));

export function getRouteFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  return raw || 'landing';
}

export function getDefaultRouteForUser(user) {
  if (!user) return 'landing';
  return user.role === 'client' ? 'client-dashboard' : 'freelancer-dashboard';
}

export function isRouteAllowed(routeId, user) {
  const route = ROUTE_BY_ID.get(routeId);
  if (!route) {
    return Boolean(user);
  }
  if (route.role === 'shared') return true;
  if (route.role === 'public') return !user;
  if (route.role === 'client') return user?.role === 'client';
  if (route.role === 'freelancer') return user?.role === 'freelancer';
  return false;
}

export function getVisibleRoutesForUser(user) {
  if (!user) {
    return ROUTES.filter((r) => (r.role === 'public' && r.nav) || r.role === 'shared');
  }
  return ROUTES.filter((r) => r.nav && (r.role === user.role || r.role === 'shared'));
}

export function navigate(routeId) {
  const target = ROUTE_BY_ID.has(routeId) ? routeId : 'landing';
  if (window.location.hash !== `#/${target}`) {
    window.location.hash = `#/${target}`;
  }
}

export function getRouteMeta(routeId) {
  return (
    ROUTE_BY_ID.get(routeId) || {
      id: routeId,
      label: 'Not Found',
      icon: 'alert',
      subtitle: 'The requested view does not exist.',
      role: 'shared',
    }
  );
}
