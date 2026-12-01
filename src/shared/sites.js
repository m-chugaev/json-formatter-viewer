(function () {
  const JF = globalThis.JF || (globalThis.JF = {});
  const KEY = 'disabledHosts';

  JF.normalizeHost = function (host) {
    return String(host || '')
      .trim()
      .toLowerCase()
      .replace(/\.+$/, '');
  };

  function acceptable(host) {
    return Boolean(host) && host.length <= 253 && !/[\s/\\?#]/.test(host);
  }

  JF.parseDisabledHosts = function (value) {
    const seen = new Set();
    const out = [];
    const list = Array.isArray(value) ? value : [];
    for (const item of list) {
      const host = JF.normalizeHost(item);
      if (!acceptable(host) || seen.has(host)) continue;
      seen.add(host);
      out.push(host);
    }
    out.sort();
    return out;
  };

  JF.isHostDisabled = function (hosts, host) {
    return JF.parseDisabledHosts(hosts).includes(JF.normalizeHost(host));
  };

  JF.withHostDisabled = function (hosts, host, disabled) {
    const name = JF.normalizeHost(host);
    const next = JF.parseDisabledHosts(hosts).filter((item) => item !== name);
    if (disabled && acceptable(name)) next.push(name);
    next.sort();
    return next;
  };

  JF.readDisabledHosts = function () {
    return new Promise((resolve) => {
      try {
        if (!globalThis.chrome?.storage?.local) {
          resolve([]);
          return;
        }
        chrome.storage.local.get(KEY, (data) => {
          resolve(JF.parseDisabledHosts(data && data[KEY]));
        });
      } catch (error) {
        resolve([]);
      }
    });
  };

  JF.writeDisabledHosts = function (hosts) {
    const next = JF.parseDisabledHosts(hosts);
    return new Promise((resolve) => {
      try {
        if (!globalThis.chrome?.storage?.local) {
          resolve(next);
          return;
        }
        chrome.storage.local.set({ [KEY]: next }, () => resolve(next));
      } catch (error) {
        resolve(next);
      }
    });
  };
})();
