const areas = ["Lobitos", "Siches", "Piedritas"];
const storageKey = "red-costanera-demo-v1";
const sample = [
  { id: "sample-1", area: areas[0], name: "Barbería Arena (ejemplo)", material: "Cabello de peluquería o barbería", bags: 1, address: "Referencia de ejemplo", contact: "Contacto ficticio" },
  { id: "sample-2", area: areas[1], name: "Granja El Algarrobo (ejemplo)", material: "Lana de oveja", bags: 2, address: "Referencia de ejemplo", contact: "Contacto ficticio", date: "2026-11-20" },
  { id: "sample-3", area: areas[2], name: "Granja La Loma (ejemplo)", material: "Fibra de cabra", bags: 1, address: "Referencia de ejemplo", contact: "Contacto ficticio", date: "2026-11-18", collectedOn: "2026-11-18", kg: 2.5 },
  { id: "sample-4", area: areas[2], name: "Granja Los Médanos (ejemplo)", material: "Lana de oveja", bags: 1, address: "Referencia de ejemplo", contact: "Contacto ficticio", date: "2026-11-20" },
];
const pickup = document.querySelector("#pickup");
const filter = document.querySelector("#filter");
const period = document.querySelector("#period");
const notice = document.querySelector("#notice");
const queue = document.querySelector("#queue");
const pickupDay = document.querySelector("#pickup-day");
const tracking = document.querySelector("#tracking");
const reuse = document.querySelector("#reuse");
const repeatFields = ["name", "area", "address", "contact"];
let trackedReference = "";
const materials = [...pickup.elements.material.options].slice(1).map((option) => option.value);
const stateButtons = [...document.querySelectorAll("[data-state]")];
const pickupStates = {
  pending: { singular: "solicitud por programar", count: "solicitudes por programar", empty: "No hay recojos por programar para esta selección." },
  scheduled: { singular: "recojo programado", count: "recojos programados", empty: "No hay recojos programados para esta selección." },
  collected: { singular: "recojo completado", count: "recojos completados", empty: "No hay recojos completados para esta selección." },
};
let activeState = "pending";
let activeRole = "";
let records = sample;
let noticeText = "";

function showNotice(message) {
  noticeText = message;
  notice.textContent = translate(message);
}

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved)) records = saved;
} catch {
  showNotice("No se pudieron cargar los registros guardados. Se muestran los ejemplos.");
}

function add(parent, tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  parent.append(element);
  return element;
}

for (const area of areas) {
  pickup.elements.area.add(new Option(area, area));
  filter.add(new Option(area, area));
}

// Settlement centres from OpenStreetMap nodes 2912220796, 10272120330 and 10272134820.
const mapCentres = {
  Lobitos: [-4.45279, -81.27771],
  Siches: [-4.48907, -81.26827],
  Piedritas: [-4.52415, -81.26664],
};
const map = document.querySelector("#map");
const mapLink = document.querySelector("#map-link");
const mapButtons = ["", ...areas].map((area) => {
  const button = add(document.querySelector("#areas"), "button", area || translate("Vista general"));
  button.type = "button";
  return button;
});

function showMap(area, point) {
  const [lat, lon] = point ?? mapCentres[area] ?? [-4.48847, -81.27218];
  const spread = point ? 0.003 : area ? 0.005 : 0.048;
  const bbox = [lon - spread, lat - spread, lon + spread, lat + spread].join(",");
  const params = new URLSearchParams({ bbox, layer: "mapnik" });
  if (area) params.set("marker", `${lat},${lon}`);
  map.src = `https://www.openstreetmap.org/export/embed.html?${params}`;
  mapLink.href = `https://www.openstreetmap.org/${area ? `?mlat=${lat}&mlon=${lon}` : ""}#map=${area ? 16 : 12}/${lat}/${lon}`;
  mapButtons.forEach((button, index) => button.setAttribute("aria-pressed", area === (areas[index - 1] ?? "")));
}

showMap("");

