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
