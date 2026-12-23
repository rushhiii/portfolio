"use strict";
// Runs before paint. Night swaps the two inks: the paper becomes the ink.
(() => {
  let saved = null;
  try { saved = localStorage.getItem("sentence:night"); } catch { /* storage blocked */ }
  const night = saved ? saved === "on" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.night = night ? "on" : "off";

  // One portrait per device: drawn at random on the first visit, then kept.
  const mine = ["mirror", "film-soft", "profile"];
  let who = null;
  try { who = localStorage.getItem("sentence:portrait"); } catch { /* storage blocked */ }
  if (!mine.includes(who)) {
    who = mine[Math.floor(Math.random() * mine.length)];
    try { localStorage.setItem("sentence:portrait", who); } catch { /* storage blocked */ }
  }
  document.documentElement.dataset.portrait = who;
  const early = document.createElement("link");
  Object.assign(early, { rel: "preload", as: "image", href: `/sentence/portraits/${who}/${night ? "night" : "day"}.webp` });
  document.head.append(early);
})();
