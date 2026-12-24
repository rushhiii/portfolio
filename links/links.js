// The phone's own share sheet where there is one, otherwise copy the address.
const share = document.querySelector("#share");
const said = document.querySelector("#said");
const url = location.origin + "/links";
share.hidden = !(navigator.share || navigator.clipboard);
share.addEventListener("click", async () => {
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title: document.title, url });
    await navigator.clipboard.writeText(url);
    said.textContent = "Link copied";
  } catch (error) {
    if (error.name === "AbortError") return; // closed the sheet
    said.textContent = url;
  }
  setTimeout(() => { said.textContent = ""; }, 2500);
});
