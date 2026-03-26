/**
 * Dining Hall Nutrition Explorer - Plate and processing station
 * Portion scaling, station cards, plate items, selection state
 */

(function () {
  "use strict";

  const cfg = window.NutritionExplorer.config;
  const utils = window.NutritionExplorer.utils;
  const state = window.NutritionExplorer.state;
  const { escapeHtml, escapeAttr } = utils;
  const { animDuration, prefersReducedMotion } = cfg;

  /**
   * Returns true if serving is weight-based (e.g. "100g"); false for unit-based (each, bowl, portion, slice).
   */
  function isServingByWeight(servingSize) {
    const s = String(servingSize || "").trim();
    return /^\d+(\.\d+)?\s*g$/i.test(s);
  }

  /**
   * Returns base grams from serving (e.g. 100 from "100g"); NaN if not weight-based.
   */
  function getBaseGrams(servingSize) {
    const n = parseFloat(servingSize);
    return isServingByWeight(servingSize) ? n : NaN;
  }

  /**
   * Returns true if portion slider should be adjustable (weight-based only).
   * Unit-based (each, bowl, portion, slice) cannot adjust portion.
   */
  function isPortionAdjustable(servingSize) {
    return isServingByWeight(servingSize);
  }

  function scaleNutrients(data, mult) {
    const m = Number(mult) || 1;
    const baseGrams = getBaseGrams(data.servingSize);
    const effectiveGrams = !isNaN(baseGrams) ? baseGrams * m : 0;
    return {
      menuItem: data.menuItem,
      servingSize: data.servingSize,
      category: data.category,
      effectiveGrams,
      calories: (Number(data.calories) || 0) * m,
      protein: (Number(data.protein) || 0) * m,
      fat: (Number(data.fat) || 0) * m,
      sodium: (Number(data.sodium) || 0) * m,
      vitaminC: (Number(data.vitaminC) || 0) * m,
      calcium: (Number(data.calcium) || 0) * m,
      iron: (Number(data.iron) || 0) * m,
    };
  }

  function isItemSelected(menuItem, servingSize) {
    return (
      state.plateData.some((p) => p.menuItem === menuItem && p.servingSize === servingSize) ||
      state.stationData.some((s) => s.data.menuItem === menuItem && s.data.servingSize === servingSize)
    );
  }

  /**
   * Returns how many times this item appears on Your Plate (plateData only).
   * Used for layered highlight: each copy adds one outer ring.
   */
  function getPlateCount(menuItem, servingSize) {
    return state.plateData.filter(
      (p) => p.menuItem === menuItem && p.servingSize === servingSize
    ).length;
  }

  /**
   * Returns number of highlight layers to show: plate count, or 1 if in station only.
   */
  function getBubbleLayerCount(menuItem, servingSize) {
    const plateCount = getPlateCount(menuItem, servingSize);
    if (plateCount > 0) return plateCount;
    const inStation = state.stationData.some(
      (s) => s.data.menuItem === menuItem && s.data.servingSize === servingSize
    );
    return inStation ? 1 : 0;
  }

  /**
   * Applies layered stroke rings to a bubble group based on plate count.
   * Inner ring solid; outer rings use decreasing opacity for depth.
   */
  function applyBubbleLayers(groupSel, menuItem, servingSize, calories) {
    const layerCount = getBubbleLayerCount(menuItem, servingSize);
    const layers = groupSel.selectAll(".bubble-stroke-layer");
    layers.each(function () {
      const el = d3.select(this);
      const i = Number(el.attr("data-layer"));
      const visible = i < layerCount;
      const opacity = visible ? Math.max(0.2, 1 - i * 0.18) : 0;
      if (prefersReducedMotion) {
        el.attr("stroke-opacity", opacity);
      } else {
        el.transition().duration(animDuration).attr("stroke-opacity", opacity);
      }
    });
  }

  /**
   * Returns combined data for dashboard: plate items + station items with current portion multipliers.
   * Used for real-time virtual preview when user adjusts Portion slider.
   */
  function getCombinedDataForDashboard() {
    const plate = [...state.plateData];
    const station = state.stationData.map((s) => scaleNutrients(s.data, s.multiplier));
    return plate.concat(station);
  }

  function updateProcessingStation() {
    const dashboard = window.NutritionExplorer.dashboard;
    const bubbleChart = window.NutritionExplorer.bubbleChart;
    const container = document.getElementById("processing-station");
    if (!container) return;
    if (state.stationData.length === 0) {
      container.innerHTML =
        '<span class="processing-station-empty">Click bubbles to add items. Adjust portion size, then confirm.</span>';
      if (dashboard) dashboard.updateDashboard(getCombinedDataForDashboard());
      return;
    }
    container.innerHTML = state.stationData
      .map(
        (entry, idx) => {
          const d = entry.data;
          const mult = entry.multiplier;
          const scaled = scaleNutrients(d, mult);
          const multPct = Math.round(mult * 100);
          const adjustable = isPortionAdjustable(d.servingSize);
          const servingDisplay = adjustable
            ? Math.round(getBaseGrams(d.servingSize) * mult) + "g"
            : escapeHtml(d.servingSize);
          const sliderRow = adjustable
            ? `
            <div class="station-slider-row">
              <span class="station-slider-label">Portion:</span>
              <input type="range" class="station-slider" min="1" max="200" value="${multPct}" data-idx="${idx}" aria-label="Adjust portion size">
              <span class="station-multiplier-value">${multPct}%</span>
            </div>`
            : '<div class="station-slider-row station-slider-row-disabled"><span class="station-slider-label">Portion: fixed (per serving)</span></div>';
          return `
          <div class="station-card" data-idx="${idx}">
            <div class="station-card-header">
              <div>
                <div class="station-card-name">${escapeHtml(d.menuItem)}</div>
                <div class="station-card-serving">Serving: ${servingDisplay}</div>
              </div>
              <button type="button" class="station-card-remove" data-idx="${idx}" aria-label="Remove from processing station">&times;</button>
            </div>
            ${sliderRow}
            <div class="station-preview">Preview: ${Math.round(scaled.calories)} cal, ${scaled.protein.toFixed(1)}g protein</div>
            <button type="button" class="station-confirm-btn" data-idx="${idx}">Confirm & Add to Plate</button>
          </div>
        `;
        }
      )
      .join("");

    container.querySelectorAll(".station-slider").forEach((el) => {
      el.addEventListener("input", (e) => {
        const idx = Number(e.target.dataset.idx);
        const pct = Number(e.target.value);
        if (state.stationData[idx]) {
          state.stationData[idx].multiplier = pct / 100;
          const card = el.closest(".station-card");
          const preview = card?.querySelector(".station-preview");
          const multVal = card?.querySelector(".station-multiplier-value");
          const servingEl = card?.querySelector(".station-card-serving");
          if (preview && multVal) {
            const scaled = scaleNutrients(state.stationData[idx].data, state.stationData[idx].multiplier);
            preview.textContent =
              "Preview: " +
              Math.round(scaled.calories) +
              " cal, " +
              scaled.protein.toFixed(1) +
              "g protein";
            multVal.textContent = pct + "%";
            if (servingEl && isPortionAdjustable(state.stationData[idx].data.servingSize)) {
              servingEl.textContent = "Serving: " + Math.round(scaled.effectiveGrams) + "g";
            }
          }
          // Real-time virtual preview: Nutrition Dashboard reflects what it would look like with this portion
          if (dashboard) dashboard.updateDashboard(getCombinedDataForDashboard());
        }
      });
    });

    container.querySelectorAll(".station-confirm-btn").forEach((el) => {
      el.addEventListener("click", (e) => {
        const idx = Number(e.target.dataset.idx);
        const entry = state.stationData[idx];
        if (!entry) return;
        const scaled = scaleNutrients(entry.data, entry.multiplier);
        state.plateData.push(scaled);
        state.stationData.splice(idx, 1);
        if (bubbleChart) bubbleChart.updateBubbleStroke(entry.data.menuItem, entry.data.servingSize, true);
        updateProcessingStation();
        updatePlate();
        // Dashboard already updated inside updateProcessingStation (plate + remaining station preview).
        // Do not call updateDashboard(state.plateData) here: it would drop station items from totals.
      });
    });

    container.querySelectorAll(".station-card-remove").forEach((el) => {
      el.addEventListener("click", (e) => {
        const idx = Number(e.target.dataset.idx);
        const entry = state.stationData[idx];
        if (!entry) return;
        state.stationData.splice(idx, 1);
        // Must check both: still in station OR in Your Plate - do not remove highlight if on plate
        const stillSelected = isItemSelected(entry.data.menuItem, entry.data.servingSize);
        if (bubbleChart) bubbleChart.updateBubbleStroke(entry.data.menuItem, entry.data.servingSize, stillSelected);
        updateProcessingStation();
      });
    });

    // Dashboard shows virtual preview: plate + station items with current portion multipliers
    if (dashboard) dashboard.updateDashboard(getCombinedDataForDashboard());
  }

  function updatePlate() {
    const dashboard = window.NutritionExplorer.dashboard;
    const bubbleChart = window.NutritionExplorer.bubbleChart;
    const container = document.getElementById("plate-items");
    const totalGramsEl = document.getElementById("plate-total-grams");
    if (state.plateData.length === 0) {
      container.innerHTML = '<span class="plate-empty">Click bubbles to add items to your plate</span>';
      if (totalGramsEl) totalGramsEl.textContent = "";
      return;
    }
    const totalGrams = state.plateData.reduce((sum, d) => sum + (Number(d.effectiveGrams) || 0), 0);
    if (totalGramsEl) totalGramsEl.textContent = "Total: " + Math.round(totalGrams) + "g";
    container.innerHTML = state.plateData
      .map(
        (d, idx) =>
          `<span class="plate-item" data-idx="${idx}" data-item="${escapeAttr(d.menuItem)}" data-serving="${escapeAttr(d.servingSize)}">${escapeHtml(d.menuItem)} <small>(${Math.round(d.calories)} cal)</small></span>`
      )
      .join("");

    container.querySelectorAll(".plate-item").forEach((el) => {
      const item = el.getAttribute("data-item");
      const serving = el.getAttribute("data-serving");
      el.addEventListener("mouseenter", () => {
        if (bubbleChart) bubbleChart.highlightBubbleForPlateHover(item, serving, true);
      });
      el.addEventListener("mouseleave", () => {
        if (bubbleChart) bubbleChart.highlightBubbleForPlateHover(item, serving, false);
      });
      el.addEventListener("click", () => {
        const idx = Number(el.getAttribute("data-idx"));
        if (idx >= 0 && idx < state.plateData.length) {
          state.plateData.splice(idx, 1);
          const stillSelected = isItemSelected(item, serving);
          if (bubbleChart) bubbleChart.updateBubbleStroke(item, serving, stillSelected);
          if (bubbleChart) bubbleChart.highlightBubbleForPlateHover(item, serving, false);
          updatePlate();
          if (dashboard) dashboard.updateDashboard(getCombinedDataForDashboard());
        }
      });
    });
  }

  function clearPlate() {
    const dashboard = window.NutritionExplorer.dashboard;
    const bubbleChart = window.NutritionExplorer.bubbleChart;
    state.plateData = [];
    state.stationData = [];
    if (state.svg) {
      state.svg.selectAll(".bubble-group").classed("bubble-selected", false);
      state.svg.selectAll(".bubble").classed("bubble-hover-highlight", false);
      state.menuData.forEach((d) => {
        const group = state.svg.selectAll(".bubble-group").filter(
          (n) => n.menuItem === d.menuItem && n.servingSize === d.servingSize
        );
        group.each(function (n) {
          applyBubbleLayers(d3.select(this), n.menuItem, n.servingSize, n.calories);
        });
      });
    }
    updateProcessingStation();
    updatePlate();
    if (dashboard) dashboard.updateDashboard(getCombinedDataForDashboard());
  }

  window.NutritionExplorer = window.NutritionExplorer || {};
  window.NutritionExplorer.plate = {
    isServingByWeight,
    getBaseGrams,
    isPortionAdjustable,
    scaleNutrients,
    getCombinedDataForDashboard,
    isItemSelected,
    getPlateCount,
    getBubbleLayerCount,
    applyBubbleLayers,
    updateProcessingStation,
    updatePlate,
    clearPlate,
  };
})();
