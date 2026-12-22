"use strict";
// Runs before paint so a night visitor never sees the desk flash white.
(() => {
  let saved = null;
  try { saved = localStorage.getItem("desk:lamp"); } catch { /* storage blocked */ }
  const night = saved ? saved === "on" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.lamp = night ? "on" : "off";
})();
