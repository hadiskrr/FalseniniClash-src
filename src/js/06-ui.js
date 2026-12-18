const Toast = {
  show(message, type = 'info') {
    const toast = h('div', { class: 'toast' + (type === 'error' ? ' is-error' : ''), text: message });
    $('#toasts').replaceChildren(toast);
    setTimeout(() => toast.remove(), 4500);
  }
};

const Dialogs = {
  init() {
    $$('dialog').forEach((dialog) => dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    }));
    $$('[data-close]').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
  },
  confirm(message, label = 'Confirmer') {
    return new Promise((resolve) => {
      const dialog = $('#dlg-confirm');
      $('#confirm-message').textContent = message;
      $('#confirm-ok').textContent = label;
      dialog.returnValue = '';
      dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
      dialog.showModal();
    });
  }
};
