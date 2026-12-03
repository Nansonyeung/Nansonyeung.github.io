(() => {
  "use strict";

  const geography = window.bayAreaGeography;
  if (!geography || typeof Path2D !== "function" || !window.createBayAreaTraffic) return;

  // Local equirectangular projection scaled at the latitude of the delta.
  const project = ([lon, lat]) => [(lon - 112) * 220, (24 - lat) * 239];
  const clamp = (number) => Math.min(1, Math.max(0, number));
  const mix = (from, to, amount) => from + (to - from) * amount;

  const cities = [
    [113.264, 23.129, "广州", "Guangzhou", true],
    [114.058, 22.543, "深圳", "Shenzhen", true],
    [114.173, 22.318, "香港", "Hong Kong", true],
    [112.465, 23.047, "肇庆", "Zhaoqing"],
    [113.122, 23.022, "佛山", "Foshan"],
    [113.752, 23.021, "东莞", "Dongguan"],
    [114.416, 23.111, "惠州", "Huizhou"],
    [113.081, 22.578, "江门", "Jiangmen"],
    [113.398, 22.517, "中山", "Zhongshan"],
    [113.576, 22.271, "珠海", "Zhuhai"],
    [113.544, 22.198, "澳门", "Macao"]
  ].map(([lon, lat, zh, en, major]) => ({ point: project([lon, lat]), zh, en, major }));

  function linesPath(lines, closed = false) {
    const path = new Path2D();
    for (const [first, ...rest] of lines) {
      path.moveTo(...project(first));
      for (const point of rest) path.lineTo(...project(point));
      if (closed) path.closePath();
    }
    return path;
  }

  const land = linesPath(geography.land, true);
  const urban = linesPath(geography.urban, true);
  const rivers = linesPath(geography.rivers);
  const lakes = linesPath(geography.lakes, true);
  const highways = linesPath(geography.highways);
  const roads = linesPath(geography.roads);
  const rail = linesPath(geography.rail);
  const divisions = (window.bayAreaBoundaries || []).map((region) => linesPath(region, true));
  const [west, south, east, north] = geography.reliefBounds;
  const reliefOrigin = project([west, north]);
  const reliefExtent = project([east, south]);
  const terrain = new Image();
  if (document.currentScript) {
    const script = new URL(document.currentScript.src, document.baseURI);
    const request = new URL("media/bay-area-relief.webp", script);
    request.search = script.search;
    terrain.addEventListener("load", () => document.dispatchEvent(new Event("portfolio-map-data")));
    terrain.src = request.href;
  }

  const paintTraffic = window.createBayAreaTraffic(project);
  const cache = new WeakMap();
  const stormFrom = project([113.06, 23.27]);
  const stormTo = project([114.31, 22.58]);

  function cameraFor(box, zoom, insets) {
    const aspect = box.width / box.height;
    const angle = mix(0, 1.042, clamp((.93 - aspect) / .48)) * zoom;
    const anchor = project([113.43, 22.735]);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const frame = cities.map(({ point: [x, y] }) => {
      const dx = x - anchor[0], dy = y - anchor[1];
      return [dx * cos - dy * sin, dx * sin + dy * cos];
    });
    const xs = frame.map(([x]) => x), ys = frame.map(([, y]) => y);
    const rangeX = Math.max(...xs) - Math.min(...xs);
    const rangeY = Math.max(...ys) - Math.min(...ys);
    const marginBudget = box.height - Math.min(box.height, Math.max(180, box.height * (insets ? .36 : .43)));
    const top = Math.min(insets?.top ?? 0, marginBudget);
    const bottom = Math.min(insets?.bottom ?? 0, marginBudget - top);
    const usableHeight = box.height - top - bottom;
    const fit = Math.min(box.width / (rangeX + (aspect < .75 ? 42 : 73)), usableHeight / (rangeY + (insets ? 34 : 72)));
    const invX = (Math.max(...xs) + Math.min(...xs)) / 2;
    const invY = (Math.max(...ys) + Math.min(...ys)) / 2;
    return {
      x: anchor[0] + invX * cos + invY * sin,
      y: anchor[1] - invX * sin + invY * cos,
      cx: box.width / 2,
      cy: insets ? top + usableHeight * .50 : box.height * (aspect < .75 ? .50 : .52),
      angle, scale: fit * mix(.69, 1, zoom)
    };
  }

  function useCamera(context, { x, y, cx, cy, angle, scale }) {
    context.translate(cx, cy);
    context.rotate(angle);
    context.scale(scale, scale);
    context.translate(-x, -y);
  }

  function stroke(context, path, ink, width) {
    context.strokeStyle = ink;
    context.lineWidth = width;
    context.stroke(path);
  }

  function paintTerrain(context, unit, layers) {
    context.lineJoin = "round";
    context.lineCap = "round";
    context.fillStyle = "#193340";
    context.fill(land, "evenodd");

    context.save();
    context.clip(land, "evenodd");
    if (layers.relief && terrain.naturalWidth) {
      context.drawImage(terrain, ...reliefOrigin, reliefExtent[0] - reliefOrigin[0], reliefExtent[1] - reliefOrigin[1]);
    }
    if (layers.boundaries) {
      context.fillStyle = "rgba(98, 172, 171, .12)";
      for (const division of divisions) context.fill(division, "evenodd");
    }
    context.fillStyle = "rgba(106, 162, 165, .19)";
    context.fill(urban, "evenodd");
    stroke(context, urban, "rgba(118, 187, 192, .18)", .74 * unit);
    context.restore();

    context.fillStyle = "#0d2434";
    context.fill(lakes, "evenodd");
    stroke(context, land, "#5d8492", .87 * unit);
    stroke(context, rivers, "#163746", 2.45 * unit);
    stroke(context, rivers, "#427185", .94 * unit);
    if (layers.boundaries) {
      context.setLineDash([3.4 * unit, 2.8 * unit]);
      for (const division of divisions) stroke(context, division, "#78aaa9", .91 * unit);
      context.setLineDash([]);
    }
    if (!layers.roads) return;

    stroke(context, roads, "#6a8895", .82 * unit);
    stroke(context, highways, "#1a3240", 2.6 * unit);
    stroke(context, highways, "#9ab1b9", 1.32 * unit);
    context.setLineDash([3 * unit, 4 * unit]);
    stroke(context, rail, "#a693b0", .92 * unit);
    context.setLineDash([]);
  }

  function drawBase(context, box, camera, layers, ratio, zoom) {
    let entry = cache.get(context);
    if (!entry) {
      const canvas = document.createElement("canvas");
      entry = { canvas, ink: canvas.getContext("2d") };
      cache.set(context, entry);
    }
    const key = [box.width, box.height, ratio, zoom, camera.cy, camera.scale, layers.roads, layers.boundaries, layers.relief, terrain.naturalWidth].join(":");
    if (entry.key === key) return entry.canvas;
    const width = Math.round(box.width * ratio), height = Math.round(box.height * ratio);
    if (entry.canvas.width !== width || entry.canvas.height !== height) {
      entry.canvas.width = width;
      entry.canvas.height = height;
    }
    const { ink } = entry;
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    const water = ink.createLinearGradient(0, 0, box.width, box.height);
    water.addColorStop(0, "#0a1b29");
    water.addColorStop(1, "#0b2337");
    ink.fillStyle = water;
    ink.fillRect(0, 0, box.width, box.height);
    ink.save();
    useCamera(ink, camera);
    paintTerrain(ink, 1 / camera.scale, layers);
    ink.restore();
    const vignette = ink.createRadialGradient(box.width * .51, box.height * .49, Math.min(box.width, box.height) * .19, box.width * .52, box.height * .49, Math.max(box.width, box.height) * .71);
    vignette.addColorStop(0, "rgba(5, 11, 20, 0)");
    vignette.addColorStop(.76, "rgba(5, 11, 20, .13)");
    vignette.addColorStop(1, "rgba(5, 11, 20, .45)");
    ink.fillStyle = vignette;
    ink.fillRect(0, 0, box.width, box.height);
    entry.key = key;
    return entry.canvas;
  }

  function storm(context, { clock, severity }, unit, time, opacity) {
    if (severity < .02) return;
    const shift = clamp((clock - 5) / 19);
    const px = mix(stormFrom[0], stormTo[0], shift), py = mix(stormFrom[1], stormTo[1], shift);
    const radius = 105 + 56 * severity;
    context.save();
    context.translate(px, py);
    context.rotate(.55);
    context.scale(1, .63);
    const rain = context.createRadialGradient(0, 0, 1, 0, 0, radius);
    rain.addColorStop(0, "rgba(74, 153, 250, .44)");
    rain.addColorStop(.45, "rgba(65, 116, 231, .30)");
    rain.addColorStop(.76, "rgba(52, 95, 198, .22)");
    rain.addColorStop(1, "rgba(29, 69, 151, 0)");
    context.fillStyle = rain;
    context.globalAlpha = opacity * severity;
    context.fillRect(-radius, -radius, radius * 2, radius * 2);
    context.strokeStyle = "#86aaff";
    context.lineWidth = 1.20 * unit;
    for (const distance of [.46, .71, .87]) {
      context.beginPath();
      context.ellipse(0, 0, radius * distance, radius * distance, 0, 0, Math.PI * 2);
      context.globalAlpha = opacity * severity * (1 - distance) * .79;
      context.stroke();
    }
    context.setLineDash([]);
    context.beginPath();
    for (let i = 0; i < 120; i++) {
      const x = ((i * 83) % 211) - 105;
      const y = ((i * 137 + time * 43) % 212) - 105;
      if (Math.hypot(x, y) > radius * .77) continue;
      context.moveTo(x, y);
      context.lineTo(x - 2.3 * unit, y + 6.5 * unit);
    }
    context.globalAlpha = opacity * severity * .49;
    context.stroke();
    context.restore();
  }

  function screenPoint(camera, [x, y]) {
    const dx = (x - camera.x) * camera.scale;
    const dy = (y - camera.y) * camera.scale;
    return [
      camera.cx + dx * Math.cos(camera.angle) - dy * Math.sin(camera.angle),
      camera.cy + dx * Math.sin(camera.angle) + dy * Math.cos(camera.angle)
    ];
  }

  function renderCities(context, box, camera, opacity, language, insets) {
    const compact = box.width < 650;
    const placed = [];
    context.textBaseline = "middle";
    context.lineJoin = "round";
    for (const { point, major, [language]: name } of cities) {
      const [x, y] = screenPoint(camera, point);
      if (x < 8 || x > box.width - 8 || y < 12 || y > box.height - 12) continue;
      context.beginPath();
      context.arc(x, y, major ? 4 : 2.6, 0, Math.PI * 2);
      context.fillStyle = major ? "#d0eefa" : "#a2c3d2";
      context.globalAlpha = opacity * (major ? 1 : .78);
      context.fill();
      if (major) {
        context.beginPath();
        context.arc(x, y, compact ? 7 : 9, 0, Math.PI * 2);
        context.strokeStyle = "#8ab8ce";
        context.globalAlpha *= .58;
        context.lineWidth = 1;
        context.stroke();
      }

      const size = compact ? (major ? 13 : 11) : (major ? 16 : 13);
      context.font = (major ? "700 " : "620 ") + size + "px system-ui, sans-serif";
      const width = context.measureText(name).width;
      const sides = insets && y > box.height - insets.bottom - 24 ? [-width - 9, 9] : [9, -width - 9];
      const candidates = [...sides.flatMap((offset) => [[offset, -13], [offset, 14]]), [-width / 2, -23]];
      for (const [tx, ty] of candidates) {
        const left = Math.max(7, Math.min(box.width - width - 7, x + tx));
        const top = y + ty - size / 2;
        if (top < 6 || top + size > box.height - 7 || placed.some(([px, py, pw, ph]) => left < px + pw + 5 && left + width + 5 > px && top < py + ph + 3 && top + size + 3 > py)) continue;
        placed.push([left, top, width, size]);
        context.globalAlpha = opacity * (major ? 1 : .90);
        context.strokeStyle = "#081723";
        context.lineWidth = 3.5;
        context.strokeText(name, left, y + ty);
        context.fillStyle = major ? "#dcedf3" : "#b1c8d1";
        context.fillText(name, left, y + ty);
        break;
      }
    }
  }

  window.drawBayAreaScene = function drawBayAreaScene(context, box, options) {
    const { zoom, time, weather, opacity, layers, language, ratio, insets } = options;
    if (opacity < .015 || !box.width || !box.height) return;
    const camera = cameraFor(box, zoom, insets);
    const unit = 1 / camera.scale;
    context.save();
    context.globalAlpha = opacity;
    context.drawImage(drawBase(context, box, camera, layers, ratio, zoom), 0, 0, box.width, box.height);
    context.save();
    useCamera(context, camera);
    if (layers.rain) storm(context, weather, unit, time, opacity);
    paintTraffic(context, unit, options);
    context.restore();
    renderCities(context, box, camera, opacity, language, insets);
    context.restore();
  };

  window.drawBayDeliveryDetail = function drawBayDeliveryDetail(context, box, options) {
    const [x, y] = project([114.049, 22.555]);
    const scale = Math.min(box.width / 60, box.height / 33);
    const camera = { x, y, cx: box.width / 2, cy: box.height / 2, angle: 0, scale };
    context.save();
    context.beginPath();
    context.rect(0, 0, box.width, box.height);
    context.clip();
    context.globalAlpha = 1;
    context.drawImage(drawBase(context, box, camera, options.layers, options.ratio, 1), 0, 0, box.width, box.height);
    useCamera(context, camera);
    paintTraffic(context, 1 / scale, { ...options, opacity: 1, detail: true });
    context.restore();
  };
})();
