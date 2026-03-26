/**
 * Dining Hall Nutrition Explorer - Profile and nutrient targets
 * BMR/TDEE calculation, profile form, calculation method modals
 */

(function () {
  "use strict";

  const cfg = window.NutritionExplorer.config;
  const utils = window.NutritionExplorer.utils;
  const state = window.NutritionExplorer.state;
  const { NUTRIENT_CONFIG, PROFILE_LIMITS } = cfg;

  /**
   * Mifflin-St Jeor BMR formula.
   * Male: 10*weight + 6.25*height - 5*age + 5
   * Female: 10*weight + 6.25*height - 5*age - 161
   */
  function calcBMR(gender, weightKg, heightCm, age) {
    const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
    return gender === "male" ? base + 5 : base - 161;
  }

  /**
   * Per-meal targets from profile.
   * Formulas per user spec:
   * 1. Calories: TDEE * 35% (BMR via Mifflin-St Jeor, TDEE = BMR * activity 1.2-1.9)
   * 2. Protein: (weight_kg * 1.2g) / 3 meals
   * 3. Fat: computed dynamically in updateDashboard from (current_calories * 25%) / 9
   * 4. Sodium: 2300mg / 3 (WHO daily limit, fixed per meal)
   */
  function calcNutrientTargets(profile) {
    const weight = Number(profile.weight) || 70;
    const height = Number(profile.height) || 170;
    const age = Number(profile.age) || 25;
    const gender = profile.gender || "male";
    let activity = parseFloat(profile.activity) || 1.375;
    activity = Math.max(1.2, Math.min(1.9, activity));

    const bmr = calcBMR(gender, weight, height, age);
    const tdee = bmr * activity;
    const mealCal = Math.round(tdee * 0.35);
    const proteinTarget = Math.round((weight * 1.2) / 3);
    const fatTarget = Math.round((mealCal * 0.25) / 9);
    const sodiumTarget = Math.round(2300 / 3);

    return {
      calories: mealCal,
      protein: proteinTarget,
      fat: fatTarget,
      sodium: sodiumTarget,
    };
  }

  function showProfileAlertModal(message) {
    const modal = document.getElementById("profile-alert-modal");
    const msgEl = document.getElementById("modal-message");
    if (modal && msgEl) {
      msgEl.innerHTML = message.split("\n").map((line) => line || "<br>").join("<br>");
      modal.classList.add("visible");
      modal.setAttribute("aria-hidden", "false");
      const closeBtn = document.getElementById("modal-close-btn");
      const closeModal = () => {
        modal.classList.remove("visible");
        modal.setAttribute("aria-hidden", "true");
        closeBtn?.removeEventListener("click", closeModal);
        modal.removeEventListener("click", onOverlayClick);
      };
      const onOverlayClick = (e) => {
        if (e.target === modal) closeModal();
      };
      closeBtn?.addEventListener("click", closeModal);
      modal.addEventListener("click", onOverlayClick);
    }
  }

  function clampProfileInputs(onChange) {
    const heightEl = document.getElementById("profile-height");
    const weightEl = document.getElementById("profile-weight");
    const ageEl = document.getElementById("profile-age");
    const limits = PROFILE_LIMITS;
    const labels = { height: "Height (cm)", weight: "Weight (kg)", age: "Age (years)" };
    let changed = false;
    const invalidFields = [];

    [heightEl, weightEl, ageEl].forEach((el, i) => {
      if (!el) return;
      const key = i === 0 ? "height" : i === 1 ? "weight" : "age";
      const { min, max, default: def } = limits[key];
      let val = parseFloat(el.value);
      if (Number.isNaN(val) || val < min || val > max) {
        val = Math.max(min, Math.min(max, Number.isNaN(val) ? def : val));
        el.value = val;
        changed = true;
        invalidFields.push(`${labels[key]}: ${min}-${max}`);
      }
    });

    if (changed && invalidFields.length > 0) {
      showProfileAlertModal("Invalid input. Values have been adjusted to valid range:\n\n" + invalidFields.join("\n"));
      if (onChange) onChange();
    }
  }

  function getProfile() {
    const heightEl = document.getElementById("profile-height");
    const weightEl = document.getElementById("profile-weight");
    const ageEl = document.getElementById("profile-age");
    const limits = PROFILE_LIMITS;

    const clamp = (val, key) => {
      const { min, max, default: def } = limits[key];
      const n = parseFloat(val);
      if (Number.isNaN(n)) return def;
      return Math.max(min, Math.min(max, n));
    };

    return {
      gender: document.getElementById("profile-gender")?.value || "male",
      height: clamp(heightEl?.value, "height"),
      weight: clamp(weightEl?.value, "weight"),
      age: clamp(ageEl?.value, "age"),
      activity: document.getElementById("profile-activity")?.value || 1.375,
    };
  }

  function updateNutrientTargets() {
    const targets = calcNutrientTargets(getProfile());
    NUTRIENT_CONFIG.calories.target = targets.calories;
    NUTRIENT_CONFIG.protein.target = targets.protein;
    NUTRIENT_CONFIG.fat.target = targets.fat;
    NUTRIENT_CONFIG.sodium.target = targets.sodium;
  }

  /**
   * Returns HTML content for the calculation method modal by nutrient.
   * Formulas per user spec (see calcNutrientTargets).
   */
  function getCalculationMethodText(nutrient) {
    const formulas = {
      calories:
        "Per-meal target = TDEE &times; 35%<br><br>" +
        "TDEE = BMR &times; activity factor (1.2&ndash;1.9)<br><br>" +
        "BMR (Mifflin-St Jeor):<br>" +
        "&bull; Male: 10&times;weight + 6.25&times;height &minus; 5&times;age + 5<br>" +
        "&bull; Female: 10&times;weight + 6.25&times;height &minus; 5&times;age &minus; 161<br><br>" +
        "weight in kg, height in cm",
      protein:
        "Per-meal target = (weight_kg &times; 1.2 g) / 3 meals<br><br>" +
        "Based on 1.2 g protein per kg body weight per day, divided across 3 meals.",
      fat:
        "Per-meal target = (current_calories &times; 25%) / 9<br><br>" +
        "Fat should provide ~25% of calories. Each gram of fat has 9 calories.<br>" +
        "Target updates dynamically based on your current plate calories.",
      sodium:
        "Per-meal target = 2300 mg / 3 &asymp; 767 mg<br><br>" +
        "WHO daily limit of 2300 mg sodium, divided across 3 meals.",
    };
    return formulas[nutrient] || "";
  }

  function showCalculationModal(nutrient, label) {
    const modal = document.getElementById("calculation-modal");
    const titleEl = document.getElementById("calculation-modal-title");
    const contentEl = document.getElementById("calculation-modal-content");
    const closeBtn = document.getElementById("calculation-modal-close-btn");
    if (!modal || !titleEl || !contentEl || !closeBtn) return;
    titleEl.textContent = label + " - Calculation Method";
    contentEl.innerHTML = getCalculationMethodText(nutrient);
    modal.classList.add("visible");
    modal.setAttribute("aria-hidden", "false");
    const closeModal = () => {
      modal.classList.remove("visible");
      modal.setAttribute("aria-hidden", "true");
      closeBtn.removeEventListener("click", closeModal);
      modal.removeEventListener("click", onOverlayClick);
    };
    const onOverlayClick = (e) => {
      if (e.target === modal) closeModal();
    };
    closeBtn.addEventListener("click", closeModal);
    modal.addEventListener("click", onOverlayClick);
  }

  /**
   * @param {Function} onChange - callback when profile changes (updateNutrientTargets + updateDashboard)
   */
  function setupProfileListeners(onChange) {
    const ids = ["profile-gender", "profile-height", "profile-weight", "profile-age", "profile-activity"];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("change", () => {
          updateNutrientTargets();
          if (onChange) onChange();
        });
        el.addEventListener("input", () => {
          updateNutrientTargets();
          if (onChange) onChange();
        });
        if (id === "profile-height" || id === "profile-weight" || id === "profile-age") {
          el.addEventListener("blur", () => {
            clampProfileInputs(onChange);
          });
        }
      }
    });
  }

  window.NutritionExplorer = window.NutritionExplorer || {};
  window.NutritionExplorer.profile = {
    calcBMR,
    calcNutrientTargets,
    getProfile,
    clampProfileInputs,
    updateNutrientTargets,
    showProfileAlertModal,
    getCalculationMethodText,
    showCalculationModal,
    setupProfileListeners,
  };
})();
