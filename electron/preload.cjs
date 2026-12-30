const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('crmAPI', {
  isElectron: true,
  getSystemInfo: () => ipcRenderer.invoke('system:info'),
  getHostname: () => ipcRenderer.invoke('system:hostname'),
  exportDbBase64: () => ipcRenderer.invoke('system:exportDbBase64'),
  importDbBase64: (b64) => ipcRenderer.invoke('system:importDbBase64', b64),
  getPaths: () => ipcRenderer.invoke('system:paths'),
  chooseDataDir: () => ipcRenderer.invoke('system:chooseDataDir'),
  openPath: (target) => ipcRenderer.invoke('system:openPath', target),
  invoke: (channel, payload) => ipcRenderer.invoke('db:call', { channel, payload }),
  saveAttachment: () => ipcRenderer.invoke('files:pickAttachment'),
  printHtml: (html, title) => ipcRenderer.invoke('print:html', { html, title }),
  updater: {
    getVersion: () => ipcRenderer.invoke('updater:version'),
    check: () => ipcRenderer.invoke('updater:check'),
    download: () => ipcRenderer.invoke('updater:download'),
    install: () => ipcRenderer.invoke('updater:install'),
    onEvent: (cb) => {
      const handler = (_e, data) => cb(data);
      ipcRenderer.on('updater:event', handler);
      return () => ipcRenderer.removeListener('updater:event', handler);
    },
  },
});
