(() => {
  "use strict";

  const canvas = document.querySelector("[data-site-scene]");
  const context = canvas?.getContext("2d");
  if (!context) return;

  const stage = document.querySelector("[data-portrait-stage]");
  const portrait = stage?.querySelector("img");
  const hero = document.querySelector(".hero");
  const drawBayArea = window.drawBayAreaScene;
  const portraitGrid = portrait && window.createPortraitGrid?.(portrait);
  const backdrop = canvas.parentElement;
  const settings = document.querySelector("[data-motion-settings]");
  const loopControl = settings?.querySelector("[data-research-motion]");
  const hasLandscape = typeof drawBayArea === "function" && Boolean(hero);
  const layers = { roads: true, mobility: true, poi: true, rain: true };
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value) => Math.max(0, Math.min(1, value));

  function smoothStep(start, end, value) {
    const progress = clamp((value - start) / (end - start));
    return progress * progress * (3 - 2 * progress);
  }

  function randomSequence(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  const random = randomSequence(4157);
  const ambient = Array.from({ length: 55 }, () => ({
    x: random(), y: random(), phase: random() * Math.PI * 2,
    radius: 1 + random() * 1.55, opacity: .035 + random() * .12,
    speed: 2 + random() * 5
  }));

  let frame = 0;
  let lastPaint = -Infinity;
  let viewportWidth = 0;
  let viewportHeight = 0;
  let pixelRatio = 1;
  let bounds;
  let landscapeOpacity = 0;
  let mapZoom = 0;
  let loopsPaused = false;
  let loopTime = 0;
  let lastLoopPaint = null;
  let mapTime = 5.25;
  let lastMapPaint = null;
  let progress = 0;
  let layoutChanged = true;
  let viewportChanged = true;

  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
  }

  function updateLayout() {
    layoutChanged = true;
    schedule();
  }

  function measureViewport() {
    viewportWidth = canvas.clientWidth;
    viewportHeight = canvas.clientHeight;
    const pixelBudget = Math.sqrt(5200000 / Math.max(1, viewportWidth * viewportHeight));
    pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5, Math.max(1, pixelBudget));
    canvas.width = Math.max(1, Math.round(viewportWidth * pixelRatio));
    canvas.height = Math.max(1, Math.round(viewportHeight * pixelRatio));
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    viewportChanged = false;
  }

  function measureLayout() {
    layoutChanged = false;
    if (!hero) return;
    const distance = Math.max(275, Math.min(685, hero.offsetHeight * .81));
    progress = clamp((window.scrollY - 12) / distance);
    const reduced = motion.matches;
    if (stage) {
      bounds = stage.getBoundingClientRect();
      portraitGrid?.fit(viewportWidth, viewportHeight, bounds, pixelRatio);
      if (reduced || !portraitGrid?.ready) stage.style.removeProperty("--portrait-fade");
      else stage.style.setProperty("--portrait-fade", smoothStep(.038, .29, progress).toFixed(3));
    }
    const reveal = reduced ? Number(progress >= .62) : smoothStep(.25, .90, progress);
    landscapeOpacity = .88 * reveal;
    mapZoom = reduced ? 1 : smoothStep(.28, .94, progress);
    backdrop?.style.setProperty("--backdrop-reveal", reveal.toFixed(3));
  }

  function drawAmbient(time) {
    const count = viewportWidth <= 650 ? 26 : ambient.length;
    for (let i = 0; i < count; i++) {
      const point = ambient[i];
      const pulse = Math.sin(time * .72 + point.phase);
      const x = (point.x * viewportWidth + time * point.speed) % viewportWidth;
      const y = point.y * viewportHeight + Math.cos(time * .32 + point.phase) * 9;
      context.fillStyle = "#8de3db";
      context.globalAlpha = point.opacity * (.74 + pulse * .25) * (.57 + .43 * (x / viewportWidth));
      context.fillRect(x, y, point.radius, point.radius);
      if (point.radius > 2.1) {
        context.globalAlpha *= .14;
        context.fillRect(x - 3, y - 3, point.radius + 6, point.radius + 6);
      }
    }
  }

  function drawLandscape(now) {
    const visible = hasLandscape && landscapeOpacity > .015;
    if (!visible || loopsPaused || motion.matches) {
      lastMapPaint = null;
    } else {
      if (lastMapPaint !== null) mapTime += Math.min((now - lastMapPaint) / 1000, .09);
      lastMapPaint = now;
    }
    if (visible) {
      const language = document.documentElement.dataset.language === "en" ? "en" : "zh";
      drawBayArea(context, { width: viewportWidth / 2, height: viewportHeight }, {
        zoom: mapZoom, time: motion.matches ? 5.25 : mapTime, opacity: landscapeOpacity, layers, language
      });
    }
  }

  function paint(now) {
    frame = 0;
    if (document.hidden) return;
    const transition = progress > 0 && progress < 1;
    if (viewportChanged || layoutChanged || now - lastPaint >= (transition ? 15 : 32)) {
      if (viewportChanged) measureViewport();
      if (layoutChanged) measureLayout();
      if (viewportWidth && viewportHeight) {
        if (!motion.matches && !loopsPaused) {
          if (lastLoopPaint !== null) loopTime += Math.min((now - lastLoopPaint) / 1000, .09);
          lastLoopPaint = now;
        } else lastLoopPaint = null;
        const time = motion.matches ? 0 : loopTime;
        context.clearRect(0, 0, viewportWidth, viewportHeight);
        drawAmbient(time);
        drawLandscape(now);
        portraitGrid?.paint(context, bounds, progress, time, landscapeOpacity, motion.matches);
        context.globalAlpha = 1;
      }
      lastPaint = now;
    }
    if (!motion.matches && !loopsPaused) schedule();
  }

  window.addEventListener("resize", () => {
    viewportChanged = true;
    updateLayout();
  }, { passive: true });
  if (hero) {
    window.addEventListener("scroll", () => {
      if (hasLandscape || !motion.matches) updateLayout();
    }, { passive: true });
  }
  if (portrait) portrait.addEventListener("load", updateLayout);
  if (settings) {
    settings.hidden = false;
    for (const button of settings.querySelectorAll("[data-bay-layer]")) {
      button.addEventListener("click", () => {
        const layer = button.dataset.bayLayer;
        layers[layer] = !layers[layer];
        button.setAttribute("aria-pressed", String(layers[layer]));
        updateLayout();
      });
    }
    const pauseLabel = loopControl.querySelector("[data-motion-pause]");
    const playLabel = loopControl.querySelector("[data-motion-play]");
    loopControl.hidden = motion.matches;
    loopControl.addEventListener("click", () => {
      loopsPaused = !loopsPaused;
      loopControl.classList.toggle("is-paused", loopsPaused);
      pauseLabel.hidden = loopsPaused;
      playLabel.hidden = !loopsPaused;
      lastMapPaint = null;
      lastLoopPaint = null;
      document.dispatchEvent(new CustomEvent("portfolio-motion", { detail: { paused: loopsPaused } }));
      updateLayout();
    });
    document.addEventListener("click", (event) => {
      if (settings.open && !settings.contains(event.target)) settings.open = false;
    });
    settings.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !settings.open) return;
      settings.open = false;
      settings.querySelector("summary").focus();
    });
    new MutationObserver(updateLayout).observe(document.documentElement, { attributeFilter: ["data-language"] });
  }
  motion.addEventListener("change", () => {
    if (loopControl) loopControl.hidden = motion.matches;
    updateLayout();
  });
  document.addEventListener("visibilitychange", () => {
    lastMapPaint = null;
    lastLoopPaint = null;
    if (document.hidden && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      updateLayout();
    }
  });
  schedule();
})();
