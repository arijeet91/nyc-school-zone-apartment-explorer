const DATA_PATHS = {
  zones: "/data/elementary_zones.geojson",
  schools: "/data/schools.json",
  listings: "/data/listings_by_school.json",
  schoolLocations: "/data/school_locations.json",
};

const DEFAULT_DBN = "03M009";
const palette = ["#1D6996", "#CC503E", "#6B8E23", "#8A60A8", "#C17C1B", "#26836A"];

let schools = [];
let schoolByDbn = new Map();
let listingsBySchool = {};
let schoolLocations = {};
let zoneLayer;
let schoolMarkerLayer;
let zoneLabelLayer;
let schoolMarkerByDbn = new Map();
let selectedDbn = DEFAULT_DBN;
let selectedLayers = new Set();
let listingSorts = [
  { field: "price", direction: "asc" },
  { field: "bedrooms", direction: "asc" },
];

const map = L.map("map", {
  zoomControl: false,
  scrollWheelZoom: false,
  minZoom: 10,
}).setView([40.7306, -73.9352], 11);

L.control.zoom({ position: "bottomright" }).addTo(map);

L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
  subdomains: "abcd",
  maxZoom: 20,
}).addTo(map);

const schoolSelect = document.querySelector("#schoolSelect");
const schoolHeading = document.querySelector("#schoolHeading");
const schoolProfile = document.querySelector("#schoolProfile");
const listingRows = document.querySelector("#listingRows");
const zoneWarning = document.querySelector("#zoneWarning");
const sortButtons = document.querySelectorAll("[data-sort-field]");
const featureList = document.querySelector("#featureList");
const selectionCount = document.querySelector("#selectionCount");

const rankingFeatures = [
  {
    id: "price",
    label: "Monthly rent",
    description: "Prefer apartments at or below your target rent.",
    targetLabel: "Target maximum",
    type: "number",
    min: 500,
    step: 100,
    value: 4000,
    prefix: "$",
  },
  {
    id: "bedrooms",
    label: "Bedrooms",
    description: "Prefer apartments with at least this many bedrooms.",
    targetLabel: "Desired bedrooms",
    type: "number",
    min: 0,
    max: 10,
    step: 1,
    value: 2,
  },
  {
    id: "bathrooms",
    label: "Bathrooms",
    description: "Prefer apartments with at least this many bathrooms.",
    targetLabel: "Desired bathrooms",
    type: "number",
    min: 1,
    max: 10,
    step: 0.5,
    value: 1,
  },
  {
    id: "sqft",
    label: "Living space",
    description: "Prefer apartments at or above your target square footage.",
    note: "Square footage is reported for 23.5% of current listings.",
    targetLabel: "Desired square feet",
    type: "number",
    min: 100,
    step: 50,
    value: 1000,
    suffix: "sq ft",
  },
  {
    id: "school_distance",
    label: "Distance to school",
    description: "Prefer apartments within your target straight-line distance.",
    targetLabel: "Desired maximum",
    type: "number",
    min: 0.1,
    max: 10,
    step: 0.1,
    value: 0.5,
    suffix: "miles",
  },
  {
    id: "neighborhood",
    label: "Neighborhood",
    description: "Prefer apartments in a neighborhood you select.",
    targetLabel: "Preferred neighborhood",
    type: "select",
  },
  {
    id: "grocery_distance",
    label: "Grocery proximity",
    description: "Choose grocery chains and a preferred distance.",
    note: "Needs a grocery-location and listing-distance dataset before it can rank apartments.",
    unavailable: true,
  },
];

const rankerPreferences = Object.fromEntries(
  rankingFeatures.map((feature) => [feature.id, { selected: false, importance: 3, target: feature.value ?? null }]),
);

function neighborhoodOptions() {
  return [...new Set((listingsBySchool[selectedDbn] || []).map((listing) => listing.neighborhood).filter(Boolean))].sort();
}

