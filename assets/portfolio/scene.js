(() => {
  "use strict";

  const canvas = document.querySelector("[data-site-scene]");
  const context = canvas?.getContext("2d");
  if (!context) return;

  const stage = document.querySelector("[data-portrait-stage]");
  const portrait = stage?.querySelector("img");
  const hero = document.querySelector(".hero");
  const header = document.querySelector(".site-header");
  const drawBayArea = window.drawBayAreaScene;
  const settings = document.querySelector("[data-motion-settings]");
  const loopControl = settings?.querySelector("[data-research-motion]");
  const hasLandscape = typeof drawBayArea === "function" && Boolean(hero);
  const layers = { mobility: true, poi: true, rain: true };
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const columns = 36;
  const rows = 45;
  const clamp = (value) => Math.max(0, Math.min(1, value));
  const interpolate = (start, end, progress) => start + (end - start) * progress;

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

  let cells = [];
  let displacedCells = [];
  let gridImage;
  let frame = 0;
  let lastPaint = -Infinity;
  let viewportWidth = 0;
  let viewportHeight = 0;
  let bounds;
  let placement;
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

  function samplePortrait() {
    if (!portrait?.naturalWidth) return;
    const sample = document.createElement("canvas");
    sample.width = columns;
    sample.height = rows;
    const sampleContext = sample.getContext("2d", { willReadFrequently: true });
    if (!sampleContext) return;

    let pixels;
    try {
      sampleContext.drawImage(portrait, 0, 0, columns, rows);
      pixels = sampleContext.getImageData(0, 0, columns, rows).data;
    } catch {
      return;
    }

    const cellRandom = randomSequence(9823);
    const pixelScale = 4;
    gridImage = document.createElement("canvas");
    gridImage.width = columns * pixelScale;
    gridImage.height = rows * pixelScale;
    const gridContext = gridImage.getContext("2d");
    cells = [];
    for (let index = 0; index < columns * rows; index++) {
      const x = (index % columns + .5) / columns;
      const y = (Math.floor(index / columns) + .5) / rows;
      const distance = Math.hypot((x - .57) / .6, (y - .43) / .67);
      const edge = (1 - smoothStep(.57, 1.04, distance)) * (1 - smoothStep(.78, 1, y));
      const [red, green, blue] = pixels.subarray(index * 4, index * 4 + 3);
      const light = (.21 * red + .72 * green + .07 * blue) / 255;
      const opacity = edge * (.26 + light * .78);
      if (opacity < .05) continue;

      const intensity = Math.pow(clamp((light - .11) / .51), .9) * (.88 + .12 * x - .06 * y);
      const photoColor = [Math.round(14 + red * .65), Math.round(39 + green * .74), Math.round(51 + blue * .76)];
      const blueColor = [Math.round(15 + intensity * 107), Math.round(48 + intensity * 155), Math.round(93 + intensity * 162)];
      const gridOpacity = edge * (.16 + clamp(light * 1.85) * .84);
      if (gridContext) {
        gridContext.fillStyle = `rgb(${blueColor.join(",")})`;
        gridContext.globalAlpha = gridOpacity;
        gridContext.fillRect((index % columns) * pixelScale + .5, Math.floor(index / columns) * pixelScale + .5, 3, 3);
      }
      cells.push({
        x, y, opacity, gridOpacity, photoColor, blueColor,
        color: `rgb(${photoColor.join(",")})`,
        targetX: cellRandom(), targetY: cellRandom(),
        phase: cellRandom() * Math.PI * 2, size: 1.3 + cellRandom() * 2.6,
        delay: cellRandom(), stays: cellRandom() < .065
      });
    }
    displacedCells = cells.filter((cell) => cell.stays);
    updateLayout();
  }

  function measureViewport() {
    viewportWidth = canvas.clientWidth;
    viewportHeight = canvas.clientHeight;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(viewportWidth * scale));
    canvas.height = Math.max(1, Math.round(viewportHeight * scale));
    context.setTransform(scale, 0, 0, scale, 0, 0);
    viewportChanged = false;
  }

  function measureLayout() {
    layoutChanged = false;
    if (!hero) return;
    const distance = Math.max(275, Math.min(685, hero.offsetHeight * .81));
    progress = clamp((window.scrollY - 12) / distance);
    if (stage) {
      bounds = stage.getBoundingClientRect();
      if (motion.matches || !cells.length) stage.style.removeProperty("--portrait-fade");
      else stage.style.setProperty("--portrait-fade", smoothStep(.038, .37, progress).toFixed(3));
    }

    if (hasLandscape) {
      const headerEdge = header?.offsetHeight || 0;
      const compact = viewportWidth <= 650;
      const center = headerEdge + (viewportHeight - headerEdge) * (compact ? .33 : .25);
      const mapWidth = Math.min(viewportWidth * .56, 680);
      const mapHeight = mapWidth * 365 / 600;
      const gridWidth = Math.min(viewportWidth * .35, 355);
      const gridHeight = gridWidth * 1.25;
      placement = {
        map: { left: Math.max(4, (viewportWidth - 1280) / 2), top: Math.max(headerEdge + 8, center - mapHeight * .5), width: mapWidth, height: mapHeight },
        grid: { left: viewportWidth * .972 - gridWidth, top: Math.max(headerEdge - 20, center - gridHeight * .53), width: gridWidth, height: gridHeight },
        opacity: .63 * smoothStep(.29, .88, progress)
      };
    }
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

  function drawGridPortrait() {
    const target = placement?.grid;
    if (!gridImage || !target?.width || target.top > viewportHeight || target.top + target.height < 0) return;
    context.globalAlpha = placement.opacity;
    context.imageSmoothingEnabled = false;
    context.drawImage(gridImage, target.left, target.top, target.width, target.height);
    context.imageSmoothingEnabled = true;
    context.globalAlpha = 1;
  }

  function drawPortrait(time) {
    if (placement && (motion.matches || progress === 1)) {
      drawGridPortrait();
      return;
    }
    if (motion.matches) return;
    if (!bounds || !progress) return;
    const appearing = smoothStep(.018, .22, progress);
    const spread = smoothStep(.23, .64, progress);
    const target = placement?.grid;
    const reform = target ? smoothStep(.58, 1, progress) : 0;
    const sweep = Math.sin(spread * Math.PI);
    const tile = bounds.width / columns;
    const particles = progress === 1 ? displacedCells : cells;

    for (const particle of particles) {
      const fading = 1 - smoothStep(.50 + particle.delay * .16, .82 + particle.delay * .16, progress);
      const dispersedOpacity = particle.opacity * (.92 * fading + (particle.stays ? .25 * spread : 0));
      const opacity = appearing * interpolate(dispersedOpacity, particle.gridOpacity * (placement?.opacity || 0), reform);
      if (opacity < .012) continue;

      const startX = bounds.left + particle.x * bounds.width;
      const startY = bounds.top + particle.y * bounds.height;
      const endX = particle.targetX * viewportWidth;
      const endY = particle.targetY * viewportHeight;
      let x = interpolate(startX, endX, spread) + sweep * Math.cos(particle.phase) * 54 + spread * Math.sin(time * .37 + particle.phase) * 10;
      let y = interpolate(startY, endY, spread) + sweep * Math.sin(particle.phase) * 36 + spread * Math.cos(time * .44 + particle.phase) * 12;
      let size = interpolate(tile * .88, particle.size, spread);
      if (target) {
        x = interpolate(x, target.left + particle.x * target.width, reform);
        y = interpolate(y, target.top + particle.y * target.height, reform);
        size = interpolate(size, target.width / columns * .75, reform);
      }
      const tones = reform && particle.photoColor.map((channel, index) => Math.round(interpolate(channel, particle.blueColor[index], reform)));
      context.fillStyle = tones ? `rgb(${tones.join(",")})` : particle.color;
      context.globalAlpha = opacity;
      context.fillRect(x - size / 2, y - size / 2, size, size);
    }
    context.globalAlpha = 1;
  }

  function drawLandscape(now) {
    const box = placement?.map;
    const visible = box?.width && placement.opacity > .015 && box.top < viewportHeight && box.top + box.height > 0;
    if (!visible || loopsPaused || motion.matches) {
      lastMapPaint = null;
    } else {
      if (lastMapPaint !== null) mapTime += Math.min((now - lastMapPaint) / 1000, .09);
      lastMapPaint = now;
    }
    if (visible) {
      const language = document.documentElement.dataset.language === "en" ? "en" : "zh";
      drawBayArea(context, box, motion.matches ? 5.25 : mapTime, placement.opacity, layers, language);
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
        drawPortrait(time);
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
  if (portrait) {
    portrait.addEventListener("load", samplePortrait);
    if (portrait.complete) samplePortrait();
  }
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
