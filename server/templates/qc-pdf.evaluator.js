
export const QC_SD_PERCENT = 14.78;

const QC_SD_FACTOR = QC_SD_PERCENT / 100;

// --------------------------------------------------
// Date Formatter
// --------------------------------------------------

export function formatDateDash(value) {
  if (!value) return "-";

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  return `${day}-${month}-${year}`;
}

// --------------------------------------------------
// Numeric Parser
// --------------------------------------------------

export function parseNumericTarget(input) {
  if (typeof input === "number" && Number.isFinite(input)) {
    return input;
  }

  if (typeof input !== "string") return null;

  const normalized = input.replace(/,/g, "").trim();
  const match = normalized.match(/-?\d+(?:\.\d+)?/);

  if (!match) return null;

  const number = Number(match[0]);

  return Number.isFinite(number) ? number : null;
}

// --------------------------------------------------
// QC Range Calculation
// Target ± 14.78%
// --------------------------------------------------

export function calculateQcRange(
  target,
  percent = QC_SD_PERCENT,
) {
  const value = parseNumericTarget(target);

  if (value === null) return null;

  const factor = Number(percent) / 100;

  if (!Number.isFinite(factor) || factor < 0) {
    return null;
  }

  const deviation = Math.abs(value) * factor;

  return {
    lower: Number((value - deviation).toFixed(2)),
    upper: Number((value + deviation).toFixed(2)),
  };
}

// --------------------------------------------------
// Format Range
// Example: 185 -> 157.66 - 212.34
// --------------------------------------------------

export function formatQcRange(
  target,
  percent = QC_SD_PERCENT,
) {
  const range = calculateQcRange(target, percent);

  if (!range) return "-";

  return `${range.lower.toFixed(2)} - ${range.upper.toFixed(2)}`;
}

// --------------------------------------------------
// Check Actual Result
// --------------------------------------------------

export function isWithinQcRange(
  target,
  actual,
  percent = QC_SD_PERCENT,
) {
  const actualValue = parseNumericTarget(actual);
  const range = calculateQcRange(target, percent);

  if (actualValue === null || !range) {
    return false;
  }

  return (
    actualValue >= range.lower &&
    actualValue <= range.upper
  );
}

// Compatibility for existing imports.
export function isWithinTenPercent(target, actual) {
  return isWithinQcRange(target, actual);
}

// --------------------------------------------------
// Evaluate QC Status
// --------------------------------------------------

export function evaluateStatus(
  qcTarget,
  qcActual,
  sampleTarget,
  sampleActual,
) {
  const qcOk = isWithinQcRange(qcTarget, qcActual);

  const sampleOk = isWithinQcRange(
    sampleTarget,
    sampleActual,
  );

  if (qcOk && sampleOk) return "PASS";

  if (qcOk && !sampleOk) return "QC PASS";

  if (!qcOk && sampleOk) return "SAMPLE PASS";

  return "FAIL";
}

// --------------------------------------------------
// User Display Name
// --------------------------------------------------

export function getUserDisplayName(userObj) {
  if (!userObj || typeof userObj !== "object") {
    return "-";
  }

  return (
    userObj.fullName ||
    userObj.name ||
    userObj.username ||
    userObj.email ||
    "-"
  );
}

// --------------------------------------------------
// String Formatter
// --------------------------------------------------

export function strVal(value, fallback = "-") {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return fallback;
  }

  return String(value);
}

// --------------------------------------------------
// Format Value + Range + Unit
// Example: 185 (157.66 - 212.34) mg/dL
// --------------------------------------------------

export function formatValueWithRange(
  value,
  unit,
  percent = QC_SD_PERCENT,
) {
  const numericValue = parseNumericTarget(value);

  if (numericValue === null) {
    return formatValueWithUnit(value, unit);
  }

  const range = formatQcRange(numericValue, percent);
  const unitText = strVal(unit, "");

  const formattedValue = Number.isInteger(numericValue)
    ? String(numericValue)
    : String(Number(numericValue.toFixed(2)));

  return `${formattedValue} (${range})${
    unitText ? ` ${unitText}` : ""
  }`;
}

// --------------------------------------------------
// Format Value + Unit
// --------------------------------------------------

export function formatValueWithUnit(value, unit) {
  const valueText = strVal(value);
  const unitText = strVal(unit, "");

  if (valueText === "-" || !unitText) {
    return valueText;
  }

  return `${valueText} ${unitText}`;
}
