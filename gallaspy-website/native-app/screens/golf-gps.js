(() => {
  "use strict";

  const endpoint = "https://thegallaspy.com/api/mobile/course-map";
  const greenTypes = new Set(["green_front", "green_center", "green_back"]);

  function validCoordinates(point) {
    return Number.isFinite(point?.latitude) && Math.abs(point.latitude) <= 90 &&
      Number.isFinite(point?.longitude) && Math.abs(point.longitude) <= 180;
  }

  function greenPoint(hole, type) {
    return hole?.features?.find(point =>
      point?.feature_type === type && point.verified_at && validCoordinates(point)
    );
  }

  function distance(a, b) {
    const radians = degrees => degrees * Math.PI / 180;
    const delta = Math.sin(radians(b.latitude - a.latitude) / 2) ** 2 +
      Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) *
      Math.sin(radians(b.longitude - a.longitude) / 2) ** 2;
    return 2 * 6371008.8 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, delta)))) / .9144;
  }

  function fixIssue(coords, timestamp, now = Date.now()) {
    if (!validCoordinates(coords) || !Number.isFinite(timestamp)) return "Location could not be verified. Try again.";
    if (!Number.isFinite(coords.accuracy) || coords.accuracy < 0 || coords.accuracy > 35) {
      return "GPS accuracy is too low. Move into open sky and try again.";
    }
    if (now - timestamp > 30000 || timestamp - now > 5000) return "Waiting for a fresh GPS fix.";
    return "";
  }

  function locationError(error) {
    if (error?.code === 1) return "Location permission denied. Allow location access in Settings and try again.";
    if (error?.code === 3) return "Location request timed out. Move into open sky and try again.";
    return "Location is unavailable. Try again.";
  }

  async function request(courseId, signal) {
    const url = new URL(endpoint);
    if (courseId) url.searchParams.set("course_id", courseId);
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
    const timeout = setTimeout(abort, 10000);

    let response;
    let data;
    try {
      response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: controller.signal
      });
      if (response.ok) data = await response.json();
    } catch {
      if (signal?.aborted) throw signal.reason;
      throw Error(response?.ok && !controller.signal.aborted
        ? "The GPS service returned an unreadable map. Try again."
        : "Unable to reach the club’s GPS service. Check your connection and try again.");
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", abort);
    }

    if (response.status === 404) {
      if (courseId && response.headers.get("content-type")?.includes("application/json")) {
        throw Error("This course has no published GPS map.");
      }
      throw Error("The club’s GPS map service is currently unavailable. You can still play and keep score.");
    }
    if (!response.ok) throw Error("Course maps are temporarily unavailable. Try again.");
    if (!data?.success) throw Error("The GPS service returned an unreadable map. Try again.");
    if (!courseId) {
      if (!Array.isArray(data.courses)) throw Error("The GPS course list could not be read.");
      return data.courses.filter(course => typeof course?.id === "string" && typeof course.name === "string");
    }
    if (data.course?.id !== courseId || !Array.isArray(data.holes)) {
      throw Error("The GPS service could not verify the selected course map.");
    }

    const holes = data.holes.filter(hole => Number.isInteger(hole?.number) && hole.number >= 1 && hole.number <= 18 && Array.isArray(hole.features))
      .map(hole => ({
        ...hole,
        features: hole.features.filter(point =>
          greenTypes.has(point?.feature_type) && point.verified_at && validCoordinates(point)
        )
      }))
      .sort((a, b) => a.number - b.number);
    return { course: data.course, holes };
  }

  window.gallaspyGps = Object.freeze({ request, greenPoint, distance, fixIssue, locationError });
})();
