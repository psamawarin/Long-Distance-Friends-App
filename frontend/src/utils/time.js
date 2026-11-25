const timeZoneSuffix = /(?:[zZ]|[+-]\d{2}:?\d{2})$/;

export function parseUtc(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  }

  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }

  const timestamp = value.trim();
  const date = new Date(timeZoneSuffix.test(timestamp) ? timestamp : `${timestamp}Z`);

  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatInTimeZone(value, timeZone) {
  const date = parseUtc(value);
  if (!date) {
    return "";
  }

  const options = {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZoneName: "short",
  };

  return format(date, "en-GB", options, timeZone);
}

// Formats with the given time zone, falling back to UTC if the zone is unknown.
function format(date, locale, options, timeZone) {
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(date);
  }
}

// "2:41 AM" in the given time zone.
export function formatClock(value, timeZone) {
  const date = parseUtc(value);
  if (!date) return "";
  return format(date, "en-US", { hour: "numeric", minute: "2-digit", hour12: true }, timeZone);
}

// "Europe/London" -> "London", "America/Argentina/Buenos_Aires" -> "Buenos Aires".
export function zoneCity(timeZone) {
  if (!timeZone) return "UTC";
  return timeZone.split("/").pop().replace(/_/g, " ");
}

// Calendar date in the given time zone as "YYYY-MM-DD", used to group updates by day.
export function dayKey(value, timeZone) {
  const date = parseUtc(value);
  if (!date) return "";
  return format(date, "en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }, timeZone);
}

// "Today", "Yesterday", "Mon 21 Nov", or "Mon 21 Nov 2025" for other years.
export function dayLabel(key, timeZone, now = new Date()) {
  const todayKey = dayKey(now, timeZone);
  if (key === todayKey) return "Today";

  const [year, month, day] = todayKey.split("-").map(Number);
  const yesterdayKey = new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
  if (key === yesterdayKey) return "Yesterday";

  // Noon UTC on that calendar date, formatted in UTC so the date can't shift.
  const date = new Date(`${key}T12:00:00Z`);
  const options = { weekday: "short", day: "numeric", month: "short" };
  if (key.slice(0, 4) !== todayKey.slice(0, 4)) options.year = "numeric";
  return format(date, "en-GB", options, "UTC").replace(/,/g, "");
}
