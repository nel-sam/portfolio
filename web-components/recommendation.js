// The full text stays in HTML; the component collapses it to the marked excerpt.
class RecommendationCard extends HTMLElement {
  connectedCallback() {
    if (this.initialized) return;

    const fullText = this.querySelector(".recommendation-text");
    const name = this.querySelector(".recommendation-name").textContent.trim();
    const excerpt = this.querySelector(".recommendation-excerpt").textContent;

    const preview = document.createElement("blockquote");
    preview.className = "recommendation-preview";
    const previewText = document.createElement("p");
    previewText.textContent = excerpt.replace(/\s+/g, " ").trim();
    preview.append(previewText);
    fullText.before(preview);

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "recommendation-toggle";
    toggle.setAttribute("aria-controls", fullText.id);
    fullText.after(toggle);

    const setExpanded = (expanded) => {
      const label = expanded ? "Read less" : "Read more";
      fullText.hidden = !expanded;
      preview.hidden = expanded;
      toggle.textContent = label;
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.setAttribute("aria-label", `${label} of ${name}'s recommendation`);
    };

    toggle.addEventListener("click", () => {
      setExpanded(toggle.getAttribute("aria-expanded") !== "true");
    });
    setExpanded(false);
    this.initialized = true;
  }
}

customElements.define("recommendation-card", RecommendationCard);
