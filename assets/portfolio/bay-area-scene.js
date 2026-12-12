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
  const interactiveCities = new Set(["Guangzhou", "Shenzhen"]);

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
  const boundaryRings = window.bayAreaBoundaries || {};
  const divisions = Object.fromEntries(Object.entries(boundaryRings)
    .map(([city, rings]) => [city, linesPath(rings, true)]));
  const focusDivisions = [divisions.guangzhou, divisions.shenzhen].filter(Boolean);
  const cityPoints = cities.map(({ point }) => point);
  const inspectionPoints = cityPoints.concat(["guangzhou", "shenzhen"]
    .flatMap((city) => (boundaryRings[city] || []).flat()).map(project));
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

  const paintTraffic = window.createBayAreaTraffic(project, land);
  const cache = new WeakMap();

  function cameraFor(box, zoom, insets, showWholeCities) {
    const usableWidth = box.width - (insets?.right ?? 0);
    const aspect = usableWidth / box.height;
    const angle = mix(0, 1.042, clamp((.93 - aspect) / .48)) * zoom;
    const anchor = project([113.43, 22.735]);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const frame = (showWholeCities ? inspectionPoints : cityPoints).map(([x, y]) => {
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
    const fit = Math.min(usableWidth / (rangeX + (aspect < .75 ? 42 : 73)), usableHeight / (rangeY + (insets ? 34 : 72)));
    const invX = (Math.max(...xs) + Math.min(...xs)) / 2;
    const invY = (Math.max(...ys) + Math.min(...ys)) / 2;
    return {
      x: anchor[0] + invX * cos + invY * sin,
      y: anchor[1] - invX * sin + invY * cos,
      cx: usableWidth / 2,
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

  function paintTerrain(context, unit, layers, local) {
    context.lineJoin = "round";
    context.lineCap = "round";
    context.fillStyle = "#122e3c";
    context.fill(land, "evenodd");

    context.save();
    context.clip(land, "evenodd");
    if (layers.relief && terrain.naturalWidth) {
      context.drawImage(terrain, ...reliefOrigin, reliefExtent[0] - reliefOrigin[0], reliefExtent[1] - reliefOrigin[1]);
    }
    if (layers.boundaries) {
      context.fillStyle = "rgba(76, 158, 163, .09)";
      for (const division of Object.values(divisions)) context.fill(division, "evenodd");
    }
    context.fillStyle = "rgba(106, 162, 165, .14)";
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
      for (const division of Object.values(divisions)) stroke(context, division, "rgba(120,170,169,.76)", .91 * unit);
      for (const division of focusDivisions) stroke(context, division, "#a6dbd4", 1.16 * unit);
      context.setLineDash([]);
    }
    if (!layers.roads) return;
    if (local) {
      stroke(context, local.streets[2], "rgba(122,154,167,.48)", .57 * unit);
      stroke(context, local.streets[1], "#668596", .82 * unit);
      stroke(context, local.streets[0], "#94abb6", 1.32 * unit);
      return;
    }

    stroke(context, roads, "#6a8895", .82 * unit);
    stroke(context, highways, "#1a3240", 2.6 * unit);
    stroke(context, highways, "rgba(138,174,186,.8)", 1.32 * unit);
    context.setLineDash([3 * unit, 4 * unit]);
    stroke(context, rail, "#a693b0", .92 * unit);
    context.setLineDash([]);
  }

  function drawBase(context, box, camera, layers, ratio, local) {
    let entry = cache.get(context);
    if (!entry) {
      const canvas = document.createElement("canvas");
      entry = { canvas, ink: canvas.getContext("2d") };
      cache.set(context, entry);
    }
    const key = [
      box.width, box.height, ratio, camera.x, camera.y, camera.cx, camera.cy, camera.angle, camera.scale,
      layers.roads, layers.boundaries, layers.relief, terrain.naturalWidth, local?.id
    ].join(":");
    if (entry.key === key) return entry.canvas;
    const width = Math.round(box.width * ratio), height = Math.round(box.height * ratio);
    if (entry.canvas.width !== width || entry.canvas.height !== height) {
      entry.canvas.width = width;
      entry.canvas.height = height;
    }
    const { ink } = entry;
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    const water = ink.createLinearGradient(0, 0, box.width, box.height);
    water.addColorStop(0, "#061323");
    water.addColorStop(1, "#0a293a");
    ink.fillStyle = water;
    ink.fillRect(0, 0, box.width, box.height);
    // A restrained coordinate texture below the coast and relief.
    ink.fillStyle = "rgba(142,207,230,.16)";
    for (let x=12; x<box.width; x+=26) {
      for (let y=12; y<box.height; y+=26) ink.fillRect(x,y,1,1);
    }
    ink.save();
    useCamera(ink, camera);
    paintTerrain(ink, 1 / camera.scale, layers, local);
    ink.restore();
    const vignette = ink.createRadialGradient(box.width * .51, box.height * .49, Math.min(box.width, box.height) * .19, box.width * .52, box.height * .49, Math.max(box.width, box.height) * .71);
    vignette.addColorStop(0, "rgba(5, 11, 20, 0)");
    vignette.addColorStop(.76, "rgba(3, 10, 21, .23)");
    vignette.addColorStop(1, "rgba(3, 10, 21, .62)");
    ink.fillStyle = vignette;
    ink.fillRect(0, 0, box.width, box.height);
    entry.key = key;
    return entry.canvas;
  }

  function glow(context, { point, radius, level }, opacity, water) {
    if (level < .025) return;
    const [x, y] = project(point);
    const rx = radius[0] * 220, ry = radius[1] * 239;
    context.save();
    context.translate(x, y);
    context.scale(rx, ry);
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, water ? "#657eeb" : "#519dff");
    gradient.addColorStop(.50, water ? "#5b7bdf7a" : "#4b83e878");
    gradient.addColorStop(1, "#4b78e000");
    context.fillStyle = gradient;
    context.globalAlpha = opacity * level;
    context.fillRect(-1, -1, 2, 2);
    if (!water) {
      context.strokeStyle = "#94d5ff";
      context.lineWidth = .009;
      context.globalAlpha *= .56;
      for (const r of [.49, .74]) {
        context.beginPath();
        for (let i=0; i<=64; i++) {
          const a = i * Math.PI / 32;
          const radius = r * (1 + .095*Math.sin(a*3+level) + .065*Math.sin(a*5-level*3));
          context.lineTo(radius*Math.cos(a),radius*Math.sin(a));
        }
        context.closePath();
        context.stroke();
      }
    }
    context.restore();
  }

  function paintWeather(context, weather, unit, time, opacity, local = false) {
    if (!weather.wet) return;
    context.save();
    context.clip(land, "evenodd");
    for (const pool of weather.pools) glow(context, pool, opacity * .37, true);
    context.restore();

    for (const band of weather.rain) {
      glow(context, band, opacity * (local ? .29 : .72), false);
      if (local || band.level < .075) continue;
      const [x, y] = project(band.point);
      const rx = band.radius[0] * 220, ry = band.radius[1] * 239;
      context.beginPath();
      for (let i = 0; i < 66; i++) {
        const dx = ((i * .618) % 1) * 2 - 1;
        const dy = ((i * .371 + time * .34) % 1) * 2 - 1;
        if (dx * dx + dy * dy > .77) continue;
        context.moveTo(x + dx * rx, y + dy * ry);
        context.lineTo(x + dx * rx - 2 * unit, y + dy * ry + 5 * unit);
      }
      context.save();
      context.strokeStyle = "#9fc9ff";
      context.lineWidth = 1.08 * unit;
      context.globalAlpha = opacity * band.level * .66;
      context.stroke();
      context.restore();
    }
  }

  function screenPoint(camera, [x, y]) {
    const dx = (x - camera.x) * camera.scale;
    const dy = (y - camera.y) * camera.scale;
    return [
      camera.cx + dx * Math.cos(camera.angle) - dy * Math.sin(camera.angle),
      camera.cy + dx * Math.sin(camera.angle) + dy * Math.cos(camera.angle)
    ];
  }

  function renderCities(context, box, camera, opacity, language, insets, targets) {
    const compact = box.width < 650;
    const placed = [];
    context.textBaseline = "middle";
    context.lineJoin = "round";
    for (const { point, major, en, [language]: name } of cities) {
      const [x, y] = screenPoint(camera, point);
      if (x < 8 || x > box.width - 8 || y < 12 || y > box.height - 12) continue;
      const target = targets && interactiveCities.has(en) ? { x, y, left: x - 23, top: y - 22, width: 46, height: 44 } : null;
      if (target) targets[en.toLowerCase()] = target;
      context.beginPath();
      context.arc(x, y, major ? 3.6 : 2.3, 0, Math.PI * 2);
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
      const sides = target ? [16, -width-16] : insets && y > box.height - insets.bottom - 24 ? [-width - 9, 9] : [9, -width - 9];
      const candidates = [...sides.flatMap((offset) => [[offset, -13], [offset, 14]]), [-width / 2, -23]];
      for (const [tx, ty] of candidates) {
        const left = Math.max(7, Math.min(box.width - width - 7, x + tx));
        const top = y + ty - size / 2;
        if (top < 6 || top + size > box.height - 7 || placed.some(([px, py, pw, ph]) => left < px + pw + 5 && left + width + 5 > px && top < py + ph + 3 && top + size + 3 > py)) continue;
        placed.push([left, top, width, size]);
        if (target) {
          context.globalAlpha = opacity * .91;
          context.fillStyle = "#081c2c";
          context.strokeStyle = "#64c6be";
          context.lineWidth = .85;
          context.beginPath();
          context.roundRect(left-5, top-5, width+10, size+10, 6);
          context.fill();
          context.stroke();
        }
        context.globalAlpha = opacity * (major ? 1 : .90);
        context.strokeStyle = "#081723";
        context.lineWidth = 3.5;
        context.strokeText(name, left, y + ty);
        context.fillStyle = target ? "#92fae0" : major ? "#dcedf3" : "#b1c8d1";
        context.fillText(name, left, y + ty);
        if (target) {
          const right = Math.max(target.left + target.width, left + width + 10);
          const bottom = Math.max(target.top + target.height, top + size + 9);
          target.left = Math.min(target.left, left - 9);
          target.top = Math.min(target.top, top - 9);
          target.width = right - target.left;
          target.height = bottom - target.top;
        }
        break;
      }
    }
  }

  window.drawBayAreaScene = function drawBayAreaScene(context, box, options) {
    const { zoom, time, weather, opacity, layers, language, ratio, insets, inspect, city } = options;
    if (opacity < .015 || !box.width || !box.height) return;
    const camera = cameraFor(box, zoom, insets, inspect && !city);
    const unit = 1 / camera.scale;
    const targets = inspect ? {} : null;
    context.save();
    context.globalAlpha = opacity;
    context.drawImage(drawBase(context, box, camera, layers, ratio), 0, 0, box.width, box.height);
    context.save();
    useCamera(context, camera);
    if (layers.rain) paintWeather(context, weather, unit, time, opacity);
    paintTraffic(context, unit, { ...options, city: null });
    context.restore();
    renderCities(context, box, camera, opacity, language, insets, targets);
    const anchor = targets?.[city];
    if (anchor && insets?.right) {
      const right = box.width - insets.right + 10;
      context.beginPath();
      context.moveTo(anchor.x + 8, anchor.y);
      context.lineTo(right, anchor.y);
      context.globalAlpha = .58;
      context.strokeStyle = "#7bbdcf";
      context.lineWidth = 1;
      context.setLineDash([3, 4]);
      context.stroke();
    }
    context.restore();
    return targets;
  };

  function decodeLocalPaths(encoded, [west, south]) {
    const bytes = atob(encoded);
    let i = 0;

    function read() {
      let n = 0, bits = 0, byte;
      do {
        if (i >= bytes.length || bits > 28) throw new Error("Invalid city geometry");
        byte = bytes.charCodeAt(i++);
        n += (byte & 127) * 2 ** bits;
        bits += 7;
      } while (byte & 128);
      return n;
    }

    function offset() {
      const n = read();
      return n % 2 === 0 ? n / 2 : -(n + 1) / 2;
    }

    const paths = [];
    while (i < bytes.length) {
      const n = read();
      if (n < 2 || n > 10000) throw new Error("Invalid city path length");
      const points = [];
      let x = 0, y = 0;
      for (let j = 0; j < n; j++) {
        x += offset();
        y += offset();
        points.push([west + x / 100000, south + y / 100000]);
      }
      paths.push(points);
    }
    return paths;
  }

  window.prepareBayAreaCity = function prepareBayAreaCity(data) {
    const convert = (encoded) => decodeLocalPaths(encoded, data.bounds);
    const [w, s, e, n] = data.bounds;
    const [left, top] = project([w, n]), [right, bottom] = project([e, s]);

    return {
      id: data.id,
      focus: project(data.focus),
      extent: [left, top, right, bottom],
      streets: data.streets.map((source) => linesPath(convert(source))),
      labels: data.streetLabels.map(([zh, en, lon, lat]) => ({ zh, en, point: project([lon, lat]) })),
      metro: data.lines.map(({ color, path }) => ({ color: /^#[0-9a-f]{6}$/i.test(color) ? color : "#8ed1df", path: linesPath(convert(path)) })),
      stations: data.stations.map(([lon, lat, zh, en, rank]) => ({ point: project([lon, lat]), zh, en, rank })),
      outages: data.outages.map(({ path, ...entry }) => {
        const paths = convert(path);
        const points = paths[0];
        const a = points[Math.floor((points.length - 1) / 2)], b = points[Math.ceil((points.length - 1) / 2)];
        const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        return { ...entry, path: linesPath(paths), point: project(middle), samples: [points[0], middle, points.at(-1)] };
      })
    };
  };

  function localCamera(box, data, view) {
    const [west, north, east, south] = data.extent;
    const scale = Math.max(box.width / (east - west), box.height / (south - north)) * view.zoom;
    const x = Math.min(east - box.width / (2 * scale), Math.max(west + box.width / (2 * scale), view.x ?? data.focus[0]));
    const y = Math.min(south - box.height / (2 * scale), Math.max(north + box.height / (2 * scale), view.y ?? data.focus[1]));
    return { x, y, cx: box.width / 2, cy: box.height / 2, angle: 0, scale };
  }

  function drawMetro(context, data, unit) {
    context.globalAlpha = .91;
    context.lineCap = "round";
    context.lineJoin = "round";
    for (const line of data.metro) stroke(context, line.path, "#0b1a28", 4.1 * unit);
    for (const line of data.metro) stroke(context, line.path, line.color, 2.15 * unit);
  }

  function drawLocalOutages(context, outages, unit) {
    context.setLineDash([]);
    context.lineCap = "round";
    for (const outage of outages) {
      stroke(context, outage.path, "#132331", 7.5 * unit);
      context.setLineDash([3.5 * unit, 3.4 * unit]);
      stroke(context, outage.path, outage.type === "metro" ? "#ff817f" : "#ffbf84", 3.1 * unit);
      context.setLineDash([]);
    }
  }

  function stationLabels(context, box, camera, data, zoom, language, outages, roadsVisible) {
    const placed = [];
    const cityLabel = (name, x, y, color, size) => {
      context.font = "630 " + size + "px system-ui, sans-serif";
      const w = context.measureText(name).width;
      if (x < 5 || x + w > box.width - 4 || y < 19 || y > box.height - 33 ||
          placed.some(([px, py, pw]) => Math.abs(y - py) < 13 && x < px + pw + 4 && x + w + 4 > px)) return;
      placed.push([x, y, w]);
      context.lineWidth = 3.3;
      context.lineJoin = "round";
      context.strokeStyle = "#0a1622";
      context.strokeText(name, x, y);
      context.fillStyle = color;
      context.fillText(name, x, y);
    };

    const stations = data.stations;
    for (const station of stations) {
      const [x, y] = screenPoint(camera, station.point);
      if (x < 4 || x > box.width - 4 || y < 4 || y > box.height - 4) continue;
      context.beginPath();
      context.arc(x, y, station.rank ? 2.85 : 1.65, 0, Math.PI * 2);
      context.fillStyle = station.rank ? "#e1f6fa" : "#b6d8de";
      context.fill();
      context.lineWidth = .9;
      context.strokeStyle = "#112435";
      context.stroke();
    }
    for (const stop of stations.filter(({ rank }) => rank === 2)) {
      const [x, y] = screenPoint(camera, stop.point);
      cityLabel(stop[language], x + 5, y - 7, "#e7f7fb", 11);
    }
    if (zoom > 1.20) {
      for (const stop of stations) {
        if (stop.rank !== 1 && !(zoom > 1.88 && stop.rank === 0)) continue;
        const [x, y] = screenPoint(camera, stop.point);
        cityLabel(stop[language], x + 5, y + 12, "#c6e2e9", 10);
      }
      if (roadsVisible) for (const road of data.labels) {
        const [x, y] = screenPoint(camera, road.point);
        cityLabel(road[language], x - 17, y + 8, "#a8c0c9", 9);
      }
    }

    for (const event of outages) {
      const [x, y] = screenPoint(camera, event.point);
      context.beginPath();
      context.arc(x, y, 6.3, 0, 2 * Math.PI);
      context.fillStyle = "#132331";
      context.fill();
      context.lineWidth = 1.35;
      context.strokeStyle = event.type === "metro" ? "#ff9892" : "#ffbf84";
      context.stroke();
      context.beginPath();
      context.moveTo(x - 2.7, y - 2.7); context.lineTo(x + 2.7, y + 2.7);
      context.moveTo(x + 2.7, y - 2.7); context.lineTo(x - 2.7, y + 2.7);
      context.stroke();
    }
  }

  function scaleBar(context, box, scale) {
    const pxPerKm = scale * 239 / 111.2;
    const km = [2, 1, .5, .25].find((length) => length * pxPerKm <= 83) ?? .25;
    const y = box.height - 14;
    const px = km * pxPerKm;
    context.strokeStyle = "#d3e6ec";
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(12, y - 4);
    context.lineTo(12, y);
    context.lineTo(12 + px, y);
    context.lineTo(12 + px, y - 4);
    context.stroke();
    context.font = "620 10px system-ui, sans-serif";
    context.fillStyle = "#d3e6ec";
    context.fillText(km + " km", 15, y - 6);
  }

  window.drawBayAreaCity = function drawBayAreaCity(context, box, options, data, view, outages) {
    const camera = localCamera(box, data, view);
    const unit = 1 / camera.scale;
    const { layers, ratio, language, weather, time } = options;
    context.save();
    context.globalAlpha = 1;
    context.drawImage(drawBase(context, box, camera, layers, ratio, data), 0, 0, box.width, box.height);
    context.save();
    useCamera(context, camera);
    if (layers.rain) paintWeather(context, weather, unit, time, .76, true);
    paintTraffic(context, unit, { ...options, opacity: .66, city: data.id });
    drawMetro(context, data, unit);
    context.globalAlpha = 1;
    drawLocalOutages(context, outages, unit);
    context.restore();
    stationLabels(context, box, camera, data, view.zoom, language, outages, layers.roads);
    scaleBar(context, box, camera.scale);
    context.restore();
    return camera;
  };
})();
