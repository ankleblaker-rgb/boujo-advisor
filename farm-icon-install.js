(() => {
  const params = new URLSearchParams(location.search);
  if (document.body.hasAttribute('data-leaf-entry')) {
    if (params.get('panel') === 'settings') {
      location.replace('./farm-home.html?panel=settings');
      return;
    }
    if (params.get('source') === 'pwa') {
      location.replace('./farm-home.html?source=pwa');
      return;
    }
  }

  const button = document.getElementById('farm-install');
  const status = document.getElementById('farm-install-status');
  let promptEvent;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    button.hidden = false;
  });
  button.addEventListener('click', async () => {
    if (!promptEvent) return;
    const event = promptEvent;
    promptEvent = undefined;
    button.hidden = true;
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      if (outcome === 'accepted') {
        status.hidden = false;
        status.textContent = 'ホーム画面でアイコンを確認してください。';
      }
    } catch {
      status.hidden = false;
      status.textContent = 'Chromeのメニューから追加してください。';
    }
  });
})();
