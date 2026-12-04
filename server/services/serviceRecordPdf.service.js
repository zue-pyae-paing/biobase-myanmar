import PDFDocument from "pdfkit";
import fs from "node:fs";

const PAGE = {
  width: 595.28,
  height: 841.89,
  margin: 34,
};

const COLORS = {
  primary: "#D71920",
  primaryDark: "#A90F17",
  primaryLight: "#FCE8E9",
  text: "#202124",
  muted: "#666666",
  border: "#D9D9D9",
  light: "#F5F5F5",
  white: "#FFFFFF",
  yellow: "#F6C84A",
  green: "#23864A",
  blue: "#2563EB",
  red: "#DC2626",
};

const FONT = {
  regular: "Helvetica",
  bold: "Helvetica-Bold",
  italic: "Helvetica-Oblique",
  boldItalic: "Helvetica-BoldOblique",
};

const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2;

const safe = (value, fallback = "-") => {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  if (typeof value === "object" && value.toString) {
    return value.toString();
  }

  return String(value);
};

const getId = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id || value.id || value.instrumentId || "");
};

const getName = (value, fallback = "-") => {
  if (!value) return fallback;

  if (typeof value === "string") return value;

  return (
    value.name ||
    value.fullName ||
    value.username ||
    value.title ||
    fallback
  );
};

const getPrimaryEngineerName = (record) => {
  if (Array.isArray(record.engineerNames) && record.engineerNames.length > 0) {
    const first = String(record.engineerNames[0] || "").trim();
    if (first) return first;
  }

  const list = Array.isArray(record.engineerIds)
    ? record.engineerIds
    : Array.isArray(record.engineers)
      ? record.engineers
      : [];

  if (list.length > 0) {
    const firstName = getName(list[0], "").trim();
    if (firstName) return firstName;
  }

  const fallbackEngineer =
    record.firstEngineer || record.createdBy || record.createdByName;

  return getName(fallbackEngineer, "-");
};

const getSerialNo = (record) => {
  if (record.serialNo) return record.serialNo;
  if (record.serialNumber) return record.serialNumber;
  if (record.instrumentSerialNo) return record.instrumentSerialNo;
  if (record.customerInstrumentId?.serialNo) {
    return record.customerInstrumentId.serialNo;
  }

  const targetInstrumentId = getId(record.instrumentId);
  const customer =
    typeof record.customerId === "object" && record.customerId
      ? record.customerId
      : null;

  const customerInstruments = Array.isArray(customer?.instruments)
    ? customer.instruments
    : [];

  if (targetInstrumentId && customerInstruments.length > 0) {
    const matched = customerInstruments.find(
      (item) => getId(item.instrumentId) === targetInstrumentId,
    );
    if (matched?.serialNo) {
      return matched.serialNo;
    }
  }

  return "-";
};

const getDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getDateTime = (value) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const titleCase = (value) => {
  if (!value) return "-";

  return String(value)
    .replace(/[-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const getStatusBadgeStyle = (status) => {
  const normalized = String(status || "").toLowerCase();

  if (normalized === "completed") {
    return {
      bg: COLORS.green,
      textColor: COLORS.white,
      label: "Completed",
    };
  }

  if (normalized === "in_progress" || normalized === "in progress") {
    return {
      bg: COLORS.blue,
      textColor: COLORS.white,
      label: "In Progress",
    };
  }

  if (normalized === "cancelled" || normalized === "canceled") {
    return {
      bg: COLORS.red,
      textColor: COLORS.white,
      label: "Cancelled",
    };
  }

  if (normalized === "waiting-spare" || normalized === "waiting spare") {
    return {
      bg: COLORS.yellow,
      textColor: COLORS.text,
      label: "Waiting Spare",
    };
  }

  return {
    bg: COLORS.yellow,
    textColor: COLORS.text,
    label: titleCase(status || "In Progress"),
  };
};

const cleanFileName = (value) => {
  return String(value || "service-report")
    .replace(/[^a-zA-Z0-9-_]/g, "-")
    .replace(/-+/g, "-");
};

const truncateText = (doc, value, width, fontSize, font = FONT.regular) => {
  let text = safe(value, "");

  doc.font(font).fontSize(fontSize);

  if (doc.widthOfString(text) <= width) {
    return text;
  }

  while (text.length > 1 && doc.widthOfString(`${text}...`) > width) {
    text = text.slice(0, -1);
  }

  return `${text}...`;
};

const drawText = (doc, value, x, y, width, options = {}) => {
  const {
    font = FONT.regular,
    size = 8,
    color = COLORS.text,
    align = "left",
    maxHeight = 12,
    ellipsis = true,
  } = options;

  const text = ellipsis
    ? truncateText(doc, value, width, size, font)
    : safe(value, "");

  doc
    .font(font)
    .fontSize(size)
    .fillColor(color)
    .text(text, x, y, {
      width,
      height: maxHeight,
      align,
      lineBreak: false,
      ellipsis: false,
    });
};

const drawCenteredTextInBox = (
  doc,
  value,
  boxX,
  boxY,
  boxWidth,
  boxHeight,
  options = {},
) => {
  const {
    font = FONT.bold,
    size = 12,
    color = COLORS.white,
    yOffset = 0,
  } = options;

  const text = safe(value, "");
  doc.font(font).fontSize(size);

  const textWidth = doc.widthOfString(text);
  const textHeight = doc.currentLineHeight(true);

  const textX = boxX + (boxWidth - textWidth) / 2;
  const textY = boxY + (boxHeight - textHeight) / 2 + yOffset;

  doc
    .font(font)
    .fontSize(size)
    .fillColor(color)
    .text(text, textX, textY, {
      lineBreak: false,
    });
};

const drawWrappedTextInBox = (
  doc,
  value,
  boxX,
  boxY,
  boxWidth,
  boxHeight,
  options = {},
) => {
  const {
    font = FONT.regular,
    size = 7.8,
    color = COLORS.text,
  } = options;

  const text = safe(value, "-");
  doc.font(font).fontSize(size);

  const measuredHeight = doc.heightOfString(text, {
    width: boxWidth,
    align: "left",
  });

  const clampedHeight = Math.min(measuredHeight, boxHeight);
  const textY = boxY + Math.max(0, (boxHeight - clampedHeight) / 2 - 0.5);

  doc
    .font(font)
    .fontSize(size)
    .fillColor(color)
    .text(text, boxX, textY, {
      width: boxWidth,
      height: boxHeight,
      align: "left",
      lineBreak: true,
      ellipsis: true,
    });
};

const drawWrappedText = (doc, value, x, y, width, options = {}) => {
  const {
    font = FONT.regular,
    size = 7.6,
    color = COLORS.text,
    maxHeight = 36,
  } = options;

  const text = safe(value, "-");

  doc
    .font(font)
    .fontSize(size)
    .fillColor(color)
    .text(text, x, y, {
      width,
      height: maxHeight,
      align: "left",
      lineBreak: true,
      ellipsis: true,
    });
};

const drawRoundedRect = (doc, x, y, width, height, options = {}) => {
  const {
    fill = COLORS.white,
    stroke = COLORS.border,
    radius = 6,
    lineWidth = 0.8,
  } = options;

  doc
    .roundedRect(x, y, width, height, radius)
    .lineWidth(lineWidth)
    .fillAndStroke(fill, stroke);
};

const drawSectionHeader = (doc, title, x, y, width, height = 27) => {
  doc.roundedRect(x, y, width, height, 5).fill(COLORS.primary);

  doc.rect(x, y + height - 6, width, 6).fill(COLORS.primary);

  doc
    .font(FONT.bold)
    .fontSize(10)
    .fillColor(COLORS.white)
    .text(title, x + 12, y + 8, {
      width: width - 24,
      lineBreak: false,
    });
};

const drawSectionCard = (doc, title, x, y, width, height, options = {}) => {
  drawRoundedRect(doc, x, y, width, height, {
    fill: COLORS.white,
    stroke: COLORS.primary,
    radius: 6,
    lineWidth: 0.8,
  });

  drawSectionHeader(doc, title, x, y, width, options.headerHeight || 27);
};

const drawField = (doc, label, value, x, y, width, options = {}) => {
  const {
    labelWidth = 90,
    size = 8.2,
    height = 14,
    color = COLORS.text,
  } = options;

  drawText(doc, label, x, y, labelWidth, {
    font: FONT.bold,
    size,
    color,
    maxHeight: height,
  });

  drawText(doc, ":", x + labelWidth, y, 7, {
    font: FONT.bold,
    size,
    maxHeight: height,
  });

  drawText(doc, value, x + labelWidth + 10, y, width - labelWidth - 10, {
    font: FONT.regular,
    size,
    maxHeight: height,
  });
};

const drawTable = (
  doc,
  {
    x,
    y,
    width,
    columns,
    rows,
    rowHeight = 16,
    headerHeight = 18,
    maxRows = 4,
    emptyText = "No records",
  },
) => {
  const visibleRows = rows.slice(0, maxRows);
  const hasMore = rows.length > maxRows;

  doc.rect(x, y, width, headerHeight).fill(COLORS.light);

  let currentX = x;

  columns.forEach((column, index) => {
    const columnWidth = width * column.ratio;

    drawText(doc, column.title, currentX + 4, y + 5, columnWidth - 8, {
      font: FONT.bold,
      size: 7.1,
      align: column.align || "left",
      maxHeight: 10,
    });

    if (index > 0) {
      doc
        .moveTo(currentX, y)
        .lineTo(
          currentX,
          y + headerHeight + rowHeight * Math.max(visibleRows.length, 1),
        )
        .strokeColor(COLORS.border)
        .lineWidth(0.5)
        .stroke();
    }

    currentX += columnWidth;
  });

  doc
    .moveTo(x, y + headerHeight)
    .lineTo(x + width, y + headerHeight)
    .strokeColor(COLORS.border)
    .lineWidth(0.6)
    .stroke();

  const tableRows = visibleRows.length ? visibleRows : [{ empty: true }];

  tableRows.forEach((row, rowIndex) => {
    const rowY = y + headerHeight + rowIndex * rowHeight;

    if (rowIndex % 2 === 1) {
      doc.rect(x, rowY, width, rowHeight).fill("#FCFCFC");
    }

    if (row.empty) {
      drawText(doc, emptyText, x + 5, rowY + 4, width - 10, {
        size: 7,
        color: COLORS.muted,
        align: "center",
      });
    } else {
      let cellX = x;

      columns.forEach((column) => {
        const columnWidth = width * column.ratio;
        const value = row[column.key];

        drawText(doc, value, cellX + 4, rowY + 4, columnWidth - 8, {
          size: 7,
          align: column.align || "left",
          maxHeight: 10,
        });

        cellX += columnWidth;
      });
    }

    doc
      .moveTo(x, rowY + rowHeight)
      .lineTo(x + width, rowY + rowHeight)
      .strokeColor(COLORS.border)
      .lineWidth(0.5)
      .stroke();
  });

  const tableHeight = headerHeight + rowHeight * Math.max(visibleRows.length, 1);

  if (hasMore) {
    drawText(
      doc,
      `+ ${rows.length - maxRows} more`,
      x + 4,
      y + tableHeight + 2,
      width - 8,
      {
        size: 6.3,
        color: COLORS.muted,
      },
    );
  }

  return tableHeight;
};

/* -------------------------------------------------------
- HEADER
- ----------------------------------------------------- */

const drawBrandHeader = (doc, options = {}) => {
  const { logoPath } = options;

  const x = PAGE.margin;
  const y = 22;

  doc
    .moveTo(425, 0)
    .lineTo(PAGE.width, 0)
    .lineTo(PAGE.width, 88)
    .lineTo(493, 88)
    .closePath()
    .fill(COLORS.primary);

  doc
    .moveTo(455, 0)
    .lineTo(476, 0)
    .lineTo(425, 88)
    .lineTo(402, 88)
    .closePath()
    .fill("#E6E6E6");

  if (logoPath && fs.existsSync(logoPath)) {
    doc.image(logoPath, x, y, {
      fit: [145, 48],
    });
  } else {
    doc
      .font(FONT.bold)
      .fontSize(22)
      .fillColor(COLORS.primary)
      .text("BIOBASE Myanmar", x, y + 5, {
        lineBreak: false,
      });
  }

  doc
    .font(FONT.boldItalic)
    .fontSize(9.5)
    .fillColor(COLORS.text)
    .text(
      "Precision Lab Solutions & Reliable Technical Care",
      0,
      y + 40,
      {
        width: PAGE.width,
        align: "center",
        lineBreak: false,
      },
    );

  const titleBoxX = 150;
  const titleBoxY = 100;
  const titleBoxW = 290;
  const titleBoxH = 36;

  doc
    .roundedRect(titleBoxX, titleBoxY, titleBoxW, titleBoxH, 7)
    .fill(COLORS.primary);

  drawCenteredTextInBox(
    doc,
    "SERVICE REPORT",
    titleBoxX,
    titleBoxY,
    titleBoxW,
    titleBoxH,
    {
      font: FONT.bold,
      size: 18.5,
      color: COLORS.white,
      yOffset: 2,
    },
  );

  drawRoundedRect(doc, 447, 100, 114, 37, {
    fill: COLORS.light,
    stroke: COLORS.border,
    radius: 5,
  });

  drawText(doc, "Service ID", 455, 108, 42, {
    font: FONT.bold,
    size: 6.8,
  });

  drawText(doc, ":", 497, 108, 5, {
    size: 6.8,
  });

  drawText(doc, options.serviceCode, 503, 108, 52, {
    size: 6.4,
  });

  drawText(doc, "Date", 455, 122, 42, {
    font: FONT.bold,
    size: 6.8,
  });

  drawText(doc, ":", 497, 122, 5, {
    size: 6.8,
  });

  drawText(doc, options.reportDate, 503, 122, 52, {
    size: 6.4,
  });
};

/* -------------------------------------------------------
- CUSTOMER / INSTRUMENT
- ----------------------------------------------------- */

const drawInformationCards = (doc, record) => {
  const y = 149;
  const gap = 12;
  const cardWidth = (CONTENT_WIDTH - gap) / 2;
  const cardHeight = 112;

  const customer = record.customerId || {};
  const instrument = record.instrumentId || {};

  drawSectionCard(
    doc,
    "Customer Information",
    PAGE.margin,
    y,
    cardWidth,
    cardHeight,
  );

  const leftX = PAGE.margin + 10;
  const fieldWidth = cardWidth - 20;

  drawField(
    doc,
    "Customer Name",
    record.customerName || getName(customer),
    leftX,
    y + 35,
    fieldWidth,
    {
      labelWidth: 91,
      size: 8,
    },
  );

  drawField(
    doc,
    "Phone",
    record.customerPhone || customer.phone || customer.phoneNumber,
    leftX,
    y + 54,
    fieldWidth,
    {
      labelWidth: 91,
      size: 8,
    },
  );

  drawField(
    doc,
    "Address",
    record.customerAddress ||
      [customer.address, customer.city].filter(Boolean).join(", "),
    leftX,
    y + 73,
    fieldWidth,
    {
      labelWidth: 91,
      size: 7.5,
    },
  );

  const rightX = PAGE.margin + cardWidth + gap;

  drawSectionCard(
    doc,
    "Instrument Information",
    rightX,
    y,
    cardWidth,
    cardHeight,
  );

  const instrumentX = rightX + 10;

  drawField(
    doc,
    "Instrument Name",
    record.instrumentName || getName(instrument),
    instrumentX,
    y + 35,
    fieldWidth,
    {
      labelWidth: 91,
      size: 8,
    },
  );

  drawField(
    doc,
    "Brand",
    record.instrumentBrand || instrument.brand,
    instrumentX,
    y + 54,
    fieldWidth,
    {
      labelWidth: 91,
      size: 8,
    },
  );

  drawField(doc, "Serial No", getSerialNo(record), instrumentX, y + 73, fieldWidth, {
    labelWidth: 91,
    size: 8,
  });

  const statusMeta = getStatusBadgeStyle(record.status);
  const statusRowY = y + 92;

  drawText(doc, "Status", instrumentX, statusRowY, 91, {
    font: FONT.bold,
    size: 8,
  });

  drawText(doc, ":", instrumentX + 91, statusRowY, 7, {
    font: FONT.bold,
    size: 8,
  });

  const badgeFont = FONT.bold;
  const badgeFontSize = 7.2;
  doc.font(badgeFont).fontSize(badgeFontSize);

  const maxBadgeWidth = cardWidth - 112;
  const badgeLabel = truncateText(
    doc,
    statusMeta.label,
    maxBadgeWidth - 18,
    badgeFontSize,
    badgeFont,
  );
  const badgeWidth = Math.max(
    46,
    Math.min(doc.widthOfString(badgeLabel) + 18, maxBadgeWidth),
  );
  const badgeHeight = 16;
  const badgeX = instrumentX + 101;
  const badgeY = statusRowY - 2.5;

  doc
    .roundedRect(badgeX, badgeY, badgeWidth, badgeHeight, 8)
    .fill(statusMeta.bg);

  drawCenteredTextInBox(
    doc,
    badgeLabel,
    badgeX,
    badgeY,
    badgeWidth,
    badgeHeight,
    {
      font: badgeFont,
      size: badgeFontSize,
      color: statusMeta.textColor,
      yOffset: 1.5,
    },
  );
};

/* -------------------------------------------------------
- SERVICE DETAILS
- ----------------------------------------------------- */

const drawServiceDetails = (doc, record) => {
  const x = PAGE.margin;
  const y = 270;
  const width = CONTENT_WIDTH;

  const innerX = x + 10;
  const innerWidth = width - 20;
  const labelWidth = 135;
  const valueX = innerX + labelWidth + 12;
  const valueWidth = innerWidth - labelWidth - 12;

  const rows = [
    {
      label: "Start Time",
      value: getDateTime(record.startTime || record.serviceDate || record.createdAt),
      height: 22,
      wrap: false,
    },
    {
      label: "End Time",
      value: getDateTime(record.endTime),
      height: 22,
      wrap: false,
    },
    {
      label: "Service Type",
      value: titleCase(record.serviceType || record.type),
      height: 22,
      wrap: false,
    },
    {
      label: "Customer Complain",
      value:
        record.complain ||
        record.problemDescription ||
        record.complaint ||
        record.problem ||
        "-",
      height: 40,
      wrap: true,
    },
    {
      label: "Action Taken",
      value:
        record.actionTaken ||
        record.workPerformed ||
        record.solution ||
        "-",
      height: 40,
      wrap: true,
    },
  ];

  const totalRowsHeight = rows.reduce((sum, r) => sum + r.height, 0);
  const height = 28 + totalRowsHeight + 4;

  drawSectionCard(doc, "Service Details", x, y, width, height);

  let currentY = y + 28;

  rows.forEach((row, index) => {
    drawText(doc, row.label, innerX, currentY + 6, labelWidth, {
      font: FONT.bold,
      size: 7.9,
    });

    drawText(doc, ":", innerX + labelWidth, currentY + 6, 7, {
      font: FONT.bold,
      size: 7.9,
    });

    if (row.wrap) {
      drawWrappedText(doc, row.value, valueX, currentY + 6, valueWidth, {
        size: 7.5,
        maxHeight: row.height - 9,
      });
    } else {
      drawText(doc, row.value, valueX, currentY + 6, valueWidth, {
        size: 7.7,
        maxHeight: row.height - 8,
      });
    }

    currentY += row.height;

    if (index !== rows.length - 1) {
      doc
        .moveTo(x + 1, currentY)
        .lineTo(x + width - 1, currentY)
        .strokeColor(COLORS.border)
        .lineWidth(0.45)
        .stroke();
    }
  });

  return y + height;
};

/* -------------------------------------------------------
- ENGINEERS / SPARE PARTS
- ----------------------------------------------------- */

const getEngineers = (record) => {
  const engineers = Array.isArray(record.engineerIds)
    ? record.engineerIds
    : Array.isArray(record.engineers)
      ? record.engineers
      : [];

  return engineers.map((engineer, index) => ({
    no: String(index + 1),
    name: getName(engineer),
    role: titleCase(engineer.role || engineer.position || "Engineer"),
  }));
};

const getSpareParts = (record) => {
  const parts = Array.isArray(record.partsReplaced)
    ? record.partsReplaced
    : Array.isArray(record.spareParts)
      ? record.spareParts
      : [];

  return parts.map((part, index) => ({
    no: String(index + 1),
    name: safe(part.partName || part.name || part.itemName),
    note: safe(part.note || part.partNumber || part.code || "-"),
    qty: safe(part.quantity ?? part.qty ?? 1),
  }));
};

const drawEngineersAndParts = (doc, record, topY = 456) => {
  const y = topY;
  const gap = 12;
  const cardWidth = (CONTENT_WIDTH - gap) / 2;
  const cardHeight = 112;

  const engineers = getEngineers(record);
  const parts = getSpareParts(record);

  drawSectionCard(
    doc,
    "Engineers Involved",
    PAGE.margin,
    y,
    cardWidth,
    cardHeight,
  );

  drawTable(doc, {
    x: PAGE.margin + 1,
    y: y + 27,
    width: cardWidth - 2,
    columns: [
      { key: "no", title: "No.", ratio: 0.14, align: "center" },
      { key: "name", title: "Engineer Name", ratio: 0.51 },
      { key: "role", title: "Role", ratio: 0.35 },
    ],
    rows: engineers,
    maxRows: 4,
    rowHeight: 14.5,
    headerHeight: 16.5,
    emptyText: "No engineer assigned",
  });

  const rightX = PAGE.margin + cardWidth + gap;

  drawSectionCard(
    doc,
    "Spare Parts Used",
    rightX,
    y,
    cardWidth,
    cardHeight,
  );

  drawTable(doc, {
    x: rightX + 1,
    y: y + 27,
    width: cardWidth - 2,
    columns: [
      { key: "no", title: "No.", ratio: 0.12, align: "center" },
      { key: "name", title: "Part Name", ratio: 0.42 },
      { key: "note", title: "Note", ratio: 0.28 },
      { key: "qty", title: "Qty", ratio: 0.18, align: "center" },
    ],
    rows: parts,
    maxRows: 4,
    rowHeight: 14.5,
    headerHeight: 16.5,
    emptyText: "No spare parts used",
  });

  return y + cardHeight;
};

/* -------------------------------------------------------
- RECOMMENDATION
- ----------------------------------------------------- */

const drawRecommendation = (doc, record, topY = 578) => {
  const x = PAGE.margin;
  const y = topY;
  const width = CONTENT_WIDTH;
  const height = 62;

  drawSectionCard(doc, "Recommendation", x, y, width, height);

  const bodyY = y + 28;
  const bodyHeight = height - 29;

  doc
    .rect(x + 1, bodyY, width - 2, bodyHeight)
    .fill(COLORS.primaryLight);

  const barHeight = 24;
  const barY = bodyY + (bodyHeight - barHeight) / 2;
  doc.rect(x + 15, barY, 3, barHeight).fill(COLORS.primary);

  const circleRadius = 9;
  const circleX = x + 39;
  const circleY = bodyY + bodyHeight / 2;
  doc.circle(circleX, circleY, circleRadius).fill(COLORS.primary);

  drawCenteredTextInBox(
    doc,
    "✓",
    circleX - circleRadius,
    circleY - circleRadius,
    circleRadius * 2,
    circleRadius * 2,
    {
      font: FONT.bold,
      size: 9.5,
      color: COLORS.white,
      yOffset: 1,
    },
  );

  const recommendation =
    record.recommendation ||
    record.recommendations ||
    "No recommendation provided.";

  drawWrappedTextInBox(
    doc,
    recommendation,
    x + 57,
    bodyY + 3,
    width - 72,
    bodyHeight - 6,
    {
      size: 7.8,
      color: COLORS.text,
    },
  );

  return y + height;
};

/* -------------------------------------------------------
- SIGNATURES / FOOTER
- ----------------------------------------------------- */

const drawSignature = (
  doc,
  {
    x,
    y,
    width,
    title,
    subtitle,
    signaturePath,
  },
) => {
  if (signaturePath && fs.existsSync(signaturePath)) {
    doc.image(signaturePath, x + 35, y - 24, {
      fit: [width - 70, 28],
      align: "center",
    });
  }

  doc
    .moveTo(x + 10, y + 8)
    .lineTo(x + width - 10, y + 8)
    .strokeColor(COLORS.text)
    .lineWidth(0.7)
    .stroke();

  drawText(doc, title, x + 5, y + 14, width - 10, {
    font: FONT.bold,
    size: 8.5,
    align: "center",
  });

  drawText(doc, subtitle, x + 5, y + 29, width - 10, {
    size: 7.8,
    color: COLORS.text,
    align: "center",
  });
};

const drawCompanyStamp = (doc, options = {}) => {
  const { stampPath } = options;

  if (!stampPath || !fs.existsSync(stampPath)) {
    return;
  }

  const centerX = PAGE.width / 2;
  const centerY = 728;

  doc.image(stampPath, centerX - 36, centerY - 36, {
    fit: [72, 72],
  });
};

const drawFooter = (doc) => {
  const y = 805;

  doc
    .moveTo(0, y)
    .lineTo(PAGE.width, y)
    .lineTo(PAGE.width, PAGE.height)
    .lineTo(0, PAGE.height)
    .closePath()
    .fill(COLORS.primary);

  doc
    .moveTo(0, y + 7)
    .lineTo(190, y + 25)
    .lineTo(380, y + 18)
    .lineTo(PAGE.width, y + 5)
    .lineWidth(5)
    .strokeColor("#E5E5E5")
    .stroke();

  doc
    .font(FONT.boldItalic)
    .fontSize(9)
    .fillColor(COLORS.white)
    .text("Your Laboratory Equipment, Our Priority", 260, 825, {
      width: 300,
      align: "right",
      lineBreak: false,
    });
};

/* -------------------------------------------------------
- MAIN PDF GENERATOR
- ----------------------------------------------------- */

export const createServiceRecordPdf = (record, response, options = {}) => {
  const serviceCode = safe(record.serviceCode, "SERVICE-REPORT");

  const fileName = `${cleanFileName(serviceCode)}.pdf`;

  const doc = new PDFDocument({
    size: "A4",
    layout: "portrait",
    margins: {
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
    },
    bufferPages: false,
    autoFirstPage: true,
    compress: true,
  });

  response.setHeader("Content-Type", "application/pdf");
  response.setHeader(
    "Content-Disposition",
    `attachment; filename="${fileName}"`,
  );
  response.setHeader("Cache-Control", "no-store");

  doc.on("error", (error) => {
    console.error("Service Record PDF Error:", error);

    if (!response.headersSent) {
      response.status(500).end("Failed to generate PDF");
    } else {
      response.end();
    }
  });

  doc.pipe(response);

  drawBrandHeader(doc, {
    serviceCode,
    reportDate: getDate(record.createdAt || new Date()),
    logoPath: options.logoPath,
  });

  drawInformationCards(doc, record);

  const afterServiceDetailsY = drawServiceDetails(doc, record);
  const afterEngineersAndPartsY = drawEngineersAndParts(
    doc,
    record,
    afterServiceDetailsY + 10,
  );
  drawRecommendation(doc, record, afterEngineersAndPartsY + 10);

  const primaryEngineerName = getPrimaryEngineerName(record);
  const customer = record.customerId || {};

  const customerContactPerson =
    record.customerContactPerson ||
    customer.contactPerson ||
    record.customerName ||
    getName(customer);

  drawSignature(doc, {
    x: 35,
    y: 730,
    width: 180,
    title: "Prepared By",
    subtitle: primaryEngineerName,
    signaturePath: options.engineerSignaturePath,
  });

  drawCompanyStamp(doc, {
    stampPath: options.stampPath,
  });

  drawSignature(doc, {
    x: 380,
    y: 730,
    width: 180,
    title: "Customer Approval",
    subtitle: customerContactPerson,
    signaturePath: options.customerSignaturePath,
  });

  drawFooter(doc);

  doc.end();

  return doc;
};