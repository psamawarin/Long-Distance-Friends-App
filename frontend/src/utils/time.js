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

  try {
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(date);
  }
}
