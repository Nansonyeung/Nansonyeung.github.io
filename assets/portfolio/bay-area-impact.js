(() => {
  "use strict";

  const clamp = (value) => Math.max(0, Math.min(1, value));
  const color = Array.from({ length: 17 }, (_, index) => {
    const t = index / 16;
    return `rgb(255 ${Math.round(197 - 85 * t)} ${Math.round(112 - 24 * t)})`;
  });

  function jitter(col, row) {
    let seed = Math.imul(col + 1423, 0x85ebca6b) ^ Math.imul(row + 2539, 0xc2b2ae35);
    seed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
    seed ^= seed >>> 15;
    return [((seed & 255) / 255 - .5) * .60, (((seed >>> 8) & 255) / 255 - .5) * .60];
  }

  function bisect(vertices, [x, y], [nx, ny]) {
    const dx = nx - x, dy = ny - y;
    const middleX = (x + nx) / 2, middleY = (y + ny) / 2;
    const offset = ([vx, vy]) => (vx - middleX) * dx + (vy - middleY) * dy;
    const cut = [];
    let previous = vertices.at(-1);
    let a = offset(previous);
    for (const point of vertices) {
      const b = offset(point);
      if ((a > 0) !== (b > 0)) {
        const fraction = a / (a - b);
        cut.push([
          previous[0] + (point[0] - previous[0]) * fraction,
          previous[1] + (point[1] - previous[1]) * fraction
        ]);
      }
      if (b <= 0) cut.push(point);
      previous = point;
      a = b;
    }
    return cut;
  }

  function createMesh(cells, project) {
    const { cell: anchor } = cells[0];
    const { pitch, point } = anchor;
    const origin = [point[0] - anchor.col * pitch, point[1] - anchor.row * pitch];
    const [x0, y0] = project(origin);
    const [x1, y1] = project([origin[0] + pitch, origin[1] + pitch]);
    const cellSize = Math.min(Math.abs(x1 - x0), Math.abs(y1 - y0));
    const key = (col, row) => col + "/" + row;
    const inside = new Set(cells.map(({ cell }) => key(cell.col, cell.row)));
    const centers = new Map();

    function center(col, row) {
      const id = key(col, row);
      if (!centers.has(id)) {
        const [dx, dy] = jitter(col, row);
        centers.set(id, project([origin[0] + pitch * (col + dx), origin[1] + pitch * (row + dy)]));
      }
      return centers.get(id);
    }

    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    const tiles = cells.map(({ cell: { col, row, coverage } }) => {
      const site = center(col, row);
      const [x, y] = site;
      const span = cellSize * 1.9;
      let vertices = [[x - span, y - span], [x + span, y - span], [x + span, y + span], [x - span, y + span]];
      let neighbors = 0;
      for (let j = -2; j <= 2; j++) {
        for (let i = -2; i <= 2; i++) {
          if (!i && !j) continue;
          if (inside.has(key(col + i, row + j))) neighbors++;
          // Include virtual neighbors past the footprint so edge tiles follow the same tessellation.
          vertices = bisect(vertices, site, center(col + i, row + j));
        }
      }

      const path = new Path2D();
      path.moveTo(...vertices[0]);
      for (const [x, y] of vertices) {
        path.lineTo(x, y);
        left = Math.min(left, x); top = Math.min(top, y);
        right = Math.max(right, x); bottom = Math.max(bottom, y);
      }
      path.closePath();
      // Fade tiles near the coast, the catchment edge and municipal sampling boundaries.
      const opacity = coverage * (.24 + .76 * (neighbors / 24) ** 1.6);
      return { path, opacity };
    });
    const margin = cellSize * 2.5;
    return { tiles, cellSize, x: left - margin, y: top - margin, width: right - left + 2 * margin, height: bottom - top + 2 * margin };
  }

  function createRaster(width, height, scale) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    return { canvas, ink: canvas.getContext("2d") };
  }

  function createLayer(cells, project) {
    const mesh = createMesh(cells, project);
    const detail = createRaster(mesh.width, mesh.height, 8 / mesh.cellSize);
    const surface = createRaster(mesh.width, mesh.height, .80 / mesh.cellSize);
    return { ...mesh, detail, surface };
  }

  function rasterize(layer, cells, earlier) {
    const { detail, surface, tiles, x, y, width, height } = layer;
    const { ink, canvas } = detail;
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.clearRect(0, 0, canvas.width, canvas.height);
    const scaleX = canvas.width / width;
    const scaleY = canvas.height / height;
    ink.setTransform(scaleX, 0, 0, scaleY, -x * scaleX, -y * scaleY);
    ink.lineWidth = layer.cellSize * .046;
    ink.strokeStyle = "#0f2731";
    let painted = false;
    for (const [index, { cell, unmet }] of cells.entries()) {
      const gap = clamp(unmet / cell.parcels);
      const improvement = ((earlier?.[index]?.unmet ?? unmet) - unmet) / cell.parcels;
      const recovery = improvement > .075 && gap < .36;
      const amount = recovery ? .20 + .71 * clamp(improvement * 2.2) : .95 * Math.sqrt(Math.max(0, gap - .012));
      const { path, opacity } = tiles[index];
      const alpha = amount * opacity;
      if (alpha < .012) continue;
      ink.globalAlpha = alpha;
      ink.fillStyle = recovery ? "#63e9d5" : color[Math.round(gap * 16)];
      ink.fill(path);
      ink.globalAlpha = alpha * .17;
      ink.stroke(path);
      painted = true;
    }
    if (painted) {
      surface.ink.clearRect(0, 0, surface.canvas.width, surface.canvas.height);
      // Reconstruct a continuous surface from the tile colors at a coarser resolution.
      surface.ink.imageSmoothingQuality = "high";
      surface.ink.drawImage(canvas, 0, 0, surface.canvas.width, surface.canvas.height);
    }
    return painted;
  }

  window.createBayAreaImpactLayer = function createBayAreaImpactLayer(project, land) {
    const layers = new Map();
    return function paintImpact(context, model, city, unit, opacity) {
      context.save();
      context.clip(land, "evenodd");
      context.imageSmoothingEnabled = true;
      for (const area of model.models) {
        if (city && city !== area.city) continue;
        const previous = model.previous?.find(({ city }) => city === area.city);
        if (area.metrics.unserved < .0001 && (previous?.metrics.unserved ?? 0) < .0001) continue;
        let layer = layers.get(area.city);
        if (!layer) {
          layer = createLayer(area.cells, project);
          layers.set(area.city, layer);
        }
        if (layer.current !== area || layer.previous !== previous) {
          layer.painted = rasterize(layer, area.cells, previous?.cells);
          layer.current = area;
          layer.previous = previous;
        }
        if (!layer.painted) continue;
        const { x, y, width, height, cellSize } = layer;
        const close = clamp((cellSize / unit - 3) / 8);
        context.globalAlpha = opacity * (.98 - .31 * close);
        context.drawImage(layer.surface.canvas, x, y, width, height);
        if (close > 0) {
          context.globalAlpha = opacity * .53 * close;
          context.drawImage(layer.detail.canvas, x, y, width, height);
        }
      }
      context.restore();
    };
  };
})();
