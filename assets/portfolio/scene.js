(() => {
  "use strict";

  const canvas = document.querySelector("[data-site-scene]");
  const context = canvas?.getContext("2d");
  if (!context) return;

  const backdrop = canvas.parentElement;
  const hero = document.querySelector(".hero");
  const stage = document.querySelector("[data-portrait-stage]");
  const portrait = stage?.querySelector("img");
  const avatar = document.querySelector("[data-portrait-dock]");
  const portraitGrid = portrait && avatar && window.createPortraitGrid?.(portrait, avatar);
  const settings = document.querySelector("[data-motion-settings]");
  const loopControl = settings?.querySelector("[data-research-motion]");
  const dock = document.querySelector("[data-atlas-dock]");
  const mapButton = dock?.querySelector("[data-atlas-open]");
  const explorer = document.querySelector("[data-atlas-explorer]");
  const panel = explorer?.querySelector(".atlas-panel");
  const monitor = explorer?.querySelector(".atlas-metrics");
  const attribution = document.querySelector("[data-atlas-attribution]");
  const metricLabels = [...document.querySelectorAll("[data-atlas-metric]")];
  const trend = explorer?.querySelector("[data-atlas-trend]");
  const chart = trend?.getContext("2d");
  const delivery = explorer?.querySelector("[data-atlas-delivery]");
  const inset = explorer?.querySelector("[data-atlas-delivery-canvas]");
  const insetContext = inset?.getContext("2d");
  const replay = explorer?.querySelector("[data-atlas-auto]");
  const stages = [...document.querySelectorAll("[data-atlas-stage]")];
  const phaseLabels = [...document.querySelectorAll("[data-atlas-phase]")];
  const layerButtons = [...document.querySelectorAll("[data-bay-layer]")];
  const hasMap = Boolean(hero && window.drawBayAreaScene && window.bayAreaWeather);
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
  let sceneOpacity = 0;
  let mapZoom = 0;
  let mapInsets;
  let serviceModel;
  let lastTrend;
  let progress = 0;
  let loopTime = 0;
  let mapTime = 0;
  let loopsPaused = false;
  let heldPhase = null;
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
    const showDock = progress > .60;
    if (dock) {
      dock.classList.toggle("is-visible", showDock);
      dock.inert = !showDock;
    }

    if (attribution) attribution.hidden = !showDock || inspecting;

    if (stage) {
      bounds = stage.getBoundingClientRect();
      portraitGrid?.fit(viewportWidth, viewportHeight, bounds, pixelRatio);
      if (reduced || !portraitGrid?.ready) stage.style.removeProperty("--portrait-fade");
      else stage.style.setProperty("--portrait-fade", smoothStep(.035, .31, progress).toFixed(3));
    }

    const reveal = inspecting || reduced ? Number(inspecting || progress >= .55) : smoothStep(.19, .90, progress);
    sceneOpacity = inspecting ? 1 : .96 * reveal;
    mapZoom = inspecting || reduced ? 1 : smoothStep(.19, .98, progress);
    mapInsets = inspecting && viewportWidth <= 700
      ? {
        top: panel.getBoundingClientRect().bottom + 12,
        bottom: Math.max((delivery.hidden ? 0 : delivery.offsetHeight), monitor.offsetHeight + 34) + 35
      }
      : undefined;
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
    for (const button of stages) button.classList.toggle("is-current", Number(button.dataset.atlasStage) === phase);
    if (mapInsets) updateLayout();
  }

  function drawInset(options) {
    if (!insetContext || !explorer.open || !layers.logistics) return;
    const width = inset.clientWidth, height = inset.clientHeight;
    if (!width || !height) return;
    const columns = Math.round(width * pixelRatio), rows = Math.round(height * pixelRatio);
    if (inset.width !== columns || inset.height !== rows) {
      inset.width = columns;
      inset.height = rows;
    }
    insetContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    window.drawBayDeliveryDetail(insetContext, { width, height }, options);
  }

  function drawMetrics(sample, weather) {
    if (!explorer?.open) return;
    const values = {
      delivery: 1 - sample.unserved, visits: sample.visits, rerouted: sample.rerouted, unserved: sample.unserved
    };
    for (const label of metricLabels) {
      const value = Math.round(values[label.dataset.atlasMetric] * 100) + "%";
      if (value !== label.textContent) label.textContent = value;
    }

    const width = trend?.clientWidth, height = trend?.clientHeight;
    if (!chart || !width || !height) return;
    const clock = layers.rain ? weather.clock : 0;
    const key = [width, height, pixelRatio, Math.round(clock * 5), values.delivery, values.visits].join(":");
    if (key === lastTrend) return;
    lastTrend = key;
    const w = Math.round(width * pixelRatio), h = Math.round(height * pixelRatio);
    if (trend.width !== w || trend.height !== h) {
      trend.width = w;
      trend.height = h;
    }
    chart.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    chart.clearRect(0, 0, width, height);
    const y = (value) => 7 + (1 - clamp(value)) * (height - 12) / .65;
    const inset = 4;
    chart.strokeStyle = "#41596c";
    chart.lineWidth = 1;
    chart.setLineDash([2.5, 3.5]);
    chart.beginPath();
    chart.moveTo(inset, y(1));
    chart.lineTo(width - inset, y(1));
    chart.stroke();
    chart.setLineDash([]);

    for (const [name, color] of [["delivery", "#81e9c5"], ["visits", "#89c9ff"]]) {
      chart.beginPath();
      serviceModel.series.forEach((snapshot, index) => {
        const x = inset + index * (width - inset * 2) / (serviceModel.series.length - 1);
        const level = Math.min(height - 4, y(snapshot[name]));
        if (index === 0) chart.moveTo(x, level);
        else chart.lineTo(x, level);
      });
      chart.strokeStyle = color;
      chart.lineWidth = 1.55;
      chart.stroke();
      chart.fillStyle = color;
      chart.beginPath();
      chart.arc(inset + clock / serviceModel.period * (width - inset * 2), Math.min(height - 4, y(values[name])), 2.8, 0, Math.PI * 2);
      chart.fill();
    }
  }

  function drawLandscape() {
    const pausedByPreference = motion.matches && heldPhase === null;
    const weather = window.bayAreaWeather(mapTime, layers.rain, pausedByPreference ? 2 : heldPhase);
    syncPhase(weather.phase);
    const language = document.documentElement.dataset.language === "en" ? "en" : "zh";
    if (!serviceModel && window.createBayAreaServiceModel) {
      serviceModel = window.createBayAreaServiceModel(window.bayAreaGeography, window.bayAreaWeather);
    }
    const model = serviceModel?.sample(weather);
    const options = {
      zoom: mapZoom, time: mapTime, weather, model, opacity: sceneOpacity, layers, language, ratio: pixelRatio, insets: mapInsets
    };
    window.drawBayAreaScene(context, { width: viewportWidth, height: viewportHeight }, options);
    drawInset(options);
    if (model) drawMetrics(model, weather);
  }

  function paint(now) {
    frame = 0;
    if (document.hidden) return;
    const moving = !motion.matches && !loopsPaused;
    const transition = progress > 0 && progress < 1;
    if (viewportChanged || layoutChanged || now - lastPaint >= (transition ? 15 : 32)) {
      if (viewportChanged) measureViewport();
      if (layoutChanged) measureLayout();
      const elapsed = moving && previousTick != null ? Math.min((now - previousTick) / 1000, .09) : 0;
      previousTick = moving ? now : undefined;
      loopTime += elapsed;
      if (sceneOpacity > .06) mapTime += elapsed;
      if (viewportWidth && viewportHeight) {
        context.clearRect(0, 0, viewportWidth, viewportHeight);
        if (sceneOpacity < .86) drawAmbient();
        if (hasMap && sceneOpacity > .015) drawLandscape();
        if (portraitGrid && !explorer?.open) {
          portraitGrid.paint(context, bounds, avatar.getBoundingClientRect(), progress, loopTime, motion.matches);
        }
        context.globalAlpha = 1;
      }
      lastPaint = now;
    }
    if (moving) schedule();
  }

  function setLayer(layer, enabled) {
    layers[layer] = enabled;
    for (const button of layerButtons) {
      if (button.dataset.bayLayer === layer) button.setAttribute("aria-pressed", String(enabled));
    }
    if (layer === "logistics" && delivery) delivery.hidden = !enabled;
    if (layer === "rain" && !enabled && heldPhase !== null) selectStage(0);
    syncReplay();
    updateLayout();
  }

  function syncReplay() {
    if (replay) replay.setAttribute("aria-pressed", String(heldPhase === null && layers.rain && !loopsPaused && !motion.matches));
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
    heldPhase = phase;
    for (const button of stages) button.setAttribute("aria-pressed", String(Number(button.dataset.atlasStage) === phase));
    syncReplay();
    updateLayout();
  }

  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("portfolio-map-data", updateLayout);
  if (hero) window.addEventListener("scroll", updateLayout, { passive: true });
  if (portrait) portrait.addEventListener("load", updateLayout);
  if (hasMap && mapButton && explorer && typeof explorer.showModal === "function") {
    dock.hidden = false;
    mapButton.addEventListener("click", () => {
      explorer.showModal();
      document.body.classList.add("atlas-inspect");
      resize();
    });
    explorer.querySelector("[data-atlas-close]").addEventListener("click", () => explorer.close());
    explorer.addEventListener("close", () => {
      document.body.classList.remove("atlas-inspect");
      resize();
      requestAnimationFrame(() => mapButton.focus({ preventScroll: true }));
    });
    for (const button of stages) {
      button.addEventListener("click", () => {
        if (!layers.rain) setLayer("rain", true);
        selectStage(Number(button.dataset.atlasStage));
      });
    }
    replay.hidden = motion.matches;
    replay.addEventListener("click", () => {
      if (heldPhase === null && layers.rain && !loopsPaused) {
        selectStage(visiblePhase < 0 ? 0 : visiblePhase);
        return;
      }
      mapTime = 0;
      if (!layers.rain) setLayer("rain", true);
      if (loopsPaused) setPaused(false);
      selectStage(null);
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
    if (replay) replay.hidden = motion.matches;
    selectStage(heldPhase);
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
