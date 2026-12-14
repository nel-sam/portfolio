// The latest job starts open. On phones that pushes the others far down the page, so close it.
if (window.matchMedia("(max-width: 720px)").matches) {
  document.querySelector(".job[open]")?.removeAttribute("open");
}
