export function getStatus(sensor_id, value) {
  const thresholds = {
    "WL-001": { siaga: 200, waspada: 250, awas: 300 },
    "WL-002": { siaga: 180, waspada: 230, awas: 280 },
    "WL-003": { siaga: 170, waspada: 220, awas: 270 }
  };

  const t = thresholds[sensor_id];

  if (value < t.siaga) return "AMAN";
  if (value < t.waspada) return "SIAGA";
  if (value < t.awas) return "WASPADA";
  return "AWAS";
}