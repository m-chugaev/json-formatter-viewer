(function () {
  const JF = globalThis.JF || (globalThis.JF = {});
  const URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;
  const CHUNK = 80;
  const TREE_VALUE = new WeakMap();
  const BUILDERS = new WeakMap();

  function safeHttpUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
      return url.href;
    } catch (error) {
      return null;
    }
  }

  function appendLinkified(parent, text) {
    const pattern = new RegExp(URL_PATTERN.source, 'gi');
    let last = 0;
    let match = pattern.exec(text);
    while (match) {
      if (match.index > last) {
        parent.append(document.createTextNode(text.slice(last, match.index)));
      }
      let raw = match[0];
      let trail = '';
      while (raw.length && /[),.;:!?\]}>]/.test(raw.at(-1))) {
        trail = raw.at(-1) + trail;
        raw = raw.slice(0, -1);
      }
      const href = safeHttpUrl(raw);
      if (href) {
        const link = document.createElement('a');
        link.href = href;
        link.textContent = raw;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        const hint = document.createElement('span');
        hint.className = 'jfv-sr';
        hint.textContent = ` (${JF.t('newTab')})`;
        link.append(hint);
        parent.append(link);
      } else {
        parent.append(document.createTextNode(raw));
      }
      if (trail) parent.append(document.createTextNode(trail));
      last = match.index + match[0].length;
      match = pattern.exec(text);
    }
    if (last < text.length) parent.append(document.createTextNode(text.slice(last)));
  }

  function countLabel(total) {
    if (total === 1) return JF.t('oneItem');
    return JF.t('manyItems', [String(total)]);
  }

  function appendKey(parent, key, indexKey) {
    const wrap = document.createElement('span');
    wrap.className = 'jfv-keyline';
    const keyEl = document.createElement('span');
    keyEl.className = indexKey ? 'jfv-index' : 'jfv-key';
    keyEl.textContent = key;
    const colon = document.createElement('span');
    colon.className = 'jfv-punct';
    colon.setAttribute('aria-hidden', 'true');
    colon.textContent = ':';
    wrap.append(keyEl, colon);
    parent.append(wrap);
  }

  function renderLeaf(key, value, indexKey) {
    const row = document.createElement('div');
    row.className = 'jfv-leaf';
    if (key !== null && key !== undefined) appendKey(row, key, indexKey);
    const valueEl = document.createElement('span');
    if (value === null) {
      valueEl.className = 'jfv-null';
      valueEl.textContent = 'null';
    } else if (typeof value === 'string') {
      valueEl.className = 'jfv-string';
      valueEl.append(document.createTextNode('"'));
      appendLinkified(valueEl, value);
      valueEl.append(document.createTextNode('"'));
    } else if (typeof value === 'number') {
      valueEl.className = 'jfv-number';
      valueEl.textContent = Number.isFinite(value) ? JSON.stringify(value) : String(value);
    } else if (typeof value === 'boolean') {
      valueEl.className = 'jfv-bool';
      valueEl.textContent = value ? 'true' : 'false';
    } else {
      valueEl.className = 'jfv-null';
      valueEl.textContent = String(value);
    }
    row.append(valueEl);
    return row;
  }

  function appendEntries(parent, entries, depth, indexKeys) {
    const slice = entries.slice(0, CHUNK);
    const fragment = document.createDocumentFragment();
    for (const [key, value] of slice) {
      fragment.append(renderValue(key, value, depth, indexKeys));
    }
    parent.append(fragment);
    if (entries.length <= CHUNK) return;
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'jfv-more';
    let shown = CHUNK;
    const paint = () => {
      more.textContent = JF.t('showMore', [String(entries.length - shown)]);
    };
    paint();
    more.addEventListener('click', () => {
      const next = entries.slice(shown, shown + CHUNK);
      const nextFragment = document.createDocumentFragment();
      for (const [key, value] of next) {
        nextFragment.append(renderValue(key, value, depth, indexKeys));
      }
      parent.insertBefore(nextFragment, more);
      shown += next.length;
      if (shown >= entries.length) more.remove();
      else paint();
    });
    parent.append(more);
  }

  function renderValue(key, value, depth, indexKey) {
    if (value === null || typeof value !== 'object') return renderLeaf(key, value, indexKey);
    const entries = Array.isArray(value)
      ? value.map((item, index) => [String(index), item])
      : Object.entries(value);
    const details = document.createElement('details');
    details.className = 'jfv-node';
    if (depth < 3) details.open = true;
    const summary = document.createElement('summary');
    if (key !== null && key !== undefined) {
      appendKey(summary, key, indexKey);
    } else {
      const keyEl = document.createElement('span');
      keyEl.className = 'jfv-key';
      keyEl.textContent = Array.isArray(value) ? JF.t('rootArray') : JF.t('rootObject');
      summary.append(keyEl);
    }
    const meta = document.createElement('span');
    meta.className = 'jfv-meta';
    meta.textContent = Array.isArray(value) ? `[${entries.length}]` : `{${entries.length}}`;
    const sr = document.createElement('span');
    sr.className = 'jfv-sr';
    sr.textContent = ` ${countLabel(entries.length)}`;
    meta.append(sr);
    summary.append(meta);
    const kids = document.createElement('div');
    kids.className = 'jfv-kids';
    let built = false;
    const build = () => {
      if (built) return;
      built = true;
      appendEntries(kids, entries, depth + 1, Array.isArray(value));
    };
    BUILDERS.set(details, build);
    details.addEventListener('toggle', () => {
      if (details.open) build();
    });
    if (details.open) build();
    details.append(summary, kids);
    return details;
  }

  JF.renderTree = function (container, value) {
    const tree = document.createElement('div');
    tree.className = 'jfv-tree';
    TREE_VALUE.set(tree, value);
    tree.append(renderValue(null, value, 0, false));
    container.replaceChildren(tree);
  };

  function matchSpans(text, needle, matchCase) {
    if (!needle) return 0;
    const hay = matchCase ? text : String(text).toLowerCase();
    const want = matchCase ? needle : needle.toLowerCase();
    if (!want) return 0;
    let count = 0;
    let from = 0;
    while (from <= hay.length - want.length) {
      const at = hay.indexOf(want, from);
      if (at < 0) break;
      count += 1;
      from = at + want.length;
    }
    return count;
  }

  function primitiveText(value) {
    if (value === null) return 'null';
    if (typeof value === 'string') return value;
    if (typeof value === 'number') return JSON.stringify(value);
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    return String(value);
  }

  function keyElement(node) {
    return node.querySelector(
      ':scope > summary > .jfv-keyline > .jfv-key, :scope > summary > .jfv-keyline > .jfv-index, :scope > .jfv-keyline > .jfv-key, :scope > .jfv-keyline > .jfv-index',
    );
  }

  function openDetails(details) {
    if (!details || details.tagName !== 'DETAILS') return;
    details.open = true;
    const build = BUILDERS.get(details);
    if (build) build();
  }

  function findChild(details, key) {
    const kids = details.querySelector(':scope > .jfv-kids');
    if (!kids) return null;
    const match = (el) => {
      const keyEl = keyElement(el);
      return Boolean(keyEl && keyEl.textContent === key);
    };
    let child = [...kids.children].find(match);
    let guard = 0;
    while (!child && guard < 400) {
      const more = kids.querySelector(':scope > .jfv-more');
      if (!more) break;
      more.click();
      child = [...kids.children].find(match);
      guard += 1;
    }
    return child || null;
  }

  function openPath(root, path) {
    let details = root;
    openDetails(details);
    for (const key of path) {
      const child = findChild(details, key);
      if (!child) return;
      if (child.tagName !== 'DETAILS') return;
      openDetails(child);
      details = child;
    }
  }

  JF.revealSearch = function (container, query, matchCase, limit) {
    const tree = container.querySelector('.jfv-tree');
    const value = tree && TREE_VALUE.get(tree);
    const root = tree && tree.querySelector(':scope > .jfv-node');
    if (!tree || value === undefined || !root || !query) return false;
    const paths = [];
    const seenPaths = new Set();
    let seen = 0;
    let more = false;
    const consider = (text, path) => {
      const count = matchSpans(text, query, matchCase);
      if (!count) return;
      if (seen >= limit) {
        more = true;
        return;
      }
      const id = JSON.stringify(path);
      if (!seenPaths.has(id)) {
        seenPaths.add(id);
        paths.push(path);
      }
      seen += count;
      if (seen > limit) more = true;
    };
    const scan = (nodeValue, path, key) => {
      if (more && seen >= limit) return;
      if (key !== undefined) consider(key, path);
      if (more && seen >= limit) return;
      if (nodeValue !== null && typeof nodeValue === 'object') {
        const entries = Array.isArray(nodeValue)
          ? nodeValue.map((item, index) => [String(index), item])
          : Object.entries(nodeValue);
        for (const [childKey, childValue] of entries) {
          scan(childValue, path.concat(childKey), childKey);
          if (more && seen >= limit) return;
        }
        return;
      }
      consider(primitiveText(nodeValue), path);
    };
    scan(value, [], undefined);
    for (const path of paths) openPath(root, path);
    return more;
  };

  JF.renderColored = function (container, value, pretty, label) {
    const pre = document.createElement('pre');
    pre.className = 'jfv-raw jfv-code';
    pre.tabIndex = 0;
    pre.setAttribute('role', 'region');
    pre.setAttribute('aria-label', label);
    const code = document.createElement('code');
    for (const part of JF.jsonParts(value, pretty)) {
      const span = document.createElement('span');
      if (part.cls) span.className = part.cls;
      span.textContent = part.text;
      code.append(span);
    }
    pre.append(code);
    container.replaceChildren(pre);
  };

  JF.renderPlain = function (container, text, label) {
    const pre = document.createElement('pre');
    pre.className = 'jfv-raw';
    pre.tabIndex = 0;
    pre.setAttribute('role', 'region');
    pre.setAttribute('aria-label', label);
    const code = document.createElement('code');
    code.textContent = text;
    pre.append(code);
    container.replaceChildren(pre);
  };

  JF.renderError = function (container, parsed) {
    const wrap = document.createElement('div');
    wrap.className = 'jfv-error';
    const title = document.createElement('p');
    title.className = 'jfv-error-title';
    title.id = 'jfv-error-title';
    title.textContent = JF.t('invalid', [String(parsed.error.line), String(parsed.error.column)]);
    const detail = document.createElement('p');
    detail.className = 'jfv-error-detail';
    detail.textContent = parsed.error.message;
    const pre = document.createElement('pre');
    pre.className = 'jfv-raw jfv-excerpt';
    pre.tabIndex = 0;
    pre.setAttribute('role', 'region');
    pre.setAttribute('aria-labelledby', 'jfv-error-title');
    const code = document.createElement('code');
    for (const row of JF.excerpt(parsed.text, parsed.error.line, parsed.error.column)) {
      const line = document.createElement('span');
      line.className = row.bad ? 'jfv-badline' : 'jfv-line';
      const number = document.createElement('span');
      number.className = 'jfv-lineno';
      number.textContent = String(row.n);
      const body = document.createElement('span');
      body.textContent = JF.clipLine(row.text, row.bad ? row.column : 1);
      line.append(number, body);
      code.append(line);
    }
    pre.append(code);
    wrap.append(title, detail, pre);
    container.replaceChildren(wrap);
  };

  JF.expandAll = async function (container) {
    let guard = 0;
    while (guard < 40) {
      const closed = [...container.querySelectorAll('details:not([open])')];
      if (closed.length === 0) return;
      const step = 25;
      for (let index = 0; index < closed.length; index += step) {
        for (const node of closed.slice(index, index + step)) node.open = true;
        await new Promise((resolve) => {
          requestAnimationFrame(() => resolve());
        });
      }
      guard += 1;
    }
  };

  JF.collapseAll = function (container) {
    for (const node of container.querySelectorAll('details[open]')) node.open = false;
  };
})();
