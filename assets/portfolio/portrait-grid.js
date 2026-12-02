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

  function makeGlints(data, pitch) {
    const random = seededRandom(13521);
    const glints = [];
    const attempts = 1050;
    for (let i = 0; i < attempts; i++) {
      const col = Math.floor(random() * data.width);
      const row = Math.floor(random() * data.height);
      const pixel = (row * data.width + col) * 4;
      const luma = lightness(data.data[pixel], data.data[pixel + 1], data.data[pixel + 2]);
      if (!data.data[pixel + 3] || luma * .9 + random() * .34 < .30) continue;
      glints.push({
        x: col * pitch, y: row * pitch, phase: random() * Math.PI * 2,
        speed: .5 + random() * 1.4, energy: .24 + luma * .76
      });
    }
    return glints;
  }

  function portraitCrop(width, height, aspect) {
    const photoWidth = Math.max(width * 1.34, height * aspect * 1.52);
    const photoHeight = photoWidth / aspect;
    const focusX = width / height < .43 ? .81 : .69;
    return {
      x: clamp(width * focusX - photoWidth * .635, width - photoWidth, 0),
      y: clamp(height * .43 - photoHeight * .455, height - photoHeight, 0),
      width: photoWidth, height: photoHeight
    };
  }

  window.createPortraitGrid = function createPortraitGrid(portrait) {
    let cached;
    let geometry;

    function fit(viewWidth, viewHeight, bounds, pixelRatio) {
      if (!portrait.naturalWidth || !viewWidth || !viewHeight || !bounds?.width) return;
      const key = [viewWidth, viewHeight, bounds.width, bounds.height, pixelRatio, portrait.currentSrc].join("/");
      if (key === geometry) return;
      geometry = key;
      // Screen-space pitch keeps the enlarged portrait finer than the former 36-column texture.
      const tile = Math.max(1, Math.floor(Math.min(2.55, viewWidth / 340) * pixelRatio));
      const pitch = tile / pixelRatio;
      const half = Math.round(viewWidth * pixelRatio / 2) / pixelRatio;
      const rightWidth = viewWidth - half;
      const crop = portraitCrop(rightWidth, viewHeight, portrait.naturalWidth / portrait.naturalHeight);
      try {
        const zoomed = sample(portrait, rightWidth, viewHeight, pitch, crop);
        const hero = sample(portrait, bounds.width, bounds.height, pitch, {
          x: 0, y: 0, width: bounds.width, height: bounds.height
        });
        if (!zoomed || !hero) return;
        const mosaic = squareTexture(hero, tile, (r, g, b, col, row) => {
          const x = (col + .5) / hero.width, y = (row + .5) / hero.height;
          const edge = smooth(0, .18, x) * (1 - smooth(.8, 1, x)) * smooth(0, .17, y) * (1 - smooth(.66, 1, y));
          return [r * .78 + 12, g * .80 + 16, b * .74 + 33, .92 * edge];
        });
        const texture = squareTexture(zoomed, tile, (r, g, b, col) => {
          const light = lightness(r, g, b);
          const level = Math.pow(clamp((light - .075) / .62), .85);
          const [red, green, blue] = blueTones(level);
          const blend = .23 + .77 * smooth(0, .19, col / zoomed.width);
          return [red, green, blue, (.40 + level * .60) * blend];
        });
        if (mosaic && texture) {
          cached = {
            viewWidth, viewHeight, half, rightWidth, pitch, pixelRatio, crop, mosaic, texture,
            scatter: makeScatter(hero), glints: makeGlints(zoomed, pitch)
          };
        }
      } catch {
        // A cross-origin image without pixel access should keep the original portrait visible.
        cached = undefined;
      }
    }

    function paintTexture(context, opacity, time, animated) {
      const { half, rightWidth, viewHeight, pitch, pixelRatio, texture, glints } = cached;
      if (opacity <= 0) return;
      context.save();
      context.beginPath();
      context.rect(half, 0, rightWidth, viewHeight);
      context.clip();

      const wash = context.createLinearGradient(half, 0, half + rightWidth, 0);
      wash.addColorStop(0, "rgba(12, 36, 58, 0)");
      wash.addColorStop(.31, "rgba(15, 36, 62, .56)");
      wash.addColorStop(1, "rgba(12, 29, 50, .72)");
      context.globalAlpha = opacity;
      context.fillStyle = wash;
      context.fillRect(half, 0, rightWidth, viewHeight);
      context.imageSmoothingEnabled = false;
      context.drawImage(texture, half, 0, texture.width / pixelRatio, texture.height / pixelRatio);

      if (animated) {
        context.fillStyle = "#90d1ff";
        for (const point of glints) {
          const pulse = smooth(.72, 1, Math.sin(time * point.speed + point.phase));
          if (!pulse) continue;
          const x = half + point.x + Math.cos(point.phase + time * .69) * pitch * .29;
          const y = point.y + Math.sin(point.phase + time * .42) * pitch * .36;
          context.globalAlpha = opacity * pulse * point.energy * .49;
          context.fillRect(x, y, pitch * .66, pitch * .66);
        }
      }
      context.restore();
    }

    function paint(context, bounds, progress, time, opacity, reduced) {
      if (!cached || progress <= 0) return;
      const { viewWidth, viewHeight, half, pitch, pixelRatio, crop, mosaic, scatter } = cached;
      const landing = reduced ? 1 : smooth(.59, .98, progress);
      paintTexture(context, .54 * opacity * landing, time, !reduced);
      if (reduced || progress >= .98) return;

      const mosaicOpacity = smooth(.015, .22, progress) * (1 - smooth(.21, .47, progress));
      if (mosaicOpacity > .01 && bounds.bottom > 0) {
        context.globalAlpha = mosaicOpacity;
        context.imageSmoothingEnabled = false;
        context.drawImage(mosaic, bounds.left, bounds.top, mosaic.width / pixelRatio, mosaic.height / pixelRatio);
      }

      const spread = smooth(.17, .62, progress);
      const sweep = Math.sin(Math.PI * spread);
      const visible = smooth(.105, .34, progress) * (1 - smooth(.64, .98, progress));
      for (const point of scatter) {
        const alpha = point.opacity * visible;
        if (alpha < .013) continue;
        const fromX = bounds.left + point.x * bounds.width;
        const fromY = bounds.top + point.y * bounds.height;
        const middleX = mix(fromX, point.fieldX * viewWidth, spread) + sweep * Math.cos(point.phase) * 91;
        const middleY = mix(fromY, point.fieldY * viewHeight, spread) + sweep * Math.sin(point.phase) * 71;
        const targetX = half + crop.x + point.x * crop.width;
        const targetY = crop.y + point.y * crop.height;
        const x = mix(middleX, targetX, landing) + spread * (1 - landing) * Math.sin(time + point.phase) * 6;
        const y = mix(middleY, targetY, landing);
        const size = pitch * point.size;
        context.globalAlpha = alpha;
        context.fillStyle = spread > .64 ? point.blue : point.color;
        context.fillRect(x, y, size, size);
      }
      context.globalAlpha = 1;
    }

    return { fit, paint, get ready() { return Boolean(cached); } };
  };
})();
