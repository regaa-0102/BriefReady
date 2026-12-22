import { showToast } from './dom.js';

/**
 * Copy plain text to clipboard with a graceful textarea fallback.
 */
export async function copyText(text, successMessage = 'Copied to clipboard.') {
  const content = String(text ?? '');
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(content);
      showToast(successMessage, 'success');
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }

  try {
    const area = document.createElement('textarea');
    area.value = content;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    if (ok) {
      showToast(successMessage, 'success');
      return true;
    }
  } catch {
    // Ignore and show error toast
  }

  showToast('Could not copy automatically. Please select and copy manually.', 'error');
  return false;
}

/**
 * Download plain text as a .txt file.
 */
export function downloadTxt(filename, text) {
  const safeName = filename.endsWith('.txt') ? filename : `${filename}.txt`;
  const blob = new Blob([String(text ?? '')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Downloaded ${safeName}`, 'success');
}

/**
 * Print the current view (styled via @media print for PDF export).
 */
export function printDocument() {
  window.print();
}
