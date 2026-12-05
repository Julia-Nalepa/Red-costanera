// Public reference points and clearly labelled fictional donors for the demo.
const publicLocations = [
  { name: "Iglesia Sagrado Corazón de Jesús", area: "Lobitos", aliases: "iglesia church", point: [-4.45307, -81.27687], source: "https://www.openstreetmap.org/way/1050178104" },
  { name: "Plaza El Pescador", area: "Lobitos", aliases: "nuevo lobitos plaza square", source: "https://consultasenlinea.mincetur.gob.pe/fichaInventario/index.aspx?cod_Ficha=9142" },
  { name: "Playa Piscinas", area: "Lobitos", aliases: "beach muelle pier", source: "https://consultasenlinea.mincetur.gob.pe/fichaInventario/index.aspx?cod_Ficha=9158" },
  { name: "Playa La Punta", area: "Lobitos", aliases: "beach surf", source: "https://www.gob.pe/institucion/munilobitos/noticias/1304273-lobitos-ahora-cuenta-con-3-recursos-turisticos-jerarquizados" },
  { name: "Carretera Costanera — Siches", area: "Siches", aliases: "sicchez sichez sichis road entrada acceso", source: "https://www.ewb-uk.org/wp-content/uploads/2026/08/EfP-Design-Challenge-Brief-2627-EcoSwell.pdf#page=11" },
  { name: "I.E. 20487 Santa Elena", area: "Piedritas", aliases: "escuela colegio school", source: "https://www.gob.pe/institucion/ugeltalara/noticias/1130052-buen-inicio-de-ano-escolar-2025-en-ii-ee-publicas-de-talara" },
  { name: "Salón comunal de Piedritas", area: "Piedritas", aliases: "local comunal community hall", source: "https://www.gob.pe/institucion/munitalara/noticias/868754-alcalde-sigifredo-zarate-inaugura-cuarta-obra-en-su-primer-ano-de-gestion-en-talara" },
];
const exampleLocations = sample.map(({ name, area, material }) => ({
  name, area, material,
  aliases: material === materials[0] ? "peluquería barbería salon hairdresser barber" : "granja farm oveja sheep cabra goat",
}));
const placeDirectory = [...exampleLocations, ...publicLocations];
const locationSearch = document.querySelector("#location-search");
const locationResults = document.querySelector("#location-results");
const locationStatus = document.querySelector("#location-status");
const mapLocation = document.querySelector("#map-location");
const mapLocationStatus = document.querySelector("#map-location-status");
const useMapLocation = document.querySelector("#use-map-location");
const townMap = document.querySelector("#town-map");
const townPins = document.querySelector("#town-pins");
const pinKey = document.querySelector("#pin-key");
let mapTown = "";
let filledAddress = "";

function normalizePlace(text) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

function matchingLocations(query, area) {
  const words = normalizePlace(query).split(/\s+/).filter(Boolean);
  return placeDirectory.filter((place) => {
    const name = normalizePlace(`${place.name} ${place.area} ${place.aliases} ${translate(place.name)}`);
    return (!area || place.area === area) && words.every((word) => name.includes(word));
  });
}

function renderLocations() {
  const query = locationSearch.value.trim();
  const matches = matchingLocations(query, pickup.elements.area.value);
  locationResults.replaceChildren();
  locationResults.hidden = !query || query === filledAddress || !matches.length;
  locationStatus.textContent = query && query !== filledAddress && !matches.length ? translate("Sin sugerencias. Puedes usar la dirección que escribiste.") : "";
  if (locationResults.hidden) return;
  for (const place of matches) {
    const item = add(locationResults, "li", "");
    const name = translate(place.name);
    const kind = translate(place.source ? "Referencia pública" : "Donante ficticio");
    const button = add(item, "button", `${name} · ${place.area} · ${kind}`);
    button.type = "button";
    if (place.source) {
      const source = add(item, "a", translate("Fuente"));
      source.href = place.source;
      source.target = "_blank";
      source.rel = "noopener";
    }
    button.addEventListener("click", () => applyLocation(place));
  }
}

