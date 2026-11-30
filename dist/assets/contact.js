(() => {
  const form = document.querySelector('[data-contact-form]');
  if (!form) return;
  const language = document.documentElement.lang === 'es' ? 'es' : document.documentElement.lang.toLowerCase() === 'pt-br' ? 'pt-BR' : 'en';
  const messages = {
    en: {securityLoad:'The security check could not load. Refresh the page to try again.',turnstileMissing:'The form becomes available after the Turnstile site key is configured.',notConfigured:'This form is not configured yet. Please use the official social links for now.',sending:'Sending…',success:'Thank you. Your message has been sent to TechShift Digital.',failure:'Message could not be sent. Please try again.',validation_failed:'Complete all required fields.',turnstile_failed:'Security check failed. Please try again.',service_unavailable:'The service is temporarily unavailable. Please try again later.'},
    es: {securityLoad:'No se pudo cargar la verificación de seguridad. Actualiza la página para intentarlo de nuevo.',turnstileMissing:'El formulario estará disponible cuando se configure la clave pública de Turnstile.',notConfigured:'Este formulario aún no está configurado. Por ahora, utiliza los enlaces sociales oficiales.',sending:'Enviando…',success:'Gracias. Tu mensaje se ha enviado a TechShift Digital.',failure:'No se pudo enviar el mensaje. Inténtalo de nuevo.',validation_failed:'Completa todos los campos obligatorios.',turnstile_failed:'La verificación de seguridad falló. Inténtalo de nuevo.',service_unavailable:'El servicio no está disponible temporalmente. Inténtalo más tarde.'},
    'pt-BR': {securityLoad:'Não foi possível carregar a verificação de segurança. Atualize a página para tentar novamente.',turnstileMissing:'O formulário ficará disponível após a configuração da chave pública do Turnstile.',notConfigured:'Este formulário ainda não está configurado. Por enquanto, use os links sociais oficiais.',sending:'Enviando…',success:'Obrigado. Sua mensagem foi enviada para a TechShift Digital.',failure:'Não foi possível enviar a mensagem. Tente novamente.',validation_failed:'Preencha todos os campos obrigatórios.',turnstile_failed:'A verificação de segurança falhou. Tente novamente.',service_unavailable:'O serviço está temporariamente indisponível. Tente novamente mais tarde.'}
  }[language];
  const status = form.querySelector('[data-form-status]');
  const cfg = window.TECHSHIFT_CONTACT || {};
  if (new URLSearchParams(location.search).get('subject') === 'guest') form.elements.subject.value = 'Guest Article Submission';
  const setStatus = (text, type = '') => { status.textContent = text; status.className = `form-status ${type}`.trim(); };
  const siteKey = cfg.turnstileSiteKey || '';
  const widget = form.querySelector('.cf-turnstile');
  if (widget && siteKey && !siteKey.startsWith('REPLACE_')) {
    let attempts = 0;
    const renderWidget = () => {
      if (window.turnstile) window.turnstile.render(widget, {sitekey: siteKey, theme: 'dark'});
      else if (attempts++ < 50) setTimeout(renderWidget, 100);
      else widget.innerHTML = `<p class="micro">${messages.securityLoad}</p>`;
    };
    renderWidget();
  } else if (widget) widget.innerHTML = `<p class="micro">${messages.turnstileMissing}</p>`;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!cfg.endpoint || !siteKey || siteKey.startsWith('REPLACE_')) { setStatus(messages.notConfigured, 'error'); return; }
    const button = form.querySelector('button[type="submit"]');button.disabled = true;setStatus(messages.sending);
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch(cfg.endpoint, {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(data)});
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(messages[result.code] || messages.failure);
      form.reset();if (window.turnstile) window.turnstile.reset();setStatus(messages.success, 'success');
    } catch (error) { setStatus(error.message || messages.failure, 'error'); }
    finally { button.disabled = false; }
  });
})();
