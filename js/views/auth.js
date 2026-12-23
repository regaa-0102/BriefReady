import { navigate } from '../router.js';
import {
  DEMO_CLIENT_ACCOUNTS,
  DEMO_FREELANCER_ACCOUNTS,
  signInClient,
  signInFreelancer,
} from '../state/store.js';
import { h, icon, showToast } from '../utils/dom.js';

function simulationNotice() {
  return h(
    'div',
    { class: 'notice', role: 'note' },
    icon('lock', 16),
    h(
      'div',
      { class: 'notice-content' },
      h('strong', { text: 'Demo simulation, not a real login. ' }),
      'No passwords, no backend, no browser storage, and no emails are sent. All data remains in memory for this tab only.'
    )
  );
}

export function renderLanding() {
  const wrapper = h('div', { class: 'stack view-enter' });

  wrapper.appendChild(simulationNotice());

  wrapper.appendChild(
    h(
      'section',
      { class: 'card stack-sm' },
      h('h2', { class: 'card-title', text: 'Choose a Demo Role' }),
      h('p', {
        class: 'card-subtitle',
        text: 'Sign in as a Client to submit requests and answer questions, or as a Freelancer to accept requests from the common pool.',
      }),
      h(
        'div',
        { class: 'grid-2' },
        h(
          'article',
          { class: 'item-card' },
          h('div', { class: 'item-card-header' }, h('span', { class: 'badge badge-neutral', text: 'client_1 – client_9' })),
          h('h3', { class: 'item-card-title', text: 'Client Login' }),
          h('p', {
            class: 'item-card-body',
            text: 'Submit project requests to the common pool, view read-only project briefs, answer freelancer questions, and read progress updates.',
          }),
          h(
            'div',
            { class: 'item-card-footer' },
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-primary',
                onClick: () => navigate('client-login'),
              },
              icon('user', 16),
              'Client Login',
              icon('arrowRight', 15)
            )
          )
        ),
        h(
          'article',
          { class: 'item-card' },
          h('div', { class: 'item-card-header' }, h('span', { class: 'badge badge-neutral', text: 'freelancer_1 – freelancer_3' })),
          h('h3', { class: 'item-card-title', text: 'Freelancer Login' }),
          h('p', {
            class: 'item-card-body',
            text: 'Pick up requests from the common pool, analyse scope and contradictions, manage checklist tasks, and send questions or updates.',
          }),
          h(
            'div',
            { class: 'item-card-footer' },
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-primary',
                onClick: () => navigate('freelancer-login'),
              },
              icon('brief', 16),
              'Freelancer Login',
              icon('arrowRight', 15)
            )
          )
        )
      )
    )
  );

  return wrapper;
}

function renderRoleLogin({ roleLabel, accounts, placeholder, signInFn, defaultTarget }) {
  const wrapper = h('div', { class: 'stack view-enter' });

  wrapper.appendChild(simulationNotice());

  const errorBanner = h('div', {
    class: 'notice notice-warning',
    role: 'alert',
    hidden: true,
  });

  const showError = (msg) => {
    while (errorBanner.firstChild) errorBanner.removeChild(errorBanner.firstChild);
    errorBanner.appendChild(icon('alert', 16));
    errorBanner.appendChild(h('div', { class: 'notice-content', text: msg }));
    errorBanner.hidden = false;
  };

  const clearError = () => {
    errorBanner.hidden = true;
  };

  const emailInput = h('input', {
    id: 'demo-login-email',
    type: 'email',
    class: 'input',
    placeholder,
    autocomplete: 'off',
    onInput: clearError,
  });

  const submitEmail = (email) => {
    const res = signInFn(email);
    if (!res.ok) {
      showError(res.error);
      emailInput.focus();
      return;
    }
    clearError();
    showToast(`Signed in as ${res.user.email}`, 'success');
    navigate(defaultTarget);
  };

  wrapper.appendChild(
    h(
      'form',
      {
        class: 'card stack-sm',
        noValidate: true,
        onSubmit: (e) => {
          e.preventDefault();
          submitEmail(emailInput.value);
        },
      },
      h(
        'div',
        { class: 'card-header' },
        h(
          'div',
          {},
          h('h2', { class: 'card-title', text: `${roleLabel} Sign-In` }),
          h('p', { class: 'card-subtitle', text: 'Demo simulation, not a real login. No password required.' })
        ),
        h(
          'button',
          { type: 'button', class: 'btn btn-ghost btn-sm', onClick: () => navigate('landing') },
          'Back to Role Choice'
        )
      ),
      errorBanner,
      h(
        'div',
        { class: 'field' },
        h('label', { for: 'demo-login-email', class: 'field-label', text: 'Demo Email Address' }),
        emailInput
      ),
      h(
        'div',
        { class: 'btn-group' },
        h('button', { type: 'submit', class: 'btn btn-primary' }, icon('user', 16), 'Sign In')
      )
    )
  );

  wrapper.appendChild(
    h(
      'section',
      { class: 'card stack-sm' },
      h('h2', { class: 'card-title', text: `One-Click ${roleLabel} Accounts` }),
      h('p', { class: 'card-subtitle', text: 'Click any account below to sign in immediately.' }),
      h(
        'div',
        { class: 'btn-group' },
        ...accounts.map((acc) =>
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-secondary btn-sm',
              onClick: () => submitEmail(acc),
            },
            acc
          )
        )
      )
    )
  );

  return wrapper;
}

export function renderClientLogin() {
  return renderRoleLogin({
    roleLabel: 'Client',
    accounts: DEMO_CLIENT_ACCOUNTS,
    placeholder: 'e.g. client_1@brief.test',
    signInFn: signInClient,
    defaultTarget: 'client-dashboard',
  });
}

export function renderFreelancerLogin() {
  return renderRoleLogin({
    roleLabel: 'Freelancer',
    accounts: DEMO_FREELANCER_ACCOUNTS,
    placeholder: 'e.g. freelancer_1@brief.test',
    signInFn: signInFreelancer,
    defaultTarget: 'freelancer-dashboard',
  });
}
