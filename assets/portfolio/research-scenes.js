(() => {
  "use strict";

  const width = 450;
  const height = 240;
  const duration = 10500;
  const color = {
    edge: "#436575",
    muted: "#688895",
    panel: "#112a37",
    mint: "#7ce7cd",
    blue: "#6cbefb",
    water: "#307ab0",
    lilac: "#b7b5fa",
    amber: "#f6bf75",
    white: "#e3f6f8"
  };

  const clamp = (value) => Math.max(0, Math.min(1, value));
  const mix = (start, end, amount) => start + (end - start) * amount;

  function ease(start, end, time) {
    const amount = clamp((time - start) / (end - start));
    return amount * amount * (3 - 2 * amount);
  }

  function drawing(context) {
    context.lineCap = "round";
    context.lineJoin = "round";

    function line(points, fill, thickness = 1.4, opacity = 1, dash = []) {
      context.beginPath();
      context.moveTo(...points[0]);
      for (const point of points.slice(1)) context.lineTo(...point);
      context.strokeStyle = fill;
      context.lineWidth = thickness;
      context.globalAlpha = opacity;
      context.setLineDash(dash);
      context.stroke();
      context.setLineDash([]);
      context.globalAlpha = 1;
    }

    function polygon(points, fill, opacity = 1) {
      context.beginPath();
      context.moveTo(...points[0]);
      for (const point of points.slice(1)) context.lineTo(...point);
      context.closePath();
      context.fillStyle = fill;
      context.globalAlpha = opacity;
      context.fill();
      context.globalAlpha = 1;
    }

    function box(x, y, w, h, fill, border, radius = 4) {
      context.beginPath();
      context.roundRect(x, y, w, h, radius);
      if (fill) {
        context.fillStyle = fill;
        context.fill();
      }
      if (border) {
        context.strokeStyle = border;
        context.lineWidth = 1.15;
        context.stroke();
      }
    }

    function dot(x, y, radius, fill, opacity = 1, outline = false) {
      if (opacity <= 0) return;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.globalAlpha = opacity;
      if (outline) {
        context.strokeStyle = fill;
        context.lineWidth = 1.25;
        context.stroke();
      } else {
        context.fillStyle = fill;
        context.fill();
      }
      context.globalAlpha = 1;
    }

    function packet(points, fraction, fill, opacity = 1, square = false) {
      if (opacity <= 0) return;
      // Keep speed constant through unequal line segments.
      const segments = points.slice(1).map(([x,y], i) => Math.hypot(x-points[i][0], y-points[i][1]));
      const f = fraction % 1;
      opacity *= ease(0,.09,f) * (1-ease(.88,1,f));
      let distance = f * segments.reduce((a,b) => a+b, 0), step = 0;
      while (step < segments.length - 1 && distance > segments[step]) distance -= segments[step++];
      const position = Math.min(points.length - 1.00001, step + distance / (segments[step] || 1));
      const index = Math.floor(position);
      const [a, b] = [points[index], points[index + 1]];
      const x = mix(a[0], b[0], position - index);
      const y = mix(a[1], b[1], position - index);
      dot(x, y, 7, fill, opacity * .18);
      if (square) {
        context.globalAlpha = opacity;
        box(x - 3, y - 3, 6, 6, fill, null, 1);
        context.globalAlpha = 1;
      } else {
        dot(x, y, 3, fill, opacity);
      }
    }

    function hospital(x, y, tint, size = 31) {
      box(x - size / 2, y - size / 2, size, size, color.panel, tint, 6);
      line([[x - .19 * size, y], [x + .19 * size, y]], tint, 2.1);
      line([[x, y - .19 * size], [x, y + .19 * size]], tint, 2.1);
    }

    function home(x, y, tint = color.muted) {
      box(x - 8, y - 1, 16, 13, color.panel, tint, 2);
      line([[x - 11, y - 1], [x, y - 9], [x + 11, y - 1]], tint);
    }

    function depot(x, y, tint) {
      box(x - 14, y - 12, 28, 24, color.panel, tint, 4);
      line([[x - 8, y - 5], [x + 8, y - 5]], tint);
      box(x - 4, y, 8, 12, null, tint, 1);
    }

    return { line, polygon, box, dot, packet, hospital, home, depot };
  }

  const continuityRoad = [[91, 128], [151, 128], [209, 150], [281, 150], [358, 111]];
  const continuityBypass = [[91, 128], [147, 78], [224, 63], [299, 72], [358, 111]];

  function healthcareContinuity(d, { t, second, third }) {
    d.line([[55, 159], [119, 159], [163, 178], [308, 178], [368, 153]], color.edge, 1, .63);
    d.line([[110, 95], [174, 95], [208, 116], [319, 116], [386, 80]], color.edge, 1, .67);
    const flood = [[199, 181], [219, 158], [224, 137], [249, 124], [269, 124], [278, 139], [263, 160], [263, 180]];
    d.polygon(flood, color.water, .48 * second);
    d.line(flood, color.blue, 1.2, .66 * second);
    d.line(continuityRoad, color.edge, 2.2);
    d.line(continuityRoad, color.mint, 2.7, 1 - second);
    d.packet(continuityRoad, t * 4.3, color.mint, 1 - second);
    d.line([[238, 145], [249, 155]], color.amber, 2, second);
    d.line([[249, 145], [238, 155]], color.amber, 2, second);
    d.line(continuityBypass, color.lilac, 1.8, third, [5, 5]);
    d.packet(continuityBypass, t * 4, color.lilac, third);
    d.home(77, 127, color.mint);
    d.home(64, 150);
    d.hospital(371, 111, color.mint, 38);
  }

  const runoff = [[89, 108], [145, 122], [202, 139], [248, 131], [297, 142]];

  function logisticsFlood(d, { t, second, third }) {
    d.polygon([[52, 89], [132, 71], [199, 100], [256, 86], [382, 119], [378, 161], [347, 173], [278, 166], [229, 176], [158, 162], [98, 142]], color.panel);
    d.line([[53, 89], [132, 71], [199, 100], [256, 86], [382, 119], [378, 161]], color.edge, 1.2);
    for (let i = 0; i < 4; i++) {
      d.line([[65 + i * 5, 93 + i * 8], [128, 84 + i * 10], [175, 105 + i * 11], [220, 112 + i * 8]], color.edge, 1, .65);
    }
    for (let i = 0; i < 12; i++) {
      const x = 83 + i * 8;
      const y = 59 + ((t * 7 + i * .31) % 1) * 46;
      d.line([[x, y], [x - 6, y + 12]], color.blue, 1.65, .81 - .43 * third);
    }
    d.line(runoff, color.blue, 2, .32 + .58 * second);
    d.packet(runoff, t * 3.5, color.blue, second);
    d.polygon([[216, 149], [246, 128], [279, 126], [321, 135], [346, 153], [320, 168], [271, 168], [241, 158]], color.water, .58 * second);
    d.line([[221, 150], [252, 143], [284, 149], [320, 148], [337, 154]], color.blue, 1.4, second);
    d.dot(309, 145, 22 + (t * 37) % 5, color.amber, .65 * third, true);
    d.depot(309, 145, third > .25 ? color.amber : color.muted);
    d.depot(356, 122, color.muted);
    d.depot(269, 111, color.muted);
  }

  const population = [[80, 103], [107, 137], [123, 110], [144, 151], [161, 122], [176, 92], [187, 131], [204, 154], [220, 97], [235, 131], [250, 143]];

  function socialVulnerability(d, { second, third }) {
    d.box(58, 62, 211, 119, color.panel, color.edge, 8);
    for (let x = 78; x <= 258; x += 20) d.line([[x, 64], [x, 179]], color.edge, .8, .42);
    for (let y = 82; y <= 166; y += 21) d.line([[60, y], [267, y]], color.edge, .8, .42);
    const floodplain = [[61, 115], [96, 110], [131, 134], [164, 129], [195, 104], [226, 107], [267, 122], [267, 157], [230, 137], [205, 133], [178, 152], [154, 164], [121, 158], [88, 140], [61, 146]];
    d.polygon(floodplain, color.water, .48 + .22 * second);
    d.line([[61, 129], [93, 124], [127, 146], [156, 147], [190, 121], [219, 120], [267, 141]], color.blue, 2.25, .83);
    for (const [x, y] of population) d.dot(x, y, 3, color.white, second);
    for (const [x, y] of [population[3], population[6], population[9], population[10]]) {
      d.dot(x, y, 7 + 4 * third, color.amber, .84 * third, true);
    }
    d.line([[278, 121], [317, 121]], color.lilac, 1.4, .7 * third, [3, 4]);
    d.box(325, 77, 63, 88, color.panel, color.edge, 6);
    for (const [index, y] of [96, 121, 146].entries()) {
      d.dot(340, y, 3, index === 1 ? color.amber : color.lilac, .3 + .7 * third);
      d.line([[352, y], [375, y]], color.muted, 2, .32 + .43 * third);
    }
  }

  const origins = [[77, 76], [106, 76], [77, 116], [106, 116], [77, 157], [106, 157]];
  const providers = [[356, 77], [375, 119], [349, 164]];
  const connections = [[0, 0, 1, 0], [1, 0, 1, 0], [2, 1, 0, 1], [3, 1, 2, 0], [4, 2, 1, 2], [5, 2, 2, 1]];

  function healthcareMobility(d, { t, second, third }) {
    const stages = [1 - second, second * (1 - third), third];
    for (const [origin, ...destinations] of connections) {
      const [x, y] = origins[origin];
      const tint = origin < 3 ? color.mint : color.lilac;
      destinations.forEach((destination, index) => {
        const [endX, endY] = providers[destination];
        const path = [[x + 9, y], [159, y], [212, mix(y, endY, .36)], [271, mix(y, endY, .74)], [endX - 15, endY]];
        const activity = stages[index];
        d.line(path, tint, 1.55, .65 * activity);
        if (origin % 2 === 0) d.packet(path, t * 3.2 + origin * .14, tint, .85 * activity);
      });
      d.box(x - 8, y - 8, 16, 16, color.panel, tint, 3);
      d.dot(x, y, 2, tint, .8);
    }
    for (const [x, y] of providers) d.hospital(x, y, color.blue, 28);
    d.line([[62, 54], [122, 54]], color.edge, 1.1);
    d.line([[335, 53], [389, 53]], color.edge, 1.1);
  }

  const knowledgeNodes = [[58, 84], [105, 65], [71, 145], [117, 166], [142, 120], [96, 111]];

  function knowledgePrediction(d, { t, second, third }) {
    for (const [a, b] of [[0, 1], [0, 5], [1, 4], [2, 5], [2, 3], [3, 4], [4, 5], [1, 5]]) {
      d.line([knowledgeNodes[a], knowledgeNodes[b]], color.blue, 1.3, .58);
    }
    for (const [index, [x, y]] of knowledgeNodes.entries()) {
      d.dot(x, y, index === 4 ? 7 : 4.5, index === 4 ? color.mint : color.blue, .92);
      d.dot(x, y, 10, color.blue, .28, true);
    }
    const evidence = [[151, 120], [176, 120], [194, 120]];
    d.line(evidence, color.mint, 1.9, .42 + .58 * second);
    d.packet(evidence, t * 4, color.mint);
    d.box(195, 85, 72, 70, color.panel, second > .22 ? color.mint : color.edge, 10);
    d.polygon([[231, 101], [249, 120], [231, 139], [213, 120]], color.mint, .15 + .48 * second);
    d.dot(231, 120, 5.5, color.white, .65 + .35 * second);
    for (const [index, y] of [72, 120, 168].entries()) {
      const inference = [[268, 120], [298, 120], [322, y], [358, y]];
      d.line(inference, color.lilac, 1.5, .25 + .56 * second);
      d.packet(inference, t * 3.6 + index * .18, color.lilac, third);
      d.dot(374, y, 17 + ((t * 24 + index * 2) % 7), color.lilac, .63 * third, true);
      d.hospital(374, y, color.lilac, 25);
    }
  }

  const deliveryHomes = [[63, 84], [65, 153], [109, 117], [337, 79], [374, 114], [339, 167]];
  const deliveryRoutes = [
    [[183, 98], [143, 98], [143, 84], [75, 84]],
    [[183, 98], [134, 98], [134, 153], [78, 153]],
    [[183, 98], [147, 98], [147, 117], [119, 117]],
    [[268, 145], [307, 145], [307, 79], [325, 79]],
    [[268, 145], [306, 145], [306, 114], [361, 114]],
    [[268, 145], [293, 145], [293, 167], [327, 167]]
  ];
  const reliefRoute = [[253, 146], [226, 146], [226, 175], [134, 175], [134, 153], [78, 153]];

  function lastMile(d, { t, second, third }) {
    for (const y of [64, 99, 145, 178]) d.line([[51, y], [392, y]], color.edge, 1, .42);
    for (const x of [91, 134, 226, 306, 359]) d.line([[x, 57], [x, 183]], color.edge, 1, .38);
    d.polygon([[153, 79], [180, 68], [209, 75], [222, 101], [207, 123], [169, 122], [152, 107]], color.water, .61 * second);
    deliveryRoutes.forEach((route, index) => {
      const blocked = index < 3;
      const tint = blocked ? color.mint : color.blue;
      const activity = blocked ? 1 - second : 1;
      d.line(route, tint, 1.55, .18 + .52 * activity);
      d.packet(route, t * 3.3 + index * .21, tint, activity, true);
    });
    d.line(reliefRoute, color.lilac, 2, third, [4, 4]);
    d.packet(reliefRoute, t * 3.6, color.lilac, third, true);
    d.dot(194, 98, 24, color.amber, .7 * second, true);
    d.depot(194, 98, second > .34 ? color.amber : color.mint);
    d.depot(258, 146, color.blue);
    for (const [x, y] of deliveryHomes) d.home(x, y);
  }

  function indicators(d, { t, second, third }) {
    d.box(60, 63, 75, 104, color.panel, color.edge, 6);
    d.box(72, 74, 75, 104, color.panel, color.blue, 6);
    for (const [index, y] of [94, 110, 126, 144, 159].entries()) {
      d.line([[85, y], [index % 2 ? 122 : 135, y]], index === 2 ? color.blue : color.muted, 2, .78);
    }
    d.line([[151, 126], [181, 126]], color.blue, 1.3, .7, [3, 3]);
    d.packet([[152, 126], [181, 126]], t * 4, color.blue);
    d.box(187, 94, 80, 66, color.panel, color.edge, 7);
    const scan = 104 + 43 * ((t * 3.5) % 1);
    d.line([[196, scan], [258, scan]], color.blue, 1.3, .69 * (1 - third));
    d.line([[200, 117], [254, 117]], color.mint, 3.2, .22 + .78 * second);
    d.line([[200, 135], [241, 135]], color.muted, 2, .62);
    d.line([[269, 126], [304, 126]], color.mint, 1.3, .31 + .65 * third, [3, 3]);
    d.packet([[269, 126], [304, 126]], t * 4, color.mint, third);
    for (const y of [83, 126, 169]) {
      d.box(311, y - 16, 77, 32, color.panel, color.edge, 5);
      d.dot(327, y, 7, color.mint, .28 + .65 * third, true);
      d.line([[324, y], [327, y + 2], [331, y - 3]], color.mint, 1.5, third);
      d.line([[340, y], [375, y]], color.muted, 2, .67);
    }
  }

  const joggingPaths = [
    [[64, 161], [109, 137], [151, 143], [195, 106], [250, 113], [309, 75], [380, 84]],
    [[70, 106], [111, 103], [150, 77], [193, 80], [240, 154], [299, 162], [369, 132]]
  ];

  function jogging(d, { t, second, third }) {
    for (const path of [
      [[52, 82], [96, 74], [140, 55], [185, 62], [219, 89], [275, 83], [311, 51]],
      [[52, 134], [94, 123], [132, 127], [169, 99], [216, 98], [262, 132], [317, 115], [384, 128]],
      [[96, 74], [111, 103], [109, 137], [141, 181]], [[187, 65], [195, 106], [167, 172]],
      [[262, 61], [250, 113], [240, 154], [273, 181]], [[309, 75], [317, 115], [299, 162], [343, 173]]
    ]) d.line(path, color.edge, 1.5, .6);
    joggingPaths.forEach((path, index) => {
      const tint = index ? color.lilac : color.mint;
      d.line(path, color.muted, 1.8);
      d.line(path, tint, 3, second);
      for (let i = 0; i < 6; i++) {
        const point = path[i];
        d.dot(point[0] + (i % 3 - 1) * 5, point[1] - 7 + (i % 2) * 15, 2.7, tint, .8 * (1 - second));
      }
      d.packet(path, t * (index ? 2.8 : 4.4) + .1, tint);
      d.packet(path, t * (index ? 2.8 : 4.4) + .29, tint, third * .8);
      if (index === 0) d.packet(path, t * 4.4 + .48, tint, third * .85);
    });
  }

  function floodWorkbench(d, { t, second, third }) {
    d.box(58, 50, 334, 134, color.panel, color.edge, 9);
    d.line([[58, 71], [391, 71]], color.edge, 1);
    for (const x of [71, 81, 91]) d.dot(x, 60, 2, color.muted);
    d.line([[119, 72], [119, 182]], color.edge, 1);
    for (const [index, y] of [88, 107, 126].entries()) {
      d.box(72, y - 4, 8, 8, index === 1 ? color.blue : null, color.muted, 2);
      d.line([[85, y], [106, y]], color.muted, 1.8, .8);
    }
    d.line([[128, 96], [176, 86], [213, 112], [254, 102], [329, 113], [380, 92]], color.edge, 1.4);
    d.line([[133, 129], [173, 121], [209, 138], [271, 131], [320, 147], [379, 131]], color.edge, 1.4);
    d.line([[179, 75], [193, 107], [174, 151]], color.edge, 1.1);
    d.line([[281, 76], [271, 131], [286, 151]], color.edge, 1.1);
    for (let i = 0; i < 22; i++) {
      const x = 201 + (i % 9) * 9;
      const y = 102 + Math.floor(i / 9) * 9 + (i % 4) * 2;
      const activity = second * (.32 + .49 * Math.sin(t * 13 + i * .36) ** 2);
      d.polygon([[x, y], [x + 8, y], [x + 8, y + 8], [x, y + 8]], color.blue, activity);
    }
    d.line([[131, 166], [378, 166]], color.edge, 2);
    const cursor = 138 + 220 * ease(.18, .87, t);
    d.line([[131, 166], [cursor, 166]], color.blue, 2, .74);
    d.dot(cursor, 166, 4.7, color.blue);
    d.line([[227, 92], [286, 92], [286, 144], [227, 144], [227, 92]], color.amber, 1.6, third, [3, 3]);
    d.dot(257, 117, 7, color.amber, third);
    d.dot(257, 117, 15, color.amber, .7 * third, true);
  }

  const illustrations = {
    "healthcare-service-continuity": healthcareContinuity,
    "prd-logistics-flood-risk": logisticsFlood,
    "floodplain-social-vulnerability": socialVulnerability,
    "shenzhen-healthcare-mobility": healthcareMobility,
    "knowledge-grounded-healthcare-od": knowledgePrediction,
    "shenzhen-last-mile-delivery": lastMile,
    "urban-resilience-indicators": indicators,
    "shenzhen-jogging-mobility": jogging,
    "shenzhen-flood-workbench": floodWorkbench
  };

  function render(scene, time) {
    const t = time / duration % 1;
    const reset = 1 - ease(.86, 1, t);
    scene.context.clearRect(0, 0, width, height);
    scene.lastTime = time;
    if (scene.maps) {
      if (scene.ready) {
        const i = Math.floor(3 * t);
        const k = ease(.80, 1, t * 3 - i);
        const h = scene.stages.length ? 185 : 218;
        const y = scene.stages.length ? 19 : 16;
        const w = h * 772 / 398;
        scene.context.drawImage(scene.maps[i], (width - w) / 2, y, w, h);
        if (k > 0) {
          scene.context.globalAlpha = k;
          scene.context.drawImage(scene.maps[(i + 1) % 3], (width - w) / 2, y, w, h);
          scene.context.globalAlpha = 1;
        }
      }
    } else scene.illustrate(scene.draw, {
      t, second: ease(.29, .46, t) * reset, third: ease(.6, .77, t) * reset
    });
    const stage = Math.floor(t * 3);
    if (stage !== scene.stage) {
      scene.stages[scene.stage]?.classList.remove("is-current");
      scene.stages[stage]?.classList.add("is-current");
      scene.stage = stage;
    }
  }

  const assetRoot = new URL("media/", document.currentScript.src);
  const scenes = new Map();
  for (const element of document.querySelectorAll("[data-project-concept]")) {
    const illustrate = illustrations[element.dataset.projectConcept];
    const canvas = element.querySelector("canvas");
    const context = canvas.getContext("2d");
    if (!illustrate || !context || typeof context.roundRect !== "function") continue;
    context.scale(canvas.width / width, canvas.height / height);
    const scene = {
      illustrate, context, draw: drawing(context), stages: element.querySelectorAll("li"),
      time: duration * (.08 + scenes.size * .04), stage: -1
    };
    if (element.dataset.atlas) {
      const images = [0, 1, 2].map(i => {
        const image = new Image();
        image.src = new URL(element.dataset.atlas + "-" + i + ".webp", assetRoot);
        return image;
      });
      scene.maps = images;
      Promise.all(images.map(image => image.decode())).then(() => {
        scene.ready = true;
        render(scene, scene.lastTime ?? scene.time);
      }).catch(() => { element.hidden = true; if (element.previousElementSibling?.tagName === "IMG") element.previousElementSibling.hidden = false; });
    }
    const guide = element.closest("[data-guide]");
    if (guide) {
      // Detail views advance only on request, leaving time to read each observation.
      const tabs = [...guide.querySelectorAll("button")];
      let current = .18, tick = 0;
      const select = (i) => {
        tabs.forEach((tab, k) => {
          tab.setAttribute("aria-pressed", String(k === i));
          document.getElementById(tab.getAttribute("aria-controls")).hidden = i !== k;
        });
        cancelAnimationFrame(tick);
        const start = current, end = [.18, .52, .81][i], since = performance.now();
        const draw = now => {
          const fraction = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : ease(0, 620, now - since);
          current = mix(start, end, fraction);
          render(scene, duration * current);
          if (fraction < 1) tick = requestAnimationFrame(draw);
        };
        draw(since);
      };
      tabs.forEach((tab, i) => tab.addEventListener("click", () => select(i)));
      element.hidden = false;
      select(0);
      continue;
    }
    render(scene, matchMedia("(prefers-reduced-motion: reduce)").matches ? duration * .8 : scene.time);
    element.hidden = false;
    const fallback = element.previousElementSibling;
    if (fallback?.tagName === "IMG") fallback.hidden = true;
    scenes.set(element, scene);
  }
  if (!scenes.size || !("IntersectionObserver" in window)) return;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const visible = new Set();
  let paused = false;
  let frame = 0;
  let lastPaint = null;

  function updatePlayback() {
    if (paused || document.body.classList.contains("atlas-inspect") || motion.matches || document.hidden || !visible.size) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastPaint = null;
    } else if (!frame) {
      frame = requestAnimationFrame(paint);
    }
  }

  function paint(now) {
    frame = 0;
    const elapsed = lastPaint === null ? 33 : now - lastPaint;
    if (elapsed >= 1000 / 60 - 1) {
      for (const scene of visible) {
        scene.time = (scene.time + Math.min(elapsed, 60)) % duration;
        render(scene, scene.time);
      }
      lastPaint = now;
    }
    updatePlayback();
  }

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const scene = scenes.get(target);
      if (isIntersecting) visible.add(scene);
      else visible.delete(scene);
    }
    updatePlayback();
  });
  scenes.forEach((_, element) => observer.observe(element));

  function updateMotionPreference() {
    if (motion.matches) {
      for (const scene of scenes.values()) render(scene, duration * .8);
    }
    updatePlayback();
  }

  document.addEventListener("portfolio-motion", ({ detail }) => {
    paused = detail.paused;
    updatePlayback();
  });
  new MutationObserver(updatePlayback).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", updatePlayback);
  motion.addEventListener("change", updateMotionPreference);
  updatePlayback();
})();
