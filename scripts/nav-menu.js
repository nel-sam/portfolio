(() => {
  const header = document.querySelector(".site-header");
  const toggle = header?.querySelector(".nav-toggle");
  const nav = header?.querySelector("nav");
  if (!toggle || !nav) return;

  const setOpen = (open) => {
    header.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };

  toggle.addEventListener("click", () => {
    setOpen(!header.classList.contains("nav-open"));
  });

  // Close after choosing a link.
  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && header.classList.contains("nav-open")) {
      setOpen(false);
      toggle.focus();
    }
  });

  // Close when tapping outside the header.
  document.addEventListener("click", (event) => {
    if (!header.contains(event.target)) setOpen(false);
  });

  // Reset if the viewport grows past the mobile breakpoint.
  window.matchMedia("(min-width: 1081px)").addEventListener("change", (event) => {
    if (event.matches) setOpen(false);
  });
})();
