(() => {
  "use strict";

  const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
  const mix = (a, b, weight) => a + (b - a) * weight;

  function smooth(start, end, value) {
    const t = clamp((value - start) / (end - start));
    return t * t * (3 - 2 * t);
  }

  function seededRandom(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function lightness(red, green, blue) {
    return (.2126 * red + .7152 * green + .0722 * blue) / 255;
  }

  function blueTones(level) {
    return [14 + 96 * level, 42 + 141 * level, 72 + 171 * level];
  }

  function sample(image, width, height, pitch, box) {
    const grid = document.createElement("canvas");
    grid.width = Math.max(1, Math.ceil(width / pitch));
    grid.height = Math.max(1, Math.ceil(height / pitch));
    const context = grid.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    context.drawImage(image, box.x / pitch, box.y / pitch, box.width / pitch, box.height / pitch);
    return context.getImageData(0, 0, grid.width, grid.height);
  }

  function squareTexture(data, tile, shade) {
    // Align the squares and their gutters to physical pixels to avoid moiré on small screens.
    const canvas = document.createElement("canvas");
    canvas.width = data.width * tile;
    canvas.height = data.height * tile;
    const context = canvas.getContext("2d");
    if (!context) return;
    const output = context.createImageData(canvas.width, canvas.height);
    const { data: pixels, width, height } = data;
    const target = output.data;
    const stride = canvas.width * 4;
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const source = (row * width + col) * 4;
        const alpha = pixels[source + 3];
        if (!alpha) continue;
        const [red, green, blue, opacity] = shade(pixels[source], pixels[source + 1], pixels[source + 2], col, row);
        const offset = row * tile * stride + col * tile * 4;
        const noise = ((Math.imul(col + 1, 45567) ^ Math.imul(row + 1, 17839)) & 15) / 15;
        for (let y = 0; y < tile; y++) {
          for (let x = 0; x < tile; x++) {
            const index = offset + y * stride + x * 4;
            const coverage = tile === 1 ? .68 + noise * .24 : (x === tile - 1 || y === tile - 1 ? .20 : 1);
            target[index] = red;
            target[index + 1] = green;
            target[index + 2] = blue;
            target[index + 3] = opacity * alpha * coverage;
          }
        }
      }
    }
    context.putImageData(output, 0, 0);
    return canvas;
  }

  function makeScatter(data) {
    const random = seededRandom(9823);
    const particles = [];
    const attempts = Math.min(3900, data.width * data.height);
    for (let i = 0; i < attempts; i++) {
      const x = random(), y = random();
      const index = (Math.floor(y * data.height) * data.width + Math.floor(x * data.width)) * 4;
      const r = data.data[index], g = data.data[index + 1], b = data.data[index + 2];
      const level = lightness(r, g, b);
      const edge = smooth(0, .2, x) * (1 - smooth(.79, 1, x)) * smooth(0, .18, y) * (1 - smooth(.72, 1, y));
      if (edge < .12 || level < .08) continue;
      const tone = blueTones(smooth(.06, .69, level)).map(Math.round).join(",");
      particles.push({
        x, y, fieldX: random(), fieldY: random(), phase: random() * Math.PI * 2,
        opacity: edge * (.36 + level * .58), size: .48 + random() * .44,
        color: "rgb(" + [r, g, b].join(",") + ")", blue: "rgb(" + tone + ")"
      });
    }
    return particles;
  }

  window.createPortraitGrid = function createPortraitGrid(portrait) {
    let cached;
    let geometry;

    function fit(viewWidth, viewHeight, bounds, pixelRatio) {
      if (!portrait.naturalWidth || !viewWidth || !viewHeight || !bounds?.width) return;
      const key = [viewWidth, viewHeight, bounds.width, bounds.height, pixelRatio, portrait.currentSrc].join("/");
      if (key === geometry) return;
      geometry = key;
      const tile = Math.max(1, Math.floor(Math.min(2.35, Math.max(1.4, viewWidth / 420)) * pixelRatio));
      const pitch = tile / pixelRatio;
      try {
        const hero = sample(portrait, bounds.width, bounds.height, pitch, {
          x: 0, y: 0, width: bounds.width, height: bounds.height
        });
        if (!hero) return;
        const mosaic = squareTexture(hero, tile, (r, g, b, col, row) => {
          const x = (col + .5) / hero.width, y = (row + .5) / hero.height;
          const edge = smooth(0, .18, x) * (1 - smooth(.8, 1, x)) * smooth(0, .17, y) * (1 - smooth(.66, 1, y));
          return [r * .78 + 12, g * .80 + 16, b * .74 + 33, .92 * edge];
        });
        if (!mosaic) return;
        cached = { viewWidth, viewHeight, pitch, pixelRatio, mosaic, scatter: makeScatter(hero) };
      } catch {
        cached = undefined;
      }
    }

    function paint(context, bounds, progress, time) {
      if (!cached || !bounds || progress <= 0 || progress >= .76) return;
      const { viewWidth, viewHeight, pitch, mosaic, pixelRatio, scatter } = cached;

      const mosaicOpacity = smooth(.015, .22, progress) * (1 - smooth(.21, .47, progress));
      if (mosaicOpacity > .01 && bounds.bottom > 0) {
        context.globalAlpha = mosaicOpacity;
        context.imageSmoothingEnabled = false;
        context.drawImage(mosaic, bounds.left, bounds.top, mosaic.width / pixelRatio, mosaic.height / pixelRatio);
      }

      const spread = smooth(.15, .54, progress);
      const sweep = Math.sin(Math.PI * spread);
      const tint = smooth(.37, .88, spread);
      const visible = smooth(.105, .31, progress) * (1 - smooth(.46, .76, progress));
      for (const point of scatter) {
        const alpha = point.opacity * visible;
        if (alpha < .013) continue;
        const fromX = bounds.left + point.x * bounds.width;
        const fromY = bounds.top + point.y * bounds.height;
        const x = mix(fromX, point.fieldX * viewWidth, spread) + sweep * Math.cos(point.phase) * 91
          + spread * Math.sin(time + point.phase) * 6;
        const y = mix(fromY, point.fieldY * viewHeight, spread) + sweep * Math.sin(point.phase) * 71;
        const size = pitch * point.size;
        context.globalAlpha = alpha;
        if (tint < 1) {
          context.globalAlpha = alpha * (1-tint);
          context.fillStyle = point.color;
          context.fillRect(x, y, size, size);
        }
        if (tint > 0) {
          context.globalAlpha = alpha * tint;
          context.fillStyle = point.blue;
          context.fillRect(x, y, size, size);
        }
      }
      context.globalAlpha = 1;
    }

    return { fit, paint, get ready() { return Boolean(cached); } };
  };
})();
