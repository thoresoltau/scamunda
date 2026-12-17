import '@testing-library/jest-dom/vitest';

// jsdom does not implement HTMLDialogElement.prototype.showModal / close or <form method="dialog">
if (typeof HTMLDialogElement !== 'undefined') {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close(returnValue?: string) {
      if (returnValue !== undefined) {
        this.returnValue = returnValue;
      }
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
}

// Emulate native <form method="dialog"> button submission in jsdom
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest('button') as HTMLButtonElement | null;
    if (!btn || btn.type === 'button') return;
    const form = btn.closest('form');
    if (form?.getAttribute('method') === 'dialog') {
      e.preventDefault();
      const dialog = form.closest('dialog') as HTMLDialogElement | null;
      dialog?.close(btn.value ?? '');
    }
  });
}
