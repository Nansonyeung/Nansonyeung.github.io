(() => {
  "use strict";

  const stages = [0, 4, 10, 30];
  const period = 44;
  const step = .25;
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const mix = (a, b, amount) => a + (b - a) * amount;

  function smooth(value) {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  }

  // Synthetic rain bands move across the map at different times and can revisit a city.
  const bands = [
    [[113.220, 23.171], [113.290, 23.140], [.150, .112], 4, 9.2, 15.6, .98],
    [[113.633, 23.098], [113.868, 22.968], [.211, .154], 7.5, 12.7, 19.1, 1],
    [[113.941, 22.626], [114.022, 22.558], [.142, .117], 8.8, 13.7, 19.5, 1],
    [[113.412, 23.160], [113.313, 23.109], [.148, .105], 12.8, 18.3, 24.4, 1],
    [[114.214, 22.662], [114.098, 22.585], [.156, .146], 14.5, 20.6, 26.5, 1],
    [[113.738, 22.968], [113.844, 23.032], [.161, .143], 18.2, 23.4, 28.6, .83],
    [[113.987, 22.528], [114.073, 22.552], [.133, .095], 21, 26.6, 30, .98],
    [[113.199, 23.112], [113.294, 23.126], [.134, .097], 21.8, 26.1, 30, .92]
  ];

  // These illustrative catchments have different runoff and drainage rates.
  const pools = [
    [[113.237, 23.132], [.057, .047], 3.4, .46],
    [[113.274, 23.154], [.053, .048], 4.6, .47],
    [[113.296, 23.123], [.051, .041], 3.9, .49],
    [[113.332, 23.117], [.061, .047], 5.8, .44],
    [[113.352, 23.164], [.054, .042], 3.1, .43],
    [[113.703, 23.019], [.088, .060], 4.4, .52],
    [[113.770, 23.040], [.092, .054], 5.7, .48],
    [[113.815, 22.986], [.079, .059], 3.7, .46],
    [[113.984, 22.577], [.075, .060], 3.6, .49],
    [[114.038, 22.560], [.053, .046], 5.3, .49],
    [[114.067, 22.540], [.050, .043], 3.7, .52],
    [[114.104, 22.600], [.065, .058], 6.3, .46],
    [[114.145, 22.629], [.059, .068], 4.7, .50]
  ].map(([point, radius, drainageTime, runoff]) => ({ point, radius, retention: Math.exp(-step / drainageTime), runoff }));

  function influence([lon, lat], [x, y], [rx, ry]) {
    const distance = ((lon - x) / rx) ** 2 + ((lat - y) / ry) ** 2;
    return distance < 1 ? (1 - distance) ** 2 : 0;
  }

  function rainBands(clock) {
    return bands.flatMap(([from, to, radius, start, peak, end, strength]) => {
      const level = strength * smooth((clock - start) / (peak - start)) * smooth((end - clock) / (end - peak));
      if (level <= .001) return [];
      const travel = clamp((clock - start) / (end - start));
      return [{ point: [mix(from[0], to[0], travel), mix(from[1], to[1], travel)], radius, level }];
    });
  }

  function rainfall(active, point) {
    let total = 0;
    for (const band of active) total += band.level * influence(point, band.point, band.radius);
    return clamp(total);
  }

  const water = pools.map(() => 0);
  const ponding = [water.slice()];
  for (let index = 1; index <= period / step; index++) {
    const active = rainBands((index - .5) * step);
    for (const [i, pool] of pools.entries()) {
      const rain = rainfall(active, pool.point);
      water[i] = Math.min(1.15, water[i] * pool.retention + step * pool.runoff * rain ** 1.3);
    }
    ponding.push(water.slice());
  }

  const pointWeights = new WeakMap();
  function weights(point) {
    if (pointWeights.has(point)) return pointWeights.get(point);
    const weights = [];
    for (const [index, pool] of pools.entries()) {
      const value = influence(point, pool.point, pool.radius);
      if (value > 0) weights.push([index, value]);
    }
    pointWeights.set(point, weights);
    return weights;
  }

  const dry = { clock: 0, phase: 0, wet: false, rain: [], pools: [], rainAt: () => 0, waterAt: () => 0 };
  function weatherAt(time, enabled = true) {
    const clock = clamp(time / period) * period;
    if (!enabled || clock < stages[1] || clock >= period) {
      return { ...dry, clock: enabled ? clock : 0, phase: enabled && clock === period ? 3 : 0 };
    }
    const rain = rainBands(clock);
    const index = Math.floor(clock / step);
    const fraction = clock / step - index;
    const recession = smooth((period - clock) / 3);
    const poolLevels = ponding[index].map((level, i) => clamp(mix(level, ponding[index + 1][i], fraction) * recession));
    return {
      clock,
      phase: stages.findLastIndex((start) => clock >= start),
      wet: true,
      rain,
      pools: pools.map(({ point, radius }, i) => ({ point, radius, level: poolLevels[i] })),
      rainAt: (point) => rainfall(rain, point),
      waterAt(point) {
        let highest = 0;
        for (const [index, factor] of weights(point)) highest = Math.max(highest, factor * poolLevels[index]);
        return highest;
      }
    };
  }

  weatherAt.period = period;
  weatherAt.stages = stages;
  weatherAt.examples = [0, 8.5, 17.5, 33];
  window.bayAreaWeather = weatherAt;
})();