function targetControl(feature) {
  const preference = rankerPreferences[feature.id];
  if (feature.type === "select") {
    const options = neighborhoodOptions();
    return `
      <select class="feature-target" data-target-for="${feature.id}" ${preference.selected ? "" : "disabled"}>
        <option value="">Choose a neighborhood</option>
        ${options
          .map(
            (option) =>
              `<option value="${escapeHtml(option)}" ${preference.target === option ? "selected" : ""}>${escapeHtml(option)}</option>`,
          )
          .join("")}
      </select>
    `;
  }

  return `
    <div class="input-with-unit">
      ${feature.prefix ? `<span>${feature.prefix}</span>` : ""}
      <input
        class="feature-target"
        data-target-for="${feature.id}"
        type="${feature.type}"
        min="${feature.min}"
        ${feature.max !== undefined ? `max="${feature.max}"` : ""}
        step="${feature.step}"
        value="${preference.target ?? feature.value}"
        ${preference.selected ? "" : "disabled"}
      />
      ${feature.suffix ? `<span>${feature.suffix}</span>` : ""}
    </div>
  `;
}

function renderFeatureControls() {
  featureList.innerHTML = rankingFeatures
    .map(
      (feature) => {
        const preference = rankerPreferences[feature.id];
        return `
        <article class="feature-card${feature.unavailable ? " is-unavailable" : ""}${preference.selected ? " is-selected" : ""}" data-feature-card="${feature.id}">
          <label class="feature-toggle">
            <input type="checkbox" data-feature-toggle="${feature.id}" ${preference.selected ? "checked" : ""} ${feature.unavailable ? "disabled" : ""} />
            <span>
              <strong>${feature.label}</strong>
              <small>${feature.description}</small>
            </span>
            ${feature.unavailable ? '<span class="feature-badge">Data needed</span>' : ""}
          </label>
          ${
            feature.unavailable
              ? ""
              : `<div class="feature-settings" data-settings-for="${feature.id}" ${preference.selected ? "" : "hidden"}>
                  <label>
                    <span>${feature.targetLabel}</span>
                    ${targetControl(feature)}
                  </label>
                  <label class="importance-control">
                    <span>Importance <output data-importance-output="${feature.id}">${preference.importance} / 5</output></span>
                    <input type="range" min="1" max="5" step="1" value="${preference.importance}" data-importance-for="${feature.id}" ${preference.selected ? "" : "disabled"} />
                    <span class="range-labels"><small>Flexible</small><small>Essential</small></span>
                  </label>
                </div>`
          }
          ${feature.note ? `<p class="feature-note">${feature.note}</p>` : ""}
        </article>
      `;
      },
    )
    .join("");
  updateSelectionSummary();
}

function updateSelectionSummary() {
  const count = Object.values(rankerPreferences).filter((preference) => preference.selected).length;
  selectionCount.textContent = `${count} selected`;
}

function wireFeatureControls() {
  featureList.addEventListener("change", (event) => {
    const toggle = event.target.closest("[data-feature-toggle]");
    if (toggle) {
      const featureId = toggle.dataset.featureToggle;
      const selected = toggle.checked;
      rankerPreferences[featureId].selected = selected;
      const card = featureList.querySelector(`[data-feature-card="${featureId}"]`);
      const settings = card.querySelector(`[data-settings-for="${featureId}"]`);
      card.classList.toggle("is-selected", selected);
      settings.hidden = !selected;
      settings.querySelectorAll("input, select").forEach((control) => (control.disabled = !selected));
      updateSelectionSummary();
      return;
    }

    const target = event.target.closest("[data-target-for]");
    if (target) {
      rankerPreferences[target.dataset.targetFor].target = target.value;
    }
  });

  featureList.addEventListener("input", (event) => {
    const target = event.target.closest("[data-target-for]");
    if (target) {
      rankerPreferences[target.dataset.targetFor].target = target.value;
      return;
    }

    const slider = event.target.closest("[data-importance-for]");
    if (!slider) return;
    const featureId = slider.dataset.importanceFor;
    rankerPreferences[featureId].importance = Number(slider.value);
    featureList.querySelector(`[data-importance-output="${featureId}"]`).textContent = `${slider.value} / 5`;
  });
}

function formatPercent(value) {
  if (value === null || value === undefined) return "n/a";
  return `${Math.round(value * 100)}%`;
}

function formatNumber(value) {
  if (value === null || value === undefined) return "n/a";
  return Number(value).toLocaleString();
}

function formatPercentile(value) {
  if (value === null || value === undefined) return "n/a";
  const percentile = Math.round(value * 100);
  const suffix =
    percentile % 100 >= 11 && percentile % 100 <= 13
      ? "th"
      : { 1: "st", 2: "nd", 3: "rd" }[percentile % 10] || "th";
  return `${percentile}${suffix} pct`;
}

