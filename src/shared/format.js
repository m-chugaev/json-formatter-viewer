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
})();
