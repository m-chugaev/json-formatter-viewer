const WELCOME_URL = 'https://json.web-dev.su/welcome/';
const UNINSTALL_URL = 'https://json.web-dev.su/uninstall/';

function isFirstInstall(reason) {
  return reason === chrome.runtime.OnInstalledReason?.INSTALL || reason === 'install';
}

chrome.runtime.onInstalled.addListener(async (details) => {
  if (!isFirstInstall(details?.reason)) return;
  try {
    await chrome.tabs.create({ url: WELCOME_URL });
  } catch (error) {
    console.error(error);
  }
});

async function registerUninstallUrl() {
  try {
    await chrome.runtime.setUninstallURL(UNINSTALL_URL);
  } catch (error) {
    console.error(error);
  }
}

registerUninstallUrl();

if (chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((message, sender) => {
    if (!message || message.type !== 'jfv-badge') return;
    const tabId = sender && sender.tab ? sender.tab.id : undefined;
    if (tabId == null || !chrome.action) return;
    const disabled = Boolean(message.disabled);
    chrome.action.setBadgeText({ tabId, text: disabled ? 'OFF' : '' });
    if (disabled) chrome.action.setBadgeBackgroundColor({ tabId, color: '#9f1239' });
    const messageFor = (key) => (chrome.i18n && chrome.i18n.getMessage ? chrome.i18n.getMessage(key) : '');
    const title = disabled
      ? messageFor('badgeOffTitle') || 'Formatting is off for this site'
      : messageFor('name');
    if (title) chrome.action.setTitle({ tabId, title });
    if (message.reload && chrome.tabs && chrome.tabs.reload) chrome.tabs.reload(tabId);
  });
}
