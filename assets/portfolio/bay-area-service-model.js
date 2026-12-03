(() => {
  "use strict";

  const areas = [
    { city: "guangzhou", center: [113.290, 23.132], cols: 10, rows: 7, pitch: .023, depots: [[-3, 0, .29], [-1, -1, .91], [1, 1, .75], [3, 0, .33]], clinics: [[-2, -1], [2, 1]] },
    { city: "dongguan", center: [113.755, 23.020], cols: 9, rows: 7, pitch: .021, depots: [[-3, -1, .46], [0, 1, 1], [3, -1, .34]], clinics: [[-2, 0], [2, -1]] },
    { city: "shenzhen", center: [114.050, 22.609], cols: 11, rows: 8, pitch: .022, depots: [[-4, 0, .28], [-2, -2, .86], [1, 0, 1], [3, 1, .82], [4, -2, .36]], clinics: [[-3, -1], [1, -1], [4, 1]] }
  ];
  function distance(a, b) {
    return Math.hypot((a[0] - b[0]) * .921, a[1] - b[1]);
  }

  function contains(rings, [x, y]) {
    let inside = false;
    for (const ring of rings) {
      const [left, bottom, right, top] = ring.bounds;
      if (x < left || x > right || y < bottom || y > top) continue;
      let previous = ring.points.at(-1);
      for (const next of ring.points) {
        if ((next[1] > y) !== (previous[1] > y) && x < (previous[0] - next[0]) * (y - next[1]) / (previous[1] - next[1]) + next[0]) inside = !inside;
        previous = next;
      }
    }
    return inside;
  }

  function prepare(rings) {
    return rings.map(points => ({
      points,
      bounds: points.reduce(([l, b, r, t], [x, y]) => [Math.min(l, x), Math.min(b, y), Math.max(r, x), Math.max(t, y)], [Infinity, Infinity, -Infinity, -Infinity])
    }));
  }

  function makeArea(area, land, urban, id) {
    const { center, cols, rows, pitch } = area;
    const point = (col, row) => [center[0] + col * pitch, center[1] + row * pitch];
    const cells = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col - (cols - 1) / 2;
        const y = row - (rows - 1) / 2;
        const location = point(x, y);
        if (!contains(land, location)) continue;
        const built = contains(urban, location);
        const weight = built ? 1 : .46;
        const activity = weight * (1 + (col * 7 + row * 11 + id * 5) % 8 * .16);
        cells.push({ id: row * cols + col, point: location, pitch, built, parcels: 7 * activity, appointments: 4 * activity });
      }
    }

    // Place sample facilities at cells inside the same land mask, then rank alternatives by proximity.
    function facility([col, row, vulnerability]) {
      const location = point(col, row);
      const cell = cells.reduce((best, item) => distance(item.point, location) < distance(best.point, location) ? item : best);
      const [x, y] = cell.point;
      return { point: [x + pitch * .16, y - pitch * .15], vulnerability, load: 0 };
    }

    const depots = area.depots.map(facility);
    const clinics = area.clinics.map(facility);
    for (const cell of cells) {
      const distances = (items) => items.map((site, id) => ({ id, gap: distance(cell.point, site.point) })).sort((a, b) => a.gap - b.gap);
      cell.delivery = distances(depots);
      cell.care = distances(clinics);
      depots[cell.delivery[0].id].load += cell.parcels;
    }
    for (const depot of depots) depot.capacity = depot.load * 1.26;
    return { city: area.city, cells, depots, clinics, parcelDemand: cells.reduce((total, cell) => total + cell.parcels, 0) };
  }

  function parcelCapacity(site, wetness) {
    const exposure = site.vulnerability * wetness;
    return site.capacity * (exposure >= .89 ? 0 : 1 - .91 * exposure ** 1.32);
  }

  function simulateArea({ city, cells, depots, clinics, parcelDemand }, rain, wetness) {
    const supply = depots.map(site => parcelCapacity(site, wetness));
    const remaining = supply.slice();
    const cellResults = cells.map(cell => ({ cell, parcels: [], unmet: cell.parcels, care: null }));
    const threshold = .132 - .063 * wetness;

    function allocate(targets, alternative) {
      const requested = new Float64Array(depots.length);
      targets.forEach((target, index) => {
        if (target >= 0) requested[target] += cellResults[index].unmet;
      });
      const fractions = requested.map((total, depot) => total > 0 ? Math.min(1, remaining[depot] / total) : 0);
      targets.forEach((target, index) => {
        if (target < 0 || fractions[target] <= 0) return;
        const result = cellResults[index];
        const delivered = result.unmet * fractions[target];
        result.unmet = Math.max(0, result.unmet - delivered);
        remaining[target] = Math.max(0, remaining[target] - delivered);
        result.parcels.push({ point: depots[target].point, amount: delivered, alternative });
      });
    }

    allocate(cells.map(cell => cell.delivery[0].gap <= threshold ? cell.delivery[0].id : -1), false);
    for (let stage = 0; stage < 2; stage++) {
      allocate(cellResults.map(({ cell, unmet }) => (unmet > .001
        ? cell.delivery.slice(1).find(({ id, gap }) => gap <= threshold && remaining[id] > .001)?.id ?? -1
        : -1)), true);
    }

    for (const result of cellResults) {
      const { cell } = result;
      const target = cell.care.find(({ gap }) => gap * (1 + wetness * .85) < .148);
      if (!target) continue;
      const activity = (1 - rain * (cell.built ? .43 : .53)) * (1 - wetness * Math.min(.37, target.gap * 2.9));
      result.care = { point: clinics[target.id].point, amount: cell.appointments * activity };
    }

    let unserved = 0, rerouted = 0, visits = 0;
    for (const result of cellResults) {
      unserved += result.unmet;
      visits += result.care?.amount ?? 0;
      for (const flow of result.parcels) {
        if (flow.alternative) rerouted += flow.amount;
      }
    }
    return {
      city,
      cells: cellResults,
      depots: depots.map((depot, i) => ({ point: depot.point, available: depot.capacity ? supply[i] / depot.capacity : 0 })),
      clinics: clinics.map(({ point }) => point),
      metrics: { delivery: 1 - unserved / parcelDemand, unserved: unserved / parcelDemand, rerouted: rerouted / parcelDemand, visits }
    };
  }

  window.createBayAreaServiceModel = function createBayAreaServiceModel(geography, weatherAt) {
    const land = prepare(geography.land);
    const urban = prepare(geography.urban);
    const regions = areas.map((area, id) => makeArea(area, land, urban, id));
    const cache = new Map();

    function simulate(weather) {
      const { severity, phase } = weather;
      const wetness = phase === 3 ? severity ** .65 : severity;
      return regions.map((area, i) => simulateArea(area, severity * (.88 + i * .06), wetness * (.86 + i * .07)));
    }

    const normalVisits = simulate(weatherAt(0, true, null)).map((area) => area.metrics.visits);
    function atClock(clock) {
      const step = Math.round(clock * 5);
      if (!cache.has(step)) {
        const models = simulate(weatherAt(step / 5, true, null));
        for (const [index, model] of models.entries()) model.metrics.visits /= normalVisits[index];
        cache.set(step, { models });
      }
      return cache.get(step);
    }

    const period = weatherAt.period;
    const baseline = atClock(0);
    const series = Object.fromEntries(areas.map(({ city }, index) => [
      city, Array.from({ length: period * 2 + 1 }, (_, sample) => atClock(sample / 2).models[index].metrics)
    ]));
    return { sample: ({ clock, severity }) => severity > 0 ? atClock(clock) : baseline, series, period };
  };
})();
