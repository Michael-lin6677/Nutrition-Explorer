/**
 * Dining Hall Nutrition Explorer - Day, meal, and category filters
 */

(function () {
  "use strict";

  const cfg = window.NutritionExplorer.config;
  const utils = window.NutritionExplorer.utils;
  const state = window.NutritionExplorer.state;
  const { escapeHtml, escapeAttr } = utils;

  function applyDayMealFilter() {
    state.menuData = state.fullData.filter(
      (d) => d.day === state.selectedDay && d.mealType === state.selectedMeal
    );
    updatePaneTitle();
  }

  function updatePaneTitle() {
    const el = document.getElementById("pane-title");
    if (el) {
      const mealLabel = state.selectedMeal === "breakfast" ? "Breakfast" : state.selectedMeal === "launch" ? "Lunch" : "Dinner";
      el.textContent = `${state.selectedDay} ${mealLabel} - Ingredient Library`;
    }
  }

  function renderCategoryFilters() {
    const container = document.getElementById("category-filters");
    if (!container) return;
    const categories = [...new Set(state.menuData.map((d) => d.category))].filter(Boolean).sort();
    const scale = state.colorScale;
    container.innerHTML =
      '<button class="filter-btn active" data-category="all" type="button">All</button>' +
      '<button class="filter-btn" data-category="lowcal" type="button">Under 200 cal</button>' +
      categories
        .map((c) => {
          const catColor = scale ? scale(c) : "";
          const style = catColor ? ` style="--cat-color: ${escapeAttr(catColor)}"` : "";
          return (
            `<button class="filter-btn filter-btn--category" data-category="${escapeAttr(c)}" type="button"${style}>${escapeHtml(
              c
            )}</button>`
          );
        })
        .join("");
    setupCategoryFilterListeners();
  }

  function setupCategoryFilterListeners() {
    const bubbleChart = window.NutritionExplorer.bubbleChart;
    if (!bubbleChart) return;
    d3.selectAll("#category-filters .filter-btn").on("click", function () {
      const btn = d3.select(this);
      state.currentFilter = btn.attr("data-category");
      d3.selectAll("#category-filters .filter-btn").classed("active", false);
      btn.classed("active", true);
      bubbleChart.updateBubbleFilter();
    });
  }

  function matchesFilter(d) {
    if (state.currentFilter === "all") return true;
    if (state.currentFilter === "lowcal") return d.calories < 200;
    return d.category === state.currentFilter;
  }

  function getFilteredData() {
    return state.menuData.filter(matchesFilter);
  }

  window.NutritionExplorer = window.NutritionExplorer || {};
  window.NutritionExplorer.filters = {
    applyDayMealFilter,
    updatePaneTitle,
    renderCategoryFilters,
    setupCategoryFilterListeners,
    matchesFilter,
    getFilteredData,
  };
})();
