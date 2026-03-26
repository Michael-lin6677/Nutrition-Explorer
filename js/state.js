/**
 * Dining Hall Nutrition Explorer - Shared state
 * Mutable data, D3 scales, simulation, SVG references
 */

(function () {
  "use strict";

  const state = {
    fullData: [],
    menuData: [],
    plateData: [],
    stationData: [],
    selectedDay: "Monday",
    selectedMeal: "breakfast",
    currentFilter: "all",
    radiusScale: null,
    colorScale: null,
    simulation: null,
    svg: null,
    width: 0,
    height: 0,
  };

  window.NutritionExplorer = window.NutritionExplorer || {};
  window.NutritionExplorer.state = state;
})();
