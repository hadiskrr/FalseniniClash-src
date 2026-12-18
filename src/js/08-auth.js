const Auth = {
  init() {
    $('#form-login').addEventListener('submit', Auth.login);
    $('#btn-logout').addEventListener('click', () => Live.logout(''));
    $$('[data-reveal]').forEach((button) => button.addEventListener('click', () => {
      const input = $('#' + button.dataset.reveal);
      const hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      button.setAttribute('aria-label', hidden ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
      $('use', button).setAttribute('href', hidden ? '#i-eye-off' : '#i-eye');
    }));
  },
  messages: {
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Trop d’essais, réessayez dans quelques minutes.',
    NETWORK: 'Connexion impossible, vérifiez internet.'
  },
  async login(event) {
    event.preventDefault();
    const name = $('#login-user').value;
    const input = $('#login-pw');
    const button = $('button[type=submit]', event.target);
    button.disabled = true;
    try {
      await Live.login(name, input.value);
      flagField('#field-login-pw', false);
      input.value = '';
    } catch (error) {
      const known = Auth.messages[error.message] || (error instanceof TypeError ? Auth.messages.NETWORK : 'Prénom ou mot de passe incorrect.');
      flagField('#field-login-pw', true, known);
      input.select();
    } finally {
      button.disabled = false;
    }
  }
};
