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
  const rivers = linesPath([
    ...geography.rivers,
    [[113.00, 23.18], [113.08, 23.16], [113.15, 23.135], [113.22, 23.121], [113.27, 23.114], [113.32, 23.108], [113.385, 23.096], [113.454, 23.075], [113.486, 23.051], [113.512, 22.997], [113.541, 22.925], [113.589, 22.857]],
    [[113.07, 23.16], [113.10, 23.10], [113.07, 23.03], [113.104, 22.957], [113.172, 22.937], [113.218, 22.877], [113.355, 22.836], [113.420, 22.785]],
    [[113.982, 23.169], [113.907, 23.138], [113.844, 23.10], [113.794, 23.067], [113.723, 23.049], [113.665, 23.052], [113.602, 23.021], [113.558, 22.955]]
  ]);
  // Generalized alignments based on the official GBA connectivity map. The bridge and
  // expressway links remain geographically separate from the illustrative service flows.
  const highways = linesPath([
    // G4 and the east bank.
    [[113.53, 24.03], [113.57, 23.77], [113.55, 23.52], [113.46, 23.37], [113.44, 23.25], [113.48, 23.16], [113.49, 23.10], [113.60, 23.052], [113.71, 23.035], [113.78, 23.00], [113.83, 22.94], [113.84, 22.85], [113.84, 22.76], [113.86, 22.68], [113.92, 22.63], [113.94, 22.57], [114.04, 22.53], [114.06, 22.515]],
    [[113.48, 23.13], [113.51, 23.062], [113.59, 23.011], [113.63, 22.94], [113.65, 22.87], [113.68, 22.828], [113.73, 22.777], [113.79, 22.72], [113.81, 22.658], [113.838, 22.606], [113.875, 22.557], [113.91, 22.50], [113.946, 22.485]],
    // G15 coastal trunk, western and eastern legs.
    [[111.86, 22.22], [112.10, 22.23], [112.28, 22.30], [112.50, 22.42], [112.67, 22.57], [112.83, 22.68], [113.02, 22.83], [113.11, 22.93], [113.13, 23.04], [113.18, 23.14], [113.15, 23.23], [113.21, 23.30], [113.34, 23.32], [113.45, 23.26], [113.55, 23.24]],
    [[113.89, 22.647], [113.97, 22.68], [114.04, 22.694], [114.116, 22.694], [114.196, 22.711], [114.241, 22.729], [114.315, 22.742], [114.379, 22.787], [114.467, 22.792], [114.56, 22.805], [114.72, 22.859], [114.91, 22.902], [115.19, 22.914], [115.38, 22.958]],
    // G94/G1508 belts and G0425 west-bank access.
    [[112.38, 23.05], [112.53, 23.01], [112.66, 22.986], [112.77, 23.00], [112.88, 23.017], [112.98, 23.00], [113.12, 23.034], [113.22, 23.08], [113.34, 23.066], [113.45, 23.051], [113.54, 23.00]],
    [[113.12, 22.69], [113.166, 22.80], [113.15, 22.91], [113.109, 23.02], [113.06, 23.142], [113.08, 23.233], [113.19, 23.30], [113.294, 23.332], [113.40, 23.31], [113.50, 23.274], [113.58, 23.19], [113.57, 23.09], [113.50, 23.008], [113.471, 22.91], [113.52, 22.81], [113.54, 22.72]],
    [[113.54, 23.17], [113.53, 23.07], [113.48, 22.97], [113.46, 22.89], [113.49, 22.81], [113.501, 22.735], [113.47, 22.65], [113.43, 22.56], [113.43, 22.45], [113.49, 22.38], [113.54, 22.33], [113.56, 22.29], [113.54, 22.23]],
    [[113.78, 23.00], [113.869, 22.967], [114.009, 22.925], [114.045, 22.852], [114.046, 22.76], [114.044, 22.707], [114.049, 22.646], [114.069, 22.576], [114.093, 22.548]],
    [[113.03, 22.51], [113.142, 22.61], [113.222, 22.61], [113.310, 22.604], [113.441, 22.620], [113.52, 22.64]],
    // North and west regional approach routes; G25 on the east side.
    [[112.03, 23.25], [112.20, 23.203], [112.365, 23.085], [112.519, 23.065], [112.68, 23.154], [112.86, 23.206], [113.06, 23.205], [113.20, 23.219], [113.282, 23.245], [113.40, 23.209], [113.53, 23.22], [113.72, 23.255], [113.87, 23.30], [114.04, 23.283], [114.27, 23.218], [114.47, 23.208], [114.73, 23.126]],
    [[113.082, 22.53], [113.071, 22.631], [112.995, 22.764], [112.883, 22.883], [112.882, 23.013], [112.852, 23.160], [112.833, 23.31], [112.768, 23.462], [112.763, 23.621], [112.68, 23.91]],
    [[114.58, 23.96], [114.54, 23.722], [114.458, 23.498], [114.371, 23.338], [114.322, 23.191], [114.325, 23.06], [114.33, 22.98], [114.305, 22.89], [114.234, 22.779], [114.17, 22.715], [114.129, 22.646], [114.121, 22.589]]
  ]);
  const crossings = linesPath([
    [[113.546, 22.899], [113.583, 22.884], [113.620, 22.896], [113.647, 22.918], [113.671, 22.939]],
    [[113.527, 22.824], [113.574, 22.812], [113.622, 22.813], [113.654, 22.802], [113.7, 22.822]],
    [[113.508, 22.572], [113.55, 22.568], [113.625, 22.565], [113.723, 22.572], [113.823, 22.572], [113.90, 22.607]],
    [[113.557, 22.210], [113.67, 22.233], [113.766, 22.266], [113.829, 22.279], [113.901, 22.311], [113.943, 22.322]],
    [[113.941, 22.493], [113.957, 22.466], [113.983, 22.438], [114.037, 22.433], [114.096, 22.391], [114.139, 22.325]]
  ]);
  const trainLines = linesPath([
    [[112.50, 23.11], [112.68, 23.14], [112.88, 23.18], [113.065, 23.145], [113.155, 23.11], [113.25, 23.042], [113.358, 23.01], [113.56, 23.015], [113.745, 23.035], [113.895, 23.04], [114.036, 23.024], [114.231, 23.026], [114.394, 23.08]],
    [[113.269, 22.987], [113.39, 22.905], [113.461, 22.838], [113.572, 22.806], [113.675, 22.841], [113.752, 22.812], [113.868, 22.763], [113.98, 22.697], [114.035, 22.609], [114.056, 22.533], [114.083, 22.463], [114.135, 22.41], [114.166, 22.306]],
    [[113.269, 22.987], [113.358, 22.877], [113.386, 22.776], [113.428, 22.643], [113.401, 22.563], [113.437, 22.468], [113.52, 22.40], [113.568, 22.30], [113.55, 22.232]],
    [[113.401, 22.563], [113.283, 22.625], [113.172, 22.585], [113.069, 22.544], [112.914, 22.502], [112.729, 22.446]],
    [[113.267, 23.128], [113.329, 23.153], [113.409, 23.192], [113.535, 23.140], [113.601, 23.113], [113.701, 23.09], [113.830, 23.083], [113.963, 23.035]]
  ]);
  const connectors = linesPath([
    [[112.49, 23.072], [112.53, 23.101], [112.69, 23.13], [112.78, 23.09], [112.90, 23.11], [113.00, 23.08], [113.12, 23.10], [113.27, 23.12], [113.39, 23.147]],
    [[113.10, 23.034], [113.194, 23.027], [113.278, 23.02], [113.364, 23.045], [113.45, 23.048]],
    [[113.248, 23.113], [113.26, 23.07], [113.29, 23.021], [113.36, 22.979], [113.40, 22.889]],
    [[113.36, 22.98], [113.40, 23.034], [113.43, 23.096], [113.46, 23.157], [113.476, 23.212]],
    [[113.39, 23.14], [113.48, 23.159], [113.57, 23.149], [113.69, 23.12], [113.82, 23.11], [113.88, 23.07], [114.00, 23.023], [114.10, 23.022]],
    [[113.81, 22.74], [113.87, 22.747], [113.936, 22.766], [113.988, 22.746], [114.076, 22.759], [114.155, 22.74], [114.245, 22.754]],
    [[113.875, 22.563], [113.933, 22.552], [113.989, 22.554], [114.054, 22.548], [114.095, 22.553], [114.15, 22.566], [114.221, 22.558], [114.275, 22.589], [114.337, 22.605], [114.41, 22.616]],
    [[113.91, 22.619], [113.97, 22.626], [114.02, 22.632], [114.077, 22.626], [114.13, 22.635], [114.18, 22.624], [114.24, 22.639], [114.294, 22.665]],
    [[114.065, 22.521], [114.067, 22.55], [114.067, 22.593], [114.059, 22.643], [114.082, 22.675], [114.116, 22.699]],
    [[114.122, 22.554], [114.115, 22.586], [114.126, 22.618], [114.149, 22.663], [114.15, 22.711], [114.198, 22.765]],
    [[114.45, 23.04], [114.426, 23.087], [114.403, 23.129], [114.31, 23.139], [114.251, 23.115], [114.106, 23.12], [114.001, 23.09], [113.946, 23.071]],
    [[112.99, 22.54], [113.065, 22.583], [113.179, 22.549], [113.275, 22.552], [113.399, 22.522], [113.475, 22.544], [113.545, 22.578]],
    [[113.056, 22.581], [113.123, 22.675], [113.247, 22.722], [113.35, 22.75], [113.44, 22.749], [113.49, 22.719]],
    [[113.546, 22.232], [113.50, 22.231], [113.441, 22.22], [113.34, 22.188], [113.222, 22.154], [113.12, 22.146]]
  ]);

  const streets = new Path2D();
  for (const [lon, lat, columns, rows, spacing, bearing] of [
    [112.51, 23.055, 9, 6, .014, -.29], [113.10, 23.018, 12, 9, .016, .19],
    [113.29, 23.123, 16, 10, .014, -.14], [113.35, 22.976, 10, 7, .017, -.37],
    [113.76, 23.028, 12, 8, .015, .21], [114.411, 23.09, 10, 8, .016, -.20],
    [113.947, 22.565, 10, 7, .015, .13], [114.119, 22.563, 15, 8, .013, -.22],
    [113.39, 22.53, 12, 8, .014, -.20], [113.09, 22.582, 10, 7, .013, .33],
    [113.54, 22.27, 10, 7, .014, -.35], [114.165, 22.337, 9, 5, .012, .19]
  ]) {
    const cos = Math.cos(bearing), sin = Math.sin(bearing);
    function junction(col, row) {
      const x = (col - (columns - 1) / 2 + .26 * Math.sin(col * 4 + row * 3)) * spacing;
      const y = (row - (rows - 1) / 2 + .21 * Math.cos(col * 2 + row * 5)) * spacing;
      return project([lon + x * cos - y * sin, lat + x * sin + y * cos]);
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        if ((row * 11 + col * 7) % 21 > 17) continue;
        const from = junction(col, row);
        if (col < columns - 1) {
          streets.moveTo(...from);
          streets.lineTo(...junction(col + 1, row));
        }
        if (row < rows - 1) {
          streets.moveTo(...from);
          streets.lineTo(...junction(col, row + 1));
        }
      }
    }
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
    const marginBudget = box.height - Math.min(box.height, Math.max(200, box.height * .43));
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

  function paintTerrain(context, unit, roads) {
    context.lineJoin = "round";
    context.lineCap = "round";
    context.fillStyle = "#132c3b";
    context.fill(land, "evenodd");
    stroke(context, land, "#305a6f", 1.1 * unit);

    context.save();
    context.clip(land, "evenodd");
    context.fillStyle = "#203b4a";
    for (const { point: [x, y] } of cities) {
      context.beginPath();
      context.arc(x, y, 24, 0, Math.PI * 2);
      context.fill();
    }
    if (roads) stroke(context, streets, "#415764", .68 * unit);
    context.restore();

    stroke(context, rivers, "#1c4861", 2.2 * unit);
    stroke(context, rivers, "#326477", .73 * unit);
    if (!roads) return;

    stroke(context, connectors, "#577a88", .79 * unit);
    stroke(context, highways, "#0c1b27", 3.7 * unit);
    stroke(context, highways, "#5e9cb2", 1.46 * unit);
    stroke(context, crossings, "#132533", 4.7 * unit);
    stroke(context, crossings, "#8abdc9", 1.61 * unit);
    context.setLineDash([3 * unit, 4 * unit]);
    stroke(context, trainLines, "#8085a4", 1.02 * unit);
    context.setLineDash([]);
  }

  function drawBase(context, box, camera, roads, ratio, zoom) {
    let entry = cache.get(context);
    if (!entry) {
      const canvas = document.createElement("canvas");
      entry = { canvas, ink: canvas.getContext("2d") };
      cache.set(context, entry);
    }
    const key = [box.width, box.height, ratio, zoom, camera.cy, camera.scale, roads].join(":");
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
    paintTerrain(ink, 1 / camera.scale, roads);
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
    rain.addColorStop(0, "rgba(74, 153, 250, .58)");
    rain.addColorStop(.45, "rgba(65, 116, 231, .42)");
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

  const roadNames = [
    [113.510, 23.189, "G4", "G4"],
    [112.786, 22.630, "G15", "G15"],
    [114.330, 22.764, "G15", "G15"],
    [114.056, 22.796, "G94", "G94"],
    [113.752, 22.752, "S3", "S3"],
    [113.670, 22.568, "深中通道", "Shenzhen–Zhongshan Link"],
    [113.772, 22.266, "港珠澳大桥", "HK–Zhuhai–Macao Bridge"]
  ];

  function screenPoint(camera, [x, y]) {
    const dx = (x - camera.x) * camera.scale;
    const dy = (y - camera.y) * camera.scale;
    return [
      camera.cx + dx * Math.cos(camera.angle) - dy * Math.sin(camera.angle),
      camera.cy + dx * Math.sin(camera.angle) + dy * Math.cos(camera.angle)
    ];
  }

  function renderRoadNames(context, camera, language) {
    context.save();
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "590 10px system-ui, sans-serif";
    context.lineJoin = "round";
    for (const [lon, lat, zh, en] of roadNames) {
      const [x, y] = screenPoint(camera, project([lon, lat]));
      const name = language === "zh" ? zh : en;
      const width = context.measureText(name).width;
      context.fillStyle = "#102435";
      context.fillRect(x - width / 2 - 4, y - 9, width + 8, 15);
      context.fillStyle = "#a9c6d7";
      context.fillText(name, x, y - 1);
    }
    context.restore();
  }

  function renderCities(context, box, camera, opacity, language) {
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
      const candidates = [[9, -13], [9, 14], [-width - 9, -13], [-width - 9, 14], [-width / 2, -23]];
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
    const { zoom, time, weather, opacity, layers, language, ratio, inspecting, insets } = options;
    if (opacity < .015 || !box.width || !box.height) return;
    const camera = cameraFor(box, zoom, insets);
    const unit = 1 / camera.scale;
    context.save();
    context.globalAlpha = opacity;
    context.drawImage(drawBase(context, box, camera, layers.roads, ratio, zoom), 0, 0, box.width, box.height);
    context.save();
    useCamera(context, camera);
    if (layers.rain) storm(context, weather, unit, time, opacity);
    paintTraffic(context, unit, options);
    context.restore();
    if (inspecting && layers.roads && box.width > 700) renderRoadNames(context, camera, language);
    renderCities(context, box, camera, opacity, language);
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
    context.drawImage(drawBase(context, box, camera, options.layers.roads, options.ratio, 1), 0, 0, box.width, box.height);
    useCamera(context, camera);
    paintTraffic(context, 1 / scale, { ...options, opacity: 1, detail: true });
    context.restore();
  };
})();
