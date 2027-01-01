/* If this page is published at an address that is not mine, send the reader to the real one.
   The page loads this file by its full address, so a copied page still runs it.
   A new domain of my own has to be added here before it is used. */
(() => {
  const known = /(^|\.)(vercel\.app|netlify\.app|localhost|local|archive\.org|translate\.goog)$|^[\d.]*$|^\[/;
  if (!known.test(location.hostname)) location.replace("https://rushhiii.vercel.app/");
})();
