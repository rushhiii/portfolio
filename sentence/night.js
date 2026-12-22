"use strict";
// Runs before paint. Night swaps the two inks: the paper becomes the ink.
(() => {
  let saved = null;
  try { saved = localStorage.getItem("sentence:night"); } catch { /* storage blocked */ }
  const night = saved ? saved === "on" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.night = night ? "on" : "off";
})();
