const PS9_DBN = "03M009";
const IMPORTANCE_LABELS = { 1: "1 · Low", 2: "2", 3: "3 · Medium", 4: "4", 5: "5 · High", 6: "Must have" };
const PRICE_FIRMNESS_LABELS = { 1: "1 · Flexible (10%)", 2: "2 · 7.5%", 3: "3 · Balanced (5%)", 4: "4 · 2.5%", 5: "5 · Very firm (0%)", 6: "Must stay under" };
const PRICE_TOLERANCE_PERCENT = { 1: 0.10, 2: 0.075, 3: 0.05, 4: 0.025, 5: 0 };

const featureDefinitions = [
  { id: "price", label: "Monthly rent", description: "Firmness controls only the penalty above budget · built-in weight 2×", targetLabel: "Target rent", defaultTarget: 5000, min: 500, step: 100, unit: "$", direction: "max", scoring: "price_logistic", tolerance: target => target * 0.05, domainBelowPercent: 0.20, domainAbovePercent: 0.10, baseWeight: 2, fixedCoreWeight: true, maxUtility: 7, curve: true },
  { id: "bedrooms", label: "Bedrooms", description: "Signed steps: one short = −2; each additional bedroom short subtracts 7 more · built-in weight 1.5×", targetLabel: "Desired bedrooms", defaultTarget: 2, min: 0, max: 10, step: 1, direction: "min", scoring: "bedroom_steps", baseWeight: 1.5, maxUtility: 7, signedPenalty: true, curve: true },
  { id: "bathrooms", label: "Bathrooms", description: "Signed steps: half short = −2; each additional half-bath short subtracts 3.5 more · built-in weight 1.5×", targetLabel: "Desired bathrooms", defaultTarget: 1.5, min: 1, max: 10, step: 0.5, direction: "min", scoring: "bathroom_steps", baseWeight: 1.5, maxUtility: 7, signedPenalty: true, curve: true },
  { id: "sqft", label: "Living space", description: "20% relative sensitivity · chart spans −20% to +40% · built-in weight 1×", targetLabel: "Target square feet", defaultTarget: 1000, min: 100, step: 50, suffix: "sq ft", direction: "min", scoring: "space_logistic", tolerance: target => target * 0.20, domainBelowPercent: 0.20, domainAbovePercent: 0.40, baseWeight: 1, maxUtility: 7, curve: true },
  { id: "school_distance", label: "Distance to PS 9", description: "Straight-line maximum", targetLabel: "Maximum distance", defaultTarget: 0.5, min: 0.1, max: 5, step: 0.1, suffix: "miles", direction: "max", scale: () => 0.45, curve: true },
  { id: "neighborhood", label: "Neighborhood", description: "Categorical match", targetLabel: "Preferred neighborhood", defaultTarget: "Upper West Side", direction: "match", curve: false },
  { id: "in_unit_laundry", label: "In-unit washer/dryer", description: "Binary prototype value", targetLabel: "Desired", defaultTarget: true, scoring: "binary", synthetic: true, curve: false },
  { id: "elevator", label: "Elevator", description: "Binary prototype value", targetLabel: "Desired", defaultTarget: true, scoring: "binary", synthetic: true, curve: false },
  { id: "doorman", label: "Doorman", description: "Binary prototype value", targetLabel: "Desired", defaultTarget: true, scoring: "binary", synthetic: true, curve: false },
  { id: "dishwasher", label: "Dishwasher", description: "Binary prototype value", targetLabel: "Desired", defaultTarget: true, scoring: "binary", synthetic: true, curve: false },
  { id: "balcony", label: "Balcony / outdoor space", description: "Binary prototype value", targetLabel: "Desired", defaultTarget: true, scoring: "binary", synthetic: true, curve: false },
  { id: "pets_allowed", label: "Pets allowed", description: "Binary prototype value", targetLabel: "Desired", defaultTarget: true, scoring: "binary", synthetic: true, curve: false },
  { id: "air_conditioning", label: "Air conditioning", description: "Binary prototype value", targetLabel: "Desired", defaultTarget: true, scoring: "binary", synthetic: true, curve: false },
  { id: "gym", label: "Gym", description: "Binary prototype value", targetLabel: "Desired", defaultTarget: true, scoring: "binary", synthetic: true, curve: false },
  { id: "roof_deck", label: "Roof deck", description: "Binary prototype value", targetLabel: "Desired", defaultTarget: true, scoring: "binary", synthetic: true, curve: false },
  { id: "parking", label: "Parking", description: "Binary prototype value", targetLabel: "Desired", defaultTarget: true, scoring: "binary", synthetic: true, curve: false },
];

