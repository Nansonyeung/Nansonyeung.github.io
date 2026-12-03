(() => {
  "use strict";

  const areas = [
    { city: "guangzhou", center: [113.290, 23.132], cols: 10, rows: 7, pitch: .023, depots: [[-3, 0, .29], [-1, -1, .91], [1, 1, .75], [3, 0, .33]], clinics: [[-2, -1], [2, 1]] },
    { city: "dongguan", center: [113.755, 23.020], cols: 9, rows: 7, pitch: .021, depots: [[-3, -1, .46], [0, 1, 1], [3, -1, .34]], clinics: [[-2, 0], [2, -1]] },
    { city: "shenzhen", center: [114.050, 22.609], cols: 11, rows: 8, pitch: .022, depots: [[-4, 0, .28], [-2, -2, .86], [1, 0, 1], [3, 1, .82], [4, -2, .36]], clinics: [[-3, -1], [1, -1], [4, 1]] }
  ];
  const subdivisions = 3;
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

  function makeArea(area, land, urban, boundary, id) {
    const { center, city } = area;
    const cols = area.cols * subdivisions, rows = area.rows * subdivisions;
    const pitch = area.pitch / subdivisions;
    const point = (col, row) => [center[0] + col * pitch, center[1] + row * pitch];
    const cells = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col - (cols - 1) / 2;
        const y = row - (rows - 1) / 2;
        const location = point(x, y);
        if (!contains(boundary, location) || !contains(land, location)) continue;
        const built = contains(urban, location);
        const weight = built ? 1 : .46;
        const coarseCol = Math.floor(col / subdivisions);
        const coarseRow = Math.floor(row / subdivisions);
        const activity = weight * (1 + (coarseCol * 7 + coarseRow * 11 + id * 5) % 8 * .16) / subdivisions ** 2;
        cells.push({ id: row * cols + col, point: location, pitch, built, parcels: 7 * activity, appointments: 4 * activity });
      }
    }
    if (!cells.length) return;

    // Snap the existing sites to land inside their own municipality.
    function facility([col, row, vulnerability]) {
      const location = point(col * subdivisions, row * subdivisions);
      const cell = cells.reduce((best, item) => distance(item.point, location) < distance(best.point, location) ? item : best);
      const [x, y] = cell.point;
      const offset = [x + pitch * .16, y - pitch * .15];
      return { point: contains(boundary, offset) && contains(land, offset) ? offset : cell.point, vulnerability, load: 0 };
    }

    const depots = area.depots.map(facility);
    const clinics = area.clinics.map(facility);
    for (const cell of cells) {
      const distances = (items) => items.map(({ point }, id) => ({
        id, gap: distance(cell.point, point),
        crossing: [(cell.point[0] + point[0]) / 2, (cell.point[1] + point[1]) / 2]
      })).sort((a, b) => a.gap - b.gap);
      cell.delivery = distances(depots);
      cell.care = distances(clinics);
      depots[cell.delivery[0].id].load += cell.parcels;
    }
    for (const depot of depots) depot.capacity = depot.load * 1.26;
    return { city, cells, depots, clinics, parcelDemand: cells.reduce((total, cell) => total + cell.parcels, 0) };
  }

  function parcelCapacity(site, water) {
    const exposure = (.72 + .42 * site.vulnerability) * water;
    const loss = Math.max(0, Math.min(1, (exposure - .12) / .77));
    return site.capacity * (1 - loss ** 1.35);
  }

  function simulateArea({ city, cells, depots, clinics, parcelDemand }, { waterAt, rainAt }) {
    const supply = depots.map((site) => parcelCapacity(site, waterAt(site.point)));
    const remaining = supply.slice();
    const approaches = clinics.map(({ point }) => waterAt(point));
    const localWater = cells.map(({ point }) => waterAt(point));
    const deliverable = cells.map(({ delivery }, index) => delivery.filter(({ gap, crossing }) => {
      const water = Math.max(localWater[index] * .94, waterAt(crossing));
      return water < .84 && gap * (1 + 1.4 * water) <= .132;
    }));
    const cellResults = cells.map((cell) => ({ cell, parcels: [], unmet: cell.parcels, care: null }));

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

    allocate(cells.map(({ delivery }, index) => deliverable[index][0]?.id === delivery[0].id ? delivery[0].id : -1), false);
    for (let stage = 0; stage < 2; stage++) {
      allocate(cellResults.map(({ cell, unmet }, index) => (unmet > .001
        ? deliverable[index].find(({ id }) => id !== cell.delivery[0].id && remaining[id] > .001)?.id ?? -1
        : -1)), true);
    }

    for (const [index, result] of cellResults.entries()) {
      const { cell } = result;
      const water = localWater[index];
      const rain = rainAt(cell.point);
      let bestCost = .148;
      for (const { id, gap, crossing } of cell.care) {
        const routeWater = Math.max(.65 * water, waterAt(crossing), .83 * approaches[id]);
        const travel = gap * (1 + 1.75 * routeWater);
        if (routeWater > .86 || travel >= bestCost) continue;
        bestCost = travel;
        const activity = (1 - rain * (cell.built ? .33 : .44)) * (1 - .39 * water) * (1 - .40 * routeWater);
        result.care = { point: clinics[id].point, amount: cell.appointments * activity, alternative: id !== cell.care[0].id };
      }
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
    const regions = areas.map((area, id) => {
      const boundary = prepare(window.bayAreaBoundaries?.[area.city] || []);
      return makeArea(area, land, urban, boundary, id);
    }).filter(Boolean);
    const trends = new Map();
    const snapshots = new Map();
    const baseline = { models: regions.map((area) => simulateArea(area, weatherAt(0))) };
    const normalVisits = baseline.models.map((model) => model.metrics.visits);
    for (const { metrics } of baseline.models) metrics.visits = 1;
    let latestFrame = 0;
    let latest = baseline;
    const updatesPerSecond = 4;

    function simulate(area, index, weather) {
      const result = simulateArea(area, weather);
      result.metrics.visits /= normalVisits[index];
      return result;
    }

    function frameAt(frame) {
      if (!snapshots.has(frame)) {
        const weather = weatherAt(frame / updatesPerSecond);
        if (!weather.wet) return baseline.models;
        if (snapshots.size >= 16) snapshots.delete(snapshots.keys().next().value);
        snapshots.set(frame, regions.map((area, index) => simulate(area, index, weather)));
      }
      return snapshots.get(frame);
    }

    function sample(weather) {
      if (!weather.wet) return baseline;
      const frame = Math.round(weather.clock * updatesPerSecond);
      if (frame === latestFrame) return latest;
      latestFrame = frame;
      // Compare with a fixed earlier instant so scrubbing shows the same recovery as playback.
      latest = { models: frameAt(frame), previous: frameAt(frame - 3 * updatesPerSecond) };
      return latest;
    }

    const period = weatherAt.period;
    const samples = Math.ceil(period);
    function trend(city) {
      if (trends.has(city)) return trends.get(city);
      const index = regions.findIndex((area) => area.city === city);
      if (index < 0) return;
      const series = Array.from({ length: samples + 1 }, (_, step) => {
        const weather = weatherAt(step * period / samples);
        return simulate(regions[index], index, weather).metrics;
      });
      trends.set(city, series);
      return series;
    }

    return { sample, trend, period };
  };
})();
