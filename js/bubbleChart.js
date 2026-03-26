/**
 * Dining Hall Nutrition Explorer - D3 bubble chart
 * Force simulation, scales, tooltips, drag, selection
 */

(function () {
  "use strict";

  const cfg = window.NutritionExplorer.config;
  const state = window.NutritionExplorer.state;
  const filters = window.NutritionExplorer.filters;
  const plate = window.NutritionExplorer.plate;
  const dashboard = window.NutritionExplorer.dashboard;
  const { margin, animDuration, prefersReducedMotion } = cfg;

  function setupScales() {
    const maxCal = d3.max(state.menuData, (d) => d.calories);
    state.radiusScale = d3.scaleSqrt().domain([0, maxCal]).range([8, 45]);

    const categories = [...new Set(state.menuData.map((d) => d.category))].filter(Boolean).sort();
    state.colorScale = d3.scaleOrdinal().domain(categories).range(d3.schemeSet2);
  }

  function initBubbleChart() {
    const container = document.getElementById("bubble-chart");
    const rect = container.getBoundingClientRect();
    state.width = rect.width - margin.left - margin.right;
    const innerH = rect.height - margin.top - margin.bottom;
    state.height = Math.max(240, innerH);

    state.svg = d3
      .select("#bubble-chart")
      .append("svg")
      .attr("viewBox", `0 0 ${state.width + margin.left + margin.right} ${state.height + margin.top + margin.bottom}`)
      .attr("preserveAspectRatio", "xMidYMid meet");

    const g = state.svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    if (!prefersReducedMotion) {
      state.svg.call(
        d3
          .zoom()
          .filter((event) => !(event.target.closest && event.target.closest(".bubble")))
          .scaleExtent([0.5, 4])
          .on("zoom", (event) => {
            g.attr("transform", `translate(${margin.left},${margin.top}) ${event.transform}`);
          })
      );
    }

    state.simulation = d3
      .forceSimulation(state.menuData)
      .force("charge", d3.forceManyBody().strength(5))
      .force("center", d3.forceCenter(state.width / 2, state.height / 2))
      .force(
        "collision",
        d3.forceCollide().radius((d) => state.radiusScale(d.calories) + 2)
      )
      .on("tick", () => ticked(g));

    const MAX_LAYERS = 5;
    const LAYER_OFFSET = 5;
    const LAYER_STROKE = 2;

    const bubbleGroups = g
      .selectAll(".bubble-group")
      .data(state.menuData, (d) => d.menuItem + d.servingSize)
      .join(
        (enter) => {
          const groups = enter.append("g").attr("class", "bubble-group");
          // Stroke layers: outer rings for plate count (drawn first, behind main circle)
          for (let i = 0; i < MAX_LAYERS; i++) {
            groups
              .append("circle")
              .attr("class", "bubble-stroke-layer")
              .attr("data-layer", i)
              .attr("cx", 0)
              .attr("cy", 0)
              .attr("r", (d) => state.radiusScale(d.calories) + LAYER_OFFSET + i * LAYER_OFFSET)
              .attr("fill", "none")
              .attr("stroke", "#CA8A04")
              .attr("stroke-width", LAYER_STROKE)
              .attr("stroke-opacity", 0)
              .style("pointer-events", "none");
          }
          const circles = groups
            .append("circle")
            .attr("class", "bubble")
            .attr("r", (d) => state.radiusScale(d.calories))
            .attr("fill", (d) => state.colorScale(d.category) || "#94A3B8")
            .attr("stroke", "none")
            .attr("stroke-width", 0)
            .style("cursor", "pointer")
            .style("opacity", 0)
            .call(
              d3
                .drag()
                .on("start", dragstarted)
                .on("drag", dragged)
                .on("end", dragended)
            )
            .on("mouseenter", showTooltip)
            .on("mousemove", moveTooltip)
            .on("mouseleave", hideTooltip)
            .on("click", toggleSelection);
          circles.append("title").text((d) => `${d.menuItem} (${d.calories} cal)`);
          if (!prefersReducedMotion) {
            circles
              .transition()
              .duration(animDuration)
              .delay((d, i) => i * 20)
              .style("opacity", (d) => (filters.matchesFilter(d) ? 0.85 : 0.1));
          } else {
            circles.style("opacity", (d) => (filters.matchesFilter(d) ? 0.85 : 0.1));
          }
          groups.each(function (d) {
            plate.applyBubbleLayers(d3.select(this), d.menuItem, d.servingSize, d.calories);
          });
          return groups;
        },
        (update) => {
          update
            .select(".bubble")
            .attr("r", (d) => state.radiusScale(d.calories))
            .attr("fill", (d) => state.colorScale(d.category) || "#94A3B8")
            .style("opacity", (d) => (filters.matchesFilter(d) ? 0.85 : 0.1));
          update.selectAll(".bubble-stroke-layer").attr("r", function () {
            const group = d3.select(this.parentNode);
            const d = group.datum();
            const baseR = state.radiusScale(d.calories);
            const i = Number(d3.select(this).attr("data-layer"));
            return baseR + LAYER_OFFSET + i * LAYER_OFFSET;
          });
          update.each(function (d) {
            plate.applyBubbleLayers(d3.select(this), d.menuItem, d.servingSize, d.calories);
          });
          return update;
        },
        (exit) => exit.remove()
      );

    function ticked(container) {
      // Clamp positions so bubbles stay within viewport (accounting for radius)
      state.menuData.forEach((d) => {
        const r = state.radiusScale(d.calories);
        if (d.fx == null) d.x = Math.max(r, Math.min(state.width - r, d.x ?? state.width / 2));
        if (d.fy == null) d.y = Math.max(r, Math.min(state.height - r, d.y ?? state.height / 2));
      });
      container
        .selectAll(".bubble-group")
        .attr("transform", (d) => `translate(${d.x},${d.y})`);
    }
  }

  function updateBubbleFilter() {
    const g = state.svg.select("g");
    g.selectAll(".bubble")
      .transition()
      .duration(animDuration)
      .style("opacity", (d) => (filters.matchesFilter(d) ? 0.85 : 0.1));

    const matchingData = filters.getFilteredData();
    if (matchingData.length > 0) {
      state.simulation.alpha(0.3).restart();
    }
  }

  function dragstarted(event) {
    if (!event.active) state.simulation.alphaTarget(0.3).restart();
    event.subject.fx = event.subject.x;
    event.subject.fy = event.subject.y;
  }

  function dragged(event) {
    const g = state.svg.select("g").node();
    const [x, y] = d3.pointer(event, g);
    const d = event.subject;
    const r = state.radiusScale(d.calories);
    event.subject.fx = Math.max(r, Math.min(state.width - r, x));
    event.subject.fy = Math.max(r, Math.min(state.height - r, y));
  }

  function dragended(event) {
    if (!event.active) state.simulation.alphaTarget(0);
    event.subject.fx = null;
    event.subject.fy = null;
  }

  function showTooltip(event, d) {
    const tooltip = document.getElementById("tooltip");
    tooltip.innerHTML = `
      <div class="tooltip-title">${d.menuItem}</div>
      <div class="tooltip-row">Serving: ${d.servingSize}</div>
      <div class="tooltip-row">Calories: ${d.calories} | Protein: ${d.protein}g | Fat: ${d.fat}g</div>
      <div class="tooltip-row">Sodium: ${d.sodium}mg | Vitamin C: ${d.vitaminC}mg | Calcium: ${d.calcium}mg | Iron: ${d.iron}mg</div>
    `;
    tooltip.classList.add("visible");
    tooltip.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => moveTooltip(event));
    d3.select(this).attr("stroke", "#CA8A04").attr("stroke-width", 2);
  }

  function moveTooltip(event) {
    const tooltip = document.getElementById("tooltip");
    const gap = 10;
    // fixed uses viewport coords; pageX/pageY include scroll and break clamping vs innerHeight
    let x = event.clientX + gap;
    let y = event.clientY + gap;
    const rect = tooltip.getBoundingClientRect();
    const w = rect.width || tooltip.offsetWidth;
    const h = rect.height || tooltip.offsetHeight;
    if (w && h) {
      if (x + w > window.innerWidth - gap) x = window.innerWidth - w - gap;
      if (y + h > window.innerHeight - gap) y = window.innerHeight - h - gap;
      if (x < gap) x = gap;
      if (y < gap) y = gap;
    }
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
  }

  function hideTooltip(event, d) {
    const tooltip = document.getElementById("tooltip");
    tooltip.classList.remove("visible");
    tooltip.setAttribute("aria-hidden", "true");
    d3.select(this).attr("stroke", "none").attr("stroke-width", 0);
  }

  function toggleSelection(event, d) {
    const inStation = state.stationData.some(
      (s) => s.data.menuItem === d.menuItem && s.data.servingSize === d.servingSize
    );
    if (inStation) {
      state.stationData = state.stationData.filter(
        (s) => !(s.data.menuItem === d.menuItem && s.data.servingSize === d.servingSize)
      );
      const stillSelected = plate.isItemSelected(d.menuItem, d.servingSize);
      updateBubbleStroke(d.menuItem, d.servingSize, stillSelected);
      plate.updateProcessingStation();
    } else {
      state.stationData.push({ data: d, multiplier: 1 });
      updateBubbleStroke(d.menuItem, d.servingSize, true);
      plate.updateProcessingStation();
    }
  }

  function updateBubbleStroke(menuItem, servingSize, selected) {
    if (!state.svg) return;
    const sel = state.svg
      .selectAll(".bubble-group")
      .filter((d) => d.menuItem === menuItem && d.servingSize === servingSize);
    sel.each(function (d) {
      plate.applyBubbleLayers(d3.select(this), d.menuItem, d.servingSize, d.calories);
    });
    sel.classed("bubble-selected", selected);
  }

  /**
   * Highlight bubble when hovering over corresponding plate item (bidirectional linkage).
   */
  function highlightBubbleForPlateHover(menuItem, servingSize, highlight) {
    if (!state.svg) return;
    state.svg
      .selectAll(".bubble")
      .filter((d) => d.menuItem === menuItem && d.servingSize === servingSize)
      .classed("bubble-hover-highlight", highlight);
  }

  window.NutritionExplorer = window.NutritionExplorer || {};
  window.NutritionExplorer.bubbleChart = {
    setupScales,
    initBubbleChart,
    updateBubbleFilter,
    updateBubbleStroke,
    highlightBubbleForPlateHover,
  };
})();
