let roadData = null;
let ratingsMap = {};

const state = {
  screen: "locate",
  startLatLng: null,
  startNodeId: null,
  locationStatus: "Tap below to find your location or use the demo start point.",
  selectedDest: null,
  routeResult: null,
  walkStatus: "Waiting for GPS...",
  answers: { q1: null, q2: null, q3: null },
  lastSubmission: null
};

const panelEl = document.getElementById("panel");

async function initApp() {
  try {
    const [roadsRes, ratingsRes] = await Promise.all([
      fetch("data/roads.json"),
      fetch("data/ratings.json")
    ]);

    roadData = await roadsRes.json();
    const ratingsJson = await ratingsRes.json();
    ratingsMap = { ...ratingsJson.ratings };

    applySavedRatingOverrides(ratingsMap);

    initMap(roadData.center);
    renderRoadNetwork(roadData.roads, ratingsMap);

    const defaultNode = roadData.nodes[roadData.defaultStartNode];
    state.startNodeId = roadData.defaultStartNode;
    state.startLatLng = [defaultNode.lat, defaultNode.lng];
    setStartMarker(defaultNode.lat, defaultNode.lng);
    renderScreen();
  } catch (err) {
    panelEl.innerHTML = `
      <h2>Could not load map data</h2>
      <p class="sub">Make sure you opened this page through a local web server or HTTPS link (not a file path).</p>
    `;
  }
}

function renderScreen() {
  if (state.screen === "locate") renderLocateScreen();
  else if (state.screen === "destination") renderDestinationScreen();
  else if (state.screen === "routes") renderRoutesScreen();
  else if (state.screen === "walk") renderWalkScreen();
  else if (state.screen === "survey") renderSurveyScreen();
  else if (state.screen === "thankyou") renderThankYouScreen();
}

function renderLocateScreen() {
  panelEl.innerHTML = `
    <div class="step-label">Step 1 of 6 &bull; Locate</div>
    <h2>Set your starting point</h2>
    <p class="sub">${state.locationStatus}</p>
    <button id="btn-gps" class="btn btn-secondary">Use My Current GPS Location</button>
    <button id="btn-to-dest" class="btn btn-primary">Continue to Destination</button>
    <div class="notice">
      Privacy: Continuous GPS tracking does not start until you tap <strong>Start</strong> on the route screen.
    </div>
  `;

  document.getElementById("btn-gps").onclick = () => {
    state.locationStatus = "Finding your location...";
    renderLocateScreen();

    getSingleUserLocation(
      (lat, lng) => {
        const nearestId = findNearestNodeId(lat, lng, roadData.nodes);
        const nearest = roadData.nodes[nearestId];
        const distanceFromMap = Math.hypot((lat - nearest.lat) * 111320, (lng - nearest.lng) * 111320 * Math.cos(lat * Math.PI / 180));
        if (distanceFromMap > 500) {
          const def = roadData.nodes[roadData.defaultStartNode];
          state.startNodeId = roadData.defaultStartNode;
          state.startLatLng = [def.lat, def.lng];
          setStartMarker(def.lat, def.lng);
          state.locationStatus = "GPS is outside this demo map. Using the demo start point instead.";
          renderLocateScreen();
          return;
        }
        state.startNodeId = nearestId;
        const matchedNode = nearest;
        state.startLatLng = [matchedNode.lat, matchedNode.lng];
        setStartMarker(matchedNode.lat, matchedNode.lng);
        map.setView([matchedNode.lat, matchedNode.lng], 16);
        state.locationStatus = "GPS found. The start is matched to the nearest mapped demo point; GPS can be inaccurate.";
        renderLocateScreen();
      },
      (fallbackMsg) => {
        const def = roadData.nodes[roadData.defaultStartNode];
        state.startNodeId = roadData.defaultStartNode;
        state.startLatLng = [def.lat, def.lng];
        setStartMarker(def.lat, def.lng);
        state.locationStatus = fallbackMsg;
        renderLocateScreen();
      }
    );
  };

  document.getElementById("btn-to-dest").onclick = () => {
    state.screen = "destination";
    renderScreen();
  };
}

