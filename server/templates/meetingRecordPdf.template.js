const COLORS = {
  primary: "#D71920",
  primaryLight: "#FCEBEC",
  text: "#242424",
  secondary: "#666666",
  muted: "#999999",
  border: "#E8E8E8",
  success: "#16803C",
  white: "#FFFFFF",
};

const PAGE = {
  left: 45,
  right: 45,
  top: 125,
  bottom: 55,
};

function getContentWidth(doc) {
  return doc.page.width - doc.page.margins.left - doc.page.margins.right;
}

function getBottom(doc) {
  return doc.page.height - doc.page.margins.bottom - 15;
}

function formatMonthTitle(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || "")) {
    return month || "";
  }

  const [year, monthNumber] = month.split("-");

  return `1.${Number(monthNumber)}.${year}`;
}

function formatMeetingDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const year = date.getUTCFullYear();

  return `${day}.${month}.${year}`;
}

// ============================================
// HEADER
// ============================================

function drawHeader(doc, month, total) {
  const x = PAGE.left;
  const width = getContentWidth(doc);

  doc.save();

  doc
    .font("Helvetica-Bold")
    .fontSize(21)
    .fillColor(COLORS.primary)
    .text("Bio Base Myanmar", x, 35, {
      width,
      align: "center",
      lineBreak: false,
    });

  doc
    .font("Helvetica")
    .fontSize(11)
    .fillColor(COLORS.secondary)
    .text(`Monthly Meeting Records (${formatMonthTitle(month)})`, x, 65, {
      width,
      align: "center",
      lineBreak: false,
    });

  doc.roundedRect(x, 94, width, 3, 1.5).fill(COLORS.primary);

  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor(COLORS.text)
    .text("MONTHLY REPORT", x, 108, {
      lineBreak: false,
    });

  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(COLORS.secondary)
    .text(`Total Meetings: ${total}`, x, 108, {
      width,
      align: "right",
      lineBreak: false,
    });

  doc.restore();

  // Content must always start below the header.
  doc.y = PAGE.top;
}

// ============================================
// FOOTER
// ============================================

function drawFooter(doc, pageNumber, totalPages) {
  const x = PAGE.left;
  const width = getContentWidth(doc);
  const y = doc.page.height - 34;

  doc.save();

  doc
    .moveTo(x, y - 10)
    .lineTo(x + width, y - 10)
    .lineWidth(0.6)
    .strokeColor(COLORS.border)
    .stroke();

  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor(COLORS.muted)
    .text("Bio Base Myanmar | Meeting Records", x, y, {
      width: width * 0.7,
      lineBreak: false,
    });

  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor(COLORS.secondary)
    .text(`Page ${pageNumber} of ${totalPages}`, x, y, {
      width,
      align: "right",
      lineBreak: false,
    });

  doc.restore();
}

// ============================================
// LAYOUT HELPERS
// ============================================

function ensureSpace(doc, requiredHeight = 30) {
  if (doc.y + requiredHeight > getBottom(doc)) {
    doc.addPage();
  }
}

function drawDivider(doc) {
  const x = PAGE.left;
  const width = getContentWidth(doc);

  doc
    .moveTo(x, doc.y)
    .lineTo(x + width, doc.y)
    .lineWidth(0.6)
    .strokeColor(COLORS.border)
    .stroke();

  doc.moveDown(1);
}

function writeSectionLabel(doc, label, x, width) {
  ensureSpace(doc, 25);

  doc
    .font("Helvetica-Bold")
    .fontSize(8)
    .fillColor(COLORS.secondary)
    .text(label, x, doc.y, {
      width,
    });

  doc.moveDown(0.4);
}

// ============================================
// MEETING CONTENT
// ============================================

function drawMeeting(doc, record, index) {
  const x = PAGE.left;
  const width = getContentWidth(doc);
  const contentX = x + 15;
  const contentWidth = width - 30;

  ensureSpace(doc, 75);

  // Meeting title and date on the same row
  const startY = doc.y;

  const dateWidth = 85;
  const titleWidth = contentWidth - dateWidth - 12;

  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .fillColor(COLORS.text)
    .text(record.title || "Untitled Meeting", contentX, startY, {
      width: titleWidth,
      lineGap: 2,
    });

  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(COLORS.primary)
    .text(
      formatMeetingDate(record.meetingDate),
      contentX + titleWidth + 12,
      startY,
      {
        width: dateWidth,
        align: "right",
        lineBreak: false,
      },
    );

  doc.moveDown(0.8);

  // Todo items first
  if (Array.isArray(record.todos) && record.todos.length > 0) {
    for (const todo of record.todos) {
      const todoText = String(todo.text || "").trim();

      if (!todoText) continue;

      ensureSpace(doc, 20);

      const itemY = doc.y + 4;
      const completed = Boolean(todo.completed);

      doc
        .save()
        .circle(contentX + 3, itemY, 3)
        .fill(completed ? COLORS.success : COLORS.muted)
        .restore();

      doc
        .font("Helvetica")
        .fontSize(9)
        .fillColor(completed ? COLORS.success : COLORS.text)
        .text(todoText, contentX + 13, doc.y, {
          width: contentWidth - 13,
          lineGap: 2,
        });

      doc.moveDown(0.25);
    }

    doc.moveDown(0.4);
  }

  // Notes after todos
  if (record.notes?.trim()) {
    ensureSpace(doc, 30);

    writeSectionLabel(doc, "Notes", contentX, contentWidth);

    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor(COLORS.text)
      .text(record.notes.trim(), contentX, doc.y, {
        width: contentWidth,
        lineGap: 3,
        paragraphGap: 3,
      });

    doc.moveDown(0.6);
  }

  doc.moveDown(0.5);

  drawDivider(doc);
}

// ============================================
// EMPTY STATE
// ============================================

function drawEmptyState(doc) {
  ensureSpace(doc, 80);

  doc.moveDown(2);

  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .fillColor(COLORS.secondary)
    .text("No Meeting Records Found", {
      width: getContentWidth(doc),
      align: "center",
    });

  doc.moveDown(0.5);

  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(COLORS.muted)
    .text("There are no meeting records for the selected month.", {
      width: getContentWidth(doc),
      align: "center",
    });
}

// ============================================
// MAIN PDF TEMPLATE
// ============================================

export function renderMonthlyMeetingPdf(doc, { month, records }) {
  const total = records.length;

  // First page header
  drawHeader(doc, month, total);

  // Header on every new page
  doc.on("pageAdded", () => {
    drawHeader(doc, month, total);
  });

  if (total === 0) {
    drawEmptyState(doc);
  } else {
    records.forEach((record, index) => {
      drawMeeting(doc, record, index);
    });
  }

  // Footer and page numbers
  const pageRange = doc.bufferedPageRange();
  const totalPages = pageRange.count;

  for (let index = 0; index < totalPages; index += 1) {
    doc.switchToPage(pageRange.start + index);

    drawFooter(doc, index + 1, totalPages);
  }

  if (totalPages > 0) {
    doc.switchToPage(pageRange.start + totalPages - 1);
  }
}
