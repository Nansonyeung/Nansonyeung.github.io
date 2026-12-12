(() => {
  "use strict";

  const script = new URL(document.currentScript.src, document.baseURI);
  const assets = new Map();
  const minimumZoom = 1;
  const maximumZoom = 3.2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function loadCity(city) {
    if (!assets.has(city)) {
      const resource = new URL("cities/" + city + ".json", script);
      resource.search = script.search;
      const ready = fetch(resource).then((response) => {
        if (!response.ok) throw new Error("City map request returned " + response.status);
        return response.json();
      }).then((data) => {
        if (data.id !== city) throw new Error("Unexpected city map data");
        return window.prepareBayAreaCity(data);
      }).catch((error) => {
        assets.delete(city);
        throw error;
      });
      assets.set(city, ready);
    }
    return assets.get(city);
  }

  window.createBayCityExplorer = function createBayCityExplorer(dialog, updateLayout) {
    if (!dialog || !window.drawBayAreaCity) return null;
    const panel = dialog.querySelector(".atlas-panel");
    const drawer = dialog.querySelector("[data-atlas-city-detail]");
    const title = drawer.querySelector("h3");
    const names = [...title.querySelectorAll("[data-atlas-city-name]")];
    const pins = new Map([...dialog.querySelectorAll("[data-atlas-city-pin]")].map((button) => [button.dataset.atlasCityPin, button]));
    const map = drawer.querySelector("[data-atlas-city-canvas]");
    const ink = map.getContext("2d");
    if (!ink) return null;

    const status = drawer.querySelector("[data-atlas-city-status]");
    const loading = status.querySelector("[data-atlas-city-loading]");
    const failed = status.querySelector("[data-atlas-city-error]");
    const empty = drawer.querySelector("[data-atlas-city-clear]");
    const events = drawer.querySelector("[data-atlas-city-outages]");
    const metrics = [...drawer.querySelectorAll("[data-atlas-metric]")];
    const zoomButtons = [...drawer.querySelectorAll("[data-atlas-city-zoom]")];
    const trend = drawer.querySelector("[data-atlas-trend]");
    const chart = trend.getContext("2d");
    let selected = null;
    let local = null;
    let camera;
    let drag;
    let zoomFrame = 0, targetZoom = minimumZoom;
    let view = { zoom: minimumZoom };
    let lastTrend = "";
    let lastEvents = "";

    function setStatus(state) {
      status.hidden = !state;
      loading.hidden = state !== "loading";
      failed.hidden = state !== "error";
    }

    function resetView() {
      cancelAnimationFrame(zoomFrame);
      targetZoom = minimumZoom;
      view = { zoom: minimumZoom };
      camera = undefined;
      syncZoom();
    }

    function syncZoom() {
      for (const button of zoomButtons) {
        const step = button.dataset.atlasCityZoom;
        button.disabled = !local || (step === "1" && view.zoom >= maximumZoom) || (step === "-1" && view.zoom <= minimumZoom);
      }
    }

    function requestCity(city) {
      setStatus("loading");
      loadCity(city).then((data) => {
        if (selected !== city) return;
        local = data;
        setStatus("");
        syncZoom();
        updateLayout();
      }, () => {
        if (selected !== city) return;
        setStatus("error");
        updateLayout();
      });
    }

    function open(city) {
      if (city === selected || !pins.has(city)) return;
      selected = city;
      local = null;
      resetView();
      lastTrend = "";
      lastEvents = "";
      events.replaceChildren();
      events.hidden = true;
      empty.hidden = true;
      ink.clearRect(0, 0, map.width, map.height);
      for (const metric of metrics) metric.textContent = "—";
      for (const name of names) name.hidden = name.dataset.atlasCityName !== city;
      for (const [key, button] of pins) button.setAttribute("aria-expanded", String(key === city));
      dialog.dataset.atlasCity = city;
      drawer.hidden = false;
      drawer.scrollTop = 0;
      title.focus({ preventScroll: true });
      requestCity(city);
      updateLayout();
    }

    function close(restoreFocus = true) {
      if (!selected) return false;
      const button = pins.get(selected);
      cancelAnimationFrame(zoomFrame);
      selected = null;
      local = null;
      drag = undefined;
      delete dialog.dataset.atlasCity;
      drawer.hidden = true;
      for (const pin of pins.values()) pin.setAttribute("aria-expanded", "false");
      updateLayout();
      if (restoreFocus && dialog.open) requestAnimationFrame(() => button.focus({ preventScroll: true }));
      return true;
    }

    for (const [city, button] of pins) button.addEventListener("click", () => open(city));
    drawer.querySelector("[data-atlas-city-close]").addEventListener("click", () => close());
    drawer.querySelector("[data-atlas-city-retry]").addEventListener("click", () => requestCity(selected));
    dialog.addEventListener("cancel", (event) => {
      if (close()) event.preventDefault();
    });
    dialog.addEventListener("close", () => close(false));

    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(updateLayout);
      observer.observe(panel);
      observer.observe(drawer);
    }

    function zoomBy(factor, event) {
      if (!local || !camera) return;
      cancelAnimationFrame(zoomFrame);
      const start = view.zoom, time = performance.now();
      targetZoom = clamp(targetZoom * factor, minimumZoom, maximumZoom);
      const update = now => {
        if (!camera || !local) return;
        const t = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : clamp((now - time) / 270, 0, 1);
        const next = start + (targetZoom - start) * (1 - (1-t)**3);
        if (t < 1) zoomFrame = requestAnimationFrame(update);
        applyZoom(next, event);
      };
      zoomFrame = requestAnimationFrame(update);
    }

    function applyZoom(next, event) {
      if (next === view.zoom) return;
      if (event) {
        const box = map.getBoundingClientRect();
        const shift = (1 - view.zoom / next) / camera.scale;
        view.x = camera.x + (event.clientX - box.left - camera.cx) * shift;
        view.y = camera.y + (event.clientY - box.top - camera.cy) * shift;
      }
      view.zoom = next;
      syncZoom();
      updateLayout();
    }

    for (const button of zoomButtons) {
      button.addEventListener("click", () => {
        if (button.dataset.atlasCityZoom === "reset") {
          resetView();
          updateLayout();
        } else {
          zoomBy(Number(button.dataset.atlasCityZoom) > 0 ? 1.36 : 1 / 1.36);
        }
      });
    }
    map.addEventListener("wheel", (event) => {
      if (!camera || !local) return;
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? 1.18 : 1 / 1.18, event);
    }, { passive: false });

    map.addEventListener("pointerdown", (event) => {
      if (!camera || !local || event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      map.setPointerCapture(event.pointerId);
      map.classList.add("is-panning");
    });
    map.addEventListener("pointermove", (event) => {
      if (drag?.id !== event.pointerId || !camera) return;
      view.x = (view.x ?? camera.x) - (event.clientX - drag.x) / camera.scale;
      view.y = (view.y ?? camera.y) - (event.clientY - drag.y) / camera.scale;
      drag.x = event.clientX;
      drag.y = event.clientY;
      updateLayout();
    });
    function endDrag(event) {
      if (drag?.id !== event.pointerId) return;
      drag = undefined;
      map.classList.remove("is-panning");
    }
    map.addEventListener("pointerup", endDrag);
    map.addEventListener("pointercancel", endDrag);
    map.addEventListener("lostpointercapture", endDrag);

    function insets(width) {
      if (width > 900) return selected ? { right: drawer.offsetWidth + 33 } : undefined;
      const panelEnd = Math.ceil(panel.getBoundingClientRect().bottom);
      const inset = panelEnd + "px";
      if (selected && dialog.style.getPropertyValue("--atlas-panel-end") !== inset) {
        dialog.style.setProperty("--atlas-panel-end", inset);
      }
      return {
        top: panelEnd + 14,
        bottom: selected ? drawer.offsetHeight + 38 : 79
      };
    }

    function positionPins(targets) {
      for (const [city, button] of pins) {
        const point = targets?.[city];
        if (button.hidden === Boolean(point)) button.hidden = !point;
        if (!point) continue;
        const values = [point.left, point.top, point.width, point.height].map(Math.round);
        const key = values.join("/");
        if (key === button.dataset.layout) continue;
        button.dataset.layout = key;
        for (const [i, property] of ["left", "top", "width", "height"].entries()) {
          button.style[property] = values[i] + "px";
        }
      }
    }

    function renderEvents(outages, language) {
      const key = [selected, Boolean(local), language, ...outages.map((event) => event.zh)].join("/");
      if (key === lastEvents) return;
      lastEvents = key;
      empty.hidden = !local || outages.length > 0;
      events.hidden = outages.length === 0;
      const items = outages.map((event) => {
        const row = document.createElement("li");
        const type = document.createElement("span");
        type.dataset.outageType = event.type;
        if (event.type === "metro") {
          type.textContent = language === "zh" ? event.ref + "号线" : "Line " + event.ref;
        } else {
          type.textContent = language === "zh" ? "道路" : "Road";
        }
        row.append(type, document.createTextNode(event[language]));
        return row;
      });
      events.replaceChildren(...items);
    }

    function drawTrend(series, period, values, clock, ratio) {
      const width = trend.clientWidth, height = trend.clientHeight;
      if (!chart || !series || !width || !height) return;
      const key = [selected, width, height, ratio, Math.round(clock * 5), values.delivery, values.visits].join(":");
      if (key === lastTrend) return;
      lastTrend = key;
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (trend.width !== w || trend.height !== h) {
        trend.width = w;
        trend.height = h;
      }
      chart.setTransform(ratio, 0, 0, ratio, 0, 0);
      chart.clearRect(0, 0, width, height);
      const y = (value) => 6 + (1 - clamp(value, 0, 1)) * (height - 12) / .66;
      const inset = 5;
      chart.strokeStyle = "#41596c";
      chart.lineWidth = 1;
      chart.setLineDash([2.5, 3.5]);
      chart.beginPath();
      chart.moveTo(inset, y(1));
      chart.lineTo(width - inset, y(1));
      chart.stroke();
      chart.setLineDash([]);
      for (const [name, color] of [["delivery", "#81e9c5"], ["visits", "#89c9ff"]]) {
        chart.beginPath();
        series.forEach((sample, index) => {
          const x = inset + index * (width - inset * 2) / (series.length - 1);
          const level = Math.min(height - 5, y(sample[name]));
          if (index === 0) chart.moveTo(x, level);
          else chart.lineTo(x, level);
        });
        chart.strokeStyle = color;
        chart.lineWidth = 1.55;
        chart.stroke();
        chart.fillStyle = color;
        chart.beginPath();
        chart.arc(inset + clock / period * (width - inset * 2), Math.min(height - 5, y(values[name])), 2.8, 0, Math.PI * 2);
        chart.fill();
      }
    }

    function paint(options, serviceModel) {
      if (!selected) return;
      const { weather, language, ratio } = options;
      const region = options.model?.models.find((model) => model.city === selected);
      if (region) {
        for (const element of metrics) {
          const value = Math.round(region.metrics[element.dataset.atlasMetric] * 100) + "%";
          if (value !== element.textContent) element.textContent = value;
        }
        if (trend.clientHeight) {
          drawTrend(serviceModel.trend(selected), serviceModel.period, region.metrics, options.layers.rain ? weather.clock : 0, ratio);
        }
      }

      const outages = local?.outages.filter(({ samples, intensity }) =>
        samples.some((point) => .91 * weather.waterAt(point) + .24 * weather.rainAt(point) >= intensity)
      ) ?? [];
      renderEvents(outages, language);
      const width = map.clientWidth, height = map.clientHeight;
      if (!local || !width || !height) return;
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (map.width !== w || map.height !== h) {
        map.width = w;
        map.height = h;
      }
      ink.setTransform(ratio, 0, 0, ratio, 0, 0);
      camera = window.drawBayAreaCity(ink, { width, height }, options, local, view, outages);
      view.x = camera.x;
      view.y = camera.y;
    }

    return { get selected() { return selected; }, positionPins, insets, paint };
  };
})();