function renderDestinationScreen() {
  const buttonsHtml = roadData.destinations
    .map(
      (dest) => `
      <button class="dest-btn" data-dest-id="${dest.id}">
        <div>
          <div class="dest-name">${dest.name}</div>
          <div class="dest-note">${dest.note}</div>
        </div>
        <span>&rarr;</span>
      </button>
    `
    )
    .join("");

  panelEl.innerHTML = `
    <div class="step-label">Step 2 of 6 &bull; Destination</div>
    <h2>Pick a destination</h2>
    <p class="sub">Choose one of the pre-selected demo places below.</p>
    ${buttonsHtml}
    <button id="btn-back-locate" class="btn btn-secondary">Back</button>
  `;

  document.querySelectorAll(".dest-btn").forEach((btn) => {
    btn.onclick = () => {
      const dest = roadData.destinations.find((d) => d.id === btn.dataset.destId);
      const destNode = roadData.nodes[dest.nodeId];

      state.selectedDest = dest;
      setDestinationMarker(destNode.lat, destNode.lng, dest.name);

      state.routeResult = generateRouteComparison(
        state.startNodeId,
        dest.nodeId,
        roadData.nodes,
        roadData.roads,
        ratingsMap
      );

      if (!state.routeResult.recommended.roadIds.length) {
        state.locationStatus = "No mapped route connects this point to the selected place. Choose another starting point.";
        state.screen = "locate";
        renderScreen();
        return;
      }

      drawRoutes(
        state.routeResult.recommended.coords,
        state.routeResult.direct.coords,
        state.routeResult.isDifferent
      );

      state.screen = "routes";
      renderScreen();
    };
  });

  document.getElementById("btn-back-locate").onclick = () => {
    resetMapOverlays();
    state.screen = "locate";
    renderScreen();
  };
}

function renderRoutesScreen() {
  const { recommended, direct, isDifferent } = state.routeResult;
  const extraMeters = recommended.totalMeters - direct.totalMeters;

  const reasonText = isDifferent
    ? `Recommended route favors better-rated roads under the provisional demo rule (${extraMeters >= 0 ? `+${extraMeters} m` : `${Math.abs(extraMeters)} m shorter`} than the direct route).`
    : "Recommended route follows the most direct available path.";

  const avoidedCard = isDifferent
    ? `
      <div class="route-card avoided">
        <strong>Avoided direct route (red dashed) &bull; ${direct.totalMeters} m</strong><br>
        Uses a different mix of road ratings.
      </div>
    `
    : "";

  const lowerRatedWarning = recommended.usesLowerRated
    ? `
      <div class="warning">
        This route includes a lower-rated road segment under the provisional demo route rule.
      </div>
    `
    : "";

  panelEl.innerHTML = `
    <div class="step-label">Step 3 of 6 &bull; Routes</div>
    <h2>Route to ${state.selectedDest.name}</h2>

    <div class="route-card recommended">
      <strong>Recommended route (green solid) &bull; ${recommended.totalMeters} m</strong><br>
      ${reasonText}
    </div>

    ${avoidedCard}
    ${lowerRatedWarning}

    <div class="notice">
      Community ratings reflect reported conditions only (sample data). They do not guarantee safety or predict crime. Route penalties and survey scoring are provisional demo rules; the team has not finalized them.
    </div>

    <button id="btn-start-walk" class="btn btn-primary">Start Walk</button>
    <button id="btn-change-dest" class="btn btn-secondary">Change Destination</button>
  `;

  document.getElementById("btn-start-walk").onclick = () => {
    state.screen = "walk";
    state.walkStatus = "Starting GPS…";
    drawActiveWalkRoute(recommended.coords);
    renderScreen();

    startWalkTracking(
      (lat, lng, accuracy) => {
        updateLivePositionDot(lat, lng);
        map.panTo([lat, lng]);
        const statusEl = document.getElementById("walk-gps-status");
        if (statusEl) {
          statusEl.textContent = `Live GPS active (accuracy ~${Math.round(accuracy)} m).`;
        }
      },
      (errMsg) => {
        const statusEl = document.getElementById("walk-gps-status");
        if (statusEl) {
          statusEl.textContent = errMsg;
        }
      }
    );
  };

  document.getElementById("btn-change-dest").onclick = () => {
    resetMapOverlays();
    state.screen = "destination";
    renderScreen();
  };
}

