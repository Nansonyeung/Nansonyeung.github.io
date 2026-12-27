(() => {
  "use strict";

  const root = document.documentElement;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const currentLanguage = () => root.dataset.language === "en" ? "en" : "zh";
  const localize = (zh, en) => currentLanguage() === "en" ? en : zh;
  const linkedPages = Array.from(document.querySelectorAll("[data-site-page]"), (link) => ({
    link,
    href: link.getAttribute("href")
  }));
  const localizedAttributes = ["alt", "aria-label", "content"].flatMap((name) =>
    Array.from(document.querySelectorAll(`[data-${name}-en]`), (element) => ({ element, name }))
  );
  const languageButtons = [...document.querySelectorAll("[data-language-option]")];
  const explainerVideos = [...document.querySelectorAll("[data-research-explainer] video")];

  // Leave room for labels on small maps. Fullscreen uses the native track.
  const narrow = matchMedia("(max-width: 640px)");
  for (const video of explainerVideos) {
    const line = document.createElement("div");
    line.className = "caption-line";
    video.after(line);
    const refresh = () => {
      const track = Array.from(video.textTracks).find(t => t.mode === "hidden");
      line.hidden = !track;
      line.textContent = Array.from(track?.activeCues || [], c => c.text).join(" ");
    };
    for (const track of video.textTracks) track.addEventListener("cuechange", refresh);
    video.textTracks.addEventListener("change", refresh);
    refresh();
  }
  narrow.addEventListener("change", () => renderLanguage(currentLanguage()));
  document.addEventListener("fullscreenchange", () => renderLanguage(currentLanguage()));

  function renderLanguage(language) {
    root.dataset.language = language;
    root.lang = language === "en" ? "en" : "zh-CN";
    document.title = root.getAttribute(`data-title-${language}`);

    for (const { element, name } of localizedAttributes) {
      element.setAttribute(name, element.getAttribute(`data-${name}-${language}`));
    }

    for (const button of languageButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.languageOption === language));
    }

    const trackLanguage = language === "en" ? "en" : "zh-CN";
    for (const video of explainerVideos) {
      for (const track of Array.from(video.textTracks)) {
        track.mode = track.language === trackLanguage ? (narrow.matches && !document.fullscreenElement ? "hidden" : "showing") : "disabled";
      }
    }

    for (const { link, href } of linkedPages) {
      if (href.startsWith("#")) continue;
      const destination = new URL(href, location.href);
      if (language === "en") destination.searchParams.set("lang", "en");
      link.href = language === "en" ? destination.href : href;
    }
  }

  renderLanguage(currentLanguage());
  for (const button of languageButtons) {
    button.addEventListener("click", () => {
      const language = button.dataset.languageOption;
      if (language === currentLanguage()) return;
      renderLanguage(language);
      try {
        localStorage.setItem("portfolio-language", language);
        const current = new URL(location.href);
        if (language === "en") current.searchParams.set("lang", language);
        else current.searchParams.delete("lang");
        history.replaceState(history.state, "", current);
      } catch {
        // The current page still switches if browser storage is unavailable.
      }
    });
  }

  const menuButton = document.querySelector(".nav-toggle");
  const menu = document.querySelector(".site-nav");
  const header = document.querySelector(".site-header");
  const canDock = header.hasAttribute("data-site-dock");

  function toggleMenu(open) {
    menu.classList.toggle("is-open", open);
    menuButton.setAttribute("aria-expanded", String(open));
  }

  menuButton.addEventListener("click", () => toggleMenu(!menu.classList.contains("is-open")));
  menu.addEventListener("click", (event) => {
    if (event.target.closest("a")) toggleMenu(false);
  });
  document.addEventListener("click", (event) => {
    if (menu.classList.contains("is-open") && !header.contains(event.target)) toggleMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.classList.contains("is-open")) {
      toggleMenu(false);
      menuButton.focus();
    }
  });
  window.matchMedia("(max-width: 880px)").addEventListener("change", () => toggleMenu(false));
  header.querySelector(".dock-top")?.addEventListener("click", () => toggleMenu(false));

  const trackedLinks = Array.from(document.querySelectorAll("[data-nav]"), (link) => ({
    link,
    section: document.getElementById(link.dataset.nav)
  })).filter(({ section }) => section);
  let scrollFrame = 0;

  function updateNavigation() {
    scrollFrame = 0;
    if (canDock) {
      const threshold = header.classList.contains("is-docked") ? 65 : 145;
      header.classList.toggle("is-docked", window.scrollY >= threshold);
    }
    let selected = trackedLinks[0];
    const threshold = Math.max(120, Math.min(260, window.innerHeight * .32));
    for (const entry of trackedLinks) {
      if (entry.section.getBoundingClientRect().top <= threshold) selected = entry;
    }
    const end = document.documentElement.scrollHeight - window.innerHeight;
    if (end > 30 && window.scrollY >= end - 4) selected = trackedLinks.at(-1);
    for (const entry of trackedLinks) {
      if (entry === selected) {
        if (!entry.link.hasAttribute("aria-current")) entry.link.setAttribute("aria-current", "location");
      } else if (entry.link.hasAttribute("aria-current")) entry.link.removeAttribute("aria-current");
    }
  }

  if (trackedLinks.length) {
    const scheduleNavigation = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateNavigation);
    };
    window.addEventListener("scroll", scheduleNavigation, { passive: true });
    window.addEventListener("resize", scheduleNavigation);
    updateNavigation();
  }

  if ("IntersectionObserver" in window && !motion.matches) {
    const reveal = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("reveal-pending");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px 75px" });

    for (const item of document.querySelectorAll("[data-reveal]")) {
      if (item.getBoundingClientRect().top >= window.innerHeight) {
        item.classList.add("reveal-pending");
        reveal.observe(item);
      }
    }
    document.addEventListener("focusin", (event) => {
      event.target.closest(".reveal-pending")?.classList.remove("reveal-pending");
    });
  }

  for (const group of document.querySelectorAll("[data-filter-group]")) {
    const buttons = [...group.querySelectorAll("[data-filter]")];
    const items = [...group.querySelectorAll("[data-filter-item]")];
    const status = group.querySelector("[data-filter-status]");

    for (const button of buttons) {
      button.addEventListener("click", () => {
        const filter = button.dataset.filter;
        const previous = new Map(items.filter(item => !item.hidden).map(item => [item, item.getBoundingClientRect()]));
        for (const option of buttons) option.setAttribute("aria-pressed", String(option === button));
        for (const item of items) {
          item.hidden = filter !== "all" && item.dataset.filterItem !== filter;
          if (!item.hidden) item.classList.remove("reveal-pending");
        }
        if (!motion.matches) {
          const shown = items.filter(item => !item.hidden).map(item => [item, item.getBoundingClientRect()]);
          for (const [item, rect] of shown) {
            const old = previous.get(item);
            const from = old ? { transform: "translate(" + (old.x-rect.x) + "px," + (old.y-rect.y) + "px)" } : { opacity: 0, transform: "translateY(12px)" };
            item.animate?.([from, { transform: "none", opacity: 1 }], {duration: 380, easing: "cubic-bezier(.2,.72,.24,1)"});
          }
        }
        const count = items.filter((item) => !item.hidden).length;
        status.textContent = localize(`显示 ${count} 个研究项目`, `Showing ${count} research projects`);
      });
    }
  }

  for (const workflow of document.querySelectorAll("[data-workflow]")) {
    const steps = [...workflow.querySelectorAll("[data-workflow-step]")];
    for (const step of steps) {
      step.addEventListener("click", () => {
        for (const option of steps) {
          const active = option === step;
          option.setAttribute("aria-pressed", String(active));
          document.getElementById(option.getAttribute("aria-controls")).hidden = !active;
        }
      });
    }
    steps[0]?.click();
  }

  const live = document.querySelector(".live-message");
  let toastTimeout = 0;

  function showToast(message) {
    window.clearTimeout(toastTimeout);
    live.textContent = message;
    live.classList.add("is-visible");
    toastTimeout = window.setTimeout(() => live.classList.remove("is-visible"), 2600);
  }

  async function copyText(text) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Some preview frames only allow copying through a selection.
      }
    }
    const previous = document.activeElement;
    const field = document.createElement("textarea");
    field.className = "clip-buffer";
    field.readOnly = true;
    field.value = text;
    document.body.append(field);
    field.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      field.remove();
      previous?.focus({ preventScroll: true });
    }
  }

  for (const button of document.querySelectorAll("[data-copy-text]")) {
    button.addEventListener("click", async () => {
      const copied = await copyText(button.dataset.copyText);
      showToast(copied ? localize("已复制引用", "Citation copied") : localize("复制未完成，可在 DOI 页面导出引用", "Copy unavailable. Export the citation from the DOI page."));
    });
  }

  document.querySelector("[data-print]")?.addEventListener("click", () => window.print());

  const dialog = document.getElementById("lightbox");
  if (typeof dialog.showModal === "function") {
    const image = dialog.querySelector("img");
    const caption = dialog.querySelector(".lightbox-caption");
    const photoIndex = dialog.querySelector(".photo-index");
    const controls = dialog.querySelector(".lightbox-controls");
    const close = dialog.querySelector("[data-photo-close]");
    let photos = [];
    let selected = 0;
    let trigger;

    function displayPhoto() {
      const link = photos[selected];
      const thumbnail = link.querySelector("img");
      const details = link.closest("figure").querySelector("[data-photo-caption]");
      const text = details?.querySelector(`[data-copy="${currentLanguage()}"]`)?.textContent ?? details?.textContent ?? thumbnail.alt;
      if (!motion.matches) image.animate?.([{opacity: .3}, {opacity: 1}], {duration: 260});
      image.src = link.href;
      image.alt = thumbnail.alt;
      caption.textContent = text;
      photoIndex.textContent = `${selected + 1} / ${photos.length}`;
    }

    function stepPhoto(step) {
      if (photos.length <= 1) return;
      selected = (selected + step + photos.length) % photos.length;
      displayPhoto();
    }

    for (const link of document.querySelectorAll("[data-photo]")) {
      link.addEventListener("click", (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const group = link.closest("[data-gallery]");
        photos = group ? [...group.querySelectorAll("[data-photo]")] : [link];
        selected = photos.indexOf(link);
        trigger = link;
        controls.hidden = photos.length <= 1;
        displayPhoto();
        dialog.showModal();
      });
    }

    close.addEventListener("click", () => dialog.close());
    for (const button of dialog.querySelectorAll("[data-photo-step]")) {
      button.addEventListener("click", () => stepPhoto(Number(button.dataset.photoStep)));
    }
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        stepPhoto(event.key === "ArrowLeft" ? -1 : 1);
      }
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
      }
    });
    dialog.addEventListener("close", () => {
      image.removeAttribute("src");
      trigger?.focus({ preventScroll: true });
    });
  }

  root.classList.add("ready");
})();

document.addEventListener("click", event => {
  const button = event.target.closest("[data-film-start]");
  if (!button) return;
  const video = button.closest("[data-research-explainer]").querySelector("video");
  const seek = () => { video.currentTime = Number(button.dataset.filmStart); };
  if (video.readyState) seek();
  else video.addEventListener("loadedmetadata", seek, {once:true});
  video.play().catch(() => video.focus());
});
