(() => {
  let night = null;
  try { night = localStorage.getItem("balance:night"); } catch { /* storage blocked */ }
  if (!night) night = matchMedia("(prefers-color-scheme: dark)").matches ? "on" : "off";
  document.documentElement.dataset.night = night;
})();
