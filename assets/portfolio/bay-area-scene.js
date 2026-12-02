(() => {
  "use strict";

  if (typeof Path2D !== "function") return;
  const width = 600;
  const height = 365;
  const blue = "#6cbefb";
  const mint = "#7ce7cd";
  const amber = "#f6bf75";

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
    dongguan: { point: [335, 179] },
    huizhou: { point: [465, 134], zh: "惠州", en: "Huizhou", label: [10, -11] },
    shenzhen: { point: [400, 223], zh: "深圳", en: "Shenzhen", label: [7, -13], major: true },
    hongkong: { point: [453, 266], zh: "香港", en: "Hong Kong", label: [10, 19], major: true },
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

  const grid = [new Path2D(), new Path2D(), new Path2D()];
  for (let y = 8; y < height - 7; y += 6) {
    for (let x = 8; x < width - 7; x += 6) {
      if (!onLand(x, y)) continue;
      const tone = ((x * 13 + y * 7) % 11) < 4 ? 0 : (x + y) % 4 === 0 ? 1 : 2;
      const size = tone === 2 ? 1.8 : 1.25;
      grid[tone].rect(x, y, size, size);
    }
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

  function rainBand(context, time, opacity) {
    const phase = (1 + Math.sin(time * .44 - Math.PI / 2)) / 2;
    const strength = .64 + .36 * Math.sin(time * .73) ** 2;
    const x = 105 + 413 * phase;
    const y = 123 + 96 * phase;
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
    context.lineWidth = 1.9;
    context.setLineDash([5, 8]);
    for (const radius of [55, 96, 139]) {
      context.beginPath();
      context.arc(0, 0, radius, .08, 4.6);
      context.globalAlpha = strength * opacity * .65;
      context.stroke();
    }
    context.setLineDash([]);
    context.lineWidth = 1.3;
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

  window.drawBayAreaScene = function drawBayAreaScene(context, box, time, opacity, layers, language) {
    if (opacity < .015 || !box.width) return;
    const scale = Math.min(box.width / width, box.height / height);
    const small = scale < .54;
    const motionScale = small ? 1.58 : 1;
    context.save();
    context.translate(box.left + (box.width - width * scale) / 2, box.top + (box.height - height * scale) / 2);
    context.scale(scale, scale);
    context.fillStyle = "#27566c";
    context.globalAlpha = opacity * .25;
    context.fill(land);
    context.strokeStyle = blue;
    context.lineWidth = 1.35 * motionScale;
    context.globalAlpha = opacity * .53;
    context.stroke(land);

    context.fillStyle = blue;
    grid.forEach((points, index) => {
      context.globalAlpha = opacity * (.17 + index * .11);
      context.fill(points);
    });
    if (layers.rain) rainBand(context, time, opacity);
    if (layers.mobility) drawFlows(context, time, opacity, motionScale);
    if (layers.poi) {
      context.fillStyle = amber;
      for (const { x, y, phase, size } of servicePoints) {
        context.globalAlpha = opacity * (.53 + .30 * Math.sin(time * 1.25 + phase));
        context.fillRect(x - size / 2, y - size / 2, size * motionScale, size * motionScale);
      }
    }

    context.font = `600 ${small ? 20 : 13}px system-ui, sans-serif`;
    context.textBaseline = "middle";
    for (const city of Object.values(cities)) {
      const [x, y] = city.point;
      context.fillStyle = city.major ? "#c2eaf8" : blue;
      context.globalAlpha = opacity * (city.major ? .92 : .63);
      disk(context, x, y, (city.major ? 3.8 : 2.5) * motionScale);
      if (city.label && opacity > .48 && (!small || (city.major && scale > .41))) {
        const [dx, dy] = city.label;
        context.fillStyle = "#d3e7ef";
        context.globalAlpha = opacity * .91;
        context.fillText(city[language], x + dx, y + dy);
      }
    }
    context.restore();
  };
})();
