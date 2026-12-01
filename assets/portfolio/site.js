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
  window.matchMedia("(max-width: 700px)").addEventListener("change", () => toggleMenu(false));

  const trackedLinks = Array.from(document.querySelectorAll("[data-nav]"), (link) => ({
    link,
    section: document.getElementById(link.dataset.nav)
  })).filter(({ section }) => section);
  let scrollFrame = 0;

  function updateActiveSection() {
    scrollFrame = 0;
    let selected = trackedLinks[0];
    const threshold = Math.max(120, Math.min(260, window.innerHeight * .32));
    for (const entry of trackedLinks) {
      if (entry.section.getBoundingClientRect().top <= threshold) selected = entry;
    }
    const end = document.documentElement.scrollHeight - window.innerHeight;
    if (end > 30 && window.scrollY >= end - 4) selected = trackedLinks.at(-1);
    for (const entry of trackedLinks) {
      if (entry === selected) entry.link.setAttribute("aria-current", "location");
      else entry.link.removeAttribute("aria-current");
    }
  }

  if (trackedLinks.length) {
    const scheduleActiveSection = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateActiveSection);
    };
    window.addEventListener("scroll", scheduleActiveSection, { passive: true });
    window.addEventListener("resize", scheduleActiveSection);
    updateActiveSection();
  }

  if ("IntersectionObserver" in window && !motion.matches) {
    const reveal = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("reveal-pending");
        observer.unobserve(entry.target);
      }
    });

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

  const map = document.querySelector("[data-map]");
  if (map && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    map.addEventListener("pointermove", (event) => {
      if (motion.matches) return;
      const bounds = map.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - .5;
      const y = (event.clientY - bounds.top) / bounds.height - .5;
      map.style.setProperty("--map-x", `${x * -12}px`);
      map.style.setProperty("--map-y", `${y * -10}px`);
    }, { passive: true });
    map.addEventListener("pointerleave", () => {
      map.style.removeProperty("--map-x");
      map.style.removeProperty("--map-y");
    });
  }

  for (const group of document.querySelectorAll("[data-filter-group]")) {
    const buttons = [...group.querySelectorAll("[data-filter]")];
    const items = [...group.querySelectorAll("[data-filter-item]")];
    const status = group.querySelector("[data-filter-status]");

    for (const button of buttons) {
      button.addEventListener("click", () => {
        const filter = button.dataset.filter;
        for (const option of buttons) option.setAttribute("aria-pressed", String(option === button));
        for (const item of items) {
          item.hidden = filter !== "all" && item.dataset.filterItem !== filter;
          if (!item.hidden) item.classList.remove("reveal-pending");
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
