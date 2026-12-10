
import PDFDocument from "pdfkit";

import {
  evaluateStatus,
  strVal,
  formatValueWithRange,
  formatValueWithUnit,
} from "./qc-pdf.evaluator.js";

// --------------------------------------------------
// Colors
// --------------------------------------------------

const COLORS = {
  primary: "#D71920",
  primaryDark: "#A61116",
  primarySoft: "#FFF1F2",
  primaryBorder: "#FECDD3",
  ink: "#1E293B",
  muted: "#64748B",
  border: "#CBD5E1",
  borderStrong: "#94A3B8",
  surface: "#FFFFFF",
  surfaceAlt: "#F8FAFC",
  sampleSoft: "#FFF7ED",
  sampleDark: "#9A3412",
  sampleBorder: "#EA5800",
};

// --------------------------------------------------
// Status Badge
// --------------------------------------------------

function getBadgeTheme(status) {
  switch (status) {
    case "PASS":
      return {
        bg: COLORS.primary,
        border: COLORS.primary,
        text: "#FFFFFF",
      };

    case "QC PASS":
      return {
        bg: COLORS.primarySoft,
        border: COLORS.primary,
        text: COLORS.primaryDark,
      };

    case "SAMPLE PASS":
      return {
        bg: COLORS.sampleSoft,
        border: COLORS.sampleBorder,
        text: COLORS.sampleDark,
      };

    default:
      return {
        bg: COLORS.ink,
        border: COLORS.ink,
        text: "#FFFFFF",
      };
  }
}

function drawStatusBadge(doc, x, y, status) {
  const theme = getBadgeTheme(status);

  doc.save();
  doc.font("Helvetica-Bold").fontSize(7.5);

  const textWidth = doc.widthOfString(status);
  const badgeW = textWidth + 14;
  const badgeH = 14;

  doc
    .roundedRect(x - badgeW, y, badgeW, badgeH, 4)
    .fillAndStroke(theme.bg, theme.border);

  doc
    .fillColor(theme.text)
    .text(status, x - badgeW, y + 3.5, {
      width: badgeW,
      align: "center",
      lineBreak: false,
    });

  doc.restore();
}

// --------------------------------------------------
// PDF Generator
// --------------------------------------------------