const state = {
  listings: [],
  schoolLocation: null,
  selectedListingId: null,
  curveFeature: "price",
  preferences: Object.fromEntries(featureDefinitions.map(feature => [feature.id, { active: feature.id === "price", target: feature.defaultTarget, importance: 3 }])),
};

const apartmentSelect = document.querySelector("#apartmentSelect");
const apartmentFacts = document.querySelector("#apartmentFacts");
const modelControls = document.querySelector("#modelControls");
const activeCount = document.querySelector("#activeCount");
const totalScore = document.querySelector("#totalScore");
const topMatchScore = document.querySelector("#topMatchScore");
const coverageScore = document.querySelector("#coverageScore");
const eligibilityStatus = document.querySelector("#eligibilityStatus");
const curveFeatureSelect = document.querySelector("#curveFeatureSelect");
const curveChart = document.querySelector("#curveChart");
const contributionChart = document.querySelector("#contributionChart");
const scoreFormula = document.querySelector("#scoreFormula");

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

function formatMoney(value) { return value === null || value === undefined ? "Unknown" : `$${Number(value).toLocaleString()}`; }
function formatNumber(value, digits = 1) { return value === null || value === undefined ? "Unknown" : Number(value).toLocaleString(undefined, { maximumFractionDigits: digits }); }
function selectedListing() { return state.listings.find(listing => listing.canonical_listing_id === state.selectedListingId) || state.listings[0]; }
function definition(id) { return featureDefinitions.find(feature => feature.id === id); }
function featureTolerance(feature, target) { return typeof feature.tolerance === "function" ? feature.tolerance(Number(target)) : feature.tolerance; }
function effectiveWeight(feature, preference) { return (feature.fixedCoreWeight ? 5 : preference.importance) * (feature.baseWeight || 1); }
function importanceLabel(feature, importance) { return feature.id === "price" ? PRICE_FIRMNESS_LABELS[importance] : IMPORTANCE_LABELS[importance]; }

