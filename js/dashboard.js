/**
 * Dining Hall Nutrition Explorer - Nutrition dashboard
 * Bar charts, insight area, calculation modal triggers
 */

(function () {
  "use strict";

  const cfg = window.NutritionExplorer.config;
  const utils = window.NutritionExplorer.utils;
  const state = window.NutritionExplorer.state;
  const profile = window.NutritionExplorer.profile;
  const { NUTRIENT_CONFIG } = cfg;
  const { escapeHtml } = utils;

  function setupDashboardBarClickListeners() {
    const dashboard = document.getElementById("nutrition-dashboard");
    if (!dashboard) return;
    const labels = {
      calories: "Calories",
      protein: "Protein (g)",
      fat: "Fat (g)",
      sodium: "Sodium (mg)",
    };
    dashboard.querySelectorAll(".bar-row").forEach((row) => {
      const nutrient = row.getAttribute("data-nutrient");
      if (!nutrient || !labels[nutrient]) return;
      row.addEventListener("click", () => {
        profile.showCalculationModal(nutrient, labels[nutrient]);
      });
    });
  }

  function setupDashboardBarHoverListeners() {
    const dashboard = document.getElementById("nutrition-dashboard");
    if (!dashboard) return;
    dashboard.querySelectorAll(".bar-row").forEach((row) => {
      row.addEventListener("mouseenter", () => {
        document.querySelectorAll(".plate-item").forEach((el) => el.classList.add("plate-item-highlight"));
      });
      row.addEventListener("mouseleave", () => {
        document.querySelectorAll(".plate-item").forEach((el) => el.classList.remove("plate-item-highlight"));
      });
    });
  }

  function setupDashboardTargetListeners() {
    const dashboard = document.getElementById("nutrition-dashboard");
    const tooltip = document.getElementById("tooltip");
    if (!dashboard || !tooltip) return;
    dashboard.addEventListener("click", (e) => {
      const targetEl = e.target.closest(".bar-target");
      if (!targetEl) return;
      const expected = targetEl.dataset.expected;
      if (!expected) return;
      const suffix = targetEl.dataset.suffix || "";
      const text = "Expected value: " + expected + (suffix ? " " + suffix : "");
      tooltip.innerHTML = "<div class='tooltip-title'>" + escapeHtml(text) + "</div>";
      tooltip.classList.add("visible");
      tooltip.setAttribute("aria-hidden", "false");
      const rect = targetEl.getBoundingClientRect();
      tooltip.style.left = (rect.left + rect.width / 2 - 60) + "px";
      tooltip.style.top = (rect.top - 8) + "px";
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".bar-target")) {
        tooltip.classList.remove("visible");
        tooltip.setAttribute("aria-hidden", "true");
      }
    });
  }

  function updateDashboard(selectedData) {
    // Coerce to numbers; data may have string values from some sources
    const totals = {
      calories: Number(d3.sum(selectedData, (d) => +d.calories)) || 0,
      protein: Number(d3.sum(selectedData, (d) => +d.protein)) || 0,
      fat: Number(d3.sum(selectedData, (d) => +d.fat)) || 0,
      sodium: Number(d3.sum(selectedData, (d) => +d.sodium)) || 0,
    };

    // Fat target is dynamic: (current_calories * 25%) / 9; TBD when plate empty
    const fatTarget =
      totals.calories > 0
        ? Math.round((totals.calories * 0.25) / 9)
        : null;

    Object.entries(NUTRIENT_CONFIG).forEach(([id, config]) => {
      const total = totals[config.key];
      const target = id === "fat" ? fatTarget : config.target;
      const isFatTbd = id === "fat" && fatTarget === null;
      // No cap: target is expected value only; show actual total even when exceeded
      const maxVal = isFatTbd ? Math.max(total, 1) : Math.max(target, total, 1);
      const pct = maxVal > 0 ? total / maxVal : 0;
      const pctStr = (pct * 100) + "%";
      const overTarget = !isFatTbd && total > target;

      const bar = document.getElementById(`${id}-bar`);
      const targetEl = document.getElementById(`${id}-target`);
      const valueEl = document.getElementById(`${id}-value`);

      // bar-fill are HTML divs: use style directly for reliable updates
      if (bar) {
        bar.style.width = pctStr;
        bar.style.backgroundColor = overTarget ? "#EF4444" : "#22C55E";
        bar.classList.toggle("over-limit", overTarget);
      }

      // Target marker: show expected value position (visible when total > target)
      if (targetEl) {
        const targetPct = isFatTbd ? 0 : target / maxVal;
        targetEl.style.left = (targetPct * 100) + "%";
        targetEl.style.display = !isFatTbd && total > 0 ? "block" : "none";
        targetEl.dataset.expected = isFatTbd ? "" : String(target);
        targetEl.dataset.suffix = config.suffix || "";
      }

      // Show current / target format; fat shows TBD when plate empty
      if (valueEl) {
        valueEl.textContent =
          isFatTbd ? Math.round(total) + " / TBD" : Math.round(total) + " / " + target;
      }
    });

    updateInsightArea(totals, {
      calories: NUTRIENT_CONFIG.calories.target,
      protein: NUTRIENT_CONFIG.protein.target,
      fat: fatTarget,
      sodium: NUTRIENT_CONFIG.sodium.target,
    });
    updateChartHint();
  }

  /**
   * Generate insight text based on current plate vs targets.
   */
  function updateInsightArea(totals, targets) {
    const el = document.getElementById("insight-area");
    if (!el) return;
    const lines = [];
    if (totals.calories === 0 && state.plateData.length === 0) {
      el.textContent = "";
      return;
    }
    if (totals.calories > 0 && targets.calories > 0) {
      const calPct = Math.round((totals.calories / targets.calories) * 100);
      if (calPct >= 90 && calPct <= 110) {
        lines.push("Your plate has reached your calorie target for this meal.");
      } else if (calPct > 110) {
        lines.push("Your plate exceeds your calorie target. Consider lighter options for your next meal.");
      } else if (calPct >= 70) {
        lines.push("Your plate has reached " + calPct + "% of your calorie target.");
      } else if (calPct > 0) {
        lines.push("Your plate has " + calPct + "% of your calorie target. Consider adding protein-rich items (e.g., eggs, yogurt).");
      }
    }
    if (totals.sodium > targets.sodium && targets.sodium > 0) {
      lines.push("Sodium is over target. Try lower-sodium options like fresh fruit or plain oatmeal.");
    }
    if (totals.protein < targets.protein * 0.5 && totals.calories > 0 && targets.protein > 0) {
      lines.push("Consider adding protein-rich items to meet your goal.");
    }
    el.textContent = lines.length > 0 ? lines.join(" ") : "";
  }

  function updateChartHint() {
    const el = document.getElementById("chart-hint");
    if (!el) return;
    el.textContent = state.plateData.length > 0 ? state.plateData.length + " item(s) on your plate." : "";
  }

  window.NutritionExplorer = window.NutritionExplorer || {};
  window.NutritionExplorer.dashboard = {
    setupDashboardBarClickListeners,
    setupDashboardBarHoverListeners,
    setupDashboardTargetListeners,
    updateDashboard,
    updateInsightArea,
    updateChartHint,
  };
})();
