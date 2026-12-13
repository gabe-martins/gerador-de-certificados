"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pagelsDesktop", Object.freeze({
  portable: true,
  version: process.argv.find((arg) => arg.startsWith("--app-version="))?.split("=")[1],
  openDataFolder: () => ipcRenderer.invoke("pagels:open-data"),
}));
