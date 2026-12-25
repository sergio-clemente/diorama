"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/preload/index.ts
var index_exports = {};
module.exports = __toCommonJS(index_exports);
var import_electron = require("electron");
var api = {
  snapshot: () => import_electron.ipcRenderer.invoke("snapshot"),
  act: (a) => import_electron.ipcRenderer.send("act", a),
  checked: (issues) => import_electron.ipcRenderer.send("checked", issues),
  onState: (f) => {
    import_electron.ipcRenderer.on("state", (_e, s) => f(s));
  },
  onCommand: (f) => {
    import_electron.ipcRenderer.on("command", (_e, c) => f(c));
  },
  onCheck: (f) => {
    import_electron.ipcRenderer.on("check", (_e, c) => f(c));
  },
  onPrint: (f) => {
    import_electron.ipcRenderer.on("print", (_e, job) => f(job));
  },
  printed: () => import_electron.ipcRenderer.send("printed")
};
import_electron.contextBridge.exposeInMainWorld("diorama", api);
