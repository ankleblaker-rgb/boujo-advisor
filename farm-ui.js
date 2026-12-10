/* Shared navigation for the farm applications. Data and cloud storage stay in each app. */
window.FarmUI = (() => {
  let app, current, index = 0, traversing = false, restoring = false;
  let trail = [], baselines = new Map();
  const token = location.pathname;
  const homeIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m3 10 9-7 9 7M5 9v12h5v-7h4v7h5V9"/></svg>';
  const label = view => app.viewLabel?.(view) || app.names[view] || app.name;
  const snapshot = view => {
    const selector = app.drafts?.[view];
    if (!selector) return '';
    return JSON.stringify([...document.querySelectorAll(selector)].map(el => [el.id || el.name || el.dataset.dayMemo || '', el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value]));
  };
  function clean(view = current) { if (app) baselines.set(view, snapshot(view)); }
  function dirty() { return !!app?.drafts?.[current] && baselines.get(current) !== snapshot(current); }
  function allow() {
    if (app.canLeave) return app.canLeave();
    if (!dirty()) return true;
    if (!confirm('入力中の内容を保存せずに移動しますか？')) return false;
    clean();
    return true;
  }
  function paint() {
    const title = document.getElementById('farm-page-title');
    if (!title) return;
    title.textContent = app.name;
    document.getElementById('farm-page-location').textContent = label(current);
    const back = document.getElementById('farm-back');
    back.textContent = current === app.root ? '‹ 農場ホーム' : '‹ 戻る';
    back.setAttribute('aria-label', current === app.root ? '農場ホームへ戻る' : '前の画面へ戻る');
    back.hidden = !!app.hideRootBack && current === app.root;
    document.title = app.name + '｜' + label(current) + '｜農業日誌AI';
    document.querySelectorAll('.farm-nav button').forEach(el => {
      if (el.classList.contains('active')) el.setAttribute('aria-current', 'page');
      else if (el.dataset.go || el.dataset.tab) el.removeAttribute('aria-current');
    });
  }
  function changed(view) {
    if (!app) return;
    if (view !== current) {
      if (!traversing) {
        trail.push(current);
        if (app.nativeHistory !== false) {
          index++;
          history.pushState({ ...history.state, farmUI: { token, index, view } }, '');
        }
      }
      current = view;
      if (!baselines.has(view)) clean();
      paint();
      const heading = document.querySelector(app.heading?.(view) || 'main section:not([hidden]) h2');
      if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    } else paint();
  }
  async function back() {
    if (current === app.root) { if (await allow()) location.assign(app.hub); return; }
    if (app.nativeHistory !== false && index > 0) { history.back(); return; }
    const target = trail.pop() || app.parents?.[current] || app.root;
    if (app.nativeHistory === false) {
      if (await allow()) { traversing = true; await app.go(target); traversing = false; }
    } else await app.go(target);
  }
  function mount(options) {
    app = options; current = options.read(); trail = [];
    document.body.classList.add('farm-app');
    document.body.dataset.farmApp = options.id;
    const header = document.querySelector('body > header');
    const status = options.status && document.querySelector(options.status);
    header.className = 'farm-header';
    const inner = document.createElement('div'); inner.className = 'farm-header-inner';
    const backButton = document.createElement('button'); backButton.type = 'button'; backButton.id = 'farm-back'; backButton.onclick = back;
    const brand = document.createElement('div'); brand.className = 'farm-brand';
    brand.innerHTML = '<span class="farm-brand-label">農業日誌AI</span><h1 id="farm-page-title"></h1><span id="farm-page-location"></span>';
    inner.append(backButton, brand);
    if (status) { status.className = 'farm-sync'; inner.append(status); }
    header.replaceChildren(inner);
    const nav = document.querySelector('body > nav');
    if (nav) {
      nav.classList.add('farm-nav'); nav.setAttribute('aria-label', options.name + 'のメニュー');
      const row = nav.firstElementChild?.tagName === 'DIV' ? nav.firstElementChild : nav;
      row.querySelectorAll('a[href$="farm-home.html"]').forEach(a => a.remove());
      const hub = document.createElement('a'); hub.href = options.hub; hub.className = 'farm-hub'; hub.innerHTML = homeIcon + '<span>農場ホーム</span>';
      hub.onclick = async event => { event.preventDefault(); if (await allow()) location.assign(hub.href); };
      if (options.hubNav !== false) row.prepend(hub);
      for (const [selector, text] of Object.entries(options.navLabels || {})) {
        const button = nav.querySelector(selector);
        if (button) {
          const icon = button.querySelector('svg,span[aria-hidden]');
          button.replaceChildren(...(icon ? [icon] : []), document.createTextNode(text));
        }
      }
    }
    for (const selector of options.oldBacks || []) document.querySelectorAll(selector).forEach(el => { el.hidden = true; el.classList.add('farm-old-back'); });
    clean();
    if (options.nativeHistory !== false) {
      history.replaceState({ ...history.state, farmUI: { token, index: 0, view: current } }, '');
      window.addEventListener('popstate', async event => {
        const state = event.state?.farmUI;
        if (!state || state.token !== token) return;
        if (restoring) { restoring = false; return; }
        const previousIndex = index;
        traversing = true;
        await options.go(state.view);
        traversing = false;
        if (options.read() !== state.view) {
          restoring = true; history.go(previousIndex - state.index);
        } else { index = state.index; current = state.view; paint(); }
      });
    }
    if (options.drafts) window.addEventListener('beforeunload', event => { if (dirty()) { event.preventDefault(); event.returnValue = ''; } });
    paint();
    if (new URLSearchParams(location.search).get('panel') === 'settings') queueMicrotask(() => status?.click());
  }
  return { mount, changed, back, clean, dirty, allow };
})();
