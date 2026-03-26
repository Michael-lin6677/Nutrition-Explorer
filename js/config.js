/**
 * Dining Hall Nutrition Explorer - Configuration
 * Constants, nutrient config, profile limits, animation settings
 */

(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const animDuration = prefersReducedMotion ? 0 : 500;

  const NUTRIENT_CONFIG = {
    calories: { key: "calories", target: 800, label: "Calories", suffix: "" },
    protein: { key: "protein", target: 50, label: "Protein (g)", suffix: "g" },
    fat: { key: "fat", target: 65, label: "Fat (g)", suffix: "g" },
    sodium: { key: "sodium", target: 800, label: "Sodium (mg)", suffix: "mg" },
  };

  const PROFILE_LIMITS = {
    height: { min: 100, max: 250, default: 170, step: 1 },
    weight: { min: 30, max: 200, default: 70, step: 0.1 },
    age: { min: 8, max: 100, default: 21, step: 1 },
  };

  const margin = { top: 20, right: 20, bottom: 20, left: 20 };

  window.NutritionExplorer = window.NutritionExplorer || {};
  window.NutritionExplorer.config = {
    prefersReducedMotion,
    animDuration,
    NUTRIENT_CONFIG,
    PROFILE_LIMITS,
    margin,
  };
})();