function formatMetricValue(school, metric, value) {
  const percentile = school.percentiles?.[metric];
  if (!percentile) return value;
  return `
    <span class="metric-value">${value}</span>
    <span class="metric-context">
      ${formatPercentile(percentile.district)} district / ${formatPercentile(percentile.borough)} borough / ${formatPercentile(percentile.citywide)} citywide
    </span>
  `;
}

function formatMoney(value) {
  if (value === null || value === undefined) return "n/a";
  return `$${Number(value).toLocaleString()}`;
}

function formatFilledStatus(value) {
  if (value === true) return "all seats filled";
  if (value === false) return "not all seats filled";
  return "fill status n/a";
}

function formatAdmissionCount(group, noun) {
  const estimate = group?.[`${noun}_estimate`];
  const max = group?.[`${noun}_max`];
  const precision = group?.[`${noun}_precision`];
  if (estimate !== null && estimate !== undefined) {
    return `${precision === "about" ? "~" : ""}${formatNumber(estimate)}`;
  }
  if (max !== null && max !== undefined) {
    return `<${formatNumber(max + 1)}`;
  }
  return "n/a";
}

function formatAdmissionCell(group) {
  if (!group) return `<span class="admissions-muted">n/a</span>`;
  if (group.status === "listed_no_last_year_counts") {
    return `<span class="admissions-muted">listed, no last-year counts</span>`;
  }
  if (group.status === "no_applicants") {
    return `<span class="admissions-value">0 applications</span>`;
  }

  const applicants = formatAdmissionCount(group, "applicants");
  let offers = "offers n/a";
  if (group.offers_all) {
    offers = "100% offers";
  } else if (group.offers_estimate !== null && group.offers_estimate !== undefined) {
    offers = `${formatAdmissionCount(group, "offers")} offers`;
    if (group.offer_rate_estimate !== null && group.offer_rate_estimate !== undefined) {
      offers += ` (${formatPercent(group.offer_rate_estimate)})`;
    }
  }

  return `
    <span class="admissions-value">${applicants} applications</span>
    <span class="admissions-muted">${offers}</span>
  `;
}

function summarizeAdmissionCount(groups, noun) {
  if (!groups.length) return "n/a";
  let estimateTotal = 0;
  let maxTotal = 0;
  let hasEstimate = false;
  let hasMax = false;
  let approximate = false;

  groups.forEach((group) => {
    const estimate = group?.[`${noun}_estimate`];
    const max = group?.[`${noun}_max`];
    const precision = group?.[`${noun}_precision`];
    if (estimate !== null && estimate !== undefined) {
      estimateTotal += Number(estimate);
      hasEstimate = true;
      approximate ||= precision === "about";
    } else if (max !== null && max !== undefined) {
      maxTotal += Number(max);
      hasMax = true;
    }
  });

  if (hasEstimate && !hasMax) {
    return `${approximate ? "~" : ""}${formatNumber(estimateTotal)}`;
  }
  if (!hasEstimate && hasMax) {
    return `<${formatNumber(maxTotal + groups.length)}`;
  }
  if (hasEstimate && hasMax) {
    return `${approximate ? "~" : ""}${formatNumber(estimateTotal)} plus <${formatNumber(maxTotal + groups.length)}`;
  }
  return "n/a";
}

function formatKindergartenSeats(admissions) {
  const demand = admissions?.general_education;
  if (!demand) return "Admissions data not loaded";
  const seatRate =
    demand.seats !== null && demand.seats !== undefined && demand.applicants
      ? formatPercent(demand.seats / demand.applicants)
      : "n/a";
  return `
    <span class="metric-value">${formatNumber(demand.seats)} seats / ${formatNumber(demand.applicants)} applications</span>
    <span class="metric-context">${seatRate} seats per application pool / ${formatFilledStatus(demand.all_seats_filled)}</span>
  `;
}

function formatKindergartenMatrix(admissions) {
  const matrix = admissions?.matrix;
  if (!matrix) return `<span class="admissions-muted">Admissions data not loaded</span>`;
  const rows = [
    ["In zone", matrix.zone_sibling, matrix.zone_no_sibling],
    ["In district", matrix.district_sibling, matrix.district_no_sibling],
    ["Outside district", matrix.outside_district_sibling, matrix.outside_district_no_sibling],
  ];
  return `
    <table class="admissions-table">
      <thead>
        <tr>
          <th>Residence</th>
          <th>Sibling</th>
          <th>No sibling</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            ([label, sibling, noSibling]) => `
              <tr>
                <td>${label}</td>
                <td>${formatAdmissionCell(sibling)}</td>
                <td>${formatAdmissionCell(noSibling)}</td>
              </tr>
            `,
          )
          .join("")}
      </tbody>
    </table>
  `;
}

