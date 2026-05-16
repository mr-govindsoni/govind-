const state = {
  data: null,
  activeView: "live",
  refreshTimer: null,
  renderCount: 0,
  lastEstimate: null,
};

const elements = {
  refreshBtn: document.querySelector("#refreshBtn"),
  copyBoardBtn: document.querySelector("#copyBoardBtn"),
  marketStatus: document.querySelector("#marketStatus"),
  sourceLine: document.querySelector("#sourceLine"),
  livePill: document.querySelector("#livePill"),
  liveStatusLabel: document.querySelector("#liveStatusLabel"),
  summaryGrid: document.querySelector("#summaryGrid"),
  internationalGrid: document.querySelector("#internationalGrid"),
  mcxTable: document.querySelector("#mcxTable"),
  jewelleryTable: document.querySelector("#jewelleryTable"),
  noticeLine: document.querySelector("#noticeLine"),
  calcProduct: document.querySelector("#calcProduct"),
  calcWeight: document.querySelector("#calcWeight"),
  calcUnit: document.querySelector("#calcUnit"),
  calcMaking: document.querySelector("#calcMaking"),
  calcGst: document.querySelector("#calcGst"),
  calcTotal: document.querySelector("#calcTotal"),
  calcBreakdown: document.querySelector("#calcBreakdown"),
  shareEstimateBtn: document.querySelector("#shareEstimateBtn"),
};

const rupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatNumber(value, digits = 2) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "--";

  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: number % 1 === 0 ? 0 : digits,
    maximumFractionDigits: digits,
  }).format(number);
}

function formatMoney(value) {
  const number = Number(value);
  return Number.isFinite(number) ? rupeeFormatter.format(number) : "--";
}

function formatChange(value, suffix = "") {
  const number = Number(value);
  if (!Number.isFinite(number)) return "--";
  const sign = number > 0 ? "+" : "";
  return `${sign}${formatNumber(number)}${suffix}`;
}

function classForTrend(trend) {
  if (trend === "up") return "up";
  if (trend === "down") return "down";
  return "flat";
}

function trendToken(trend) {
  if (trend === "up") return "UP";
  if (trend === "down") return "DN";
  return "--";
}

function trendLabel(trend) {
  if (trend === "up") return "Rate up";
  if (trend === "down") return "Rate down";
  return "Rate flat";
}

function rowMeta(row) {
  const high = row.high ? `H: ${formatNumber(row.high)}` : "H: --";
  const low = row.low ? `L: ${formatNumber(row.low)}` : "L: --";
  return `${high} | ${low}`;
}

function setLoading(isLoading) {
  elements.refreshBtn.classList.toggle("loading", isLoading);
  document.body.classList.toggle("is-loading", isLoading);
  elements.refreshBtn.disabled = isLoading;
}

function setView(viewName) {
  state.activeView = viewName;

  document.querySelectorAll(".view").forEach((view) => {
    const isActive = view.id === `${viewName}View`;
    view.classList.toggle("active", isActive);
    view.hidden = !isActive;
  });

  document.querySelectorAll("[data-view]").forEach((button) => {
    const isActive = button.dataset.view === viewName;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });
}

function findJewelleryRow(name) {
  return state.data?.jewellery?.find((row) => row.name === name);
}

function renderSummary(rows = []) {
  const highlights = [
    {
      label: "24K Gold Sell",
      value: rows.find((row) => row.name === "24 Carat Gold")?.sell,
      meta: "per 10g",
    },
    {
      label: "22K HUID Sell",
      value: rows.find((row) => row.name === "22 Carat Jewellery HUID")?.sell,
      meta: "per 10g",
    },
    {
      label: "Silver Sell",
      value: rows.find((row) => row.name === "Silver Chorsa / Bartan")?.sell,
      meta: "per kg",
    },
  ];

  elements.summaryGrid.innerHTML = highlights
    .map(
      (item) => `
        <article class="summary-card">
          <span>${escapeHtml(item.label)}</span>
          <strong class="price-pop">${formatNumber(item.value, 0)}</strong>
          <small>${escapeHtml(item.meta)}</small>
        </article>
      `,
    )
    .join("");
}

