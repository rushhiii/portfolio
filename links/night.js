"use strict";
// Runs before paint: the same Night as the home page, and the right portrait early.
(() => {
  let saved = null;
  try { saved = localStorage.getItem("sentence:night"); } catch { /* storage blocked */ }
  const night = saved ? saved === "on" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.night = night ? "on" : "off";
  if (!document.currentScript.hasAttribute("data-portrait")) return;
  const early = document.createElement("link");
  Object.assign(early, { rel: "preload", as: "image", href: `/sentence/portraits/mirror/${night ? "night" : "day"}.webp` });
  document.head.append(early);
})();
