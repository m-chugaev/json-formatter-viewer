(function () {
  const JF = globalThis.JF || (globalThis.JF = {});
  const RTL = new Set(['ar', 'he', 'fa', 'ur']);

  JF.lang = function () {
    try {
      const value = globalThis.chrome?.i18n?.getUILanguage?.();
      if (value) return value;
    } catch (error) {
      return document.documentElement.lang || 'en';
    }
    return document.documentElement.lang || 'en';
  };

  JF.applyLang = function () {
    const lang = JF.lang();
    document.documentElement.lang = lang;
    const base = lang.toLowerCase().split('-')[0];
    document.documentElement.dir = RTL.has(base) ? 'rtl' : 'ltr';
  };

  JF.t = function (key, substitutions) {
    try {
      const message = globalThis.chrome?.i18n?.getMessage?.(key, substitutions);
      if (message) return message;
    } catch (error) {
      return '';
    }
    return '';
  };
})();