function haversineMiles(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return null;
  const toRad = value => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function actualValue(listing, featureId) {
  const feature = definition(featureId);
  if (feature?.synthetic) return listing.syntheticAmenities?.[featureId] ?? null;
  if (featureId === "school_distance") {
    return haversineMiles(Number(listing.latitude), Number(listing.longitude), Number(state.schoolLocation?.latitude), Number(state.schoolLocation?.longitude));
  }
  if (featureId === "neighborhood") return listing.neighborhood || null;
  const value = Number(listing[featureId]);
  if (!Number.isFinite(value)) return null;
  if (featureId === "sqft" && value <= 0) return null;
  return value;
}

function featureUtility(actual, target, feature, importance = 3) {
  if (actual === null || actual === undefined || target === null || target === undefined || target === "") return null;
  if (feature.scoring === "binary") return Boolean(actual) === Boolean(target) ? 5 : 0;
  if (feature.direction === "match") return String(actual) === String(target) ? 5 : 0;
  if (feature.scoring === "price_logistic") {
    const maximum = feature.maxUtility;
    const targetAnchor = maximum / 5 - 1;
    const numericTarget = Number(target);
    if (actual <= numericTarget) return maximum / (1 + targetAnchor * Math.exp((actual - numericTarget) / (numericTarget * 0.05)));
    if (importance === 6) return 0;
    const tolerancePercent = PRICE_TOLERANCE_PERCENT[importance];
    const tolerance = tolerancePercent === 0 ? Math.max(0.5, numericTarget * 0.00005) : numericTarget * tolerancePercent;
    return maximum / (1 + targetAnchor * Math.exp((actual - numericTarget) / tolerance));
  }
  if (feature.scoring === "space_logistic") {
    const maximum = feature.maxUtility;
    const targetAnchor = maximum / 5 - 1;
    const tolerance = featureTolerance(feature, target);
    return maximum / (1 + targetAnchor * Math.exp((Number(target) - actual) / tolerance));
  }
  const miss = feature.direction === "max" ? Math.max(0, actual - Number(target)) : Math.max(0, Number(target) - actual);
  if (feature.scoring === "bedroom_steps") {
    if (actual >= Number(target) + 1) return 7;
    if (miss <= 0) return 5;
    return 5 - 7 * Math.ceil(miss);
  }
  if (feature.scoring === "bathroom_steps") {
    const surplus = actual - Number(target);
    if (surplus >= 1) return 7;
    if (surplus >= 0.5) return 6;
    if (miss <= 0) return 5;
    return 1.5 - 3.5 * Math.ceil(miss / 0.5);
  }
  const scale = feature.scale(Number(target));
  return 5 * Math.exp(-((miss / scale) ** 2));
}

function scoreListing(listing) {
  const results = [];
  let weightedPoints = 0;
  let knownWeight = 0;
  let selectedWeight = 0;
  let eligible = true;
  let requirementCount = 0;

  featureDefinitions.forEach(feature => {
    const preference = state.preferences[feature.id];
    if (!preference.active) return;
    const actual = actualValue(listing, feature.id);
    const utility = featureUtility(actual, preference.target, feature, preference.importance);
    const required = preference.importance === 6;
    const weight = effectiveWeight(feature, preference);
    selectedWeight += weight;
    if (required) requirementCount += 1;
    const requirementPassed = utility !== null && utility >= 4.999;
    if (required && !requirementPassed) eligible = false;
    if (utility !== null) {
      weightedPoints += utility * weight;
      knownWeight += weight;
    }
    results.push({ feature, preference, actual, utility, required, requirementPassed, weight });
  });

  const rawScore = knownWeight ? (weightedPoints / (5 * knownWeight)) * 100 : null;
  const flooredScore = rawScore === null ? null : Math.max(0, rawScore);
  const score = !eligible && requirementCount ? 0 : flooredScore;
  const coverage = selectedWeight ? (results.reduce((sum, result) => sum + (result.utility === null ? 0 : result.weight), 0) / selectedWeight) * 100 : null;
  return { results, score, rawScore, coverage, eligible, requirementCount, weightedPoints, knownWeight };
}

function formatActual(result) {
  const { feature, actual } = result;
  if (actual === null || actual === undefined) return "Unknown";
  if (feature.scoring === "binary") return `${actual ? "Present" : "Absent"} (synthetic)`;
  if (feature.id === "price") return formatMoney(actual);
  if (feature.id === "sqft") return `${formatNumber(actual, 0)} sq ft`;
  if (feature.id === "school_distance") return `${formatNumber(actual, 2)} mi`;
  return formatNumber(actual, 1);
}

function targetInput(feature) {
  const preference = state.preferences[feature.id];
  if (feature.scoring === "binary") return '<span class="binary-target">Present</span>';
  if (feature.direction === "match") {
    const neighborhoods = [...new Set(state.listings.map(listing => listing.neighborhood).filter(Boolean))].sort();
    return `<select data-target="${feature.id}">${neighborhoods.map(value => `<option value="${escapeHtml(value)}" ${value === preference.target ? "selected" : ""}>${escapeHtml(value)}</option>`).join("")}</select>`;
  }
  return `<input type="number" data-target="${feature.id}" value="${preference.target}" min="${feature.min}" ${feature.max !== undefined ? `max="${feature.max}"` : ""} step="${feature.step}" />`;
}

function renderControls(scored) {
  modelControls.innerHTML = featureDefinitions.map(feature => {
    const preference = state.preferences[feature.id];
    const result = scored.results.find(item => item.feature.id === feature.id);
    const required = preference.importance === 6;
    const resultText = !preference.active ? "Excluded from model" : result?.utility === null ? "Unknown evidence" : required ? (result.requirementPassed ? "Requirement passes" : "Requirement fails") : `${result.utility.toFixed(2)} / 5 utility`;
    return `
      <article class="model-feature${preference.active ? " is-active" : ""}${required && preference.active ? " is-required" : ""}" data-feature="${feature.id}">
        <label class="feature-toggle">
          <input type="checkbox" data-active="${feature.id}" ${preference.active ? "checked" : ""} />
          <span><strong>${feature.label}${feature.synthetic ? ' <em class="synthetic-badge">Synthetic</em>' : ""}</strong><small>${feature.description}</small></span>
        </label>
        <div class="feature-settings" ${preference.active ? "" : "hidden"}>
          <div class="control-row">
            <label><span>${feature.targetLabel}</span>${targetInput(feature)}</label>
          </div>
          <div class="importance-wrap">
            <div class="feature-result"><span>${feature.id === "price" ? "Budget firmness" : "Importance"}</span><strong class="importance-value">${importanceLabel(feature, preference.importance)}</strong></div>
            <input type="range" data-importance="${feature.id}" min="1" max="6" step="1" value="${preference.importance}" />
            <div class="importance-labels"><span>${feature.id === "price" ? "Flexible · 10%" : "Nice to have"}</span><span>${feature.id === "price" ? "Very firm · 0%" : "High"}</span><span>${feature.id === "price" ? "Must stay under" : "Must have"}</span></div>
          </div>
          <div class="feature-result"><span>Apartment value</span><strong data-actual-result>${result ? formatActual(result) : "—"}</strong></div>
          <div class="feature-result"><span>Model result</span><strong data-model-result>${resultText}</strong></div>
        </div>
      </article>`;
  }).join("");
  const count = Object.values(state.preferences).filter(preference => preference.active).length;
  activeCount.textContent = `${count} active`;
}

function renderApartment(listing) {
  apartmentSelect.innerHTML = state.listings.map(item => `<option value="${item.canonical_listing_id}" ${item.canonical_listing_id === listing.canonical_listing_id ? "selected" : ""}>${escapeHtml(item.address)}${item.unit ? `, ${escapeHtml(item.unit)}` : ""} · ${formatMoney(item.price)}</option>`).join("");
  const coreFacts = [
    ["Rent", formatMoney(listing.price)],
    ["Beds", formatNumber(listing.bedrooms, 1)],
    ["Baths", formatNumber(listing.bathrooms, 1)],
    ["Square feet", Number(listing.sqft) > 0 ? formatNumber(listing.sqft, 0) : "Unknown"],
    ["Neighborhood", listing.neighborhood || "Unknown"],
  ];
  const amenityFacts = featureDefinitions
    .filter(feature => feature.synthetic)
    .map(feature => [feature.label, listing.syntheticAmenities?.[feature.id] ? "Yes" : "No"]);
  apartmentFacts.innerHTML = [
    ...coreFacts.map(([label, value]) => `<div class="apartment-fact"><dt>${label}</dt><dd>${value}</dd></div>`),
    '<div class="fact-divider" aria-hidden="true"></div>',
    ...amenityFacts.map(([label, value]) => `<div class="apartment-fact synthetic-fact"><dt>${label} <span>Synthetic</span></dt><dd class="${value === "Yes" ? "is-present" : "is-absent"}">${value}</dd></div>`),
  ].join("");
}

function curveDomain(feature, target) {
  const numericTarget = Number(target);
  if (feature.domainBelowPercent !== undefined && feature.domainAbovePercent !== undefined) {
    return [Math.max(0, numericTarget * (1 - feature.domainBelowPercent)), numericTarget * (1 + feature.domainAbovePercent)];
  }
  if (feature.scoring === "bedroom_steps" || feature.scoring === "bathroom_steps") return [0, 4];
  if (feature.direction === "max") return [Math.max(0, numericTarget - feature.scale(numericTarget) * 0.8), numericTarget + feature.scale(numericTarget) * 2.2];
  return [Math.max(0, numericTarget - feature.scale(numericTarget) * 2.2), numericTarget + feature.scale(numericTarget) * 0.8];
}

function renderCurve(scored) {
  const activeCurves = featureDefinitions.filter(feature => state.preferences[feature.id].active && feature.curve);
  if (!activeCurves.some(feature => feature.id === state.curveFeature)) state.curveFeature = activeCurves[0]?.id || "";
  curveFeatureSelect.innerHTML = activeCurves.map(feature => `<option value="${feature.id}" ${feature.id === state.curveFeature ? "selected" : ""}>${feature.label}</option>`).join("");
  if (!state.curveFeature) {
    curveChart.innerHTML = '<div class="empty-state">Activate a continuous feature to inspect its curve.</div>';
    return;
  }

  const feature = definition(state.curveFeature);
  const preference = state.preferences[feature.id];
  const result = scored.results.find(item => item.feature.id === feature.id);
  const [domainMin, domainMax] = curveDomain(feature, preference.target);
  const width = 760, height = 260, left = 54, right = 22, top = 22, bottom = 42;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const x = value => left + ((value - domainMin) / (domainMax - domainMin)) * plotWidth;
  const points = Array.from({ length: 101 }, (_, index) => {
    const value = domainMin + ((domainMax - domainMin) * index) / 100;
    return [value, featureUtility(value, preference.target, feature, preference.importance)];
  });
  const utilityMin = Math.min(0, Math.floor(Math.min(...points.map(([, utility]) => utility))));
  const utilityMax = Math.max(5, feature.maxUtility || 5, Math.ceil(Math.max(...points.map(([, utility]) => utility))));
  const y = value => top + ((utilityMax - value) / (utilityMax - utilityMin)) * plotHeight;
  const usesSteps = feature.scoring === "bedroom_steps" || feature.scoring === "bathroom_steps";
  const path = usesSteps
    ? points.reduce((commands, [value, utility], index) => {
        if (!index) return `M${x(value).toFixed(1)},${y(utility).toFixed(1)}`;
        return `${commands} H${x(value).toFixed(1)} V${y(utility).toFixed(1)}`;
      }, "")
    : points.map(([value, utility], index) => `${index ? "L" : "M"}${x(value).toFixed(1)},${y(utility).toFixed(1)}`).join(" ");
  const actualInDomain = result?.actual !== null && result?.actual !== undefined;
  const actualX = actualInDomain ? x(Math.min(domainMax, Math.max(domainMin, result.actual))) : null;
  const actualY = actualInDomain ? y(result.utility) : null;
  const labelsAreClose = actualInDomain && Math.abs(actualX - x(Number(preference.target))) < 90;
  const tickStep = utilityMin < -7 ? 2 : 1;
  const tickValues = [];
  for (let value = Math.ceil(utilityMin / tickStep) * tickStep; value <= utilityMax; value += tickStep) tickValues.push(value);
  if (!tickValues.includes(0)) tickValues.push(0);
  tickValues.sort((a, b) => a - b);
  const xTicks = usesSteps
    ? [0, 1, 2, 3, 4]
    : feature.domainBelowPercent !== undefined
      ? [domainMin, Number(preference.target), domainMax]
      : [domainMin, (domainMin + domainMax) / 2, domainMax];
  const formatTick = value => {
    if (feature.domainBelowPercent !== undefined) {
      const delta = Math.round(((value / Number(preference.target)) - 1) * 100);
      const percentage = Math.abs(delta) < 1 ? "Target" : `${delta > 0 ? "+" : ""}${delta}%`;
      const formattedValue = feature.id === "price" ? `$${Math.round(value).toLocaleString()}` : `${Math.round(value).toLocaleString()} ft²`;
      return `${formattedValue} (${percentage})`;
    }
    return feature.id === "school_distance" ? `${value.toFixed(1)} mi` : value.toFixed(1);
  };
  const curveDescription = usesSteps
    ? "Utility follows explicit shortfall steps rather than a continuous decay curve."
    : "Utility stays at five on the preferred side of the target and decays smoothly when the apartment misses the target.";

  curveChart.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${feature.label} utility curve showing target and selected apartment">
      <title>${feature.label} decay curve</title>
      <desc>${curveDescription}</desc>
      ${tickValues.map(value => `<line class="chart-grid" x1="${left}" y1="${y(value)}" x2="${width - right}" y2="${y(value)}"/><text class="chart-label" x="${left - 10}" y="${y(value) + 4}" text-anchor="end">${value}</text>`).join("")}
      <line class="chart-axis" x1="${left}" y1="${height - bottom}" x2="${width - right}" y2="${height - bottom}"/>
      <line class="target-line" x1="${x(Number(preference.target))}" y1="${top}" x2="${x(Number(preference.target))}" y2="${height - bottom}"/>
      <text class="chart-value" x="${x(Number(preference.target)) - (labelsAreClose ? 8 : 0)}" y="${top + 12}" text-anchor="${labelsAreClose ? "end" : "middle"}">Target</text>
      <path class="curve-line" d="${path}"/>
      ${actualInDomain ? `<line class="actual-line" x1="${actualX}" y1="${actualY}" x2="${actualX}" y2="${height - bottom}"/><circle class="actual-dot" cx="${actualX}" cy="${actualY}" r="6"/><text class="chart-value" x="${actualX + (labelsAreClose ? 8 : 0)}" y="${labelsAreClose ? top + 30 : Math.max(top + 14, actualY - 12)}" text-anchor="${labelsAreClose ? "start" : "middle"}">Apartment ${result.utility.toFixed(2)}</text>` : ""}
      ${xTicks.map(value => `<text class="chart-label" x="${x(value)}" y="${height - 14}" text-anchor="middle">${formatTick(value)}</text>`).join("")}
      <text class="chart-label" x="14" y="${top + plotHeight / 2}" transform="rotate(-90 14 ${top + plotHeight / 2})" text-anchor="middle">Feature utility (${utilityMin}–${utilityMax})</text>
    </svg>`;
}

function renderContribution(scored) {
  if (!scored.results.length) {
    contributionChart.innerHTML = '<div class="empty-state">Activate a feature to see the aggregate calculation.</div>';
    scoreFormula.textContent = "";
    return;
  }
  contributionChart.innerHTML = scored.results.map(result => {
    const weight = result.weight;
    const contribution = result.utility === null ? null : result.utility * weight;
    const displayMaximum = Math.max(5, result.feature.maxUtility || 5);
    const signedMinimum = result.feature.signedPenalty ? Math.min(-14, result.utility ?? 0) : 0;
    const zeroPosition = ((0 - signedMinimum) / (displayMaximum - signedMinimum)) * 100;
    const utilityPosition = result.utility === null ? zeroPosition : ((result.utility - signedMinimum) / (displayMaximum - signedMinimum)) * 100;
    const barLeft = result.feature.signedPenalty ? Math.min(zeroPosition, utilityPosition) : 0;
    const width = result.utility === null ? 0 : result.feature.signedPenalty ? Math.abs(utilityPosition - zeroPosition) : (result.utility / displayMaximum) * 100;
    const baselineWidth = result.feature.signedPenalty ? ((5 - signedMinimum) / (displayMaximum - signedMinimum)) * 100 : (5 / displayMaximum) * 100;
    const possible = 5 * weight;
    const value = result.utility === null
        ? "Unknown · not scored"
        : result.required
          ? `${result.requirementPassed ? "Passes" : "Fails"} requirement · ${result.utility.toFixed(2)}/5 · earned ${contribution.toFixed(2)} of ${possible.toFixed(0)}`
          : `${result.utility.toFixed(2)}/5 · earned ${contribution.toFixed(2)} of ${possible.toFixed(0)}`;
    return `
      <div class="contribution-row">
        <div class="contribution-name"><strong>${result.feature.label}</strong><span>${result.required ? `Requirement · weight ${weight}` : `Weight ${weight}`}</span></div>
        <div class="bar-track" aria-label="${result.feature.label} utility ${result.utility === null ? "unknown" : result.utility.toFixed(2)} relative to ordinary satisfaction of 5"><div class="bar-fill${result.utility === null ? " is-unknown" : ""}${result.required ? " is-required" : ""}${result.utility > 5 ? " is-bonus" : ""}${result.utility < 0 ? " is-negative" : ""}" style="left:${barLeft}%;width:${width}%"></div>${result.feature.signedPenalty ? `<span class="bar-zero" style="left:${zeroPosition}%" aria-hidden="true"></span>` : ""}${displayMaximum > 5 ? `<span class="bar-baseline" style="left:${baselineWidth}%" aria-hidden="true"></span>` : ""}</div>
        <div class="contribution-value">${value}</div>
      </div>`;
  }).join("");
  scoreFormula.textContent = !scored.eligible && scored.requirementCount
    ? `Must-have veto · calculated score ${scored.rawScore === null ? "—" : Math.round(scored.rawScore)} becomes 0`
    : scored.rawScore !== null && scored.rawScore < 0
      ? `Score floor · calculated score ${Math.round(scored.rawScore)} becomes 0`
    : scored.knownWeight
      ? `${scored.weightedPoints.toFixed(2)} weighted points ÷ ${scored.knownWeight} weight ÷ 5`
      : "Unknown evidence does not enter the weighted average";
}

function renderScore(scored) {
  const displayScore = scored.score === null ? "—" : `${Math.round(scored.score)}`;
  totalScore.textContent = displayScore;
  topMatchScore.textContent = displayScore;
  coverageScore.textContent = scored.coverage === null ? "—" : `${Math.round(scored.coverage)}%`;
  eligibilityStatus.textContent = scored.requirementCount ? (scored.eligible ? "Passes" : "Fails") : "No requirements";
  eligibilityStatus.classList.toggle("is-passing", scored.requirementCount > 0 && scored.eligible);
  eligibilityStatus.classList.toggle("is-failing", !scored.eligible);
}

function renderControlResults(scored) {
  scored.results.forEach(result => {
    const card = modelControls.querySelector(`[data-feature="${result.feature.id}"]`);
    if (!card) return;
    const required = result.preference.importance === 6;
    card.classList.toggle("is-required", required);
    const importanceValue = card.querySelector(".importance-value");
    const actualResult = card.querySelector("[data-actual-result]");
    const modelResult = card.querySelector("[data-model-result]");
    if (importanceValue) importanceValue.textContent = importanceLabel(result.feature, result.preference.importance);
    if (actualResult) actualResult.textContent = formatActual(result);
    if (modelResult) {
      modelResult.textContent = result.utility === null
        ? "Unknown evidence"
        : required
          ? result.requirementPassed ? "Requirement passes" : "Requirement fails"
          : `${result.utility.toFixed(2)} / 5 utility`;
    }
  });
}

function renderAnalysisOnly() {
  const scored = scoreListing(selectedListing());
  renderControlResults(scored);
  renderScore(scored);
  renderCurve(scored);
  renderContribution(scored);
}

function renderAll() {
  const listing = selectedListing();
  const scored = scoreListing(listing);
  renderApartment(listing);
  renderControls(scored);
  renderScore(scored);
  renderCurve(scored);
  renderContribution(scored);
}

modelControls.addEventListener("change", event => {
  const active = event.target.closest("[data-active]");
  if (active) {
    state.preferences[active.dataset.active].active = active.checked;
    queueMicrotask(renderAll);
    return;
  }
  const target = event.target.closest("[data-target]");
  if (target) state.preferences[target.dataset.target].target = target.type === "number" ? Number(target.value) : target.value;
  renderAll();
});

modelControls.addEventListener("input", event => {
  const importance = event.target.closest("[data-importance]");
  if (importance) state.preferences[importance.dataset.importance].importance = Number(importance.value);
  const target = event.target.closest("[data-target]");
  if (target && target.type === "number") state.preferences[target.dataset.target].target = Number(target.value);
  renderAnalysisOnly();
});

apartmentSelect.addEventListener("change", event => { state.selectedListingId = event.target.value; renderAll(); });
curveFeatureSelect.addEventListener("change", event => { state.curveFeature = event.target.value; renderAll(); });

async function init() {
  const [listingResponse, locationResponse, syntheticResponse] = await Promise.all([fetch("/data/listings_by_school.json"), fetch("/data/school_locations.json"), fetch("/data/ps9_synthetic_amenities.json")]);
  const listingsBySchool = await listingResponse.json();
  const locations = await locationResponse.json();
  const synthetic = await syntheticResponse.json();
  state.listings = (listingsBySchool[PS9_DBN] || []).map(listing => ({ ...listing, syntheticAmenities: synthetic.records[listing.canonical_listing_id]?.amenities || {} }));
  state.schoolLocation = locations[PS9_DBN] || null;
  state.selectedListingId = state.listings[0]?.canonical_listing_id || null;
  renderAll();
}

init().catch(error => {
  document.querySelector(".lab-shell").innerHTML = `<p>Model lab could not load: ${escapeHtml(error.message)}</p>`;
});
