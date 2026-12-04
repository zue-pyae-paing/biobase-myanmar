export function formatDateDash(value) {
  if (!value) return "-";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);

  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

export function parseNumericTarget(input) {
  if (typeof input === "number" && Number.isFinite(input)) return input;
  if (typeof input !== "string") return null;

  const match = input.match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
}

export function isWithinTenPercent(target, actual) {
  const t = parseNumericTarget(target);
  const a = parseNumericTarget(actual);
  if (t === null || a === null) return false;

  if (t === 0) {
    return Math.abs(a) <= 0.1;
  }

  const diffPercent = (Math.abs(a - t) / Math.abs(t)) * 100;
  return diffPercent <= 10;
}

export function evaluateStatus(qcTarget, qcActual, sampleTarget, sampleActual) {
  const qcOk = isWithinTenPercent(qcTarget, qcActual);
  const sampleOk = isWithinTenPercent(sampleTarget, sampleActual);

  if (qcOk && sampleOk) return "PASS";
  if (qcOk && !sampleOk) return "QC PASS";
  if (!qcOk && sampleOk) return "SAMPLE PASS";
  return "FAIL";
}

export function getUserDisplayName(userObj) {
  if (!userObj || typeof userObj !== "object") return "-";
  return (
    userObj.fullName || userObj.name || userObj.username || userObj.email || "-"
  );
}

export function strVal(val, fallback = "-") {
  if (val === null || val === undefined || val === "") return fallback;
  return String(val);
}