export function buildPdfBufferWithPdfKit({
  category,
  productName,
  lotNo,
  assemblyDate,
  qcRecords,
  programParameters,
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      bufferPages: true,
      margins: {
        top: 22,
        bottom: 26,
        left: 28,
        right: 28,
      },
    });

    const chunks = [];

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const pageWidth = doc.page.width;
    const contentLeft = doc.page.margins.left;
    const contentRight =
      pageWidth - doc.page.margins.right;
    const contentWidth = contentRight - contentLeft;
    const bottomLimit =
      doc.page.height - doc.page.margins.bottom;

    // ----------------------------------------------
    // Page Space Helper
    // ----------------------------------------------

    const ensureSpace = (height) => {
      if (doc.y + height > bottomLimit) {
        doc.addPage();
        doc.y = doc.page.margins.top;
      }
    };

    // ----------------------------------------------
    // Header
    // ----------------------------------------------

    doc.y = doc.page.margins.top;

    doc
      .roundedRect(contentLeft, doc.y, contentWidth, 4, 2)
      .fill(COLORS.primary);

    doc.y += 9;

    doc
      .fillColor(COLORS.primary)
      .font("Helvetica-Bold")
      .fontSize(14.5)
      .text(
        "Biobase Myanmar QC Record",
        contentLeft,
        doc.y,
        {
          width: contentWidth,
          align: "center",
          lineBreak: false,
        },
      );

    doc.y += 17;

    const pillText = strVal(category, "Biochemistry");

    doc.font("Helvetica-Bold").fontSize(7.8);

    const pillW = Math.max(
      doc.widthOfString(pillText) + 20,
      72,
    );

    const pillH = 13.5;
    const pillX =
      contentLeft + (contentWidth - pillW) / 2;

    doc
      .roundedRect(pillX, doc.y, pillW, pillH, 6.5)
      .fillAndStroke(
        COLORS.primarySoft,
        COLORS.primary,
      );

    doc
      .fillColor(COLORS.primaryDark)
      .text(pillText, pillX, doc.y + 3, {
        width: pillW,
        align: "center",
        lineBreak: false,
      });

    doc.y += pillH + 8;

    // ----------------------------------------------
    // Lot Information
    // ----------------------------------------------

    const lotRows = [
      ["Product Name:", strVal(productName)],
      ["Lot No:", strVal(lotNo)],
      ["Assembly Date:", strVal(assemblyDate)],
    ];

    const lotRowH = 16.5;
    const lotCardH = lotRows.length * lotRowH;
    const labelColW = 98;

    ensureSpace(lotCardH + 6);

    const lotStartY = doc.y;

    doc
      .roundedRect(
        contentLeft,
        lotStartY,
        contentWidth,
        lotCardH,
        5,
      )
      .fill(COLORS.surface);

    lotRows.forEach(([label, value], index) => {
      const rowY = lotStartY + index * lotRowH;

      doc
        .rect(
          contentLeft,
          rowY,
          labelColW,
          lotRowH,
        )
        .fill(COLORS.primarySoft);

      doc
        .moveTo(contentLeft, rowY)
        .lineTo(contentRight, rowY)
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();

      doc
        .moveTo(contentLeft + labelColW, rowY)
        .lineTo(
          contentLeft + labelColW,
          rowY + lotRowH,
        )
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();

      doc
        .fillColor(COLORS.primaryDark)
        .font("Helvetica-Bold")
        .fontSize(8.2)
        .text(label, contentLeft + 7, rowY + 4.5, {
          width: labelColW - 12,
          lineBreak: false,
        });

      doc
        .fillColor(COLORS.ink)
        .font("Helvetica-Bold")
        .fontSize(8.2)
        .text(
          value,
          contentLeft + labelColW + 8,
          rowY + 4.5,
          {
            width: contentWidth - labelColW - 14,
            lineBreak: false,
          },
        );
    });

    doc
      .roundedRect(
        contentLeft,
        lotStartY,
        contentWidth,
        lotCardH,
        5,
      )
      .lineWidth(0.9)
      .strokeColor(COLORS.borderStrong)
      .stroke();

    doc.y = lotStartY + lotCardH + 8;

    // ----------------------------------------------
    // QC Records
    // ----------------------------------------------

    (qcRecords || []).forEach((rec, index) => {
      const status = evaluateStatus(
        rec.qcValue,
        rec.qcResult,
        rec.knownSampleValue,
        rec.knownSampleResult,
      );

      const precisionStr =
        Array.isArray(rec.precision) &&
        rec.precision.length > 0
          ? rec.precision.join(", ")
          : "-";

      const testedByStr = strVal(rec.testedBy);
      const remarksStr = strVal(rec.remarks);

      const headerH = 19;
      const thH = 20;
      const tdH = 24;
      const subRowH = 16;

      doc.font("Helvetica").fontSize(7.8);

      const remarkTextW = contentWidth - 72;

      const remarkHeight = Math.max(
        15.5,
        doc.heightOfString(remarksStr, {
          width: remarkTextW,
        }) + 7,
      );

      const totalCardH =
        headerH +
        thH +
        tdH +
        subRowH +
        remarkHeight;

      ensureSpace(totalCardH + 6);

      const cardX = contentLeft;
      const cardY = doc.y;

      doc
        .roundedRect(
          cardX,
          cardY,
          contentWidth,
          totalCardH,
          5,
        )
        .fill(COLORS.surface);

      doc
        .rect(
          cardX,
          cardY,
          contentWidth,
          headerH,
        )
        .fill(COLORS.surfaceAlt);

      // Test Header
      const testDateStr = strVal(
        rec.qcDate || assemblyDate,
      );

      doc
        .fillColor(COLORS.ink)
        .font("Helvetica-Bold")
        .fontSize(8.8)
        .text(
          `Test #${index + 1}`,
          cardX + 9,
          cardY + 5,
          {
            continued: true,
            lineBreak: false,
          },
        );

      doc
        .fillColor(COLORS.primary)
        .text("  |  ", {
          continued: true,
          lineBreak: false,
        });

      doc
        .fillColor(COLORS.ink)
        .text(testDateStr, {
          lineBreak: false,
        });

      drawStatusBadge(
        doc,
        cardX + contentWidth - 7,
        cardY + 2.5,
        status,
      );

      // --------------------------------------------
      // QC Values Table
      // --------------------------------------------

      const metricsY = cardY + headerH;
      const colW = contentWidth / 4;

      const headers = [
        "QC Value",
        "QC Result",
        "Known Sample",
        "Known Result",
      ];

      const values = [
        formatValueWithRange(
          rec.qcValue,
          rec.unit,
        ),

        formatValueWithUnit(
          rec.qcResult,
          rec.unit,
        ),

        formatValueWithRange(
          rec.knownSampleValue,
          rec.unit,
        ),

        formatValueWithUnit(
          rec.knownSampleResult,
          rec.unit,
        ),
      ];

      headers.forEach((header, columnIndex) => {
        const cellX = cardX + columnIndex * colW;

        // Header Cell
        doc
          .rect(cellX, metricsY, colW, thH)
          .fill(COLORS.primarySoft);

        doc
          .rect(cellX, metricsY, colW, thH)
          .lineWidth(0.5)
          .strokeColor(COLORS.border)
          .stroke();

        doc
          .fillColor(COLORS.primaryDark)
          .font("Helvetica-Bold")
          .fontSize(7.4)
          .text(
            header,
            cellX + 2,
            metricsY + 5.5,
            {
              width: colW - 4,
              align: "center",
              lineBreak: false,
            },
          );

        // Value Cell
        const valueY = metricsY + thH;

        doc
          .rect(cellX, valueY, colW, tdH)
          .lineWidth(0.5)
          .strokeColor(COLORS.border)
          .stroke();

        doc
          .fillColor(COLORS.ink)
          .font(
            columnIndex < 2
              ? "Helvetica-Bold"
              : "Helvetica",
          )
          .fontSize(6.6)
          .text(
            values[columnIndex],
            cellX + 2,
            valueY + 7,
            {
              width: colW - 4,
              align: "center",
              lineBreak: false,
            },
          );
      });

      // --------------------------------------------
      // Precision / Tested By
      // --------------------------------------------

      const subY = metricsY + thH + tdH;
      const subLabelW = 58;
      const subValueW =
        (contentWidth - subLabelW * 2) / 2;

      const subCells = [
        {
          x: cardX,
          w: subLabelW,
          bg: COLORS.surfaceAlt,
          bold: true,
          text: "Precision:",
        },
        {
          x: cardX + subLabelW,
          w: subValueW,
          bg: COLORS.surface,
          bold: false,
          text: precisionStr,
        },
        {
          x: cardX + subLabelW + subValueW,
          w: subLabelW,
          bg: COLORS.surfaceAlt,
          bold: true,
          text: "Tested By:",
        },
        {
          x: cardX + subLabelW * 2 + subValueW,
          w: subValueW,
          bg: COLORS.surface,
          bold: false,
          text: testedByStr,
        },
      ];

      subCells.forEach((cell) => {
        doc
          .rect(cell.x, subY, cell.w, subRowH)
          .fill(cell.bg);

        doc
          .rect(cell.x, subY, cell.w, subRowH)
          .lineWidth(0.5)
          .strokeColor(COLORS.border)
          .stroke();

        doc
          .fillColor(COLORS.ink)
          .font(
            cell.bold
              ? "Helvetica-Bold"
              : "Helvetica",
          )
          .fontSize(7.6)
          .text(
            cell.text,
            cell.x + 5,
            subY + 4.2,
            {
              width: cell.w - 10,
              lineBreak: false,
            },
          );
      });

      // --------------------------------------------
      // Remarks
      // --------------------------------------------

      const remarksY = subY + subRowH;

      doc
        .rect(
          cardX,
          remarksY,
          subLabelW,
          remarkHeight,
        )
        .fill(COLORS.surfaceAlt);

      doc
        .rect(
          cardX + subLabelW,
          remarksY,
          contentWidth - subLabelW,
          remarkHeight,
        )
        .fill("#FFFDFD");

      doc
        .rect(
          cardX,
          remarksY,
          subLabelW,
          remarkHeight,
        )
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();

      doc
        .rect(
          cardX + subLabelW,
          remarksY,
          contentWidth - subLabelW,
          remarkHeight,
        )
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();

      doc
        .fillColor(COLORS.ink)
        .font("Helvetica-Bold")
        .fontSize(7.6)
        .text(
          "Remarks:",
          cardX + 5,
          remarksY + 4.2,
          {
            width: subLabelW - 8,
            lineBreak: false,
          },
        );

      doc
        .fillColor(COLORS.ink)
        .font("Helvetica")
        .fontSize(7.6)
        .text(
          remarksStr,
          cardX + subLabelW + 5,
          remarksY + 4.2,
          {
            width: contentWidth - subLabelW - 10,
          },
        );

      // Card Border
      doc
        .roundedRect(
          cardX,
          cardY,
          contentWidth,
          totalCardH,
          5,
        )
        .lineWidth(0.9)
        .strokeColor(COLORS.borderStrong)
        .stroke();

      doc
        .rect(cardX, cardY, 3.5, totalCardH)
        .fill(COLORS.primary);

      doc.y = cardY + totalCardH + 7;
    });

    // ----------------------------------------------
    // Program Parameters
    // ----------------------------------------------

    if (
      Array.isArray(programParameters) &&
      programParameters.length > 0
    ) {
      ensureSpace(20);

      doc
        .roundedRect(
          contentLeft,
          doc.y,
          contentWidth,
          16,
          4,
        )
        .fill(COLORS.primary);

      doc
        .fillColor("#FFFFFF")
        .font("Helvetica-Bold")
        .fontSize(8.2)
        .text(
          "Program Parameters",
          contentLeft + 9,
          doc.y + 4,
          {
            lineBreak: false,
          },
        );

      doc.y += 20;

      programParameters.forEach((program) => {
        const rowH = 13.5;
        const gridH = rowH * 4 + 4;
        const bottomRowH = 16;
        const cardH = gridH + bottomRowH;

        ensureSpace(cardH + 6);

        const px = contentLeft;
        const py = doc.y;

        doc
          .roundedRect(
            px,
            py,
            contentWidth,
            cardH,
            5,
          )
          .fill(COLORS.surface);

        const pairs = [
          ["Pri. Wave:", strVal(program.priWave)],
          ["Sen. Wave:", strVal(program.senWave)],
          ["Temp:", `${strVal(program.temperature)}°C`],
          ["Zero Setting:", strVal(program.zeroSetting)],
          [
            "Start / End:",
            `${strVal(program.startPoint)} / ${strVal(program.endPoint)}`,
          ],
          ["Sample Vol:", strVal(program.sampleVolume)],
          ["R1 Vol:", strVal(program.r1Vol)],
          ["R2 Vol:", strVal(program.r2Vol, "0")],
        ];

        const halfW = contentWidth / 2;

        pairs.forEach(([key, value], index) => {
          const column = index % 2;
          const row = Math.floor(index / 2);

          const cellX = px + column * halfW + 8;
          const cellY = py + 2 + row * rowH;

          doc
            .fillColor(COLORS.muted)
            .font("Helvetica-Bold")
            .fontSize(7.4)
            .text(
              `${key} `,
              cellX,
              cellY + 2.5,
              {
                width: halfW - 12,
                lineBreak: false,
              },
            );

          const keyW = doc.widthOfString(`${key} `);

          doc
            .fillColor(COLORS.ink)
            .font("Helvetica-Bold")
            .fontSize(7.4)
            .text(
              value,
              cellX + keyW,
              cellY + 2.5,
              {
                width: halfW - 12 - keyW,
                lineBreak: false,
              },
            );
        });

        // Method and Unit Row
        const bottomY = py + gridH;

        doc
          .rect(
            px,
            bottomY,
            contentWidth,
            bottomRowH,
          )
          .fill(COLORS.surfaceAlt);

        doc
          .moveTo(px, bottomY)
          .lineTo(px + contentWidth, bottomY)
          .lineWidth(0.5)
          .strokeColor(COLORS.primaryBorder)
          .stroke();

        const methodValue = strVal(program.method);
        const unitValue = strVal(program.unit);

        doc
          .fillColor(COLORS.muted)
          .font("Helvetica-Bold")
          .fontSize(7.4)
          .text(
            "Method: ",
            px + 8,
            bottomY + 4,
            {
              continued: true,
              lineBreak: false,
            },
          );

        doc
          .fillColor(COLORS.primaryDark)
          .font("Helvetica-Bold")
          .fontSize(7.4)
          .text(methodValue, {
            lineBreak: false,
          });

        doc
          .fillColor(COLORS.muted)
          .font("Helvetica-Bold")
          .fontSize(7.4)
          .text(
            "Unit: ",
            px + halfW + 8,
            bottomY + 4,
            {
              continued: true,
              lineBreak: false,
            },
          );

        doc
          .fillColor(COLORS.primary)
          .font("Helvetica-Bold")
          .fontSize(7.4)
          .text(unitValue, {
            lineBreak: false,
          });

        doc
          .roundedRect(
            px,
            py,
            contentWidth,
            cardH,
            5,
          )
          .lineWidth(0.8)
          .strokeColor(COLORS.primaryBorder)
          .stroke();

        doc
          .rect(px, py, 3.5, cardH)
          .fill(COLORS.primaryDark);

        doc.y = py + cardH + 6;
      });
    }

    // ----------------------------------------------
    // Page Footers
    // ----------------------------------------------

    const pageRange = doc.bufferedPageRange();

    for (let index = 0; index < pageRange.count; index++) {
      doc.switchToPage(index);

      const footerY = doc.page.height - 17;

      doc
        .fillColor(COLORS.muted)
        .font("Helvetica")
        .fontSize(7.2)
        .text(
          `Biobase Myanmar · Lot ${strVal(lotNo)}`,
          contentLeft,
          footerY,
          {
            width: contentWidth / 2,
            align: "left",
            lineBreak: false,
          },
        );

      doc
        .fillColor(COLORS.muted)
        .font("Helvetica")
        .fontSize(7.2)
        .text(
          `Page ${index + 1} of ${pageRange.count}`,
          contentLeft + contentWidth / 2,
          footerY,
          {
            width: contentWidth / 2,
            align: "right",
            lineBreak: false,
          },
        );
    }

    doc.end();
  });
}
