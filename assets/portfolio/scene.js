(() => {
  "use strict";

  const canvas = document.querySelector("[data-site-scene]");
  const context = canvas?.getContext("2d");
  if (!context) return;

  const stage = document.querySelector("[data-portrait-stage]");
  const portrait = stage?.querySelector("img");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const columns = 32;
  const rows = 40;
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
  let frame = 0;
  let lastPaint = -Infinity;
  let viewportWidth = 0;
  let viewportHeight = 0;
  let bounds;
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

      cells.push({
        x, y, opacity,
        color: `rgb(${Math.round(14 + red * .65)}, ${Math.round(39 + green * .74)}, ${Math.round(51 + blue * .76)})`,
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

  function measurePortrait() {
    layoutChanged = false;
    if (!stage) return;
    if (motion.matches || !cells.length) {
      progress = 0;
      stage.style.removeProperty("--portrait-fade");
      return;
    }

    bounds = stage.getBoundingClientRect();
    const distance = Math.max(175, Math.min(415, bounds.height * .72, viewportHeight * .53));
    progress = clamp((window.scrollY - 12) / distance);
    stage.style.setProperty("--portrait-fade", smoothStep(.045, .47, progress).toFixed(3));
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

  function drawPortrait(time) {
    if (!bounds || !progress) return;
    const appearing = smoothStep(.028, .27, progress);
    const spread = smoothStep(.33, 1, progress);
    const sweep = Math.sin(spread * Math.PI);
    const tile = bounds.width / columns;
    const particles = progress === 1 ? displacedCells : cells;

    for (const particle of particles) {
      const fading = 1 - smoothStep(.57 + particle.delay * .15, .92 + particle.delay * .08, progress);
      const opacity = appearing * particle.opacity * (.92 * fading + (particle.stays ? .25 * spread : 0));
      if (opacity < .012) continue;

      const startX = bounds.left + particle.x * bounds.width;
      const startY = bounds.top + particle.y * bounds.height;
      const endX = particle.targetX * viewportWidth;
      const endY = particle.targetY * viewportHeight;
      const x = interpolate(startX, endX, spread) + sweep * Math.cos(particle.phase) * 54 + spread * Math.sin(time * .37 + particle.phase) * 10;
      const y = interpolate(startY, endY, spread) + sweep * Math.sin(particle.phase) * 36 + spread * Math.cos(time * .44 + particle.phase) * 12;
      const size = interpolate(tile * .88, particle.size, spread);
      context.fillStyle = particle.color;
      context.globalAlpha = opacity;
      context.fillRect(x - size / 2, y - size / 2, size, size);
    }
  }

  function paint(now) {
    frame = 0;
    if (document.hidden) return;
    const transition = progress > 0 && progress < 1;
    if (viewportChanged || layoutChanged || now - lastPaint >= (transition ? 15 : 32)) {
      if (viewportChanged) measureViewport();
      if (layoutChanged) measurePortrait();
      if (viewportWidth && viewportHeight) {
        const time = motion.matches ? 0 : now / 1000;
        context.clearRect(0, 0, viewportWidth, viewportHeight);
        drawAmbient(time);
        if (!motion.matches) drawPortrait(time);
        context.globalAlpha = 1;
      }
      lastPaint = now;
    }
    if (!motion.matches) schedule();
  }

  window.addEventListener("resize", () => {
    viewportChanged = true;
    updateLayout();
  }, { passive: true });
  if (stage) {
    window.addEventListener("scroll", () => {
      if (!motion.matches) updateLayout();
    }, { passive: true });
    portrait.addEventListener("load", samplePortrait);
    if (portrait.complete) samplePortrait();
  }
  motion.addEventListener("change", updateLayout);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      updateLayout();
    }
  });
  schedule();
})();
