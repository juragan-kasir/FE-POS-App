// Where the map opens before anyone places the pin. It is not the outlet.
export const DEFAULT_OUTLET_COORDS = { latitude: -6.2088, longitude: 106.8456 };

// Attendance measures the distance to these coordinates, so a pin nobody
// placed must be stored as "unknown", not as the middle of Jakarta.
export const outletCoords = (latitude, longitude) => {
  const untouched =
    latitude == null ||
    longitude == null ||
    (Number(latitude) === DEFAULT_OUTLET_COORDS.latitude &&
      Number(longitude) === DEFAULT_OUTLET_COORDS.longitude);
  return untouched
    ? { latitude: null, longitude: null }
    : { latitude: String(latitude), longitude: String(longitude) };
};
