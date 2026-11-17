(function () {
  const JF = globalThis.JF || (globalThis.JF = {});

  function stripBom(text) {
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  }

  function locate(text, error) {
    const message = error && error.message ? error.message : 'Invalid JSON';
    const match = /position\s+(\d+)/i.exec(message);
    let index = 0;
    if (match) index = Number(match[1]);
    else if (/unexpected end/i.test(message)) index = text.length;
    if (!Number.isFinite(index) || index < 0) index = 0;
    if (index > text.length) index = text.length;
    const head = text.slice(0, index);
    const lines = head.split('\n');
    return {
      message,
      line: lines.length,
      column: lines[lines.length - 1].length + 1,
      index,
    };
  }

  JF.parseJson = function (input) {
    const text = stripBom(String(input ?? ''));
    if (text.trim() === '') {
      return { ok: false, empty: true, text, error: null, value: undefined };
    }
    try {
      return { ok: true, empty: false, text, error: null, value: JSON.parse(text) };
    } catch (error) {
      return { ok: false, empty: false, text, error: locate(text, error), value: undefined };
    }
  };

  JF.beautify = function (value) {
    return JSON.stringify(value, null, 2);
  };

  JF.minify = function (value) {
    return JSON.stringify(value);
  };

  JF.excerpt = function (text, line, column) {
    const lines = text.split('\n');
    const start = Math.max(1, line - 2);
    const end = Math.min(lines.length, line + 2);
    const rows = [];
    for (let number = start; number <= end; number += 1) {
      rows.push({
        n: number,
        text: lines[number - 1] ?? '',
        bad: number === line,
        column,
      });
    }
    return rows;
  };

  JF.clipLine = function (text, column) {
    if (text.length <= 180) return text;
    const col = Math.max(1, column || 1) - 1;
    const start = Math.max(0, col - 70);
    const end = Math.min(text.length, col + 90);
    const prefix = start > 0 ? '…' : '';
    const suffix = end < text.length ? '…' : '';
    return prefix + text.slice(start, end) + suffix;
  };

  const TEXT_EXT = new Set([
    'json', 'txt', 'jsonl', 'ndjson', 'log', 'csv', 'tsv', 'md', 'xml', 'yml', 'yaml',
    'html', 'css', 'js', 'mjs', 'cjs', 'ts', 'svg',
  ]);

  JF.isTextFile = function (name, type) {
    const mime = String(type || '').toLowerCase().split(';')[0].trim();
    const base = String(name || '').toLowerCase();
    const dot = base.lastIndexOf('.');
    const ext = dot > 0 ? base.slice(dot + 1) : '';
    if (mime.startsWith('text/')) return true;
    if (
      mime === 'application/json' ||
      mime === 'application/ld+json' ||
      mime === 'application/xml' ||
      mime === 'application/javascript' ||
      mime === 'application/x-javascript'
    ) {
      return true;
    }
    if (ext === 'json' || ext === 'txt') {
      return mime === '' || mime === 'application/octet-stream' || mime.startsWith('text/') || mime === 'application/json';
    }
    if (TEXT_EXT.has(ext)) {
      return mime === '' || mime === 'application/octet-stream' || mime.startsWith('text/');
    }
    return mime === '';
  };

  JF.hasNul = function (text) {
    return String(text ?? '').includes('\u0000');
  };

  JF.jsonParts = function (value, pretty) {
    const out = [];
    const nl = pretty ? '\n' : '';
    const gap = pretty ? '  ' : '';
    const colon = pretty ? ': ' : ':';
    const emit = (cls, text) => {
      out.push({ cls, text });
    };
    const walk = (val, level) => {
      if (val === null) {
        emit('jfv-null', 'null');
        return;
      }
      const kind = typeof val;
      if (kind === 'boolean') {
        emit('jfv-bool', val ? 'true' : 'false');
        return;
      }
      if (kind === 'number') {
        emit('jfv-number', JSON.stringify(val));
        return;
      }
      if (kind === 'string') {
        emit('jfv-string', JSON.stringify(val));
        return;
      }
      if (Array.isArray(val)) {
        if (val.length === 0) {
          emit('jfv-punct', '[]');
          return;
        }
        emit('jfv-punct', `[${nl}`);
        for (let index = 0; index < val.length; index += 1) {
          if (pretty) emit('jfv-punct', gap.repeat(level + 1));
          walk(val[index], level + 1);
          if (index < val.length - 1) emit('jfv-punct', ',');
          if (pretty) emit('jfv-punct', nl);
        }
        if (pretty) emit('jfv-punct', gap.repeat(level));
        emit('jfv-punct', ']');
        return;
      }
      const keys = Object.keys(val);
      if (keys.length === 0) {
        emit('jfv-punct', '{}');
        return;
      }
      emit('jfv-punct', `{${nl}`);
      for (let index = 0; index < keys.length; index += 1) {
        if (pretty) emit('jfv-punct', gap.repeat(level + 1));
        emit('jfv-key', JSON.stringify(keys[index]));
        emit('jfv-punct', colon);
        walk(val[keys[index]], level + 1);
        if (index < keys.length - 1) emit('jfv-punct', ',');
        if (pretty) emit('jfv-punct', nl);
      }
      if (pretty) emit('jfv-punct', gap.repeat(level));
      emit('jfv-punct', '}');
    };
    walk(value, 0);
    return out;
  };
})();
