const hairSlider = document.querySelector("#hair-slider");
const hairOutput = document.querySelector("#hair-amount");
const oilOutput = document.querySelector("#oil-amount");
const entry = document.querySelector("#entry");
const pickupApp = document.querySelector("#pickup-app");
const rolePicker = document.querySelector("#role-picker");
const roleHashes = new Map([
  ["#pickup-donor", "donor"],
  ["#pickup-driver", "driver"],
  ["#pickup-centre", "centre"],
]);
const coastPhoto = document.querySelector("#coast-photo");
const estimateMaterial = document.querySelector("#estimate-material");
const study = {
  human: {
    rate: 0.84,
    note: "Las barreras rellenas de cabello humano retuvieron en promedio 0,84 kg de crudo por kg de cabello en un derrame simulado.",
    url: "https://pubmed.ncbi.nlm.nih.gov/30071362/",
  },
  sheep: {
    rate: 8.23,
    note: "La lana de oveja retuvo 8,23 kg de aceite de maíz usado por kg de lana tras 20 minutos en un ensayo de laboratorio.",
    url: "https://www.iraj.in/journal/journal_file/journal_pdf/6-366-152723125177-86.pdf#page=5",
  },
};
const chartColors = ["#147b74", "#b95922", "#3866b0"];

function weightFormatter() {
  return new Intl.NumberFormat(language === "en" ? "en-GB" : "es-PE", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

function renderEstimate() {
  const formatter = weightFormatter();
  const hair = hairSlider.valueAsNumber;
  const isGoat = estimateMaterial.value === "goat";
  const selected = study[isGoat ? "sheep" : estimateMaterial.value];
  const note = isGoat
    ? "Estimación indirecta: se usa el resultado de lana de oveja de 8,23 kg de aceite de maíz usado por kg de fibra. El ensayo se realizó solo con lana de oveja."
    : selected.note;
  document.querySelector("#estimate-note").textContent = translate(note);
  document.querySelector("#estimate-source").href = selected.url;
  hairOutput.value = `${formatter.format(hair)} kg`;
  oilOutput.value = `${formatter.format(hair * selected.rate)} kg`;
  hairSlider.setAttribute("aria-valuetext", hairOutput.value);
}

function renderCollectionChart() {
  const formatter = weightFormatter();
  const collected = records.filter((record) => pickupState(record) === "collected");
  const weights = materials.map((material) => sumWeight(collected.filter((record) => record.material === material)));
  const total = sumWeight(collected);
  const legend = document.querySelector("#chart-legend");
  const pie = document.querySelector("#collection-pie");
  document.querySelector("#chart-total").textContent = `${formatter.format(total)} ${translate("kg recogidos")}`;
  legend.replaceChildren();
  let start = 0;
  const slices = [];
  for (const [index, material] of materials.entries()) {
    const weight = weights[index];
    const color = chartColors[index];
    const row = add(legend, "div", "");
    const label = add(row, "dt", translate(material));
    label.style.setProperty("--slice", color);
    add(row, "dd", `${formatter.format(weight)} kg`);
    if (weight > 0 && total > 0) {
      const end = start + weight / total;
      slices.push(`${color} ${start}turn ${end}turn`);
      start = end;
    }
  }
  pie.style.background = slices.length > 1
    ? `conic-gradient(${slices.join(", ")})` // taste-skill-ignore: data slices in the requested pie chart.
    : (chartColors[weights.findIndex((weight) => weight > 0)] ?? "#dce6e2");
}

function showEntryView(focusHeading = false) {
  const role = roleHashes.get(location.hash);
  const choosing = location.hash === "#pickup-app";
  entry.hidden = Boolean(role) || choosing;
  rolePicker.hidden = !choosing;
  pickupApp.hidden = !role;
  if (role) openDemoRole(role);
  if (focusHeading) {
    document.querySelector(role ? "#app-title" : choosing ? "#role-title" : "#entry-title").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

hairSlider.addEventListener("input", renderEstimate);
estimateMaterial.addEventListener("change", renderEstimate);
document.addEventListener("costanera-language", renderEstimate);
document.addEventListener("costanera-language", renderCollectionChart);
document.addEventListener("costanera-records", renderCollectionChart);
window.addEventListener("hashchange", () => showEntryView(true));
function showPhotoFallback() {
  coastPhoto.closest("figure").hidden = true;
  document.querySelector("#coast-fallback").hidden = false;
}
coastPhoto.addEventListener("error", showPhotoFallback);
if (coastPhoto.complete && !coastPhoto.naturalWidth) showPhotoFallback();
for (const photo of entry.querySelectorAll(".technology-photo img")) {
  const hideUnavailablePhoto = () => { photo.parentElement.hidden = true; };
  photo.addEventListener("error", hideUnavailablePhoto);
  if (photo.complete && !photo.naturalWidth) hideUnavailablePhoto();
}
renderEstimate();
renderCollectionChart();
showEntryView();

const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const motionHero = entry.querySelector(".entry-hero");
const motionJourney = entry.querySelector(".entry-journey");
const motionStops = [...motionJourney.querySelectorAll(".journey-stops li")];
const motionCurrent = document.querySelector("#journey-current");
const motionSections = [...entry.querySelectorAll(".entry-impact, .entry-estimate, .entry-technology, .technology-example")];
let scrollFrame = 0;

function clampProgress(value) {
  return Math.min(1, Math.max(0, value));
}

function updateEntryMotion() {
  scrollFrame = 0;
  const enabled = !entry.hidden && !motionPreference.matches;
  entry.classList.toggle("has-scroll-motion", enabled);
  if (!enabled) return;

  const height = window.innerHeight;
  const hero = motionHero.getBoundingClientRect();
  const journey = motionJourney.getBoundingClientRect();
  const sectionPositions = motionSections.map((section) => section.getBoundingClientRect().top);
  const stopPositions = motionStops.map((stop) => stop.getBoundingClientRect().top);
  const readingLine = height * 0.57;
  const currentStep = stopPositions.reduce((active, top, index) => top <= readingLine ? index : active, 0);
  motionHero.style.setProperty("--coast-scroll", clampProgress(-hero.top / (hero.height * 0.8)));
  motionJourney.style.setProperty("--journey-scroll", clampProgress((readingLine - journey.top) / journey.height));
  for (const [index, section] of motionSections.entries()) {
    section.style.setProperty("--section-scroll", clampProgress((height * 0.93 - sectionPositions[index]) / (height * 0.43)));
  }
  for (const [index, stop] of motionStops.entries()) stop.classList.toggle("is-current", index === currentStep);
  const currentLabel = motionStops[currentStep].querySelector("h3").textContent;
  if (motionCurrent.textContent !== currentLabel) motionCurrent.textContent = currentLabel;
}

function scheduleEntryMotion() {
  if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateEntryMotion);
}

window.addEventListener("scroll", scheduleEntryMotion, { passive: true });
window.addEventListener("resize", scheduleEntryMotion);
window.addEventListener("hashchange", scheduleEntryMotion);
document.addEventListener("costanera-language", scheduleEntryMotion);
motionPreference.addEventListener("change", scheduleEntryMotion);
scheduleEntryMotion();
