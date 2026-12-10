let map;
let roadLayerGroup;
let routeLayerGroup;
let startMarker = null;
let destMarker = null;
let liveMarker = null;

function initMap(centerCoords) {
  map = L.map("map").setView(centerCoords, 16);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);

  roadLayerGroup = L.layerGroup().addTo(map);
  routeLayerGroup = L.layerGroup().addTo(map);
}

function getRoadColor(score) {
  if (score === null || score === undefined) return "#64748b";
  if (score >= 70) return "#16a34a";
  if (score >= 40) return "#d97706";
  return "#dc2626";
}

function renderRoadNetwork(roads, ratingsMap) {
  roadLayerGroup.clearLayers();

  const allCoords = [];
  roads.forEach((road) => {
    allCoords.push(...road.coords);
    const entry = ratingsMap[road.id];
    const score = entry ? entry.score : null;
    const label = getRatingLabel(score);

    const line = L.polyline(road.coords, {
      color: getRoadColor(score),
      weight: 8,
      opacity: 0.98,
      lineCap: "round",
      lineJoin: "round"
    });

    const scoreText = score === null ? "Unknown (no reports)" : `${score}/100 (${label})`;
    line.bindPopup(
      `<strong>${road.name}</strong><br>Condition rating: ${scoreText}<br><small>Sample data only</small>`
    );

    line.addTo(roadLayerGroup);
  });

  if (allCoords.length > 0) {
    map.fitBounds(L.latLngBounds(allCoords), { padding: [24, 24] });
  }
}

function setStartMarker(lat, lng) {
  if (startMarker) map.removeLayer(startMarker);

  startMarker = L.circleMarker([lat, lng], {
    radius: 9,
    color: "#ffffff",
    weight: 2,
    fillColor: "#16a34a",
    fillOpacity: 1
  })
    .bindPopup("Start location")
    .addTo(map);
}

function setDestinationMarker(lat, lng, name) {
  if (destMarker) map.removeLayer(destMarker);

  destMarker = L.circleMarker([lat, lng], {
    radius: 9,
    color: "#ffffff",
    weight: 2,
    fillColor: "#facc15",
    fillOpacity: 1
  })
    .bindPopup(`Destination: ${name}`)
    .addTo(map);
}

function drawRoutes(recommendedCoords, directCoords, isDifferent) {
  routeLayerGroup.clearLayers();
  if (isDifferent && directCoords?.length > 1) {
    L.polyline(directCoords, { color: "#dc2626", weight: 5, opacity: 0.9, dashArray: "10 9", lineCap: "round" })
      .bindPopup("Avoided direct route").addTo(routeLayerGroup);
  }
  if (recommendedCoords?.length > 1) {
    L.polyline(recommendedCoords, { color: "#16a34a", weight: 7, opacity: 1, lineCap: "round" })
      .bindPopup("Recommended route").addTo(routeLayerGroup);
  }
  const paths = [recommendedCoords, isDifferent ? directCoords : []].filter((path) => path?.length);
  if (paths.length) map.fitBounds(L.latLngBounds(paths.flat()), { padding: [32, 32] });
}

function drawActiveWalkRoute(coords) {
  routeLayerGroup.clearLayers();
  if (coords?.length > 1) {
    L.polyline(coords, { color: "#16a34a", weight: 7, opacity: 1, lineCap: "round" }).addTo(routeLayerGroup);
    map.fitBounds(L.latLngBounds(coords), { padding: [32, 32] });
  }
}

function updateLivePositionDot(lat, lng) {
  if (!liveMarker) {
    liveMarker = L.circleMarker([lat, lng], {
      radius: 8,
      color: "#ffffff",
      weight: 2,
      fillColor: "#2563eb",
      fillOpacity: 1
    })
      .bindPopup("Your live location")
      .addTo(map);
  } else {
    liveMarker.setLatLng([lat, lng]);
  }
}

function resetMapOverlays() {
  routeLayerGroup.clearLayers();
  if (destMarker) {
    map.removeLayer(destMarker);
    destMarker = null;
  }
  if (liveMarker) {
    map.removeLayer(liveMarker);
    liveMarker = null;
  }
}
