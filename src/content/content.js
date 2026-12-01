(function () {
  const LARGE = 1500000;

  function barePre() {
    const kids = [...document.body.children];
    if (kids.length === 1 && kids[0].tagName === 'PRE') return kids[0];
    if (
      kids.length === 2 &&
      kids[0].tagName === 'PRE' &&
      kids[1].classList.contains('json-formatter-container')
    ) {
      return kids[0];
    }
    return null;
  }

  function looksLikeJson(text) {
    const trimmed = text.trim();
    if (!trimmed) return false;
    const first = trimmed[0];
    if (first === '{' || first === '[' || first === '"' || first === '-') return true;
    if (first >= '0' && first <= '9') return true;
    return trimmed.startsWith('true') || trimmed.startsWith('false') || trimmed.startsWith('null');
  }

  function extractRaw() {
    const type = (document.contentType || '').toLowerCase();
    const jsonType = type.includes('json');
    const plainType = type.startsWith('text/plain');
    if (!jsonType && !plainType) return null;
    const pre = barePre();
    if (!pre) return null;
    const text = pre.textContent ?? '';
    if (jsonType) return text;
    if (!looksLikeJson(text)) return null;
    if (text.length > LARGE) return null;
    const parsed = JF.parseJson(text);
    return parsed.ok ? text : null;
  }

  function button(id, label) {
    const element = document.createElement('button');
    element.type = 'button';
    element.id = id;
    element.className = 'jfv-btn';
    element.textContent = label;
    return element;
  }

  function paintMeta(meta, parsed) {
    const count = JF.t('charCount', [String(parsed.text.length)]);
    meta.textContent = parsed.ok ? `${JF.t('valid')} ${count}` : `${JF.t('pageLabel')} ${count}`;
  }

  async function mount(raw) {
    const parsed = JF.parseJson(raw);
    JF.applyLang();
    await JF.loadTheme();

    const app = document.createElement('div');
    app.id = 'jfv-app';
    app.className = 'jfv-page';

    const skip = document.createElement('a');
    skip.className = 'jfv-skip';
    skip.href = '#jfv-main';
    skip.textContent = JF.t('skipToTree');

    const header = document.createElement('header');
    header.className = 'jfv-bar';
    const brand = document.createElement('div');
    brand.className = 'jfv-brand';
    const mark = document.createElement('span');
    mark.className = 'jfv-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = '{ }';
    const titles = document.createElement('div');
    const heading = document.createElement('h1');
    heading.textContent = JF.t('appTitle');
    const meta = document.createElement('p');
    meta.id = 'jfv-meta';
    paintMeta(meta, parsed);
    titles.append(heading, meta);
    brand.append(mark, titles);

    const tools = document.createElement('div');
    tools.className = 'jfv-tools';
    const parsedBtn = button('jfv-parsed', JF.t('tree'));
    const rawBtn = button('jfv-raw', JF.t('raw'));
    const expandBtn = button('jfv-expand', JF.t('expandAll'));
    const collapseBtn = button('jfv-collapse', JF.t('collapseAll'));
    const copyBtn = button('jfv-copy', JF.t('copy'));
    const themeBtn = button('jfv-theme', JF.t('switchToDark'));
    parsedBtn.setAttribute('aria-pressed', 'true');
    rawBtn.setAttribute('aria-pressed', 'false');
    tools.append(parsedBtn, rawBtn, expandBtn, collapseBtn, copyBtn, themeBtn);
    header.append(brand, tools);

    const main = document.createElement('main');
    main.id = 'jfv-main';
    main.tabIndex = -1;
    const view = document.createElement('div');
    view.id = 'jfv-view';
    const status = document.createElement('p');
    status.id = 'jfv-status';
    status.className = 'jfv-sr';
    status.setAttribute('role', 'status');
    const alert = document.createElement('p');
    alert.id = 'jfv-alert';
    alert.className = 'jfv-sr';
    alert.setAttribute('role', 'alert');
    main.append(view, status, alert);
    app.append(skip, header, main);
    document.documentElement.dataset.jfv = 'on';
    document.title = JF.t('appTitle');
    document.body.replaceChildren(app);

    let copyValue = parsed.ok ? JF.beautify(parsed.value) : parsed.text;

    const showTree = () => {
      parsedBtn.setAttribute('aria-pressed', 'true');
      rawBtn.setAttribute('aria-pressed', 'false');
      expandBtn.hidden = !parsed.ok;
      collapseBtn.hidden = !parsed.ok;
      alert.textContent = '';
      if (!parsed.ok) {
        JF.renderError(view, parsed);
        status.textContent = '';
        alert.textContent = JF.t('invalid', [String(parsed.error.line), String(parsed.error.column)]);
        return;
      }
      if (parsed.text.length > LARGE) {
        expandBtn.hidden = true;
        collapseBtn.hidden = true;
        const note = document.createElement('div');
        note.className = 'jfv-note';
        const text = document.createElement('p');
        text.textContent = JF.t('largeFile');
        const render = button('jfv-render', JF.t('renderTree'));
        render.addEventListener('click', () => {
          expandBtn.hidden = false;
          collapseBtn.hidden = false;
          JF.renderTree(view, parsed.value);
          status.textContent = JF.t('treeReady');
        });
        note.append(text, render);
        view.replaceChildren(note);
        status.textContent = JF.t('largeFile');
        return;
      }
      JF.renderTree(view, parsed.value);
      status.textContent = JF.t('treeReady');
    };

    const showRaw = () => {
      parsedBtn.setAttribute('aria-pressed', 'false');
      rawBtn.setAttribute('aria-pressed', 'true');
      expandBtn.hidden = true;
      collapseBtn.hidden = true;
      alert.textContent = '';
      JF.renderPlain(view, parsed.text, JF.t('rawHeading'));
      status.textContent = JF.t('rawHeading');
    };

    parsedBtn.addEventListener('click', showTree);
    rawBtn.addEventListener('click', showRaw);
    expandBtn.addEventListener('click', async () => {
      await JF.expandAll(view);
      status.textContent = JF.t('expandAll');
    });
    collapseBtn.addEventListener('click', () => {
      JF.collapseAll(view);
      status.textContent = JF.t('collapseAll');
    });
    copyBtn.addEventListener('click', async () => {
      const ok = await JF.copyText(copyValue);
      if (ok) {
        copyBtn.textContent = JF.t('copied');
        status.textContent = JF.t('copied');
        setTimeout(() => {
          copyBtn.textContent = JF.t('copy');
        }, 1600);
        return;
      }
      meta.textContent = JF.t('copyFailed');
      alert.textContent = JF.t('copyFailed');
    });
    await JF.bindThemeButton(themeBtn);
    showTree();
  }

  async function main() {
    if (document.documentElement.dataset.jfv === 'on') return;
    if (!document.body) return;
    const raw = extractRaw();
    if (raw == null) return;
    try {
      await mount(raw);
    } catch (error) {
      delete document.documentElement.dataset.jfv;
      const pre = document.createElement('pre');
      pre.textContent = raw;
      document.body.replaceChildren(pre);
    }
  }

  function signalSite(disabled, reload) {
    try {
      chrome.runtime.sendMessage({ type: 'jfv-badge', disabled: Boolean(disabled), reload: Boolean(reload) });
    } catch (error) {
      return;
    }
  }

  async function disabledHere() {
    const hosts = await JF.readDisabledHosts();
    return JF.isHostDisabled(hosts, location.hostname);
  }

  async function applySite() {
    const disabled = await disabledHere();
    const formatted = document.documentElement.dataset.jfv === 'on';
    signalSite(disabled, disabled && formatted);
    if (!disabled) await main();
    return { host: location.hostname, disabled };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.type !== 'jfv-site') return;
    if (message.action === 'status') {
      disabledHere().then((disabled) => {
        sendResponse({ host: location.hostname, disabled });
      });
      return true;
    }
    if (message.action === 'apply') {
      applySite().then(sendResponse);
      return true;
    }
  });

  async function boot() {
    const disabled = await disabledHere();
    signalSite(disabled, false);
    if (disabled) return;
    await main();
  }

  boot();
})();