function renderWalkScreen() {
  panelEl.innerHTML = `
    <div class="step-label">Step 4 of 6 &bull; Walk</div>
    <h2>Walking to ${state.selectedDest.name}</h2>
    <p id="walk-gps-status" class="sub">${state.walkStatus}</p>
    <div class="notice">
      Follow the solid green route. Tap <strong>Arrived</strong> when you finish walking to submit a short condition survey.
    </div>
    <button id="btn-arrived" class="btn btn-primary">Arrived</button>
  `;

  document.getElementById("btn-arrived").onclick = () => {
    stopWalkTracking();
    state.answers = { q1: null, q2: null, q3: null };
    state.screen = "survey";
    renderScreen();
  };
}

function renderSurveyScreen() {
  const questionsHtml = SURVEY_QUESTIONS.map((q) => {
    const buttons = [1, 2, 3, 4, 5]
      .map((num) => {
        const selectedClass = state.answers[q.id] === num ? "selected" : "";
        return `<button type="button" class="${selectedClass}" data-q="${q.id}" data-val="${num}">${num}</button>`;
      })
      .join("");

    return `
      <div class="question">
        <label>${q.text}</label>
        <div class="scale-row">${buttons}</div>
      </div>
    `;
  }).join("");

  const allAnswered = state.answers.q1 && state.answers.q2 && state.answers.q3;

  panelEl.innerHTML = `
    <div class="step-label">Step 5 of 6 &bull; Survey</div>
    <h2>Report road conditions</h2>
    <p class="sub">Scores describe reported road conditions, not crime predictions. Demo scoring averages these answers and applies the report to each mapped segment on this route; both choices are provisional and need team confirmation.</p>
    ${questionsHtml}
    <button id="btn-submit-survey" class="btn btn-primary" ${allAnswered ? "" : "disabled"} style="${
      allAnswered ? "" : "opacity:0.5;cursor:not-allowed;"
    }">
      Submit Survey
    </button>
  `;

  document.querySelectorAll(".scale-row button").forEach((btn) => {
    btn.onclick = () => {
      state.answers[btn.dataset.q] = Number(btn.dataset.val);
      renderSurveyScreen();
    };
  });

  document.getElementById("btn-submit-survey").onclick = () => {
    if (!allAnswered) return;

    const walkedIds = state.routeResult.recommended.roadIds;
    state.lastSubmission = submitSurveyReport(walkedIds, state.answers, ratingsMap);

    renderRoadNetwork(roadData.roads, ratingsMap);

    state.screen = "thankyou";
    renderScreen();
  };
}

function renderThankYouScreen() {
  panelEl.innerHTML = `
    <div class="step-label">Step 6 of 6 &bull; Thank You</div>
    <h2>Survey saved on this device</h2>
    <p class="sub">
      Your report (calculated score: <strong>${state.lastSubmission.submittedScore}/100</strong>) was saved with a timestamp and added to the walked road ratings.
    </p>
    <div class="notice">
      Total reports saved on this phone: <strong>${state.lastSubmission.totalSavedReports}</strong>. Tap any road on the map to see its updated rating.
    </div>
    <button id="btn-restart" class="btn btn-primary">Start New Route</button>
  `;

  document.getElementById("btn-restart").onclick = () => {
    stopWalkTracking();
    resetMapOverlays();
    const def = roadData.nodes[roadData.defaultStartNode];
    state.startNodeId = roadData.defaultStartNode;
    state.startLatLng = [def.lat, def.lng];
    setStartMarker(def.lat, def.lng);
    const targetDest = roadData.destinations[0];
    const targetNode = roadData.nodes[targetDest.nodeId];
    setDestinationMarker(targetNode.lat, targetNode.lng, targetDest.name);
    state.screen = "locate";
    renderScreen();
  };
}

document.addEventListener("DOMContentLoaded", initApp);