function save(next, message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    showNotice("El navegador no pudo guardar este cambio. Revisa la configuración de almacenamiento.");
    return false;
  }
  records = next;
  render();
  document.dispatchEvent(new Event("costanera-records"));
  showNotice(message);
  return true;
}

function pickupState(record) {
  if (record.kg !== undefined) return "collected";
  return record.date ? "scheduled" : "pending";
}

function collectionDay() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts();
  const date = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${date.year}-${date.month}-${date.day}`;
}

function sumWeight(items) {
  return items.reduce((grams, item) => grams + Math.round(item.kg * 1000), 0) / 1000;
}

function reference(record) {
  return record.id.startsWith("sample-")
    ? `RC-${record.id.slice(7).padStart(3, "0")}`
    : `RC-${record.id.toUpperCase()}`;
}

function renderTracking(dates, numbers) {
  const result = document.querySelector("#tracking-result");
  const record = records.find((item) => reference(item) === trackedReference);
  if (!record) {
    result.textContent = trackedReference ? translate("Referencia no encontrada en este navegador.") : "";
    return;
  }
  const date = record.collectedOn ?? record.date;
  const status = {
    pending: "Pendiente de programación",
    scheduled: "Programado para el",
    collected: record.collectedOn ? "Recogido el" : "Recogido",
  }[pickupState(record)];
  result.textContent = [reference(record), `${translate(status)}${date && status !== "Recogido" ? ` ${dates.format(new Date(date))}` : ""}`,
    record.kg === undefined ? "" : `${numbers.format(record.kg)} kg`].filter(Boolean).join(" · ");
}

function renderHandover(row, record, dates, numbers, editing = false) {
  row.replaceChildren();
  const receipt = record.handover ?? { date: record.collectedOn ?? record.date, kg: record.kg, confirmed: false };
  const confirmed = receipt.confirmed !== false;
  function saveReceipt(handover, message) {
    return save(records.map((item) => item.id === record.id ? { ...item, handover } : item), message);
  }
  if (!editing) {
    const label = confirmed ? "Recibido en almacenamiento" : "Recepción por confirmar";
    add(row, "p", `${translate(label)} · ${dates.format(new Date(receipt.date))} · ${numbers.format(receipt.kg)} kg`);
    if (activeRole !== "centre") return;
    const actions = add(row, "div", "");
    actions.className = "choices";
    if (!confirmed) {
      const confirm = add(actions, "button", translate("Confirmar recepción"));
      confirm.type = "button";
      confirm.addEventListener("click", () => {
        if (saveReceipt({ ...receipt, date: collectionDay(), confirmed: true }, "Recepción registrada.")) filter.focus();
      });
    }
    const edit = add(actions, "button", translate("Editar peso recibido"));
    edit.type = "button";
    edit.addEventListener("click", () => renderHandover(row, record, dates, numbers, true));
    return;
  }
  const form = add(row, "form", "");
  const weight = add(add(form, "label", translate("Peso recibido (kg)")), "input", "");
  weight.type = "number";
  weight.required = true;
  weight.min = "0.01";
  weight.max = "99999";
  weight.step = "0.01";
  weight.value = new Intl.NumberFormat("en", { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(receipt.kg);
  const button = add(form, "button", translate("Guardar peso"));
  button.className = "primary";
  const cancel = add(form, "button", translate("Cancelar"));
  cancel.type = "button";
  cancel.addEventListener("click", () => {
    renderHandover(row, record, dates, numbers);
    row.querySelector("button:last-child").focus();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (saveReceipt({ ...receipt, kg: weight.valueAsNumber, confirmed: false }, "Peso guardado. Confirma la recepción.")) filter.focus();
  });
  weight.focus();
}

function renderReport(numbers) {
  const today = collectionDay();
  const start = new Date(today);
  if (period.value !== "all") start.setUTCDate(start.getUTCDate() - Number(period.value) + 1);
  const firstDay = start.toISOString().slice(0, 10);
  const collected = records.filter((record) => {
    if (pickupState(record) !== "collected") return false;
    const day = record.collectedOn ?? record.date;
    return period.value === "all" || (day >= firstDay && day <= today);
  });
  document.querySelector("#report-total").textContent =
    `${numbers.format(sumWeight(collected))} ${translate("kg recogidos")}`;
  const breakdown = document.querySelector("#materials");
  breakdown.replaceChildren();
  for (const material of materials) {
    const row = add(breakdown, "div", "");
    add(row, "dt", translate(material));
    const matching = collected.filter((record) => record.material === material);
    add(row, "dd", `${numbers.format(sumWeight(matching))} kg`);
  }
  const byArea = document.querySelector("#area-totals");
  byArea.replaceChildren();
  for (const area of areas) {
    const row = add(byArea, "div", "");
    const matching = collected.filter((record) => record.area === area);
    add(row, "dt", area);
    add(row, "dd", `${numbers.format(sumWeight(matching))} kg`);
    add(row, "dt", translate("Material")).className = "visually-hidden";
    add(row, "dd", materials.map((material) =>
      `${translate(material)}: ${numbers.format(sumWeight(matching.filter((item) => item.material === material)))} kg`
    ).join(" · ")).className = "area-detail";
  }
}

function render() {
  const locale = language === "en" ? "en-GB" : "es-PE";
  const numbers = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  renderTracking(dates, numbers);
  reuse.hidden = !records.some((record) => !record.id.startsWith("sample-"));
  document.querySelector("#day-filter").hidden = activeState !== "scheduled";
  const visible = records.filter((record) =>
    pickupState(record) === activeState && (!filter.value || record.area === filter.value)
    && (activeState !== "scheduled" || !pickupDay.value || record.date === pickupDay.value));
  if (activeState === "scheduled") visible.sort((a, b) => areas.indexOf(a.area) - areas.indexOf(b.area) || a.date.localeCompare(b.date));
  if (activeState === "collected") {
    visible.sort((a, b) => (b.collectedOn ?? b.date).localeCompare(a.collectedOn ?? a.date));
  }
  const state = pickupStates[activeState];
  const summary = `${visible.length} ${translate(visible.length === 1 ? state.singular : state.count)}`;
  document.querySelector("#totals").textContent =
    activeState === "collected" ? `${summary} · ${numbers.format(sumWeight(visible))} ${translate("kg recogidos")}` : summary;
  stateButtons.forEach((button) => button.setAttribute("aria-pressed", button.dataset.state === activeState));
  renderReport(numbers);
  queue.replaceChildren();
  if (!visible.length) add(queue, "p", translate(state.empty));

  let previousArea;
  for (const record of visible) {
    if (activeState === "scheduled" && record.area !== previousArea) {
      add(queue, "h3", record.area).className = "subheading";
      previousArea = record.area;
    }
    const row = add(queue, "article", "");
    const isSample = record.id.startsWith("sample-");
    add(row, "h3", isSample ? translate(record.name) : record.name);
    add(row, "p", reference(record)).className = "reference";
    add(row, "p", `${record.area} · ${translate(record.material)} · ${record.bags} ${translate(record.bags === 1 ? "saco" : "sacos")}`);
    add(row, "p", `${isSample ? translate(record.address) : record.address} · ${isSample ? translate(record.contact) : record.contact}`);
    const date = record.date && dates.format(new Date(record.date));
    if (record.kg !== undefined) {
      const collectedDate = record.collectedOn ? dates.format(new Date(record.collectedOn)) : date;
      const dateLabel = translate(record.collectedOn ? "Recogido el" : "Fecha de referencia");
      add(row, "p", `${numbers.format(record.kg)} kg · ${dateLabel} ${collectedDate}`);
      renderHandover(add(row, "div", ""), record, dates, numbers);
      continue;
    }
    add(row, "p", date ? `${translate("Programado para el")} ${date}` : translate("Pendiente de programación"));
    const form = add(row, "form", "");
    const label = add(form, "label", translate(date ? "Peso recogido (kg)" : "Fecha de recojo"));
    const input = add(label, "input", "");
    input.required = true;
    input.type = date ? "number" : "date";
    input.dataset.record = record.id;
    if (date) {
      input.min = "0.01";
      input.max = "99999";
      input.step = "0.01";
    }
    const button = add(form, "button", translate(date ? "Marcar recogido" : "Programar"));
    button.className = "primary";
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const update = date ? { kg: input.valueAsNumber, collectedOn: collectionDay() } : { date: input.value };
      const next = records.map((item) => item.id === record.id ? { ...item, ...update } : item);
      if (save(next, date ? "Recojo guardado." : "Recojo programado.")) {
        if (date) {
          activeState = "collected";
          render();
        }
        filter.focus();
      }
    });
  }
}

pickup.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(pickup));
  for (const field of ["name", "address", "contact"]) {
    values[field] = values[field].trim();
    if (!values[field]) {
      showNotice("Completa el nombre, la dirección y el contacto con datos de ejemplo.");
      pickup.elements[field].focus();
      return;
    }
  }
  const record = { ...values, bags: Number(values.bags), id: crypto.randomUUID() };
  if (save([record, ...records], "Solicitud registrada. Guarda tu referencia.")) {
    pickup.reset();
    tracking.elements.reference.value = reference(record);
    tracking.requestSubmit();
  }
});

tracking.addEventListener("submit", (event) => {
  event.preventDefault();
  trackedReference = tracking.elements.reference.value.trim().toUpperCase();
  render();
});

reuse.addEventListener("click", () => {
  const previous = records.find((record) => !record.id.startsWith("sample-"));
  if (!previous) return;
  for (const field of repeatFields) pickup.elements[field].value = previous[field];
  pickup.elements.material.focus();
});

const viewButtons = [...document.querySelectorAll("[data-view]")];
function openDemoView(view) {
  for (const tab of viewButtons) {
    const active = tab.dataset.view === view;
    tab.setAttribute("aria-pressed", active);
    document.getElementById(tab.dataset.view).hidden = !active;
  }
}

function renderRoleLabel() {
  document.querySelector("#team-view-label").textContent =
    translate(activeRole === "centre" ? "Recogidos" : "Panel del equipo");
}

function openDemoRole(role) {
  activeRole = role;
  const isDriver = role === "driver";
  const isDonor = role === "donor";
  const isCentre = role === "centre";
  document.querySelector("#role-navigation").hidden = !isCentre;
  document.querySelector("#pickup-states").hidden = !isDriver;
  document.querySelector("#driver-route").hidden = !isDriver;
  document.querySelector("#pickup-map-instructions").hidden = !isDonor;
  for (const tab of viewButtons) {
    tab.hidden = tab.dataset.view === "request" ? !isDonor : tab.dataset.view === "report" ? !isCentre : isDonor;
  }
  activeState = isDriver ? "scheduled" : "collected";
  filter.value = "";
  pickupDay.value = "";
  showNotice("");
  renderRoleLabel();
  openDemoView(isDonor ? "request" : "team");
  render();
}

for (const button of viewButtons) {
  button.addEventListener("click", () => openDemoView(button.dataset.view));
}

filter.addEventListener("change", render);
pickupDay.addEventListener("change", render);
period.addEventListener("change", render);
for (const button of stateButtons) {
  button.addEventListener("click", () => {
    activeState = button.dataset.state;
    render();
  });
}
document.addEventListener("costanera-language", () => {
  renderRoleLabel();
  const inputs = [...queue.querySelectorAll("input[data-record]")];
  const drafts = new Map(inputs.map((input) => [input.dataset.record, input.value]));
  mapButtons[0].textContent = translate("Vista general");
  showNotice(noticeText);
  render();
  for (const input of queue.querySelectorAll("input[data-record]")) {
    input.value = drafts.get(input.dataset.record) ?? "";
  }
});
window.addEventListener("storage", (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  try {
    const saved = JSON.parse(event.newValue);
    records = Array.isArray(saved) ? saved : sample;
    render();
    document.dispatchEvent(new Event("costanera-records"));
  } catch {
    showNotice("No se pudieron actualizar los registros guardados.");
  }
});
render();
