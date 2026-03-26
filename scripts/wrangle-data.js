/**
 * Data wrangler: parses dining hall dataset files into clean JSON.
 * Handles column name variations (e.g., Vitamin C (mg} -> vitaminC).
 * Run: node scripts/wrangle-data.js
 */

const fs = require("fs");
const path = require("path");

const COLUMNS = [
  "menuItem",
  "servingSize",
  "calories",
  "fat",
  "saturatedFat",
  "cholesterol",
  "sodium",
  "carbohydrate",
  "totalFibre",
  "sugars",
  "protein",
  "vitaminC",
  "calcium",
  "iron",
];

function parseFile(filePath) {
  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n").map((l) => l.trim()).filter(Boolean);

  let currentCategory = "";
  const items = [];

  for (const line of lines) {
    const parts = line.split("\t");

    if (parts.length === 1) {
      currentCategory = parts[0].trim();
      continue;
    }

    if (parts.length >= 14) {
      const parsed = {
        menuItem: parts[0],
        servingSize: parts[1],
        calories: parseFloat(parts[2]) || 0,
        fat: parseFloat(parts[3]) || 0,
        saturatedFat: parseFloat(parts[4]) || 0,
        cholesterol: parseFloat(parts[5]) || 0,
        sodium: parseFloat(String(parts[6]).replace(/,/g, "")) || 0,
        carbohydrate: parseFloat(parts[7]) || 0,
        totalFibre: parseFloat(parts[8]) || 0,
        sugars: parseFloat(parts[9]) || 0,
        protein: parseFloat(parts[10]) || 0,
        vitaminC: parseFloat(parts[11]) || 0,
        calcium: parseFloat(parts[12]) || 0,
        iron: parseFloat(parts[13]) || 0,
        category: currentCategory,
      };
      items.push(parsed);
    }
  }

  return items;
}

const MEAL_FILES = [
  { mealType: "breakfast", label: "Breakfast" },
  { mealType: "launch", label: "Lunch" },
  { mealType: "dinner", label: "Dinner" },
];

function mergeAllMeals() {
  const datasetDir = path.join(__dirname, "..", "dataset");
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const all = [];

  for (const day of days) {
    for (const { mealType, label } of MEAL_FILES) {
      const file = path.join(datasetDir, `${day}_${mealType}`);
      if (fs.existsSync(file)) {
        const items = parseFile(file);
        items.forEach((d) => {
          d.day = day;
          d.mealType = mealType;
          d.mealLabel = `${day} ${label}`;
          all.push(d);
        });
      }
    }
  }

  return all;
}

const data = mergeAllMeals();
const dataDir = path.join(__dirname, "..", "data");
fs.mkdirSync(dataDir, { recursive: true });
// JSON for reference; JS for inline loading (avoids fetch permission issues)
const jsonPath = path.join(dataDir, "menu_data.json");
const jsPath = path.join(dataDir, "menu_data.js");
fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2), "utf-8");
fs.writeFileSync(jsPath, "window.MENU_DATA = " + JSON.stringify(data) + ";", "utf-8");
console.log(`Wrote ${data.length} items to ${jsonPath} and ${jsPath}`);
