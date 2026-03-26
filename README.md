# Nutrition Explorer

Interactive D3.js visualization for exploring New College dining hall menus and comparing nutritional information across items.

## What it does

- **Bubble chart**: Menu items are circles; size encodes calories, color encodes food category. Physics-based layout keeps related items readable.
- **Day and meal filters**: Switch between days of the week and breakfast, lunch, or dinner to load the matching menu slice.
- **Category and calorie filters**: Narrow items by category or “under 200 kcal.”
- **Plate and dashboard**: Click bubbles to add items to a plate; a side panel shows aggregated nutrition (e.g., vitamins, minerals) and updates as the selection changes.
- **Details on demand**: Tooltips show per-item nutrition when you hover.
- **Accessibility**: Respects `prefers-reduced-motion` and keeps focus styles for keyboard use.

## Run locally

1. Regenerate processed data from raw menu files (optional if `data/menu_data.json` is already present):

   ```bash
   node scripts/wrangle-data.js
   ```

2. Open `index.html` in a browser, or serve the project root with any static server, for example:

   ```bash
   npx serve .
   ```

## Data layout

- **`dataset/`**: Raw dining hall menu text, one file per day and meal (source material for the wrangler).
- **`data/`**: Generated `menu_data.json` (and `menu_data.js` if used) produced by the script above.

## Stack

- D3.js v7  
- Plain HTML, CSS, and JavaScript (no build step required to view the page)

## GitHub Pages

Enable Pages on this repository (branch `main`, root folder) to publish the site. The entry point is `index.html`.
