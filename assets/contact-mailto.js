(() => {
  'use strict';

  const RECIPIENT = 'contact@techshiftdigital.com';
  const FORM_SELECTOR = 'form[data-contact-mailto]';

  const copy = {
    en: {
      name: 'Name',
      email: 'Email',
      message: 'Message'
    },
    es: {
      name: 'Nombre',
      email: 'Correo electrónico',
      message: 'Mensaje'
    },
    'pt-br': {
      name: 'Nome',
      email: 'E-mail',
      message: 'Mensagem'
    }
  };

  function localeFor(form) {
    const raw = (form.dataset.contactLocale || document.documentElement.lang || 'en')
      .toLowerCase()
      .replace('_', '-');

    if (raw.startsWith('es')) return 'es';
    if (raw.startsWith('pt')) return 'pt-br';
    return 'en';
  }

  function field(form, name, extraSelector = '') {
    return form.querySelector(
      `[name="${name}"], #${name}, #contact-${name}${extraSelector ? `, ${extraSelector}` : ''}`
    );
  }

  function selectedSubject(subjectField) {
    if (!subjectField) return '';

    if (subjectField instanceof HTMLSelectElement) {
      const option = subjectField.selectedOptions[0];
      return (
        option?.dataset.mailSubject ||
        option?.textContent?.trim() ||
        subjectField.value.trim()
      );
    }

    return subjectField.value.trim();
  }

  function submitAsMailto(event) {
    const form = event.target.closest?.(FORM_SELECTOR);
    if (!form) return;

    // This handler runs in the capture phase so legacy fetch/API submit handlers
    // cannot run while the source transition is under review.
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    if (!form.reportValidity()) return;

    const nameField = field(form, 'name', ', [autocomplete="name"]');
    const emailField = field(form, 'email', ', input[type="email"]');
    const subjectField = field(form, 'subject');
    const messageField = field(form, 'message');

    if (!nameField || !emailField || !subjectField || !messageField) {
      console.error('TechShift contact form is missing a required field.');
      return;
    }

    const locale = localeFor(form);
    const labels = copy[locale];
    const subject = selectedSubject(subjectField);
    const body = [
      `${labels.name}: ${nameField.value.trim()}`,
      `${labels.email}: ${emailField.value.trim()}`,
      '',
      `${labels.message}:`,
      messageField.value.trim()
    ].join('\r\n');

    const mailto =
      `mailto:${RECIPIENT}` +
      `?subject=${encodeURIComponent(subject)}` +
      `&body=${encodeURIComponent(body)}`;

    // A mailto navigation hands control to the visitor's configured mail app.
    // The website deliberately shows no "sent" or delivery-success message.
    window.location.assign(mailto);
  }

  document.addEventListener('submit', submitAsMailto, true);
})();
