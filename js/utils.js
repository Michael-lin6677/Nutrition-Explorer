/**
 * Dining Hall Nutrition Explorer - Utility functions
 */

(function () {
  "use strict";

  function escapeHtml(s) {
    const div = document.createElement("div");
    div.textContent = s;
    return div.innerHTML;
  }

  function escapeAttr(s) {
    return String(s).replace(/"/g, "&quot;");
  }

  window.NutritionExplorer = window.NutritionExplorer || {};
  window.NutritionExplorer.utils = {
    escapeHtml,
    escapeAttr,
  };
})();
