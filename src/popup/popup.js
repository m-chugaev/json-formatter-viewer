(function () {
  const MODES = ['beautify', 'minify', 'validate', 'tree'];
  const MAX_FILE = 8 * 1024 * 1024;
  const form = document.getElementById('tool');
  const input = document.getElementById('json-input');
  const output = document.getElementById('output');
  const status = document.getElementById('status');
  const alert = document.getElementById('alert');
  const HANDOFF = 'tabHandoff';
  const copyButton = document.getElementById('copy');
  const clearButton = document.getElementById('clear');
  const expandButton = document.getElementById('expand');
  const collapseButton = document.getElementById('collapse');
  const openTab = document.getElementById('open-tab');
  const openFile = document.getElementById('open-file');
  const fileInput = document.getElementById('file-input');
  const dropZone = document.querySelector('.jfv-drop');
  const modes = document.getElementById('modes');
  let mode = 'beautify';
  let copyValue = '';
  let copyTimer = 0;
  let dragDepth = 0;

  function fillText() {
    document.title = JF.t('appTitle');
    document.getElementById('title').textContent = JF.t('appTitle');
    document.getElementById('lede').textContent = JF.t('lede');
    document.getElementById('input-label').textContent = JF.t('inputLabel');
    document.getElementById('output-heading').textContent = JF.t('outputHeading');
    document.querySelector('.jfv-skip').textContent = JF.t('skipToInput');
    modes.setAttribute('aria-label', JF.t('modeLabel'));
    document.getElementById('beautify').textContent = JF.t('beautify');
    document.getElementById('minify').textContent = JF.t('minify');
    document.getElementById('validate').textContent = JF.t('validate');
    document.getElementById('tree').textContent = JF.t('tree');
    openFile.setAttribute('aria-label', JF.t('openFile'));
    openFile.title = JF.t('openFile');
    expandButton.setAttribute('aria-label', JF.t('expandAll'));
    expandButton.title = JF.t('expandAll');
    collapseButton.setAttribute('aria-label', JF.t('collapseAll'));
    collapseButton.title = JF.t('collapseAll');
    clearButton.setAttribute('aria-label', JF.t('clear'));
    clearButton.title = JF.t('clear');
    openTab.textContent = JF.t('openTab');
    input.placeholder = JF.t('placeholder');
    paintCopy(false);
    input.setAttribute('aria-describedby', 'status');
  }

  function report(message, isError) {
    status.textContent = isError ? '' : message;
    alert.textContent = isError ? message : '';
    input.setAttribute('aria-invalid', isError ? 'true' : 'false');
    input.setAttribute('aria-describedby', isError ? 'alert' : 'status');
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
  }

  function paintMode() {
    for (const name of MODES) {
      const button = document.getElementById(name);
      const on = name === mode;
      button.setAttribute('aria-selected', on ? 'true' : 'false');
      button.tabIndex = on ? 0 : -1;
    }
    output.setAttribute('aria-labelledby', mode);
    const tree = mode === 'tree';
    expandButton.hidden = !tree;
    collapseButton.hidden = !tree;
  }

  function paintCopy(copied) {
    copyButton.querySelector('.jfv-ico-copy').hidden = copied;
    copyButton.querySelector('.jfv-ico-check').hidden = !copied;
    const label = copied ? JF.t('copied') : JF.t('copy');
    copyButton.setAttribute('aria-label', label);
    copyButton.title = label;
  }

  function applyMode(options) {
    const focus = Boolean(options && options.focus);
    const parsed = read();
    if (parsed.empty) {
      showEmpty();
      report(options && options.reportEmpty ? JF.t('empty') : '', Boolean(options && options.reportEmpty));
      return;
    }
    if (!parsed.ok) {
      JF.renderError(output, parsed);
      report(JF.t('invalid', [String(parsed.error.line), String(parsed.error.column)]), true);
      copyValue = parsed.text;
      if (focus) output.focus();
      return;
    }
    if (mode === 'minify') {
      copyValue = JF.minify(parsed.value);
      JF.renderColored(output, parsed.value, false, JF.t('outputHeading'));
      report(JF.t('minified'), false);
      return;
    }
    if (mode === 'validate') {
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
      return;
    }
    if (mode === 'tree') {
      copyValue = JF.beautify(parsed.value);
      JF.renderTree(output, parsed.value);
      report(JF.t('treeReady'), false);
      return;
    }
    copyValue = JF.beautify(parsed.value);
    JF.renderColored(output, parsed.value, true, JF.t('outputHeading'));
    report(JF.t('beautified'), false);
  }

  async function chooseMode(next, options) {
    const changed = mode !== next;
    mode = next;
    paintMode();
    applyMode(options);
    if (!changed) return;
    try {
      if (globalThis.chrome?.storage?.local) await chrome.storage.local.set({ mode });
    } catch (error) {
      return;
    }
  }

  async function storageArea(name) {
    try {
      const area = globalThis.chrome?.storage?.[name];
      if (!area) return null;
      await area.get(HANDOFF);
      return area;
    } catch (error) {
      return null;
    }
  }

  async function writeHandoff(payload) {
    const session = await storageArea('session');
    if (session) {
      await session.set({ [HANDOFF]: payload });
      return;
    }
    const local = await storageArea('local');
    if (local) await local.set({ [HANDOFF]: payload });
  }

  async function takeHandoff() {
    for (const name of ['session', 'local']) {
      const area = await storageArea(name);
      if (!area) continue;
      const data = await area.get(HANDOFF);
      if (!data || data[HANDOFF] == null) continue;
      await area.remove(HANDOFF);
      return data[HANDOFF];
    }
    return null;
  }

  async function loadMode() {
    try {
      if (globalThis.chrome?.storage?.local) {
        const data = await chrome.storage.local.get('mode');
        if (MODES.includes(data.mode)) return data.mode;
      }
    } catch (error) {
      return 'beautify';
    }
    return 'beautify';
  }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener('load', () => resolve(String(reader.result ?? '')));
      reader.addEventListener('error', () => reject(reader.error || new Error('read')));
      reader.readAsText(file);
    });
  }

  async function loadFile(file) {
    if (!file || !JF.isTextFile(file.name, file.type)) {
      report(JF.t('dropError'), true);
      return;
    }
    if (file.size > MAX_FILE) {
      report(JF.t('fileError'), true);
      return;
    }
    let text = '';
    try {
      text = await readFile(file);
    } catch (error) {
      report(JF.t('fileError'), true);
      return;
    }
    if (JF.hasNul(text)) {
      report(JF.t('dropError'), true);
      return;
    }
    input.value = text;
    applyMode();
    input.focus();
  }

  async function init() {
    JF.applyLang();
    fillText();
    const pageView = document.documentElement.dataset.view === 'page';
    mode = await loadMode();
    if (pageView) {
      const handoff = await takeHandoff();
      if (handoff && typeof handoff.text === 'string') {
        input.value = handoff.text;
        if (MODES.includes(handoff.mode)) mode = handoff.mode;
      }
    }
    paintMode();
    if (input.value.trim()) applyMode();
    else showEmpty();
    for (const button of document.querySelectorAll('[data-theme-toggle]')) {
      await JF.bindThemeButton(button);
    }
    if (globalThis.chrome?.storage?.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes.mode) return;
        const next = changes.mode.newValue;
        if (!MODES.includes(next) || next === mode) return;
        mode = next;
        paintMode();
        applyMode();
      });
    }
  }

  init();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
  });

  for (const name of MODES) {
    document.getElementById(name).addEventListener('click', () => {
      chooseMode(name, { focus: true, reportEmpty: true });
    });
  }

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
    paintCopy(true);
    report(JF.t('copied'), false);
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      paintCopy(false);
    }, 1600);
  });

  clearButton.addEventListener('click', () => {
    input.value = '';
    showEmpty();
    report(JF.t('cleared'), false);
    input.focus();
  });

  openFile.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (file) loadFile(file);
  });

  input.addEventListener('paste', () => {
    requestAnimationFrame(() => {
      applyMode();
    });
  });

  dropZone.addEventListener('dragenter', (event) => {
    event.preventDefault();
    if (event.relatedTarget && dropZone.contains(event.relatedTarget)) return;
    dragDepth += 1;
    dropZone.classList.add('is-dragover');
  });

  dropZone.addEventListener('dragover', (event) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    dropZone.classList.add('is-dragover');
  });

  dropZone.addEventListener('dragleave', (event) => {
    if (event.relatedTarget && dropZone.contains(event.relatedTarget)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropZone.classList.remove('is-dragover');
  });

  dropZone.addEventListener('drop', (event) => {
    event.preventDefault();
    dragDepth = 0;
    dropZone.classList.remove('is-dragover');
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (!file) {
      report(JF.t('dropError'), true);
      return;
    }
    loadFile(file);
  });

  document.addEventListener('dragover', (event) => {
    event.preventDefault();
  });

  document.addEventListener('drop', (event) => {
    event.preventDefault();
  });

  expandButton.addEventListener('click', async () => {
    if (mode !== 'tree') return;
    await JF.expandAll(output);
    report(JF.t('expandAll'), false);
  });

  collapseButton.addEventListener('click', () => {
    if (mode !== 'tree') return;
    JF.collapseAll(output);
    report(JF.t('collapseAll'), false);
  });

  openTab.addEventListener('click', async () => {
    await writeHandoff({ text: input.value, mode });
    await chrome.tabs.create({ url: chrome.runtime.getURL('popup/popup.html?view=page') });
  });
})();
