(function () {
  const JF = globalThis.JF || (globalThis.JF = {});

  function systemDark() {
    return Boolean(globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches);
  }

  function renderedTheme() {
    const pinned = document.documentElement.dataset.theme;
    if (pinned === 'light' || pinned === 'dark') return pinned;
    return systemDark() ? 'dark' : 'light';
  }

  JF.applyTheme = function (stored) {
    const root = document.documentElement;
    if (stored === 'light' || stored === 'dark') {
      root.dataset.theme = stored;
      root.style.colorScheme = stored;
    } else {
      delete root.dataset.theme;
      root.style.colorScheme = 'light dark';
    }
    return renderedTheme();
  };

  JF.loadTheme = async function () {
    let stored;
    try {
      if (globalThis.chrome?.storage?.local) {
        const data = await chrome.storage.local.get('theme');
        stored = data.theme;
      }
    } catch (error) {
      stored = undefined;
    }
    return JF.applyTheme(stored);
  };

  JF.toggleTheme = async function () {
    const current = renderedTheme();
    const next = current === 'dark' ? 'light' : 'dark';
    const system = systemDark() ? 'dark' : 'light';
    const pin = next === system ? null : next;
    try {
      if (globalThis.chrome?.storage?.local) {
        if (pin) await chrome.storage.local.set({ theme: pin });
        else await chrome.storage.local.remove('theme');
      }
    } catch (error) {
      JF.applyTheme(pin);
      return renderedTheme();
    }
    return JF.applyTheme(pin);
  };

  JF.watchTheme = function (onChange) {
    if (globalThis.chrome?.storage?.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !Object.prototype.hasOwnProperty.call(changes, 'theme')) return;
        JF.applyTheme(changes.theme.newValue);
        onChange?.();
      });
    }
    const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
    media?.addEventListener?.('change', () => {
      if (document.documentElement.dataset.theme) return;
      JF.applyTheme(undefined);
      onChange?.();
    });
  };

  JF.bindThemeButton = async function (button) {
    const paint = () => {
      const current = renderedTheme();
      const label = current === 'dark' ? JF.t('switchToLight') : JF.t('switchToDark');
      button.setAttribute('aria-label', label);
      button.title = label;
      if (button.dataset.themeIcon === 'true') {
        const sun = button.querySelector('.jfv-ico-sun');
        const moon = button.querySelector('.jfv-ico-moon');
        if (sun) sun.hidden = current !== 'dark';
        if (moon) moon.hidden = current === 'dark';
        return;
      }
      button.textContent = label;
    };
    button.addEventListener('click', async () => {
      try {
        await JF.toggleTheme();
      } catch (error) {
        return;
      }
      paint();
    });
    await JF.loadTheme();
    paint();
    JF.watchTheme(paint);
  };
})();
