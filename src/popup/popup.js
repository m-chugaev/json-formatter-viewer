(function () {
  const form = document.getElementById('tool');
  const input = document.getElementById('json-input');
  const output = document.getElementById('output');
  const status = document.getElementById('status');
  const alert = document.getElementById('alert');
  const copyButton = document.getElementById('copy');
  const openTab = document.getElementById('open-tab');
  let copyValue = '';

  function fillText() {
    document.title = JF.t('appTitle');
    document.getElementById('title').textContent = JF.t('appTitle');
    document.getElementById('lede').textContent = JF.t('lede');
    document.getElementById('input-label').textContent = JF.t('inputLabel');
    document.getElementById('input-hint').textContent = JF.t('inputHint');
    document.getElementById('output-heading').textContent = JF.t('outputHeading');
    document.querySelector('.jfv-skip').textContent = JF.t('skipToInput');
    document.getElementById('beautify').textContent = JF.t('beautify');
    document.getElementById('minify').textContent = JF.t('minify');
    document.getElementById('validate').textContent = JF.t('validate');
    document.getElementById('tree').textContent = JF.t('tree');
    copyButton.textContent = JF.t('copy');
    document.getElementById('clear').textContent = JF.t('clear');
    openTab.textContent = JF.t('openTab');
    input.placeholder = JF.t('placeholder');
    input.setAttribute('aria-describedby', 'input-hint status');
  }

  function report(message, isError) {
    status.textContent = isError ? '' : message;
    alert.textContent = isError ? message : '';
    input.setAttribute('aria-invalid', isError ? 'true' : 'false');
    input.setAttribute('aria-describedby', isError ? 'input-hint alert' : 'input-hint status');
  }

  function read() {
    return JF.parseJson(input.value);
  }

  function showEmpty() {
    copyValue = '';
    output.replaceChildren();
    const note = document.createElement('p');
    note.className = 'jfv-empty';
    note.textContent = JF.t('empty');
    output.append(note);
    report('', false);
  }

  function requireValue() {
    const parsed = read();
    if (parsed.empty) {
      showEmpty();
      report(JF.t('empty'), true);
      output.focus();
      return null;
    }
    if (!parsed.ok) {
      JF.renderError(output, parsed);
      report(JF.t('invalid', [String(parsed.error.line), String(parsed.error.column)]), true);
      output.focus();
      copyValue = parsed.text;
      return null;
    }
    return parsed;
  }

  function beautify() {
    const parsed = requireValue();
    if (!parsed) return;
    const pretty = JF.beautify(parsed.value);
    copyValue = pretty;
    JF.renderPlain(output, pretty, JF.t('outputHeading'));
    report(JF.t('beautified'), false);
  }

  async function init() {
    JF.applyLang();
    fillText();
    if (document.documentElement.dataset.view === 'page') openTab.hidden = true;
    showEmpty();
    await JF.bindThemeButton(document.getElementById('theme'));
  }

  init();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    beautify();
  });

  document.getElementById('minify').addEventListener('click', () => {
    const parsed = requireValue();
    if (!parsed) return;
    const compact = JF.minify(parsed.value);
    copyValue = compact;
    JF.renderPlain(output, compact, JF.t('outputHeading'));
    report(JF.t('minified'), false);
  });

  document.getElementById('validate').addEventListener('click', () => {
    const parsed = read();
    if (parsed.empty) {
      showEmpty();
      report(JF.t('empty'), true);
      output.focus();
      return;
    }
    if (!parsed.ok) {
      JF.renderError(output, parsed);
      report(JF.t('invalid', [String(parsed.error.line), String(parsed.error.column)]), true);
      output.focus();
      copyValue = parsed.text;
      return;
    }
    copyValue = JF.beautify(parsed.value);
    output.replaceChildren();
    const card = document.createElement('div');
    card.className = 'jfv-valid';
    const title = document.createElement('p');
    title.className = 'jfv-valid-title';
    title.textContent = JF.t('valid');
    const detail = document.createElement('p');
    detail.textContent = JF.t('charCount', [String(parsed.text.length)]);
    card.append(title, detail);
    output.append(card);
    report(JF.t('valid'), false);
  });

  document.getElementById('tree').addEventListener('click', () => {
    const parsed = requireValue();
    if (!parsed) return;
    copyValue = JF.beautify(parsed.value);
    JF.renderTree(output, parsed.value);
    report(JF.t('treeReady'), false);
  });

  copyButton.addEventListener('click', async () => {
    const parsed = read();
    const text = copyValue || (parsed.ok ? JF.beautify(parsed.value) : input.value);
    if (!text.trim()) {
      report(JF.t('empty'), true);
      return;
    }
    const ok = await JF.copyText(text);
    if (!ok) {
      report(JF.t('copyFailed'), true);
      return;
    }
    copyButton.textContent = JF.t('copied');
    report(JF.t('copied'), false);
    setTimeout(() => {
      copyButton.textContent = JF.t('copy');
    }, 1600);
  });

  document.getElementById('clear').addEventListener('click', () => {
    input.value = '';
    showEmpty();
    report(JF.t('cleared'), false);
    input.focus();
  });

  openTab.addEventListener('click', async () => {
    await chrome.tabs.create({ url: chrome.runtime.getURL('popup/popup.html?view=page') });
  });
})();
