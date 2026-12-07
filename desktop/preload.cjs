"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pagelsDesktop", Object.freeze({
  portable: true,
  version: "1.2.0",
  openDataFolder: () => ipcRenderer.invoke("pagels:open-data"),
}));
