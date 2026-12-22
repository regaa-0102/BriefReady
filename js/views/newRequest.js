import { EXAMPLE_REQUESTS } from '../examples.js';
import { clearAll, getState, hasUnsavedWork, runAnalysis, setDraftRequest } from '../state/store.js';
import { navigate } from '../router.js';
import { h, icon, showConfirmDialog, showToast } from '../utils/dom.js';

export function renderNewRequest() {
  const state = getState();
  const wrapper = h('div', { class: 'stack view-enter' });

  const counterEl = h('span', { class: 'field-hint', 'aria-live': 'polite' });

  const textarea = h('textarea', {
    id: 'request-input',
    class: 'textarea request-textarea',
    placeholder: 'Paste a client email, chat message, or project request here...',
    value: state.draftRequest,
  });

  const analyseBtn = h(
    'button',
    {
      type: 'button',
      class: 'btn btn-primary btn-lg',
      onClick: () => {
        const text = textarea.value;
        if (!text.trim()) {
          showToast('Please paste a client request or choose an example first.', 'error');
          textarea.focus();
          return;
        }
        runAnalysis(text);
        showToast('Request analysed. Review your results.', 'success');
        navigate('analysis');
      },
    },
    icon('analysis', 17),
    'Analyse Request'
  );

  const updateCounter = () => {
    const val = textarea.value;
    const chars = val.length;
    const words = val.trim() ? val.trim().split(/\s+/).length : 0;
    counterEl.textContent = `${chars} character${chars === 1 ? '' : 's'} · ${words} word${words === 1 ? '' : 's'}`;
    analyseBtn.disabled = !val.trim();
  };

  textarea.addEventListener('input', () => {
    setDraftRequest(textarea.value);
    updateCounter();
  });

  const clearBtn = h(
    'button',
    {
      type: 'button',
      class: 'btn btn-danger',
      onClick: async () => {
        if (!hasUnsavedWork() && !textarea.value.trim()) {
          showToast('Everything is already cleared.');
          return;
        }
        const ok = await showConfirmDialog({
          title: 'Clear all session data?',
          message: 'This clears the current request, analysis, brief, checklist, questions, progress update, and activity log from memory.',
          confirmLabel: 'Clear All',
          danger: true,
        });
        if (!ok) return;
        clearAll();
        showToast('All session data cleared.', 'success');
      },
    },
    icon('trash', 16),
    'Clear All'
  );

  const formCard = h(
    'section',
    { class: 'card stack-sm' },
    h(
      'div',
      { class: 'card-header' },
      h(
        'div',
        {},
        h('h2', { class: 'card-title', text: 'Client Request Input' }),
        h('p', {
          class: 'card-subtitle',
          text: 'Paste one request at a time. No data leaves your browser and nothing is saved to browser storage.',
        })
      ),
      counterEl
    ),
    h(
      'div',
      { class: 'field' },
      h('label', { for: 'request-input', class: 'sr-only', text: 'Client request text' }),
      textarea
    ),
    h(
      'div',
      { class: 'meta-row' },
      h('span', { class: 'field-hint', text: 'Tip: Rule-based extraction works best on clear sentences.' }),
      h('div', { class: 'btn-group' }, clearBtn, analyseBtn)
    )
  );

  const examplesCard = h(
    'section',
    { class: 'card stack-sm' },
    h(
      'div',
      {},
      h('h2', { class: 'card-title', text: 'Try an example request' }),
      h('p', { class: 'card-subtitle', text: 'Click any example to load it into the text box above.' })
    ),
    h(
      'div',
      { class: 'example-grid' },
      ...EXAMPLE_REQUESTS.map((ex) =>
        h(
          'button',
          {
            type: 'button',
            class: 'example-btn',
            onClick: () => {
              textarea.value = ex.text;
              setDraftRequest(ex.text);
              updateCounter();
              textarea.focus();
              showToast(`Loaded "${ex.title}".`);
            },
          },
          h('span', { class: 'example-title', text: ex.title }),
          h('span', { class: 'example-snippet', text: ex.text })
        )
      )
    )
  );

  updateCounter();
  wrapper.appendChild(formCard);
  wrapper.appendChild(examplesCard);
  return wrapper;
}
