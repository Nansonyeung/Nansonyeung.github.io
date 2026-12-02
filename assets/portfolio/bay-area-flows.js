(() => {
  "use strict";

  const clamp = (value) => Math.max(0, Math.min(1, value));
  function ease(value) {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  }

  const phases = [0, 5, 11, 20, 28];
  const phaseSamples = [2.5, 8.7, 15, 23.8];
  const kinds = {
    parcel: { group: "logistics", color: "#75ebbe", width: 1.35, dash: [2.4, 3.4], speed: .24, shape: "square" },
    delivery: { group: "logistics", color: "#ffdb84", width: 2.65, dash: [], speed: .36, shape: "diamond" },
    truck: { group: "logistics", color: "#6abaff", width: 1.85, dash: [], speed: .14, shape: "vehicle" },
    rail: { group: "logistics", color: "#c4a8ff", width: 1.55, dash: [6, 4], speed: .19, shape: "train" },
    visit: { group: "healthcare", color: "#8eeef4", width: 1.20, dash: [], speed: .22, shape: "dot" },
    referral: { group: "healthcare", color: "#f3a5df", width: 1.6, dash: [5, 4], speed: .17, shape: "chevron" },
    emergency: { group: "healthcare", color: "#ff9b8e", width: 2.15, dash: [], speed: .28, shape: "cross" }
  };

  // Routes and nodes below are constructed examples of service relationships. Coordinates place
  // them on the regional diagram, without identifying actual facilities or customer origins.
  const routes = [
    ["parcel", "", [[112.51, 23.05], [112.57, 23.04], [112.64, 23.08], [112.67, 23.12]]],
    ["parcel", "delay", [[113.08, 23.05], [113.02, 23.01], [113.05, 22.95], [113.12, 22.96], [113.16, 22.91]]],
    ["parcel", "interrupt", [[112.96, 22.62], [113.02, 22.61], [113.08, 22.59], [113.08, 22.54], [113.18, 22.53]]],
    ["parcel", "shrink", [[113.39, 22.56], [113.32, 22.54], [113.29, 22.50], [113.23, 22.49]]],
    ["parcel", "", [[113.77, 23.04], [113.82, 23.03], [113.90, 22.99], [113.91, 22.96], [113.97, 22.94]]],
    ["parcel", "", [[114.46, 23.14], [114.51, 23.13], [114.56, 23.09], [114.62, 23.09]]],
    ["parcel", "", [[113.54, 22.24], [113.50, 22.22], [113.51, 22.16], [113.45, 22.13]]],

    ["delivery", "shrink", [[114.05, 22.55], [114.052, 22.576], [114.082, 22.585], [114.120, 22.577], [114.148, 22.600]]],
    ["delivery", "shrink", [[114.05, 22.55], [114.021, 22.557], [113.994, 22.542], [113.956, 22.541], [113.931, 22.566]]],
    ["delivery", "delay", [[114.05, 22.55], [114.081, 22.537], [114.119, 22.543], [114.149, 22.532]]],
    ["delivery", "interrupt", [[114.05, 22.55], [114.036, 22.522], [114.065, 22.507], [114.096, 22.511]]],
    ["delivery", "shrink", [[113.30, 23.13], [113.318, 23.152], [113.363, 23.143], [113.390, 23.164]]],

    ["truck", "interrupt", [[113.45, 23.10], [113.53, 23.06], [113.60, 23.03], [113.71, 23.04], [113.78, 23.01], [113.83, 22.95], [113.84, 22.85], [113.84, 22.76], [113.86, 22.68], [113.92, 22.63]]],
    ["truck", "delay", [[113.31, 22.64], [113.43, 22.61], [113.53, 22.57], [113.63, 22.56], [113.83, 22.57], [113.93, 22.58]]],
    ["truck", "", [[112.54, 23.01], [112.62, 22.98], [112.75, 23.00], [112.88, 23.02], [112.96, 22.99], [113.13, 23.01], [113.30, 23.07]]],
    ["truck", "", [[113.06, 22.57], [113.15, 22.61], [113.24, 22.59], [113.29, 22.60], [113.38, 22.57], [113.43, 22.48], [113.54, 22.34]]],
    ["truck", "", [[114.44, 23.08], [114.46, 22.97], [114.41, 22.86], [114.32, 22.77], [114.22, 22.73], [114.11, 22.70], [114.02, 22.68], [113.92, 22.63]]],

    ["rail", "delay", [[113.23, 23.12], [113.27, 23.118], [113.32, 23.110], [113.37, 23.112], [113.42, 23.125], [113.47, 23.126]]],
    ["rail", "", [[113.88, 22.57], [113.93, 22.55], [113.98, 22.54], [114.02, 22.535], [114.07, 22.54], [114.12, 22.55]]],

    ["visit", "shrink", [[113.09, 23.19], [113.12, 23.16], [113.17, 23.145], [113.23, 23.135], [113.27, 23.14]]],
    ["visit", "shrink", [[113.18, 23.24], [113.22, 23.21], [113.24, 23.18], [113.27, 23.14]]],
    ["visit", "", [[113.15, 23.07], [113.20, 23.08], [113.24, 23.11], [113.27, 23.14]]],
    ["visit", "shrink", [[114.22, 22.71], [114.20, 22.67], [114.16, 22.62], [114.13, 22.60], [114.10, 22.57]]],
    ["visit", "shrink", [[114.23, 22.58], [114.18, 22.56], [114.14, 22.56], [114.10, 22.57]]],
    ["visit", "", [[114.05, 22.61], [114.07, 22.60], [114.10, 22.57]]],
    ["visit", "", [[113.66, 23.03], [113.72, 23.01], [113.76, 22.99], [113.80, 22.97]]],
    ["visit", "", [[113.36, 22.27], [113.47, 22.28], [113.52, 22.29], [113.58, 22.30]]],
    ["visit", "", [[114.57, 23.02], [114.50, 23.04], [114.42, 23.08]]],
    ["visit", "", [[114.23, 22.28], [114.19, 22.30], [114.15, 22.29]]],

    ["referral", "delay", [[113.80, 22.97], [113.73, 23.00], [113.58, 23.06], [113.44, 23.10], [113.34, 23.11], [113.27, 23.14]]],
    ["referral", "delay", [[114.42, 23.08], [114.34, 23.03], [114.26, 22.92], [114.23, 22.82], [114.19, 22.70], [114.12, 22.63], [114.10, 22.57]]],
    ["referral", "", [[113.58, 22.30], [113.52, 22.37], [113.49, 22.46], [113.43, 22.50], [113.39, 22.56]]],

    ["emergency", "interrupt", [[114.25, 22.64], [114.21, 22.62], [114.19, 22.59], [114.16, 22.58], [114.10, 22.57]]],
    ["emergency", "delay", [[113.38, 23.20], [113.38, 23.17], [113.34, 23.14], [113.30, 23.13], [113.27, 23.14]]],
    ["emergency", "", [[113.24, 22.49], [113.28, 22.53], [113.34, 22.55], [113.39, 22.56]]]
  ];

  const centers = [
    ["delivery", [114.05, 22.55], .135],
    ["delivery", [113.30, 23.13], .097],
    ["visit", [113.27, 23.14], .160],
    ["visit", [114.10, 22.57], .150],
    ["parcel", [113.39, 22.56], .117]
  ];

  function weather(time, enabled, heldPhase) {
    const period = phases.at(-1);
    const cycles = Math.floor(time / period);
    const clock = heldPhase == null ? time % period : phaseSamples[heldPhase];
    if (!enabled) return { clock, phase: 0, severity: 0, accumulated: 0 };
    const phase = clock < phases[1] ? 0 : clock < phases[2] ? 1 : clock < phases[3] ? 2 : 3;
    const rise = clamp((clock - phases[1]) / (phases[2] - phases[1]));
    const fall = clamp((clock - phases[3]) / (period - phases[3]));
    const severity = ease(rise) * (1 - ease(fall));
    const integral = (t) => t * t * t * (1 - .5 * t);
    const accumulated = 16 * cycles + 6 * integral(rise) + Math.max(0, Math.min(9, clock - 11)) + 8 * (fall - integral(fall));
    return { clock, phase, severity, accumulated: heldPhase == null ? accumulated : time * severity };
  }

  function linearRoute(positions, project) {
    const points = positions.map(project);
    const travel = [0];
    for (let i = 1; i < points.length; i++) {
      travel.push(travel.at(-1) + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    const length = travel.at(-1);
    return { points, intervals: travel.map((value) => value / length) };
  }

  function position(route, fraction) {
    const { intervals, points } = route;
    for (let i = 1; i < intervals.length; i++) {
      if (fraction > intervals[i]) continue;
      const [x, y] = points[i - 1];
      const [nextX, nextY] = points[i];
      const portion = (fraction - intervals[i - 1]) / (intervals[i] - intervals[i - 1]);
      return [x + (nextX - x) * portion, y + (nextY - y) * portion, Math.atan2(nextY - y, nextX - x)];
    }
    return [...points.at(-1), 0];
  }

  function trace(context, route, from = 0, to = 1) {
    const [x, y] = position(route, from);
    context.beginPath();
    context.moveTo(x, y);
    for (let i = 1; i < route.intervals.length; i++) {
      if (route.intervals[i] <= from || route.intervals[i] >= to) continue;
      context.lineTo(...route.points[i]);
    }
    const [endX, endY] = position(route, to);
    context.lineTo(endX, endY);
    context.stroke();
  }

  function circle(context, radius) {
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
  }

  function paintMover(context, shape, point, unit, size, alpha, color) {
    context.save();
    const [x, y, direction] = point;
    context.translate(x, y);
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.strokeStyle = color;
    switch (shape) {
      case "vehicle":
      case "train":
        context.rotate(direction);
        context.fillRect(-size * 1.70, -size * .52, size * 2.65, size * 1.04);
        context.fillRect(size * 1.17, -size * .39, size * .58, size * .78);
        break;
      case "diamond":
        context.rotate(Math.PI / 4);
        context.fillRect(-size, -size, size * 2, size * 2);
        break;
      case "square":
        context.fillRect(-size, -size, size * 2, size * 2);
        break;
      case "chevron":
        context.rotate(direction);
        context.lineWidth = 1.35 * unit;
        context.beginPath();
        context.moveTo(-size, -size);
        context.lineTo(size, 0);
        context.lineTo(-size, size);
        context.stroke();
        break;
      case "cross":
        circle(context, size * 1.74);
        context.globalAlpha *= .28;
        context.fill();
        context.globalAlpha = alpha;
        context.fillRect(-size, -size * .25, size * 2, size * .50);
        context.fillRect(-size * .25, -size, size * .50, size * 2);
        break;
      default:
        circle(context, size);
        context.fill();
    }
    context.restore();
  }

  function paintMarker(context, point, unit, opacity, kind) {
    context.save();
    context.translate(...point.slice(0, 2));
    context.globalAlpha = opacity;
    const r = 5.7 * unit;
    circle(context, r);
    context.fillStyle = "#0a1929";
    context.fill();
    context.strokeStyle = kind === "interrupt" ? "#ff968a" : "#ffdc88";
    context.lineWidth = 1.3 * unit;
    context.stroke();
    context.beginPath();
    if (kind === "interrupt") {
      context.moveTo(-r * .43, -r * .43); context.lineTo(r * .43, r * .43);
      context.moveTo(-r * .43, r * .43); context.lineTo(r * .43, -r * .43);
    } else {
      context.moveTo(0, -r * .61); context.lineTo(0, 0); context.lineTo(r * .49, r * .14);
    }
    context.stroke();
    context.restore();
  }

  window.bayAreaWeather = weather;
  window.createBayAreaTraffic = function createBayAreaTraffic(project) {
    const paths = routes.map(([type, response, points], index) => ({
      ...linearRoute(points, project), type, response, offset: (index * .617) % 1,
      mark: type === "emergency" || type === "truck" || type === "referral" || (type === "delivery" && response === "interrupt")
    }));
    const facilities = [...new Map(routes.filter(([type]) => type === "visit" || type === "emergency" || type === "referral")
      .map(([, , points]) => [points.at(-1).join(","), project(points.at(-1))])).values()];
    const catches = centers.map(([type, point, radius]) => ({ type, point: project(point), radius: Math.abs(project([point[0] + radius, point[1]])[0] - project(point)[0]) }));

    return function paintTraffic(context, unit, { time, weather, opacity, layers, detail = false }) {
      const { severity, accumulated } = weather;
      const markers = [];
      context.save();
      context.lineCap = "round";
      context.lineJoin = "round";
      for (const { type, point, radius } of catches) {
        if (!layers[kinds[type].group] || (detail && type !== "delivery")) continue;
        context.save();
        context.translate(...point);
        context.lineWidth = unit * (detail ? 1.5 : 1.12);
        context.strokeStyle = kinds[type].color;
        context.setLineDash([3.3 * unit, 4 * unit]);
        context.globalAlpha = opacity * (.25 + .26 * severity);
        circle(context, radius);
        context.stroke();
        context.setLineDash([]);
        context.globalAlpha = opacity * (.40 + .38 * severity);
        circle(context, radius * (1 - severity * .48));
        context.stroke();
        context.globalAlpha = opacity * .076;
        context.fillStyle = kinds[type].color;
        context.fill();
        context.restore();
      }

      for (const route of paths) {
        const { type, response } = route;
        const kind = kinds[type];
        if (!layers[kind.group] || (detail && type !== "delivery")) continue;
        const impact = response ? severity : 0;
        const blocked = response === "interrupt" && impact > .46;
        const shrink = response === "shrink" ? impact * .43 : 0;
        const first = type === "visit" ? shrink : 0;
        const last = type === "visit" ? 1 : 1 - shrink;
        const cut = type === "truck" ? .46 : .57;
        const gap = .085 * ease((impact - .46) / .54);
        context.lineWidth = unit * kind.width * (detail ? 1.2 : 1);
        context.strokeStyle = kind.color;
        context.setLineDash(kind.dash.map((length) => length * unit));
        const alpha = opacity * (type === "delivery" || type === "emergency" ? .65 : .44);
        if (shrink > .04 || blocked) {
          context.globalAlpha = alpha * .32;
          context.setLineDash([2 * unit, 4 * unit]);
          trace(context, route);
          context.setLineDash(kind.dash.map((length) => length * unit));
        }
        context.globalAlpha = alpha;
        trace(context, route, first, blocked ? cut - gap : last);
        if (blocked) {
          context.globalAlpha = alpha * .27;
          trace(context, route, cut + gap, 1);
          if (route.mark || detail) markers.push([position(route, cut), "interrupt", ease((impact - .46) / .22)]);
        }
        if (response === "delay" && impact > .29) {
          context.setLineDash([2 * unit, 3.5 * unit]);
          context.strokeStyle = "#ffc476";
          context.globalAlpha = alpha * impact * .86;
          trace(context, route, .42, .68);
          if (route.mark || detail) markers.push([position(route, .58), "delay", impact]);
        }

        const movingTime = time - (response === "delay" ? .70 * accumulated : 0);
        const head = (movingTime * kind.speed + route.offset) % 1;
        const number = type === "truck" || type === "delivery" ? 3 : 2;
        for (let i = 0; i < number; i++) {
          const fraction = (1 + head - i / number) % 1;
          const travel = first + fraction * ((blocked ? cut - gap : last) - first);
          const size = unit * (type === "delivery" ? 2.35 : type === "emergency" ? 2.85 : 1.95) * (detail ? 1.25 : 1);
          const fade = .30 + .70 * Math.sin(fraction * Math.PI);
          paintMover(context, kind.shape, position(route, travel), unit, size, opacity * fade, kind.color);
        }
      }

      if (layers.healthcare && !detail) {
        for (const [x, y] of facilities) {
          context.save();
          context.translate(x, y);
          context.fillStyle = "#102532";
          context.globalAlpha = opacity * .9;
          context.fillRect(-4 * unit, -4 * unit, 8 * unit, 8 * unit);
          context.fillStyle = kinds.visit.color;
          context.fillRect(-2.6 * unit, -.66 * unit, 5.2 * unit, 1.32 * unit);
          context.fillRect(-.66 * unit, -2.6 * unit, 1.32 * unit, 5.2 * unit);
          context.restore();
        }
      }
      for (const [point, kind, strength] of markers) paintMarker(context, point, unit, opacity * strength, kind);
      context.restore();
    };
  };
})();