function formatPreKPriority(school, admissions) {
  const priorities = Object.values(admissions?.pre_k_priorities || {}).filter(Boolean);
  const preKEnrollment = school.demographics?.grade_pk;
  const hasPreK = Number(preKEnrollment || 0) > 0 || priorities.length > 0;
  if (!hasPreK) {
    return `
      <span class="admissions-value">No pre-K enrollment in current data</span>
      <span class="admissions-muted">No current pre-K priority listed</span>
    `;
  }

  if (!priorities.length) {
    return `
      <span class="admissions-value">Has pre-K${preKEnrollment ? ` (${formatNumber(preKEnrollment)} enrolled)` : ""}</span>
      <span class="admissions-muted">No current pre-K priority listed</span>
    `;
  }

  const applications = summarizeAdmissionCount(priorities, "applicants");
  const offers = summarizeAdmissionCount(priorities, "offers");
  return `
    <div class="admissions-list">
      <div>
        <span>Has pre-K${preKEnrollment ? ` (${formatNumber(preKEnrollment)} enrolled)` : ""}</span>
        <strong>${applications} current pre-K applications / ${offers} offers</strong>
      </div>
    </div>
  `;
}

function kindergartenAdmissionRows(school) {
  const admissions = school.admissions?.kindergarten;
  if (!admissions) {
    return [["Kindergarten Admissions", `<span class="admissions-muted">Admissions data not loaded</span>`, "profile-wide"]];
  }

  const rows = [
    ["Kindergarten Seats", formatKindergartenSeats(admissions)],
    ["Kindergarten Admission Matrix", formatKindergartenMatrix(admissions), "profile-wide"],
  ];
  const preKPriority = formatPreKPriority(school, admissions);
  if (preKPriority) {
    rows.push(["Pre-K priority", preKPriority, "profile-wide"]);
  }
  return rows;
}

function schoolQualitySnapshotUrl(dbn) {
  return `https://tools.nycenet.edu/snapshot/2025/${encodeURIComponent(dbn)}/EMS/`;
}

