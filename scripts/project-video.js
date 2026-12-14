// Plays a project's demo in place. Without JavaScript the link opens the video file.
(() => {
  document.querySelectorAll("[data-video-label]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();

      const video = document.createElement("video");
      video.src = link.href;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      video.setAttribute("aria-label", link.dataset.videoLabel);

      const frame = document.createElement("div");
      frame.className = "project-media is-video";
      frame.append(video);
      link.replaceWith(frame);
      video.focus();
    });
  });
})();