function renderInternational(rows = []) {
  const order = ["comexGold", "comexSilver", "usdInr"];
  const orderedRows = order.map((id) => rows.find((row) => row.id === id)).filter(Boolean);

  if (!orderedRows.length) {
    elements.internationalGrid.innerHTML =
      '<div class="empty-state">COMEX data abhi available nahi hai.</div>';
    return;
  }

  elements.internationalGrid.innerHTML = orderedRows
    .map(
      (row) => `
        <article class="quote-card trend-${escapeHtml(row.trend)}" aria-label="${escapeHtml(
          `${row.name} ${trendLabel(row.trend)}`,
        )}">
          <span class="card-kicker">${escapeHtml(row.unit || "Market")}</span>
          <h2>${escapeHtml(row.name)}</h2>
          <strong class="price-pop">${formatNumber(row.last, row.id === "usdInr" ? 3 : 2)}</strong>
          <div class="meta ${classForTrend(row.trend)}">
            <span class="trend-chip">${trendToken(row.trend)}</span>
            <span>${formatChange(row.change)}</span>
            <span>${formatChange(row.changePercent, "%")}</span>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderMcx(rows = []) {
  if (!rows.length) {
    elements.mcxTable.innerHTML = '<div class="empty-state">MCX data abhi available nahi hai.</div>';
    return;
  }

  elements.mcxTable.innerHTML = rows
    .map(
      (row) => `
        <article class="rate-row trend-${escapeHtml(row.trend)}" aria-label="${escapeHtml(
          `${row.name} ${trendLabel(row.trend)}`,
        )}">
          <div>
            <h3>${escapeHtml(row.name)}</h3>
            <small>${escapeHtml(row.lastTrade || "Last trade --")}</small>
          </div>
          <div class="number-cell">
            <strong class="price-pop">${formatNumber(row.last)}</strong>
            <small>${escapeHtml(rowMeta(row))}</small>
          </div>
          <div class="number-cell ${classForTrend(row.trend)}">
            <strong><span class="trend-chip">${trendToken(row.trend)}</span>${formatChange(
              row.change,
            )}</strong>
            <small>${formatChange(row.changePercent, "%")}</small>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderJewellery(rows = []) {
  if (!rows.length) {
    elements.jewelleryTable.innerHTML =
      '<div class="empty-state">Jewellery rates abhi calculate nahi ho pa rahe.</div>';
    return;
  }

  elements.jewelleryTable.innerHTML = rows
    .map(
      (row) => `
        <article class="rate-row jewellery-row">
          <div>
            <h3>${escapeHtml(row.name)}</h3>
            <small>Purity: ${escapeHtml(row.purity || "--")}</small>
          </div>
          <div class="number-cell">
            <strong>${formatNumber(row.buy, 0)}</strong>
            <small>H: ${formatNumber(row.high, 0)}</small>
          </div>
          <div class="number-cell">
            <strong>${formatNumber(row.sell, 0)}</strong>
            <small>L: ${formatNumber(row.low, 0)}</small>
          </div>
        </article>
      `,
    )
    .join("");
}

function getCalculatorRate() {
  if (!state.data) return null;

  const product = elements.calcProduct.value;
  const productRows = {
    gold: findJewelleryRow("24 Carat Gold"),
    gold22: findJewelleryRow("22 Carat Jewellery HUID"),
    gold20: findJewelleryRow("20 Carat Jewellery HUID"),
    gold18: findJewelleryRow("18 Carat Jewellery HUID"),
    silver: findJewelleryRow("Silver Chorsa / Bartan"),
  };
  const row = productRows[product];

  if (!row?.sell) return null;

  return {
    label: row.name,
    rate: row.sell,
    per: product === "silver" ? 1000 : 10,
  };
}

function renderCalculator() {
  const weight = Number(elements.calcWeight.value);
  const unit = elements.calcUnit.value;
  const makingPerGram = Math.max(0, Number(elements.calcMaking.value) || 0);
  const rateInfo = getCalculatorRate();

  if (!rateInfo?.rate || !Number.isFinite(weight) || weight <= 0) {
    state.lastEstimate = null;
    elements.calcTotal.textContent = "--";
    elements.calcBreakdown.innerHTML =
      "<span>Metal value</span><strong>--</strong><span>Making</span><strong>--</strong><span>GST</span><strong>--</strong>";
    elements.shareEstimateBtn.disabled = true;
    return;
  }

  const grams = unit === "tola" ? weight * 11.6638 : unit === "kg" ? weight * 1000 : weight;
  const metalValue = (rateInfo.rate / rateInfo.per) * grams;
  const makingValue = grams * makingPerGram;
  const subtotal = metalValue + makingValue;
  const gstValue = elements.calcGst.checked ? subtotal * 0.03 : 0;
  const total = subtotal + gstValue;

  state.lastEstimate = {
    product: rateInfo.label,
    weight,
    unit,
    grams,
    metalValue,
    makingValue,
    gstValue,
    total,
  };

  elements.calcTotal.textContent = formatMoney(total);
  elements.calcBreakdown.innerHTML = `
    <span>Metal value</span>
    <strong>${formatMoney(metalValue)}</strong>
    <span>Making</span>
    <strong>${formatMoney(makingValue)}</strong>
    <span>GST</span>
    <strong>${formatMoney(gstValue)}</strong>
  `;
  elements.shareEstimateBtn.disabled = false;
}