function schoolPerformanceDashboardUrl(dbn) {
  return `https://tools.nycenet.edu/dashboard/#dbn=${encodeURIComponent(dbn)}&report_type=EMS`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function sortValue(listing, field) {
  const value = listing[field];
  if (value === null || value === undefined || value === "") {
    return null;
  }
  return Number(value);
}

function compareSortValue(a, b, sort) {
  const first = sortValue(a, sort.field);
  const second = sortValue(b, sort.field);
  if (first === null && second === null) return 0;
  if (first === null) return 1;
  if (second === null) return -1;
  if (first === second) return 0;
  const direction = sort.direction === "asc" ? 1 : -1;
  return (first - second) * direction;
}

function sortedListingsForSchool(dbn) {
  return (listingsBySchool[dbn] || []).slice().sort((a, b) => {
    for (const sort of listingSorts) {
      const result = compareSortValue(a, b, sort);
      if (result !== 0) return result;
    }

    return (a.address || "").localeCompare(b.address || "");
  });
}

function updateSortButtons() {
  const primarySort = listingSorts[0];
  const secondarySort = listingSorts[1];
  sortButtons.forEach((button) => {
    const isActive = button.dataset.sortField === primarySort.field;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-sort", isActive ? (primarySort.direction === "asc" ? "ascending" : "descending") : "none");
    const secondaryLabel = `${secondarySort.field === "price" ? "Rent" : "Bed"} ${secondarySort.direction}`;
    button.textContent = `${button.dataset.sortField === "price" ? "Rent" : "Bed"}${
      isActive ? ` ${primarySort.direction} + ${secondaryLabel}` : ""
    }`;
  });
}

function colorForFeature(feature) {
  // Simple deterministic coloring for now. This is not full adjacency graph
  // coloring yet, but it keeps neighboring boundaries easier to scan.
  const raw = feature.properties.primary_dbn || feature.properties.zone_id || "";
  return colorForKey(raw);
}

function colorForKey(raw) {
  const total = [...raw].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return palette[total % palette.length];
}

function colorForDbn(dbn) {
  return colorForKey(dbn || "");
}

function normalStyle(feature) {
  return {
    color: colorForFeature(feature),
    weight: 2,
    opacity: 0.95,
    fillColor: "#FFFFFF",
    fillOpacity: 0.04,
  };
}

function selectedStyle(feature) {
  return {
    color: colorForFeature(feature),
    weight: 6,
    opacity: 1,
    fillColor: "#FFFFFF",
    fillOpacity: 0.1,
  };
}

function hoverStyle(feature) {
  return {
    color: colorForFeature(feature),
    weight: 5,
    opacity: 1,
    fillColor: "#FFFFFF",
    fillOpacity: 0.1,
  };
}

function layerHasDbn(layer, dbn) {
  return layer.feature.properties.dbn_list.includes(dbn);
}

function firstKnownDbn(feature) {
  return feature.properties.dbn_list.find((candidate) => schoolByDbn.has(candidate));
}

function zoneSchoolNames(feature) {
  return feature.properties.matched_schools
    .map((school) => school.school_name || school.dbn)
    .filter(Boolean);
}

function zoneTooltipText(feature) {
  const schoolNames = zoneSchoolNames(feature);
  const remarks = feature.properties.remarks;
  if (schoolNames.length) {
    const dbns = feature.properties.dbn_list.join(", ");
    return `${schoolNames.join(", ")} (${dbns})`;
  }
  if (remarks) {
    return `Note: ${remarks}`;
  }
  return feature.properties.label || "Elementary zone";
}

function zoneLabelText(feature) {
  const label = feature.properties.label;
  if (label) return String(label).replaceAll(".0", "");
  return feature.properties.dbn_list.join(", ") || "";
}

function isSpecialZone(feature) {
  return !feature.properties.dbn_list.length && Boolean(feature.properties.remarks || feature.properties.label);
}

function markerStyle(dbn) {
  const isSelected = dbn === selectedDbn;
  const color = colorForDbn(dbn);
  return {
    radius: isSelected ? 7 : 4,
    color,
    weight: isSelected ? 2.5 : 1.4,
    fillColor: color,
    fillOpacity: isSelected ? 1 : 0.82,
  };
}

function hoverMarkerStyle(dbn) {
  const color = colorForDbn(dbn);
  return {
    radius: 8,
    color: "#111827",
    weight: 2.5,
    fillColor: color,
    fillOpacity: 1,
  };
}

function resetSelectedLayers() {
  selectedLayers.forEach((layer) => layer.setStyle(normalStyle(layer.feature)));
  selectedLayers = new Set();
}

function refreshMarkerStyles() {
  schoolMarkerByDbn.forEach((marker, dbn) => marker.setStyle(markerStyle(dbn)));
}

function focusZoneLayer(layer) {
  if (!selectedLayers.has(layer)) {
    layer.setStyle(hoverStyle(layer.feature));
    layer.bringToFront();
  }
}

function unfocusZoneLayer(layer) {
  if (!selectedLayers.has(layer)) {
    layer.setStyle(normalStyle(layer.feature));
  }
}

function chooseSchool(dbn) {
  // This is the main app interaction: select a school, highlight every zone
  // polygon that includes its DBN, then refresh the profile and listings.
  selectedDbn = dbn;
  schoolSelect.value = dbn;

  resetSelectedLayers();
  const selectedBounds = L.latLngBounds();

  zoneLayer.eachLayer((layer) => {
    if (layerHasDbn(layer, dbn)) {
      selectedLayers.add(layer);
      layer.setStyle(selectedStyle(layer.feature));
      layer.bringToFront();
      selectedBounds.extend(layer.getBounds());
    }
  });

  if (selectedBounds.isValid()) {
    map.fitBounds(selectedBounds, { padding: [32, 32] });
  }

  refreshMarkerStyles();
  renderFeatureControls();
  renderSchool();
  renderListings();
}

function renderSchool() {
  const school = schoolByDbn.get(selectedDbn);
  if (!school) {
    schoolHeading.textContent = selectedDbn;
    schoolProfile.innerHTML = "";
    return;
  }

  schoolHeading.textContent = `${school.school_name}`;
  const profileRows = [
    ["DBN", school.dbn],
    ["District", school.district],
    ["Borough", school.borough],
    ["Enrollment", formatNumber(school.enrollment)],
    ["ELA Level 3/4", formatMetricValue(school, "ela_level_3_4_pct", formatPercent(school.ela_level_3_4_pct))],
    ["Math Level 3/4", formatMetricValue(school, "math_level_3_4_pct", formatPercent(school.math_level_3_4_pct))],
    [">90% Attendance", formatMetricValue(school, "attendance_90_pct", formatPercent(school.attendance_90_pct))],
    ["Impact", formatMetricValue(school, "impact_score", school.impact_score ?? "n/a")],
    ["Performance", formatMetricValue(school, "performance_score", school.performance_score ?? "n/a")],
    ["Instruction", formatMetricValue(school, "instruction_performance_score", school.instruction_performance_score ?? "n/a")],
    ["Safety", formatMetricValue(school, "safety_climate_score", school.safety_climate_score ?? "n/a")],
    ["Families", formatMetricValue(school, "relationships_families_score", school.relationships_families_score ?? "n/a")],
    ...kindergartenAdmissionRows(school),
    [
      "Snapshot",
      `<a href="${schoolQualitySnapshotUrl(school.dbn)}" target="_blank" rel="noreferrer">Open report</a>`,
    ],
    [
      "Dashboard",
      `<a href="${schoolPerformanceDashboardUrl(school.dbn)}" target="_blank" rel="noreferrer">Open report</a>`,
    ],
  ];

  schoolProfile.innerHTML = profileRows
    .map(([label, value, className]) => `<div class="${className || ""}"><dt>${label}</dt><dd>${value}</dd></div>`)
    .join("");

  const selectedFeature = [...selectedLayers][0]?.feature;
  const remarks = selectedFeature?.properties?.remarks;
  const dbnList = selectedFeature?.properties?.dbn_list || [];
  // Shared and grade-split zones are legally/product-important, so the app
  // surfaces them instead of silently treating every boundary as simple.
  if (remarks || dbnList.length > 1) {
    zoneWarning.hidden = false;
    zoneWarning.textContent = remarks || `Shared zone: ${dbnList.join(", ")}`;
  } else {
    zoneWarning.hidden = true;
    zoneWarning.textContent = "";
  }
}

function renderListings() {
  const listings = sortedListingsForSchool(selectedDbn);
  // Keep the first screen responsive by rendering the first 100 rows. The
  // underlying JSON still contains every listing matched to this school.
  const visible = listings.slice(0, 100);
  listingRows.innerHTML =
    visible
      .map((listing) => {
        const url = listing.source_url || "#";
        const unit = listing.unit ? `, ${listing.unit}` : "";
        return `
          <tr>
            <td>
              <a href="${url}" target="_blank" rel="noreferrer">${listing.address}${unit}</a>
              <span>${listing.neighborhood || ""}</span>
            </td>
            <td>${listing.bedrooms ?? "n/a"}</td>
            <td>${formatMoney(listing.price)}</td>
          </tr>
        `;
      })
      .join("") || `<tr><td colspan="3" class="empty">No March 2026 FirstMover listings matched this zone.</td></tr>`;
  document.querySelector("#listingsHeading").textContent = `${listings.length} apartments in zone`;
}

function populateSchoolSelect() {
  const boroughOrder = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"];
  const schoolsByBorough = new Map(boroughOrder.map((borough) => [borough, []]));
  schools.forEach((school) => {
    const borough = boroughOrder.includes(school.borough) ? school.borough : "Other";
    if (!schoolsByBorough.has(borough)) schoolsByBorough.set(borough, []);
    schoolsByBorough.get(borough).push(school);
  });

  schoolsByBorough.forEach((boroughSchools, borough) => {
    if (!boroughSchools.length) return;
    const group = document.createElement("optgroup");
    group.label = borough;
    boroughSchools
      .sort((a, b) => {
        if (a.district !== b.district) return String(a.district).localeCompare(String(b.district));
        return a.school_name.localeCompare(b.school_name);
      })
      .forEach((school) => {
        const option = document.createElement("option");
        option.value = school.dbn;
        option.textContent = `D${school.district} - ${school.school_name} (${school.dbn})`;
        group.append(option);
      });
    schoolSelect.append(group);
  });

  schoolSelect.addEventListener("change", (event) => chooseSchool(event.target.value));
}

function wireListingSort() {
  sortButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const field = button.dataset.sortField;
      const existingSort = listingSorts.find((sort) => sort.field === field) || { field, direction: "asc" };
      if (listingSorts[0].field === field) {
        listingSorts = [
          { field, direction: existingSort.direction === "asc" ? "desc" : "asc" },
          ...listingSorts.slice(1),
        ];
      } else {
        listingSorts = [
          existingSort,
          ...listingSorts.filter((sort) => sort.field !== field),
        ];
      }
      updateSortButtons();
      renderListings();
    });
  });
  updateSortButtons();
}

