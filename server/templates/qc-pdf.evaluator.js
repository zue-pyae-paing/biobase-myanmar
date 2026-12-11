
export const QC_SD_PERCENT = 14.78;

export function strVal(value, fallback = "-") {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  return String(value);
}

export function formatDateDash(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  return `${day}-${month}-${year}`;
}

export function parseNumericTarget(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const normalized = String(value).replace(/,/g, "").trim();
  const match = normalized.match(/-?\d+(?:\.\d+)?/);

  if (!match) return null;

  const number = Number(match[0]);

  return Number.isFinite(number) ? number : null;
}

export function calculateQcRange(target) {
  const numericTarget = parseNumericTarget(target);

  if (numericTarget === null) {
    return null;
  }

  const deviation =
    Math.abs(numericTarget) * (QC_SD_PERCENT / 100);

  return {
    min: numericTarget - deviation,
    max: numericTarget + deviation,
  };
}

export function formatNumber(value, decimals = 2) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return String(value);
  }

  return Number(number.toFixed(decimals)).toString();
}

export function formatQcRange(target) {
  const range = calculateQcRange(target);

  if (!range) return "-";

  return `${formatNumber(range.min)} - ${formatNumber(range.max)}`;
}

export function isWithinQcRange(value, target) {
  const numericValue = parseNumericTarget(value);
  const range = calculateQcRange(target);

  if (numericValue === null || !range) {
    return false;
  }

  return (
    numericValue >= range.min &&
    numericValue <= range.max
  );
}

export function isWithinTenPercent(value, target) {
  const numericValue = parseNumericTarget(value);
  const numericTarget = parseNumericTarget(target);

  if (numericValue === null || numericTarget === null) {
    return false;
  }

  const deviation = Math.abs(numericTarget) * 0.1;

  return (
    numericValue >= numericTarget - deviation &&
    numericValue <= numericTarget + deviation
  );
}

export function evaluateStatus({
  qcValue,
  qcTarget,
  knownSampleValue,
  knownSampleTarget,
}) {
  const qcPass = isWithinQcRange(qcValue, qcTarget);

  const samplePass = isWithinQcRange(
    knownSampleValue,
    knownSampleTarget,
  );

  if (qcPass && samplePass) {
    return "PASS";
  }

  if (qcPass) {
    return "QC PASS";
  }

  if (samplePass) {
    return "SAMPLE PASS";
  }

  return "FAIL";
}

export function getUserDisplayName(user) {
  if (!user) return "-";

  return (
    user.name ||
    user.fullName ||
    user.username ||
    user.email ||
    "-"
  );
}

export function formatValueWithRange(value, target, unit = "") {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  const range = formatQcRange(target);
  const formattedValue = strVal(value);
  const formattedUnit = unit ? ` ${unit}` : "";

  if (range === "-") {
    return `${formattedValue}${formattedUnit}`;
  }

  return `${formattedValue}${formattedUnit} (${range}${formattedUnit})`;
}

export function formatValueWithUnit(value, unit = "") {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  return `${strVal(value)}${unit ? ` ${unit}` : ""}`;
}
