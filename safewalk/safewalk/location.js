
let gpsWatchId = null;

function getSingleUserLocation(onSuccess, onFallback) {
  if (!("geolocation" in navigator)) {
    onFallback("GPS is not supported on this browser. Using demo start point.");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      onSuccess(pos.coords.latitude, pos.coords.longitude);
    },
    () => {
      onFallback("Location unavailable or denied. Using demo start point.");
    },
    { enableHighAccuracy: true, timeout: 7000 }
  );
}

function startWalkTracking(onPositionUpdate, onError) {
  if (!("geolocation" in navigator)) {
    onError("GPS not supported on this device.");
    return;
  }

  stopWalkTracking();

  gpsWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      onPositionUpdate(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
    },
    () => {
      onError("Waiting for GPS signal...");
    },
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
  );
}

function stopWalkTracking() {
  if (gpsWatchId !== null && "geolocation" in navigator) {
    navigator.geolocation.clearWatch(gpsWatchId);
    gpsWatchId = null;
  }
}