function applyLocation(place) {
  pickup.elements.area.value = place.area;
  if (!place.source) {
    pickup.elements.name.value = place.name;
    pickup.elements.material.value = place.material;
  }
  filledAddress = translate(place.name);
  locationSearch.value = filledAddress;
  mapLocation.value = String(placeDirectory.indexOf(place));
  showMapLocation();
  renderLocations();
  locationSearch.focus();
  locationStatus.textContent = `${translate("Lugar seleccionado")} · ${translate(place.name)}`;
}

for (const [index, place] of placeDirectory.entries()) {
  mapLocation.add(new Option("", String(index)));
}
function selectedMapLocation() {
  return mapLocation.value === "" ? undefined : placeDirectory[Number(mapLocation.value)];
}
function renderMapLocationLabels() {
  for (const [index, place] of placeDirectory.entries()) {
    const type = translate(place.source ? "Referencia pública" : "Donante ficticio");
    mapLocation.options[index + 1].text = `${translate(place.name)} · ${place.area} · ${type}`;
  }
  const place = selectedMapLocation();
  useMapLocation.hidden = !place || activeRole !== "donor";
  mapLocationStatus.textContent = place && !place.point ? translate("Vista de la localidad. El lugar no tiene un punto exacto en el directorio.") : "";
}
function showMapLocation() {
  const place = selectedMapLocation();
  mapTown = place?.area ?? "";
  renderTownMap();
  renderMapLocationLabels();
}

function renderTownMap(updateMap = true) {
  const entries = placeDirectory.filter((place) => place.area === mapTown);
  townMap.hidden = !mapTown;
  townPins.replaceChildren();
  if (updateMap) showMap(mapTown, selectedMapLocation()?.point);
  if (!mapTown) return;
  pinKey.textContent = translate("Mapa esquemático · Los pines sin coordenadas son ilustrativos.");
  for (const [index, place] of entries.entries()) {
    const pin = add(townPins, "button", "");
    const icon = add(pin, "span", "●");
    icon.className = "pin-symbol";
    icon.setAttribute("aria-hidden", "true");
    add(pin, "span", translate(place.name));
    const kind = translate(!place.source ? "Donante ficticio" : place.point ? "Ubicación cartografiada" : "Ubicación aproximada");
    const label = `${translate(place.name)} · ${kind}`;
    pin.type = "button";
    pin.className = "town-pin";
    pin.dataset.precision = place.point ? "mapped" : "illustrative";
    pin.title = label;
    pin.setAttribute("aria-label", label);
    pin.setAttribute("aria-pressed", selectedMapLocation() === place);
    pin.addEventListener("click", () => {
      if (activeRole === "donor") {
        applyLocation(place);
      } else {
        mapLocation.value = String(placeDirectory.indexOf(place));
        renderTownMap();
        renderMapLocationLabels();
        townPins.children[index].focus();
      }
    });
  }
}
mapLocation.addEventListener("change", showMapLocation);
useMapLocation.addEventListener("click", () => {
  const place = selectedMapLocation();
  if (place && activeRole === "donor") applyLocation(place);
});
for (const [index, button] of mapButtons.entries()) {
  button.addEventListener("click", () => {
    mapTown = areas[index - 1] ?? "";
    mapLocation.value = "";
    renderTownMap();
    renderMapLocationLabels();
  });
}
window.addEventListener("hashchange", () => queueMicrotask(renderMapLocationLabels));
document.addEventListener("costanera-language", renderMapLocationLabels);
document.addEventListener("costanera-language", () => renderTownMap(false));
renderMapLocationLabels();
locationSearch.addEventListener("input", renderLocations);
pickup.elements.area.addEventListener("change", renderLocations);
pickup.addEventListener("reset", () => queueMicrotask(renderLocations));
document.addEventListener("costanera-language", renderLocations);