async function fetchJson(path, fallback = null) {
  const response = await fetch(path);
  if (!response.ok) {
    if (fallback !== null) return fallback;
    throw new Error(`Failed to load ${path}: ${response.status}`);
  }
  return response.json();
}

async function init() {
  // The app is static: all product data is generated by the Python pipeline
  // and fetched from public/data. No backend or paid map API is required.
  const [zones, schoolData, listingData, locationData] = await Promise.all([
    fetchJson(DATA_PATHS.zones),
    fetchJson(DATA_PATHS.schools),
    fetchJson(DATA_PATHS.listings, {}),
    fetchJson(DATA_PATHS.schoolLocations),
  ]);

  schools = schoolData;
  schoolByDbn = new Map(schools.map((school) => [school.dbn, school]));
  listingsBySchool = listingData;
  schoolLocations = locationData;

  populateSchoolSelect();
  renderFeatureControls();
  wireFeatureControls();
  wireListingSort();

  zoneLayer = L.geoJSON(zones, {
    style: normalStyle,
    onEachFeature(feature, layer) {
      layer.bindTooltip(zoneTooltipText(feature), { sticky: true, direction: "top", opacity: 0.96 });
      layer.on("mouseover", () => {
        focusZoneLayer(layer);
      });
      layer.on("mouseout", () => {
        unfocusZoneLayer(layer);
      });
      layer.on("click", () => {
        const dbn = firstKnownDbn(feature);
        if (dbn) chooseSchool(dbn);
      });
    },
  }).addTo(map);

  zoneLabelLayer = L.layerGroup().addTo(map);
  zoneLayer.eachLayer((layer) => {
    const label = zoneLabelText(layer.feature);
    if (!label) return;
    const special = isSpecialZone(layer.feature);
    const marker = L.marker(layer.getBounds().getCenter(), {
      icon: L.divIcon({
        className: `zone-label-icon ${special ? "zone-label-special" : ""}`,
        html: `<span>${escapeHtml(label)}</span>`,
      }),
      keyboard: false,
      zIndexOffset: special ? 700 : 500,
    });
    marker.bindTooltip(zoneTooltipText(layer.feature), {
      direction: "top",
      offset: [0, -8],
      opacity: 0.96,
    });
    marker.on("mouseover", () => {
      focusZoneLayer(layer);
      marker.openTooltip();
    });
    marker.on("mouseout", () => {
      unfocusZoneLayer(layer);
    });
    marker.on("click", () => {
      const dbn = firstKnownDbn(layer.feature);
      if (dbn) chooseSchool(dbn);
    });
    zoneLabelLayer.addLayer(marker);
  });

  schoolMarkerLayer = L.layerGroup().addTo(map);
  Object.values(schoolLocations).forEach((location) => {
    if (!schoolByDbn.has(location.dbn)) return;
    const marker = L.circleMarker([location.latitude, location.longitude], markerStyle(location.dbn));
    marker.bindTooltip(`${location.school_name} (${location.dbn})`, {
      direction: "top",
      offset: [0, -8],
      opacity: 0.96,
    });
    marker.on("mouseover", () => {
      marker.setStyle(hoverMarkerStyle(location.dbn));
      marker.openTooltip();
    });
    marker.on("mouseout", () => {
      marker.setStyle(markerStyle(location.dbn));
    });
    marker.on("click", () => chooseSchool(location.dbn));
    schoolMarkerByDbn.set(location.dbn, marker);
    schoolMarkerLayer.addLayer(marker);
  });

  chooseSchool(schoolByDbn.has(DEFAULT_DBN) ? DEFAULT_DBN : schools[0].dbn);
}

init().catch((error) => {
  console.error(error);
  schoolHeading.textContent = "Data failed to load";
});
