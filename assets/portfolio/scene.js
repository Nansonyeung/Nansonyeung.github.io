(() => {
  "use strict";

  const canvas = document.querySelector("[data-site-scene]");
  const context = canvas?.getContext("2d");
  if (!context) return;

  const backdrop = canvas.parentElement;
  const hero = document.querySelector(".hero");
  const stage = document.querySelector("[data-portrait-stage]");
  const portrait = stage?.querySelector("img");
  const portraitGrid = portrait && window.createPortraitGrid?.(portrait);
  const settings = document.querySelector("[data-motion-settings]");
  const loopControl = settings?.querySelector("[data-research-motion]");
  const mapButton = document.querySelector("[data-atlas-open]");
  const explorer = document.querySelector("[data-atlas-explorer]");
  const attribution = document.querySelector("[data-atlas-attribution]");
  const cityExplorer = window.createBayCityExplorer?.(explorer, updateLayout);
  const replay = explorer?.querySelector("[data-atlas-auto]");
  const scrubber = explorer?.querySelector("[data-atlas-progress]");
  const percent = explorer?.querySelector("[data-atlas-percent]");
  const stages = [...document.querySelectorAll("[data-atlas-stage]")];
  const phaseLabels = [...document.querySelectorAll("[data-atlas-phase]")];
  const layerButtons = [...document.querySelectorAll("[data-bay-layer]")];
  const weatherAt = window.bayAreaWeather;
  const hasMap = Boolean(hero && window.drawBayAreaScene && weatherAt);
  const layers = { roads: true, logistics: true, healthcare: true, rain: true, relief: true, boundaries: true };
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value) => Math.max(0, Math.min(1, value));

  function smoothStep(start, end, value) {
    const progress = clamp((value - start) / (end - start));
    return progress * progress * (3 - 2 * progress);
  }

  let seed = 4157;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const ambient = Array.from({ length: 55 }, () => ({
    x: random(), y: random(), phase: random() * Math.PI * 2,
    radius: 1 + random() * 1.55, opacity: .035 + random() * .12,
    speed: 2 + random() * 5
  }));

  let frame = 0;
  let lastPaint = -Infinity;
  let previousTick;
  let viewportWidth = 0;
  let viewportHeight = 0;
  let pixelRatio = 1;
  let bounds;
  let seek;
  let sceneOpacity = 0;
  let mapZoom = 0;
  let mapInsets;
  let serviceModel;
  let progress = 0;
  let loopTime = 0;
  let mapTime = 0;
  let scenarioClock = motion.matches ? weatherAt?.examples[2] ?? 0 : 0;
  let scenarioPlaying = true;
  let loopsPaused = false;
  let visiblePhase = -1;
  let layoutChanged = true;
  let viewportChanged = true;

  function schedule() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
  }

  function updateLayout() {
    layoutChanged = true;
    schedule();
  }

  function resize() {
    viewportChanged = true;
    updateLayout();
  }

  function measureViewport() {
    viewportWidth = canvas.clientWidth;
    viewportHeight = canvas.clientHeight;
    const pixelBudget = Math.sqrt(4250000 / Math.max(1, viewportWidth * viewportHeight));
    pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5, Math.max(.75, pixelBudget));
    canvas.width = Math.max(1, Math.round(viewportWidth * pixelRatio));
    canvas.height = Math.max(1, Math.round(viewportHeight * pixelRatio));
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    viewportChanged = false;
  }

  function measureLayout() {
    layoutChanged = false;
    if (!hero) return;
    const distance = Math.max(260, Math.min(665, hero.offsetHeight * .83));
    progress = clamp((window.scrollY - 10) / distance);
    const reduced = motion.matches;
    const inspecting = Boolean(explorer?.open);
    if (attribution) attribution.hidden = progress <= .60 || inspecting;

    if (stage) {
      bounds = stage.getBoundingClientRect();
      portraitGrid?.fit(viewportWidth, viewportHeight, bounds, pixelRatio);
      if (reduced || !portraitGrid?.ready) stage.style.removeProperty("--portrait-fade");
      else stage.style.setProperty("--portrait-fade", smoothStep(.035, .31, progress).toFixed(3));
    }

    const reveal = inspecting || reduced ? Number(inspecting || progress >= .55) : smoothStep(.19, .90, progress);
    sceneOpacity = inspecting ? 1 : .96 * reveal;
    mapZoom = inspecting || reduced ? 1 : smoothStep(.19, .98, progress);
    mapInsets = inspecting ? cityExplorer?.insets(viewportWidth) : undefined;
    backdrop.style.setProperty("--backdrop-reveal", reveal.toFixed(3));
  }

  function drawAmbient() {
    const count = viewportWidth <= 650 ? 26 : ambient.length;
    for (let i = 0; i < count; i++) {
      const point = ambient[i];
      const pulse = Math.sin(loopTime * .72 + point.phase);
      const x = (point.x * viewportWidth + loopTime * point.speed) % viewportWidth;
      const y = point.y * viewportHeight + Math.cos(loopTime * .32 + point.phase) * 9;
      context.fillStyle = "#8de3db";
      context.globalAlpha = point.opacity * (.74 + pulse * .25) * (.57 + .43 * (x / viewportWidth));
      context.fillRect(x, y, point.radius, point.radius);
    }
  }

  function syncPhase(phase) {
    if (visiblePhase === phase) return;
    visiblePhase = phase;
    for (const label of phaseLabels) label.hidden = Number(label.dataset.atlasPhase) !== phase;
    for (const button of stages) {
      const current = Number(button.dataset.atlasStage) === phase;
      button.classList.toggle("is-current", current);
      button.setAttribute("aria-pressed", String(current));
    }
    if (mapInsets) updateLayout();
  }

  function syncTimeline(weather, language) {
    syncPhase(weather.phase);
    if (!scrubber) return;
    const value = Math.round(weather.clock / weatherAt.period * 100);
    const phaseName = stages[weather.phase].querySelector(`[data-copy="${language}"]`).textContent;
    const description = phaseName + " · " + value + "%";
    if (scrubber.valueAsNumber !== value) scrubber.valueAsNumber = value;
    if (scrubber.getAttribute("aria-valuetext") !== description) {
      scrubber.setAttribute("aria-valuetext", description);
      percent.textContent = value + "%";
    }
  }

  function drawLandscape(elapsed) {
    const weather = weatherAt(scenarioClock, layers.rain);
    const language = document.documentElement.dataset.language === "en" ? "en" : "zh";
    syncTimeline(weather, language);
    if (!serviceModel && window.createBayAreaServiceModel) {
      serviceModel = window.createBayAreaServiceModel(window.bayAreaGeography, weatherAt);
    }
    const model = serviceModel?.sample(weather);
    const options = {
      zoom: mapZoom, time: mapTime, elapsed, weather, model, opacity: sceneOpacity, layers, language, ratio: pixelRatio,
      insets: mapInsets, inspect: Boolean(explorer?.open), city: cityExplorer?.selected
    };
    const targets = window.drawBayAreaScene(context, { width: viewportWidth, height: viewportHeight }, options);
    cityExplorer?.positionPins(targets);
    if (options.inspect) cityExplorer?.paint(options, serviceModel);
  }

  function paint(now) {
    frame = 0;
    if (document.hidden) return;
    const moving = !motion.matches && !loopsPaused && Boolean(hero);
    const transition = progress > 0 && progress < 1;
    if (viewportChanged || layoutChanged || now - lastPaint >= (transition || seek || explorer?.open ? 15 : 31)) {
      if (viewportChanged) measureViewport();
      if (layoutChanged) measureLayout();
      const elapsed = moving && previousTick != null ? Math.min((now - previousTick) / 1000, .09) : 0;
      previousTick = moving ? now : undefined;
      loopTime += elapsed;
      const mapElapsed = sceneOpacity > .06 ? elapsed : 0;
      mapTime += mapElapsed;
      if (seek) {
        const f = motion.matches || loopsPaused ? 1 : smoothStep(0, 760, now - seek.start);
        scenarioClock = seek.from + (seek.to - seek.from) * f;
        if (f >= 1) seek = undefined;
      } else if (weatherAt && playsScenario() && mapElapsed) scenarioClock = (scenarioClock + mapElapsed) % weatherAt.period;
      if (viewportWidth && viewportHeight) {
        context.clearRect(0, 0, viewportWidth, viewportHeight);
        if (sceneOpacity < .86) drawAmbient();
        if (hasMap && sceneOpacity > .015) drawLandscape(mapElapsed);
        if (portraitGrid && !explorer?.open && !motion.matches) {
          portraitGrid.paint(context, bounds, progress, loopTime);
        }
        context.globalAlpha = 1;
      }
      lastPaint = now;
    }
    if (moving && hero) schedule();
  }

  function setLayer(layer, enabled) {
    if (layer === "rain" && !enabled) seek = undefined;
    layers[layer] = enabled;
    for (const button of layerButtons) {
      if (button.dataset.bayLayer === layer) button.setAttribute("aria-pressed", String(enabled));
    }
    syncReplay();
    updateLayout();
  }

  function playsScenario() {
    return scenarioPlaying && layers.rain && !loopsPaused && !motion.matches;
  }

  function syncReplay() {
    if (!replay) return;
    const playing = playsScenario();
    replay.hidden = motion.matches;
    replay.querySelector("[data-atlas-play]").hidden = playing;
    replay.querySelector("[data-atlas-pause]").hidden = !playing;
  }

  function setPaused(paused) {
    loopsPaused = paused;
    if (loopControl) {
      loopControl.classList.toggle("is-paused", paused);
      loopControl.querySelector("[data-motion-pause]").hidden = paused;
      loopControl.querySelector("[data-motion-play]").hidden = !paused;
    }
    previousTick = undefined;
    document.dispatchEvent(new CustomEvent("portfolio-motion", { detail: { paused } }));
    syncReplay();
    updateLayout();
  }

  function selectStage(phase) {
    const to = weatherAt.examples[phase];
    if (motion.matches || loopsPaused) scenarioClock = to;
    else seek = { from: scenarioClock, to, start: performance.now() };
    updateLayout();
  }

  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("portfolio-map-data", updateLayout);
  if (hero) window.addEventListener("scroll", updateLayout, { passive: true });
  if (portrait) portrait.addEventListener("load", updateLayout);
  if (hasMap && mapButton && explorer && typeof explorer.showModal === "function") {
    mapButton.hidden = false;
    mapButton.addEventListener("click", () => {
      explorer.showModal();
      if (!motion.matches) backdrop.animate?.([{opacity:.42},{opacity:1}], {duration:460, easing:"ease-out"});
      document.body.classList.add("atlas-inspect");
      resize();
    });
    explorer.querySelector("[data-atlas-close]").addEventListener("click", () => explorer.close());
    explorer.addEventListener("close", () => {
      document.body.classList.remove("atlas-inspect");
      if (!motion.matches) document.querySelector(".site-main")?.animate?.([{opacity:0},{opacity:1}], {duration:340, easing:"ease-out"});
      resize();
      requestAnimationFrame(() => mapButton.focus({ preventScroll: true }));
    });
    for (const button of stages) {
      button.addEventListener("click", () => {
        if (!layers.rain) setLayer("rain", true);
        selectStage(Number(button.dataset.atlasStage));
      });
    }
    syncReplay();
    replay.addEventListener("click", () => {
      seek = undefined;
      scenarioPlaying = !playsScenario();
      if (scenarioPlaying) {
        if (scenarioClock >= weatherAt.period) scenarioClock = 0;
        if (!layers.rain) setLayer("rain", true);
        if (loopsPaused) setPaused(false);
      }
      syncReplay();
      updateLayout();
    });
    scrubber.addEventListener("input", () => {
      seek = undefined;
      scenarioPlaying = false;
      scenarioClock = scrubber.valueAsNumber / 100 * weatherAt.period;
      if (!layers.rain) setLayer("rain", true);
      syncReplay();
      updateLayout();
    });
  }

  if (settings && hasMap) {
    settings.hidden = false;
    for (const button of layerButtons) {
      button.addEventListener("click", () => setLayer(button.dataset.bayLayer, !layers[button.dataset.bayLayer]));
    }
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

  if (loopControl) {
    loopControl.hidden = motion.matches;
    loopControl.addEventListener("click", () => setPaused(!loopsPaused));
  }

  motion.addEventListener("change", () => {
    if (loopControl) loopControl.hidden = motion.matches;
    syncReplay();
    updateLayout();
  });
  document.addEventListener("visibilitychange", () => {
    previousTick = undefined;
    if (document.hidden && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      updateLayout();
    }
  });
  schedule();
})();
