(() => {
  "use strict";

  function validPoint(lat, lon) {
    return Number.isFinite(lat) && Math.abs(lat) <= 90 &&
      Number.isFinite(lon) && Math.abs(lon) <= 180;
  }

  function distanceMiles(from, lat, lon) {
    const radians = degrees => degrees * Math.PI / 180;
    const a = Math.sin(radians(lat - from.latitude) / 2) ** 2 +
      Math.cos(radians(from.latitude)) * Math.cos(radians(lat)) *
      Math.sin(radians(lon - from.longitude) / 2) ** 2;
    return 2 * 3958.8 * Math.asin(Math.sqrt(Math.min(1, a)));
  }

  async function fetchNearby(point) {
    if (!validPoint(point?.latitude, point?.longitude)) throw new Error("Location unavailable.");
    const area = `around:40000,${point.latitude.toFixed(3)},${point.longitude.toFixed(3)}`;
    const query = `[out:json][timeout:12];(
      way["leisure"="golf_course"]["access"!~"^(private|no|members)$",i](${area});
      relation["leisure"="golf_course"]["access"!~"^(private|no|members)$",i](${area});
    );out center tags;`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        body: new URLSearchParams({ data: query }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error("Nearby courses unavailable.");
      const data = await response.json();
      if (!Array.isArray(data.elements) || data.remark) throw new Error("Nearby courses unavailable.");

      const restricted = /^(private|no|members)$/i;
      const results = [];
      for (const entry of data.elements) {
        const name = typeof entry?.tags?.name === "string" ? entry.tags.name.trim() : "";
        const { lat, lon } = entry?.center || {};
        if (!name || !validPoint(lat, lon) || restricted.test(entry.tags.access || "") ||
            !["way", "relation"].includes(entry.type) || !Number.isSafeInteger(entry.id)) continue;
        results.push({
          id: `osm-${entry.type}-${entry.id}`,
          name,
          publicAccess: entry.tags.access === "yes" || entry.tags.access === "public",
          latitude: lat,
          longitude: lon,
          distanceMiles: distanceMiles(point, lat, lon)
        });
      }
      results.sort((left, right) => left.distanceMiles - right.distanceMiles);
      const seen = new Set();
      return results.filter(course => {
        const key = course.name.toLowerCase().replace(/\s+/g, " ");
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }).slice(0, 15);
    } finally {
      clearTimeout(timeout);
    }
  }

  window.gallaspyNearbyCourses = Object.freeze({ fetchNearby });
})();
