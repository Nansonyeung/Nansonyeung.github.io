(() => {
  "use strict";

  if (typeof Path2D !== "function") return;
  const width = 600;
  const height = 365;
  const blue = "#6cbefb";
  const mint = "#7ce7cd";
  const amber = "#f6bf75";
  const unit = (number) => Math.min(1, Math.max(0, number));
  const mix = (from, to, amount) => from + (to - from) * amount;

  // Simplified outline and city placement based on the map credited in portfolio/README.md.
  const outline = [
    [27, 13], [52, 22], [75, 19], [95, 10], [107, 43], [123, 57], [126, 78], [150, 90],
    [182, 79], [207, 100], [237, 84], [246, 62], [234, 49], [246, 23], [280, 7], [309, 25],
    [323, 49], [319, 63], [337, 80], [342, 105], [361, 118], [380, 106], [390, 94], [408, 101],
    [424, 69], [438, 34], [474, 29], [495, 42], [530, 44], [519, 68], [526, 99], [548, 123],
    [569, 145], [566, 160], [588, 179], [574, 197], [579, 225], [564, 240], [538, 248], [523, 270],
    [503, 277], [488, 271], [465, 281], [445, 258], [423, 248], [406, 246], [391, 248], [370, 224],
    [349, 213], [332, 194], [318, 200], [317, 213], [330, 226], [310, 242], [305, 256], [314, 272],
    [335, 290], [340, 307], [323, 324], [301, 313], [276, 326], [243, 309], [223, 325], [204, 318],
    [187, 338], [154, 354], [146, 340], [116, 352], [106, 336], [76, 352], [45, 347], [55, 330],
    [30, 320], [29, 302], [55, 289], [58, 267], [79, 247], [118, 236], [133, 215], [139, 191],
    [159, 178], [145, 161], [123, 163], [110, 149], [90, 152], [74, 127], [58, 114], [53, 95],
    [28, 91], [11, 73], [21, 51], [12, 35]
  ];
  const cities = {
    zhaoqing: { point: [140, 136], zh: "肇庆", en: "Zhaoqing", label: [-12, -14] },
    foshan: { point: [207, 164] },
    guangzhou: { point: [268, 130], zh: "广州", en: "Guangzhou", label: [-10, -17], major: true },
    dongguan: { point: [335, 179], zh: "东莞", en: "Dongguan", label: [8, -10] },
    huizhou: { point: [465, 134], zh: "惠州", en: "Huizhou", label: [10, -11] },
    shenzhen: { point: [400, 223], zh: "深圳", en: "Shenzhen", label: [7, -13], major: true },
    hongkong: { point: [453, 266], zh: "香港", en: "Hong Kong", label: [10, 19] },
    zhongshan: { point: [260, 233] },
    jiangmen: { point: [162, 260], zh: "江门", en: "Jiangmen", label: [-13, 20] },
    zhuhai: { point: [281, 278], zh: "珠海", en: "Zhuhai", label: [-12, 21] },
    macao: { point: [314, 298] }
  };

  function polygon(path, points) {
    path.moveTo(...points[0]);
    for (const point of points.slice(1)) path.lineTo(...point);
    path.closePath();
  }

  const land = new Path2D();
  polygon(land, outline);
  polygon(land, [[375, 265], [384, 261], [396, 268], [394, 278], [379, 276]]);
  polygon(land, [[449, 291], [473, 286], [489, 292], [473, 302], [453, 299]]);
  polygon(land, [[494, 298], [502, 293], [514, 297], [509, 305], [497, 307]]);

  function onLand(x, y) {
    let inside = false;
    let [previousX, previousY] = outline.at(-1);
    for (const [nextX, nextY] of outline) {
      if ((nextY > y) !== (previousY > y) && x < (previousX - nextX) * (y - nextY) / (previousY - nextY) + nextX) {
        inside = !inside;
      }
      previousX = nextX;
      previousY = nextY;
    }
    return inside;
  }

  function pathFromLines(lines) {
    const path = new Path2D();
    for (const [first, ...rest] of lines) {
      path.moveTo(...first);
      for (const point of rest) path.lineTo(...point);
    }
    return path;
  }

  // Generalized expressway connections and crossings, referenced in portfolio/README.md.
  const expressways = pathFromLines([
    [[258, 96], [266, 116], [280, 129], [297, 134], [309, 145], [316, 157], [331, 170], [344, 185], [347, 198], [365, 210], [380, 219], [395, 220], [404, 230], [413, 244]],
    [[303, 132], [306, 147], [310, 158], [305, 170], [315, 182], [325, 193], [333, 197], [349, 208], [360, 214], [370, 227], [383, 236], [402, 240]],
    [[257, 123], [273, 114], [288, 119], [301, 128], [314, 128], [330, 122], [353, 126], [381, 130], [406, 124], [426, 119], [461, 131], [493, 134]],
    [[175, 150], [197, 153], [217, 157], [233, 154], [248, 144], [260, 141], [281, 143], [300, 140]],
    [[240, 139], [239, 154], [246, 171], [259, 190], [269, 210], [274, 233], [273, 253], [283, 270], [284, 290], [301, 310]],
    [[408, 122], [399, 137], [389, 150], [388, 169], [395, 179], [394, 197], [408, 214], [430, 231]],
    [[185, 244], [208, 240], [236, 232], [257, 229], [275, 232], [297, 245], [310, 254]],
    [[359, 215], [378, 203], [400, 201], [414, 212], [435, 216], [452, 229], [478, 237]],
    [[378, 238], [401, 237], [419, 236], [437, 232], [453, 234], [464, 243], [490, 245]],
    [[295, 175], [303, 187], [318, 192], [332, 194], [341, 194], [347, 198]],
    [[277, 241], [292, 243], [309, 235], [333, 224], [350, 219], [359, 215]]
  ]);
  const connectors = pathFromLines([
    [[219, 166], [237, 168], [258, 163], [278, 161], [302, 151], [323, 150], [362, 155], [389, 150]],
    [[250, 105], [244, 127], [254, 142], [270, 149], [291, 145], [300, 129], [292, 113], [278, 106], [260, 105]],
    [[259, 214], [279, 207], [294, 197], [303, 187], [320, 181], [336, 174], [357, 177], [389, 170]],
    [[231, 193], [251, 191], [273, 185], [281, 176], [287, 159], [290, 145]],
    [[292, 263], [317, 275], [340, 282], [374, 274], [402, 260], [419, 240]],
    [[494, 156], [463, 165], [440, 172], [412, 188], [395, 198], [377, 201], [356, 196]],
    [[352, 132], [354, 151], [351, 172], [356, 194], [373, 214]],
    [[455, 195], [449, 211], [435, 228], [422, 243]],
    [[206, 216], [234, 217], [259, 203], [271, 186], [282, 176]],
    [[452, 252], [469, 245], [479, 240], [501, 225], [539, 216]]
  ]);

  // The local meshes illustrate built-up areas. They are not individual street alignments.
  const streets = new Path2D();
  for (const [cx, cy, spacing, bearing, columns, rows] of [
    [266, 130, 4.2, -.16, 13, 10],
    [227, 162, 4.9, .23, 12, 8],
    [335, 180, 4.7, .35, 11, 9],
    [399, 220, 4.2, -.26, 17, 8],
    [279, 235, 5.2, -.22, 9, 8],
    [468, 142, 6.1, .14, 8, 6]
  ]) {
    const cos = Math.cos(bearing), sin = Math.sin(bearing);
    function node(col, row) {
      const x = (col - (columns - 1) / 2 + .21 * Math.sin(col * 7 + row * 3)) * spacing;
      const y = (row - (rows - 1) / 2 + .24 * Math.cos(col * 2 + row * 5)) * spacing;
      return [cx + cos * x - sin * y, cy + sin * x + cos * y];
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const from = node(col, row);
        if (!onLand(...from) || (row * 11 + col * 7) % 21 > 17) continue;
        for (const to of [col + 1 < columns && node(col + 1, row), row + 1 < rows && node(col, row + 1)]) {
          if (!to || !onLand(...to)) continue;
          streets.moveTo(...from);
          streets.lineTo(...to);
        }
      }
    }
  }

  const patterns = new WeakMap();

  function mapDots(context) {
    if (!patterns.has(context)) {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 8;
      const ink = tile.getContext("2d");
      if (!ink) return;
      ink.fillStyle = "#7aaecf";
      ink.fillRect(1, 1, 1.2, 1.2);
      ink.fillStyle = "#4c7390";
      ink.fillRect(5, 5, .8, .8);
      patterns.set(context, context.createPattern(tile, "repeat"));
    }
    return patterns.get(context);
  }

  const servicePoints = Object.values(cities).flatMap(({ point: [x, y] }, cityIndex) => {
    const cluster = [];
    for (let i = 0; i < 8; i++) {
      const angle = i * 2.4 + cityIndex;
      const radius = 8 + i * 2.6;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (onLand(px, py)) cluster.push({ x: px, y: py, phase: angle, size: i % 3 === 0 ? 3.6 : 2.6 });
    }
    return cluster;
  });

  const flows = [
    ["zhaoqing", "foshan", -19], ["foshan", "guangzhou", -18], ["guangzhou", "dongguan", -27],
    ["dongguan", "shenzhen", -19], ["huizhou", "shenzhen", 28], ["shenzhen", "hongkong", -20],
    ["guangzhou", "zhongshan", 18], ["jiangmen", "zhongshan", -23], ["zhongshan", "shenzhen", -36],
    ["zhuhai", "hongkong", 34], ["zhongshan", "zhuhai", 16], ["macao", "zhuhai", 16]
  ].map(([from, to, bend], index) => {
    const [x1, y1] = cities[from].point;
    const [x2, y2] = cities[to].point;
    const distance = Math.hypot(x2 - x1, y2 - y1);
    return {
      x1, y1, x2, y2,
      cx: (x1 + x2) / 2 + (y1 - y2) / distance * bend,
      cy: (y1 + y2) / 2 + (x2 - x1) / distance * bend,
      speed: .27 + index % 4 * .055,
      offset: index * .39
    };
  });

  function disk(context, x, y, radius) {
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.fill();
  }

  function rainBand(context, time, opacity, stroke) {
    const phase = (1 + Math.sin(time * .44 - Math.PI / 2)) / 2;
    const strength = .64 + .36 * Math.sin(time * .73) ** 2;
    const x = 191 + 277 * phase;
    const y = 113 + 109 * phase;
    context.save();
    context.clip(land);
    context.translate(x, y);
    context.rotate(.37);
    context.scale(1, .64);
    const color = context.createRadialGradient(0, 0, 15, 0, 0, 162);
    color.addColorStop(0, "rgba(78, 158, 250, .62)");
    color.addColorStop(.56, "rgba(58, 138, 231, .34)");
    color.addColorStop(1, "rgba(41, 118, 211, 0)");
    context.fillStyle = color;
    context.globalAlpha = strength * opacity;
    context.fillRect(-163, -163, 326, 326);
    context.strokeStyle = blue;
    context.lineWidth = 1.65 * stroke;
    context.setLineDash([5 * stroke, 8 * stroke]);
    for (const radius of [55, 96, 139]) {
      context.beginPath();
      context.arc(0, 0, radius, .08, 4.6);
      context.globalAlpha = strength * opacity * .65;
      context.stroke();
    }
    context.setLineDash([]);
    context.lineWidth = 1.32 * stroke;
    for (let i = 0; i < 34; i++) {
      const rx = (i * 41 % 203) - 101;
      const ry = (i * 23 + time * 39) % 182 - 91;
      context.globalAlpha = strength * opacity * (.32 + i % 4 * .13);
      context.beginPath();
      context.moveTo(rx, ry);
      context.lineTo(rx - 4, ry + 9);
      context.stroke();
    }
    context.restore();
  }

  function drawFlows(context, time, opacity, motionScale) {
    context.strokeStyle = mint;
    context.fillStyle = mint;
    context.lineWidth = 1.4 * motionScale;
    for (const { x1, y1, x2, y2, cx, cy, speed, offset } of flows) {
      context.beginPath();
      context.moveTo(x1, y1);
      context.quadraticCurveTo(cx, cy, x2, y2);
      context.globalAlpha = opacity * .43;
      context.stroke();
      const position = (time * speed + offset) % 1;
      for (let i = 3; i >= 0; i--) {
        const t = position - i * .038;
        if (t < 0) continue;
        const u = 1 - t;
        const x = u * u * x1 + 2 * u * t * cx + t * t * x2;
        const y = u * u * y1 + 2 * u * t * cy + t * t * y2;
        context.globalAlpha = opacity * (1 - i * .21) * (.4 + .6 * Math.sin(t * Math.PI));
        disk(context, x, y, (3.5 - i * .66) * motionScale);
      }
    }
  }

  function corridorCamera(box, zoom) {
    const aspect = box.width / box.height;
    const angle = .86 * unit((.61 - aspect) / .32);
    const [gx, gy] = cities.guangzhou.point;
    const [sx, sy] = cities.shenzhen.point;
    const dx = sx - gx, dy = sy - gy;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const fit = Math.min(box.width / (width * .96), box.height / height);
    const focus = Math.min(
      Math.max(box.width / 204, box.height / 249),
      box.width / (Math.abs(dx * cos - dy * sin) + 54),
      box.height / (Math.abs(dx * sin + dy * cos) + 66)
    );
    return {
      x: mix(width * .5, (gx + sx) / 2, zoom),
      y: mix(height * .5, (gy + sy) / 2, zoom),
      screenX: box.width * .5,
      screenY: box.height * (aspect < .35 ? .55 : .49),
      angle: angle * zoom,
      scale: mix(fit, focus, zoom)
    };
  }

  function drawRoads(context, scale, opacity, zoom) {
    context.lineJoin = "round";
    context.lineCap = "round";
    context.globalAlpha = opacity * (.13 + .27 * zoom);
    context.strokeStyle = "#69a0b5";
    context.lineWidth = .77 / scale;
    context.stroke(streets);
    context.globalAlpha = opacity * (.24 + .20 * zoom);
    context.strokeStyle = "#7dafc1";
    context.lineWidth = 1.08 / scale;
    context.stroke(connectors);
    context.globalAlpha = opacity * (.34 + .28 * zoom);
    context.strokeStyle = "#416f91";
    context.lineWidth = 3.2 / scale;
    context.stroke(expressways);
    context.globalAlpha = opacity * (.49 + .28 * zoom);
    context.strokeStyle = "#9bd5df";
    context.lineWidth = 1.28 / scale;
    context.stroke(expressways);
  }

  function drawCities(context, box, camera, opacity, zoom, language) {
    const cos = Math.cos(camera.angle), sin = Math.sin(camera.angle);
    context.textBaseline = "middle";
    context.lineJoin = "round";
    const compact = box.width < 300;
    for (const city of Object.values(cities)) {
      const mapX = (city.point[0] - camera.x) * camera.scale;
      const mapY = (city.point[1] - camera.y) * camera.scale;
      const x = camera.screenX + mapX * cos - mapY * sin;
      const y = camera.screenY + mapX * sin + mapY * cos;
      if (x < 9 || x > box.width - 9 || y < 14 || y > box.height - 14) continue;
      if (city.major) {
        context.beginPath();
        context.arc(x, y, compact ? 8 : 12, 0, Math.PI * 2);
        context.lineWidth = 1;
        context.strokeStyle = mint;
        context.globalAlpha = opacity * (.28 + zoom * .28);
        context.stroke();
      }
      context.fillStyle = city.major ? "#c5f5ef" : blue;
      context.globalAlpha = opacity * (city.major ? .98 : .62);
      disk(context, x, y, city.major ? (compact ? 3 : 4.2) : 2.3);
      const showLabels = city.label && opacity > .29 && (!compact || city.major || (zoom > .82 && city.en === "Dongguan"));
      if (!showLabels) continue;
      const [dx, dy] = city.label;
      const name = city[language];
      const size = city.major ? (compact ? 14 : 19) : (compact ? 11 : 13);
      context.font = (city.major ? "700 " : "580 ") + size + "px system-ui, sans-serif";
      const labelX = Math.max(9, Math.min(box.width - context.measureText(name).width - 8, x + (city.major ? 9 : dx)));
      const labelY = y + (city.major ? -16 : dy);
      context.globalAlpha = opacity * (city.major ? 1 : .83);
      context.strokeStyle = "#0b2032";
      context.lineWidth = 3;
      context.strokeText(name, labelX, labelY);
      context.fillStyle = city.major ? "#d4f3f4" : "#a6c3d1";
      context.fillText(name, labelX, labelY);
    }
  }

  window.drawBayAreaScene = function drawBayAreaScene(context, box, { zoom, time, opacity, layers, language }) {
    if (opacity < .015 || !box.width || !box.height) return;
    const camera = corridorCamera(box, zoom);
    const scale = camera.scale;
    const featureScale = 1 / Math.max(.60, scale);
    context.save();
    context.beginPath();
    context.rect(0, 0, box.width, box.height);
    context.clip();

    const wash = context.createLinearGradient(0, 0, box.width, box.height * .42);
    wash.addColorStop(0, "#0e2636");
    wash.addColorStop(.72, "#0b2336");
    wash.addColorStop(1, "#102637");
    context.fillStyle = wash;
    context.globalAlpha = opacity * .72;
    context.fillRect(0, 0, box.width, box.height);

    const screenTransform = context.getTransform();
    context.save();
    context.translate(camera.screenX, camera.screenY);
    context.rotate(camera.angle);
    context.scale(scale, scale);
    context.translate(-camera.x, -camera.y);
    context.fillStyle = "#254a61";
    context.globalAlpha = opacity * .43;
    context.fill(land);
    context.strokeStyle = blue;
    context.lineWidth = 1.35 * featureScale;
    context.globalAlpha = opacity * .54;
    context.stroke(land);

    const pattern = mapDots(context);
    if (pattern) {
      context.save();
      context.clip(land);
      context.setTransform(screenTransform);
      context.fillStyle = pattern;
      context.globalAlpha = opacity * .55;
      context.fillRect(0, 0, box.width, box.height);
      context.restore();
    }
    if (layers.rain) rainBand(context, time, opacity * .68, featureScale);
    if (layers.roads) drawRoads(context, scale, opacity, zoom);
    if (layers.mobility) drawFlows(context, time, opacity, featureScale);
    if (layers.poi) {
      context.fillStyle = amber;
      for (const { x, y, phase, size } of servicePoints) {
        const pixel = size * featureScale;
        context.globalAlpha = opacity * (.47 + .27 * Math.sin(time * 1.25 + phase));
        context.fillRect(x - pixel / 2, y - pixel / 2, pixel, pixel);
      }
    }
    context.restore();
    drawCities(context, box, camera, opacity, zoom, language);
    context.restore();
  };
})();
