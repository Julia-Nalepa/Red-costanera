const routeForm = document.querySelector("#route-form");
const routeDay = document.querySelector("#route-day");
const routeResult = document.querySelector("#route-result");
const canvas = document.querySelector("#route-preview");
const directions = document.querySelector("#directions");
const scheduledDays = records.filter((record) => pickupState(record) === "scheduled").map((record) => record.date).sort();
const today = collectionDay();
routeDay.value = scheduledDays.find((day) => day >= today) ?? scheduledDays.at(-1) ?? today;
let requestVersion = 0;
let routeMessage = "";
let bestRoute;

function renderRouteResult() {
  if (!bestRoute) {
    routeResult.textContent = translate(routeMessage);
    return;
  }
  const numbers = new Intl.NumberFormat(language === "en" ? "en-GB" : "es-PE", { maximumFractionDigits: 1 });
  routeResult.textContent = `${bestRoute.order.join(" → ")} · ${numbers.format(bestRoute.distance / 1000)} km · ${Math.round(bestRoute.duration / 60)} min`;
  if (routeMessage) routeResult.textContent += ` · ${translate(routeMessage)}`;
}

function resetRoute(message = "") {
  requestVersion += 1;
  bestRoute = undefined;
  routeMessage = message;
  canvas.hidden = true;
  directions.hidden = true;
  renderRouteResult();
}

async function drivingRoute(order) {
  const coordinates = order.map((area) => [...mapCentres[area]].reverse().join(",")).join(";");
  const url = `https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson&continue_straight=false`;
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("Routing request failed");
  const data = await response.json();
  const route = data.routes?.[0];
  if (data.code !== "Ok" || !route?.geometry?.coordinates.length) throw new Error("No route");
  return { ...route, order };
}

function drawRoute(route) {
  const points = route.geometry.coordinates;
  const stops = route.order.map((area) => [...mapCentres[area]].reverse());
  const all = [...points, ...stops];
  const left = Math.min(...all.map(([x]) => x));
  const right = Math.max(...all.map(([x]) => x));
  const top = Math.max(...all.map(([, y]) => y));
  const bottom = Math.min(...all.map(([, y]) => y));
  const scale = Math.min((canvas.width - 150) / (right - left || 1), (canvas.height - 70) / (top - bottom || 1));
  const project = ([x, y]) => [60 + (x - left) * scale, 35 + (top - y) * scale];
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "#17665f";
  context.lineWidth = 5;
  context.lineJoin = "round";
  context.beginPath();
  context.moveTo(...project(points[0]));
  for (const point of points.slice(1)) context.lineTo(...project(point));
  context.stroke();
  context.fillStyle = "#152423";
  context.font = "24px system-ui";
  for (const [index, stop] of stops.entries()) {
    const [x, y] = project(stop);
    context.beginPath();
    context.arc(x, y, 7, 0, 2 * Math.PI);
    context.fill();
    context.textAlign = x > canvas.width / 2 ? "right" : "left";
    context.fillText(route.order[index], x + (context.textAlign === "right" ? -12 : 12), y - 8);
  }
  canvas.hidden = false;
}

function showDirections(order) {
  const coordinates = order.map((area) => mapCentres[area].join(","));
  const params = new URLSearchParams({
    api: "1", origin: coordinates[0], destination: coordinates.at(-1), travelmode: "driving",
  });
  if (coordinates.length > 2) params.set("waypoints", coordinates.slice(1, -1).join("|"));
  directions.href = `https://www.google.com/maps/dir/?${params}`;
  directions.hidden = false;
}

routeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const stops = areas.filter((area) => records.some((record) =>
    record.area === area && record.date === routeDay.value && pickupState(record) === "scheduled"));
  const destinations = stops.filter((area) => area !== "Lobitos");
  if (!destinations.length) {
    resetRoute(stops.length ? "Los recojos de este día están en Lobitos." : "No hay recojos programados para este día.");
    return;
  }
  resetRoute("Calculando ruta…");
  const version = requestVersion;
  const orders = [["Lobitos", ...destinations]];
  if (destinations.length > 1) orders.push(["Lobitos", ...destinations.toReversed()]);
  const results = await Promise.allSettled(orders.map(drivingRoute));
  if (version !== requestVersion) return;
  const routes = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
  routes.sort((a, b) => a.duration - b.duration || a.distance - b.distance);
  if (!routes.length) {
    resetRoute("No se pudo calcular la ruta. Comprueba tu conexión e inténtalo de nuevo.");
    showDirections(orders[0]);
    return;
  }
  bestRoute = routes[0];
  routeMessage = routes.length < orders.length ? "Ruta disponible; no se pudieron comparar todos los órdenes." : "";
  showDirections(bestRoute.order);
  drawRoute(bestRoute);
  renderRouteResult();
});

routeDay.addEventListener("change", () => {
  pickupDay.value = routeDay.value;
  render();
  resetRoute();
});
pickupDay.addEventListener("change", () => {
  if (pickupDay.value) routeDay.value = pickupDay.value;
  resetRoute();
});
document.addEventListener("costanera-records", () => resetRoute());
document.addEventListener("costanera-language", renderRouteResult);
