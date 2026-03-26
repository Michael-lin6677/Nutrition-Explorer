/**
 * Dining Hall Nutrition Explorer - D3.js Interactive Visualization
 * Implements: Force-directed bubble chart, dynamic filters, tooltips, multi-view linkage
 * Follows: planning.txt + ui-ux-pro-max design system + D3/UI best practices
 */

(function () {
  "use strict";

  const state = window.NutritionExplorer.state;
  const profile = window.NutritionExplorer.profile;
  const filters = window.NutritionExplorer.filters;
  const plate = window.NutritionExplorer.plate;
  const dashboard = window.NutritionExplorer.dashboard;
  const bubbleChart = window.NutritionExplorer.bubbleChart;

  function init() {
    loadData();
  }

  function loadData() {
    // Use inline data from menu_data.js (avoids fetch/CORS/permission issues with Go Live etc.)
    const data = window.MENU_DATA;
    if (!data || !Array.isArray(data)) {
      const chart = document.getElementById("bubble-chart");
      chart.innerHTML =
        "<div class='load-error'>" +
        "<p><strong>Failed to load menu data.</strong></p>" +
        "<p>Run: <code>node scripts/wrangle-data.js</code> to generate <code>data/menu_data.js</code></p>" +
        "</div>";
      return;
    }
    state.fullData = data;
    state.selectedDay = document.getElementById("day-select")?.value || "Sunday";
    state.selectedMeal = document.getElementById("meal-select")?.value || "breakfast";
    filters.applyDayMealFilter();
    profile.updateNutrientTargets();
    profile.setupProfileListeners(onProfileChange);
    dashboard.setupDashboardTargetListeners();
    dashboard.setupDashboardBarClickListeners();
    dashboard.setupDashboardBarHoverListeners();
    setupDayMealListeners();
    setupPlateClearListener();
    bubbleChart.setupScales();
    filters.renderCategoryFilters();
    bubbleChart.initBubbleChart();
    plate.updateProcessingStation();
    plate.updatePlate();
    dashboard.updateDashboard(plate.getCombinedDataForDashboard());
  }

  function onProfileChange() {
    profile.updateNutrientTargets();
    dashboard.updateDashboard(plate.getCombinedDataForDashboard());
  }

  function setupDayMealListeners() {
    const daySelect = document.getElementById("day-select");
    const mealSelect = document.getElementById("meal-select");
    if (daySelect) {
      daySelect.addEventListener("change", () => {
        state.selectedDay = daySelect.value;
        plate.clearPlate();
        filters.applyDayMealFilter();
        rebuildChart();
      });
    }
    if (mealSelect) {
      mealSelect.addEventListener("change", () => {
        state.selectedMeal = mealSelect.value;
        plate.clearPlate();
        filters.applyDayMealFilter();
        rebuildChart();
      });
    }
  }

  function setupPlateClearListener() {
    const btn = document.getElementById("plate-clear-btn");
    if (btn) {
      btn.addEventListener("click", plate.clearPlate);
    }
  }

  function rebuildChart() {
    const chart = document.getElementById("bubble-chart");
    chart.innerHTML = "";
    if (state.menuData.length === 0) {
      chart.innerHTML = "<p class='load-error'>No menu items for this day and meal.</p>";
      return;
    }
    state.currentFilter = "all";
    bubbleChart.setupScales();
    filters.renderCategoryFilters();
    bubbleChart.initBubbleChart();
  }

  init();
})();
