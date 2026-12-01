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
  const findButton = document.getElementById('find-open');
  const findWidget = document.getElementById('find');
  const findInput = document.getElementById('find-input');
  const findCount = document.getElementById('find-count');
  const findCase = document.getElementById('find-case');
  const MATCH_CAP = 2000;
  const fileInput = document.getElementById('file-input');
  const dropZone = document.querySelector('.jfv-drop');
  const modes = document.getElementById('modes');
  let mode = 'beautify';
  let copyValue = '';
  let copyTimer = 0;
  let dragDepth = 0;
  let findTimer = 0;
  let findMarks = [];
  let findIndex = 0;
  let findCapped = false;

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
    findButton.setAttribute('aria-label', JF.t('find'));
    findButton.title = JF.t('find');
    findInput.setAttribute('aria-label', JF.t('find'));
    document.getElementById('find-prev').setAttribute('aria-label', JF.t('findPrev'));
    document.getElementById('find-prev').title = JF.t('findPrev');
    document.getElementById('find-next').setAttribute('aria-label', JF.t('findNext'));
    document.getElementById('find-next').title = JF.t('findNext');
    document.getElementById('find-close').setAttribute('aria-label', JF.t('findClose'));
    document.getElementById('find-close').title = JF.t('findClose');
    findCase.setAttribute('aria-label', JF.t('matchCase'));
    findCase.title = JF.t('matchCase');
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

  function clearMarks() {
    for (const mark of output.querySelectorAll('mark.jfv-hit')) {
      const parent = mark.parentNode;
      while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
      mark.remove();
      parent.normalize();
    }
    findMarks = [];
    findIndex = 0;
  }

  function paintFindCount(capped) {
    const total = findMarks.length;
    if (!findInput.value) {
      findCount.textContent = '';
      return;
    }
    if (!total) {
      findCount.textContent = JF.t('findNone');
      return;
    }
    const current = String(findIndex + 1);
    const shown = String(total);
    findCount.textContent = capped
      ? JF.t('findCountMore', [current, shown])
      : JF.t('findCount', [current, shown]);
  }

  function focusMatch(scroll) {
    for (const mark of findMarks) mark.classList.remove('jfv-hit-current');
    const mark = findMarks[findIndex];
    if (!mark) return;
    mark.classList.add('jfv-hit-current');
    let node = mark.parentElement;
    while (node && node !== output) {
      if (node.tagName === 'DETAILS') node.open = true;
      node = node.parentElement;
    }
    if (scroll) mark.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function runSearch() {
    clearMarks();
    const query = findInput.value;
    if (findWidget.hidden || !query) {
      paintFindCount(false);
      return;
    }
    const matchCase = findCase.getAttribute('aria-pressed') === 'true';
    let more = false;
    if (mode === 'tree' && typeof JF.revealSearch === 'function') {
      more = Boolean(JF.revealSearch(output, query, matchCase, MATCH_CAP));
    }
    const needle = matchCase ? query : query.toLowerCase();
    const walker = document.createTreeWalker(output, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue) return NodeFilter.FILTER_REJECT;
        if (node.parentElement && node.parentElement.closest('.jfv-sr')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const textNodes = [];
    let current = walker.nextNode();
    while (current) {
      textNodes.push(current);
      current = walker.nextNode();
    }
    for (const textNode of textNodes) {
      if (findMarks.length >= MATCH_CAP) {
        more = true;
        break;
      }
      const text = textNode.nodeValue;
      const hay = matchCase ? text : text.toLowerCase();
      const ranges = [];
      let from = 0;
      while (from <= hay.length - needle.length && findMarks.length + ranges.length < MATCH_CAP) {
        const at = hay.indexOf(needle, from);
        if (at < 0) break;
        ranges.push(at);
        from = at + needle.length;
      }
      if (hay.indexOf(needle, from) >= 0) more = true;
      if (!ranges.length) continue;
      const fragment = document.createDocumentFragment();
      let cursor = 0;
      for (const at of ranges) {
        if (at > cursor) fragment.append(document.createTextNode(text.slice(cursor, at)));
        const mark = document.createElement('mark');
        mark.className = 'jfv-hit';
        mark.textContent = text.slice(at, at + query.length);
        fragment.append(mark);
        findMarks.push(mark);
        cursor = at + query.length;
      }
      if (cursor < text.length) fragment.append(document.createTextNode(text.slice(cursor)));
      textNode.parentNode.replaceChild(fragment, textNode);
    }
    findIndex = 0;
    findCapped = more;
    focusMatch(true);
    paintFindCount(findCapped);
  }

  function moveMatch(delta) {
    if (!findMarks.length) return;
    findIndex = (findIndex + delta + findMarks.length) % findMarks.length;
    focusMatch(true);
    paintFindCount(findCapped);
  }

  function openFind() {
    findWidget.hidden = false;
    findButton.setAttribute('aria-pressed', 'true');
    findInput.focus();
    findInput.select();
    runSearch();
  }

  function closeFind() {
    findWidget.hidden = true;
    findButton.setAttribute('aria-pressed', 'false');
    findCapped = false;
    clearMarks();
    findCount.textContent = '';
  }

  function applyMode(options) {
    const focus = Boolean(options && options.focus);
    const parsed = read();
    if (parsed.empty) {
      showEmpty();
      report(options && options.reportEmpty ? JF.t('empty') : '', Boolean(options && options.reportEmpty));
    } else if (!parsed.ok) {
      JF.renderError(output, parsed);
      report(JF.t('invalid', [String(parsed.error.line), String(parsed.error.column)]), true);
      copyValue = parsed.text;
      if (focus) output.focus();
    } else if (mode === 'minify') {
      copyValue = JF.minify(parsed.value);
      JF.renderColored(output, parsed.value, false, JF.t('outputHeading'));
      report(JF.t('minified'), false);
    } else if (mode === 'validate') {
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
    } else if (mode === 'tree') {
      copyValue = JF.beautify(parsed.value);
      JF.renderTree(output, parsed.value);
      report(JF.t('treeReady'), false);
    } else {
      copyValue = JF.beautify(parsed.value);
      JF.renderColored(output, parsed.value, true, JF.t('outputHeading'));
      report(JF.t('beautified'), false);
    }
    runSearch();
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
    await initSites();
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

  async function initSites() {
    const switchWrap = document.getElementById('site-switch');
    const checkbox = document.getElementById('site-enabled');
    const label = document.getElementById('site-enabled-label');
    const unavailable = document.getElementById('site-unavailable');
    const listSection = document.getElementById('disabled-sites');
    const heading = document.getElementById('disabled-heading');
    const list = document.getElementById('disabled-list');
    if (!switchWrap || !checkbox || !label || !unavailable || !listSection || !heading || !list) return;
    unavailable.textContent = JF.t('siteUnavailable');
    heading.textContent = JF.t('disabledSites');
    let currentHost = '';
    let tabId = null;
    let lookedUp = false;

    function messageTab(action) {
      return new Promise((resolve) => {
        if (tabId == null || !globalThis.chrome?.tabs) {
          resolve(null);
          return;
        }
        chrome.tabs.sendMessage(tabId, { type: 'jfv-site', action }, (response) => {
          if (chrome.runtime.lastError || !response) resolve(null);
          else resolve(response);
        });
      });
    }

    async function lookupHost() {
      if (!globalThis.chrome?.tabs) return;
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (!tab || tab.id == null) return;
      tabId = tab.id;
      const response = await messageTab('status');
      currentHost = response && response.host ? JF.normalizeHost(response.host) : '';
    }

    async function paint() {
      if (!lookedUp) {
        lookedUp = true;
        await lookupHost();
      }
      const hosts = await JF.readDisabledHosts();
      if (currentHost) {
        switchWrap.hidden = false;
        unavailable.hidden = true;
        checkbox.checked = !JF.isHostDisabled(hosts, currentHost);
        label.textContent = JF.t('siteEnabled', [currentHost]);
      } else {
        switchWrap.hidden = true;
        unavailable.hidden = false;
      }
      list.replaceChildren();
      listSection.hidden = hosts.length === 0;
      for (const host of hosts) {
        const item = document.createElement('li');
        const name = document.createElement('span');
        name.textContent = host;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = JF.t('removeSite');
        button.setAttribute('aria-label', JF.t('removeSiteNamed', [host]));
        button.addEventListener('click', () => {
          void setHost(host, false);
        });
        item.append(name, button);
        list.append(item);
      }
    }

    async function setHost(host, disabled) {
      const hosts = await JF.readDisabledHosts();
      await JF.writeDisabledHosts(JF.withHostDisabled(hosts, host, disabled));
      if (host === currentHost) await messageTab('apply');
      await paint();
    }

    checkbox.addEventListener('change', () => {
      if (!currentHost) return;
      void setHost(currentHost, !checkbox.checked);
    });
    await paint();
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

  findButton.addEventListener('click', () => {
    if (findWidget.hidden) openFind();
    else closeFind();
  });

  findInput.addEventListener('input', () => {
    clearTimeout(findTimer);
    findTimer = setTimeout(runSearch, 100);
  });

  findInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      moveMatch(event.shiftKey ? -1 : 1);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeFind();
    }
  });

  document.getElementById('find-next').addEventListener('click', () => {
    moveMatch(1);
  });

  document.getElementById('find-prev').addEventListener('click', () => {
    moveMatch(-1);
  });

  findCase.addEventListener('click', () => {
    const on = findCase.getAttribute('aria-pressed') === 'true';
    findCase.setAttribute('aria-pressed', on ? 'false' : 'true');
    runSearch();
  });

  document.getElementById('find-close').addEventListener('click', () => {
    closeFind();
  });

  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      openFind();
      return;
    }
    if (findWidget.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeFind();
    }
  });

  openTab.addEventListener('click', async () => {
    await writeHandoff({ text: input.value, mode });
    await chrome.tabs.create({ url: chrome.runtime.getURL('popup/popup.html?view=page') });
  });
})();
