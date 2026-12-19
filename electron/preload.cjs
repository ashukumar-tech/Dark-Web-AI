// Preload script intentionally minimal with contextIsolation enabled.
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('desktopRuntime', {
  platform: process.platform,
});
