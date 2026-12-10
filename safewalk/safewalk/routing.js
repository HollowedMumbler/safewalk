function getRatingLabel(score) {
  if (score === null || score === undefined) return "Unknown";
  if (score >= 70) return "Better-rated";
  if (score >= 40) return "Mid-rated";
  return "Lower-rated";
}

function getCostMultiplier(score) {
  if (score === null || score === undefined) return 1.5;
  if (score >= 70) return 1.0;
  if (score >= 40) return 1.8;
  return 4.0;
}

function findNearestNodeId(lat, lng, nodes) {
  let bestId = null;
  let bestDist = Infinity;

  Object.entries(nodes).forEach(([id, node]) => {
    const dLat = node.lat - lat;
    const dLng = node.lng - lng;
    const dist = dLat * dLat + dLng * dLng;
    if (dist < bestDist) {
      bestDist = dist;
      bestId = id;
    }
  });

  return bestId;
}

function runDijkstra(startId, endId, nodes, roads, ratingsMap, useRatingPenalty) {
  const distances = {};
  const previous = {};
  const unvisited = new Set(Object.keys(nodes));

  Object.keys(nodes).forEach((id) => {
    distances[id] = Infinity;
    previous[id] = null;
  });
  distances[startId] = 0;

  while (unvisited.size > 0) {
    let currentId = null;
    unvisited.forEach((id) => {
      if (currentId === null || distances[id] < distances[currentId]) {
        currentId = id;
      }
    });

    if (currentId === null || currentId === endId || distances[currentId] === Infinity) {
      break;
    }

    unvisited.delete(currentId);

    roads.forEach((road) => {
      let neighborId = null;
      let reversed = false;

      if (road.from === currentId) {
        neighborId = road.to;
      } else if (road.to === currentId) {
        neighborId = road.from;
        reversed = true;
      }

      if (!neighborId || !unvisited.has(neighborId)) return;

      const entry = ratingsMap[road.id];
      const score = entry ? entry.score : null;
      const multiplier = useRatingPenalty ? getCostMultiplier(score) : 1.0;
      const edgeCost = road.distance_m * multiplier;

      const candidateDist = distances[currentId] + edgeCost;
      if (candidateDist < distances[neighborId]) {
        distances[neighborId] = candidateDist;
        previous[neighborId] = { nodeId: currentId, road, reversed };
      }
    });
  }

  const steps = [];
  let cursor = endId;
  while (previous[cursor]) {
    steps.unshift(previous[cursor]);
    cursor = previous[cursor].nodeId;
  }

  if (startId !== endId && cursor !== startId) {
    return { coords: [], roadIds: [], totalMeters: 0, usesLowerRated: false };
  }

  const coords = [];
  const roadIds = [];
  let totalMeters = 0;
  let usesLowerRated = false;

  steps.forEach((step, index) => {
    const segCoords = step.reversed ? [...step.road.coords].reverse() : step.road.coords;
    if (index === 0) {
      coords.push(...segCoords);
    } else {
      coords.push(...segCoords.slice(1));
    }

    roadIds.push(step.road.id);
    totalMeters += step.road.distance_m;

    const entry = ratingsMap[step.road.id];
    const score = entry ? entry.score : null;
    if (score !== null && score < 40) {
      usesLowerRated = true;
    }
  });

  return {
    coords,
    roadIds,
    totalMeters,
    usesLowerRated
  };
}

function generateRouteComparison(startNodeId, destNodeId, nodes, roads, ratingsMap) {
  const recommended = runDijkstra(startNodeId, destNodeId, nodes, roads, ratingsMap, true);
  const direct = runDijkstra(startNodeId, destNodeId, nodes, roads, ratingsMap, false);

  const isDifferent = recommended.roadIds.join(",") !== direct.roadIds.join(",");

  return {
    recommended,
    direct,
    isDifferent
  };
}