function renderSource(data) {
  const fetchedDate = data.source?.fetchedAt ? new Date(data.source.fetchedAt) : null;
  const localTime = fetchedDate
    ? fetchedDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    : "--";

  elements.marketStatus.textContent = data.stale
    ? "Cached rates dikh rahe hain"
    : "Rates updated";
  elements.sourceLine.textContent = data.source?.sourceTimestamp
    ? `${data.source.name} + ${data.source.comexProvider || "COMEX"} | As on ${
        data.source.sourceTimestamp
      }`
    : `${data.source?.name || "Source"} | fetched ${localTime}`;
  elements.livePill.classList.toggle("stale", Boolean(data.stale));
  elements.liveStatusLabel.textContent = data.stale ? "CACHED" : "LIVE";

  if (data.notice) {
    elements.noticeLine.textContent = data.notice;
  }
}

function render(data) {
  state.data = data;
  state.renderCount += 1;

  renderSource(data);
  renderSummary(data.jewellery);
  renderInternational(data.international);
  renderMcx(data.mcx);
  renderJewellery(data.jewellery);
  renderCalculator();

  document.body.classList.remove("rates-updated");
  window.requestAnimationFrame(() => {
    document.body.classList.add("rates-updated");
  });
}

function boardText() {
  if (!state.data) return "";

  const gold = findJewelleryRow("24 Carat Gold");
  const gold22 = findJewelleryRow("22 Carat Jewellery HUID");
  const silver = findJewelleryRow("Silver Chorsa / Bartan");

  return [
    "Chamunda Jewellers live rates",
    `24K Gold Sell: ${formatNumber(gold?.sell, 0)} per 10g`,
    `22K HUID Sell: ${formatNumber(gold22?.sell, 0)} per 10g`,
    `Silver Sell: ${formatNumber(silver?.sell, 0)} per kg`,
    elements.sourceLine.textContent,
  ].join("\n");
}

async function copyText(text, button, successLabel) {
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    const label = button.querySelector(".button-label") || button;
    const originalText = label.textContent.trim();
    button.dataset.originalText = originalText;
    button.classList.add("success");
    label.textContent = successLabel;
    window.setTimeout(() => {
      button.classList.remove("success");
      label.textContent = button.dataset.originalText || originalText;
    }, 1500);
  } catch (error) {
    elements.sourceLine.textContent = `Copy failed: ${error.message}`;
  }
}

async function shareEstimate() {
  const estimate = state.lastEstimate;
  if (!estimate) return;

  const text = [
    "Chamunda Jewellers estimate",
    `${estimate.product}`,
    `Weight: ${formatNumber(estimate.grams, 2)} gram`,
    `Metal: ${formatMoney(estimate.metalValue)}`,
    `Making: ${formatMoney(estimate.makingValue)}`,
    `GST: ${formatMoney(estimate.gstValue)}`,
    `Approx value: ${formatMoney(estimate.total)}`,
  ].join("\n");

  if (navigator.share) {
    try {
      await navigator.share({ text, title: "Chamunda Jewellers Estimate" });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }

  await copyText(text, elements.shareEstimateBtn, "Copied");
}

async function loadRates() {
  setLoading(true);
  try {
    const response = await fetch("/api/rates", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || "Rates load nahi ho paaye");
    }
    render(data);
  } catch (error) {
    elements.marketStatus.textContent = "Rates load nahi ho paaye";
    elements.sourceLine.textContent = error.message;
    elements.livePill.classList.add("stale");
    elements.liveStatusLabel.textContent = "OFFLINE";
  } finally {
    setLoading(false);
  }
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

elements.refreshBtn.addEventListener("click", loadRates);
elements.copyBoardBtn.addEventListener("click", () =>
  copyText(boardText(), elements.copyBoardBtn, "Copied"),
);
elements.calcProduct.addEventListener("change", renderCalculator);
elements.calcWeight.addEventListener("input", renderCalculator);
elements.calcUnit.addEventListener("change", renderCalculator);
elements.calcMaking.addEventListener("input", renderCalculator);
elements.calcGst.addEventListener("change", renderCalculator);
elements.shareEstimateBtn.addEventListener("click", shareEstimate);

loadRates();
state.refreshTimer = window.setInterval(loadRates, 30_000);
