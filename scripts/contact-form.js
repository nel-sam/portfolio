(() => {
  const form = document.querySelector(".contact-form");
  if (!form) return;

  const button = form.querySelector(".contact-submit");
  const status = form.querySelector(".contact-status");
  const FALLBACK = "Your message could not be sent. Please email me directly instead.";

  const showStatus = (text, isError = false) => {
    status.textContent = text;
    status.classList.toggle("is-error", isError);
  };

  // Service cards jump to the form with their service already selected.
  document.querySelectorAll("[data-service]").forEach((card) => {
    card.addEventListener("click", () => {
      form.elements.service.value = card.dataset.service;
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    showStatus("Sending…");

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });

      if (response.ok) {
        form.reset();
        showStatus("Thanks! Your message is on its way. I'll get back to you soon.");
      } else {
        const result = await response.json().catch(() => null);
        showStatus(result?.error ?? FALLBACK, true);
      }
    } catch {
      showStatus(FALLBACK, true);
    } finally {
      button.disabled = false;
    }
  });
})();
