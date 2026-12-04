import PDFDocument from "pdfkit";
import { evaluateStatus, strVal } from "./qc-pdf.evaluator.js";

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
  sampleBorder: "#EA580C",
};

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

  doc.fillColor(theme.text).text(status, x - badgeW, y + 3.5, {
    width: badgeW,
    align: "center",
    lineBreak: false,
  });
  doc.restore();
}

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
      margins: { top: 22, bottom: 26, left: 28, right: 28 },
    });

    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const pageWidth = doc.page.width;
    const contentLeft = doc.page.margins.left;
    const contentRight = pageWidth - doc.page.margins.right;
    const contentWidth = contentRight - contentLeft;
    const bottomLimit = doc.page.height - doc.page.margins.bottom;

    const ensureSpace = (neededHeight) => {
      if (doc.y + neededHeight > bottomLimit) {
        doc.addPage();
        doc.y = doc.page.margins.top;
      }
    };

    // Top Accent Bar & Header
    doc.y = doc.page.margins.top;
    doc
      .roundedRect(contentLeft, doc.y, contentWidth, 4, 2)
      .fill(COLORS.primary);
    doc.y += 9;

    doc
      .fillColor(COLORS.primary)
      .font("Helvetica-Bold")
      .fontSize(14.5)
      .text("Biobase Myanmar QC Record", contentLeft, doc.y, {
        width: contentWidth,
        align: "center",
        lineBreak: false,
      });

    doc.y += 17;
    const pillText = strVal(category, "Biochemistry");
    doc.font("Helvetica-Bold").fontSize(7.8);
    const pillW = Math.max(doc.widthOfString(pillText) + 20, 72);
    const pillH = 13.5;
    const pillX = contentLeft + (contentWidth - pillW) / 2;

    doc
      .roundedRect(pillX, doc.y, pillW, pillH, 6.5)
      .fillAndStroke(COLORS.primarySoft, COLORS.primary);

    doc.fillColor(COLORS.primaryDark).text(pillText, pillX, doc.y + 3, {
      width: pillW,
      align: "center",
      lineBreak: false,
    });

    doc.y += pillH + 8;

    // Lot Info Card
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
      .roundedRect(contentLeft, lotStartY, contentWidth, lotCardH, 5)
      .fill(COLORS.surface);

    lotRows.forEach(([label, value], idx) => {
      const rowY = lotStartY + idx * lotRowH;

      doc.rect(contentLeft, rowY, labelColW, lotRowH).fill(COLORS.primarySoft);

      doc
        .moveTo(contentLeft, rowY)
        .lineTo(contentRight, rowY)
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();

      doc
        .moveTo(contentLeft + labelColW, rowY)
        .lineTo(contentLeft + labelColW, rowY + lotRowH)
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
        .text(value, contentLeft + labelColW + 8, rowY + 4.5, {
          width: contentWidth - labelColW - 14,
          lineBreak: false,
        });
    });

    doc
      .roundedRect(contentLeft, lotStartY, contentWidth, lotCardH, 5)
      .lineWidth(0.9)
      .strokeColor(COLORS.borderStrong)
      .stroke();

    doc.y = lotStartY + lotCardH + 8;

    // QC Records in Lot
    (qcRecords || []).forEach((rec, idx) => {
      const status = evaluateStatus(
        rec.qcValue,
        rec.qcResult,
        rec.knownSampleValue,
        rec.knownSampleResult,
      );

      const precisionStr =
        Array.isArray(rec.precision) && rec.precision.length > 0
          ? rec.precision.join(", ")
          : "-";
      const testedByStr = strVal(rec.testedBy);
      const remarksStr = strVal(rec.remarks);

      doc.font("Helvetica").fontSize(7.8);
      const remarkTextW = contentWidth - 72;
      const remarkHeight = Math.max(
        15.5,
        doc.heightOfString(remarksStr, { width: remarkTextW }) + 7,
      );

      const headerH = 19;
      const thH = 20;
      const tdH = 17.5;
      const subRow1H = 16;
      const totalCardH = headerH + thH + tdH + subRow1H + remarkHeight;

      ensureSpace(totalCardH + 6);

      const cardX = contentLeft;
      const cardY = doc.y;

      doc
        .roundedRect(cardX, cardY, contentWidth, totalCardH, 5)
        .fill(COLORS.surface);

      doc.rect(cardX, cardY, contentWidth, headerH).fill(COLORS.surfaceAlt);

      const testDateStr = strVal(rec.qcDate || assemblyDate);
      doc
        .fillColor(COLORS.ink)
        .font("Helvetica-Bold")
        .fontSize(8.8)
        .text(`Test #${idx + 1}`, cardX + 9, cardY + 5, {
          continued: true,
          lineBreak: false,
        });

      doc.fillColor(COLORS.primary).text("  |  ", {
        continued: true,
        lineBreak: false,
      });

      doc.fillColor(COLORS.ink).text(testDateStr, { lineBreak: false });

      drawStatusBadge(doc, cardX + contentWidth - 7, cardY + 2.5, status);

      const metricsY = cardY + headerH;
      const colW = contentWidth / 4;
      const headers = ["QC Value", "QC Result", "Known Sample", "Known Result"];

      const qcRangeCell = rec.qcRange
        ? `${strVal(rec.qcValue, "0")} (${strVal(rec.qcRange)})`
        : strVal(rec.qcValue, "0");

      const values = [
        qcRangeCell,
        strVal(rec.qcResult, "0"),
        strVal(rec.knownSampleValue),
        strVal(rec.knownSampleResult, "0"),
      ];

      headers.forEach((hText, cIdx) => {
        const cellX = cardX + cIdx * colW;
        doc.rect(cellX, metricsY, colW, thH).fill(COLORS.primarySoft);
        doc
          .rect(cellX, metricsY, colW, thH)
          .lineWidth(0.5)
          .strokeColor(COLORS.border)
          .stroke();

        doc
          .fillColor(COLORS.primaryDark)
          .font("Helvetica-Bold")
          .fontSize(7.4)
          .text(hText, cellX + 2, metricsY + 5.5, {
            width: colW - 4,
            align: "center",
            lineBreak: false,
          });

        const valY = metricsY + thH;
        doc
          .rect(cellX, valY, colW, tdH)
          .lineWidth(0.5)
          .strokeColor(COLORS.border)
          .stroke();

        doc
          .fillColor(COLORS.ink)
          .font(cIdx < 2 ? "Helvetica-Bold" : "Helvetica")
          .fontSize(8)
          .text(values[cIdx], cellX + 3, valY + 4.8, {
            width: colW - 6,
            align: "center",
            lineBreak: false,
          });
      });

      const sub1Y = metricsY + thH + tdH;
      const subLabelW = 58;
      const subValW = (contentWidth - subLabelW * 2) / 2;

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
          w: subValW,
          bg: COLORS.surface,
          bold: false,
          text: precisionStr,
        },
        {
          x: cardX + subLabelW + subValW,
          w: subLabelW,
          bg: COLORS.surfaceAlt,
          bold: true,
          text: "Tested By:",
        },
        {
          x: cardX + subLabelW * 2 + subValW,
          w: subValW,
          bg: COLORS.surface,
          bold: false,
          text: testedByStr,
        },
      ];

      subCells.forEach((cell) => {
        doc.rect(cell.x, sub1Y, cell.w, subRow1H).fill(cell.bg);
        doc
          .rect(cell.x, sub1Y, cell.w, subRow1H)
          .lineWidth(0.5)
          .strokeColor(COLORS.border)
          .stroke();

        doc
          .fillColor(COLORS.ink)
          .font(cell.bold ? "Helvetica-Bold" : "Helvetica")
          .fontSize(7.6)
          .text(cell.text, cell.x + 5, sub1Y + 4.2, {
            width: cell.w - 10,
            lineBreak: false,
          });
      });

      const remY = sub1Y + subRow1H;
      doc.rect(cardX, remY, subLabelW, remarkHeight).fill(COLORS.surfaceAlt);
      doc
        .rect(cardX + subLabelW, remY, contentWidth - subLabelW, remarkHeight)
        .fill("#FFFDFD");

      doc
        .rect(cardX, remY, subLabelW, remarkHeight)
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();
      doc
        .rect(cardX + subLabelW, remY, contentWidth - subLabelW, remarkHeight)
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();

      doc
        .fillColor(COLORS.ink)
        .font("Helvetica-Bold")
        .fontSize(7.6)
        .text("Remarks:", cardX + 5, remY + 4.2, {
          width: subLabelW - 8,
          lineBreak: false,
        });

      doc
        .fillColor(COLORS.ink)
        .font("Helvetica")
        .fontSize(7.6)
        .text(remarksStr, cardX + subLabelW + 5, remY + 4.2, {
          width: contentWidth - subLabelW - 10,
        });

      doc
        .roundedRect(cardX, cardY, contentWidth, totalCardH, 5)
        .lineWidth(0.9)
        .strokeColor(COLORS.borderStrong)
        .stroke();

      doc.rect(cardX, cardY, 3.5, totalCardH).fill(COLORS.primary);

      doc.y = cardY + totalCardH + 7;
    });

    // Program Parameters Section (Method & Unit at bottom)
    if (Array.isArray(programParameters) && programParameters.length > 0) {
      ensureSpace(20);
      doc
        .roundedRect(contentLeft, doc.y, contentWidth, 16, 4)
        .fill(COLORS.primary);
      doc
        .fillColor("#FFFFFF")
        .font("Helvetica-Bold")
        .fontSize(8.2)
        .text("Program Parameters", contentLeft + 9, doc.y + 4, {
          lineBreak: false,
        });
      doc.y += 20;

      programParameters.forEach((prog) => {
        const pRowH = 13.5;
        const pGridH = pRowH * 4 + 4;
        const pBottomRowH = 16;
        const pCardH = pGridH + pBottomRowH;

        ensureSpace(pCardH + 6);

        const px = contentLeft;
        const py = doc.y;

        doc.roundedRect(px, py, contentWidth, pCardH, 5).fill(COLORS.surface);

        const pairs = [
          ["Pri. Wave:", strVal(prog.priWave)],
          ["Sen. Wave:", strVal(prog.senWave)],
          ["Temp:", `${strVal(prog.temperature)}°C`],
          ["Zero Setting:", strVal(prog.zeroSetting)],
          [
            "Start / End:",
            `${strVal(prog.startPoint)} / ${strVal(prog.endPoint)}`,
          ],
          ["Sample Vol:", strVal(prog.sampleVolume)],
          ["R1 Vol:", strVal(prog.r1Vol)],
          ["R2 Vol:", strVal(prog.r2Vol, "0")],
        ];

        const halfW = contentWidth / 2;
        pairs.forEach(([k, v], pIdx) => {
          const col = pIdx % 2;
          const row = Math.floor(pIdx / 2);
          const cellX = px + col * halfW + 8;
          const cellY = py + 2 + row * pRowH;

          doc
            .fillColor(COLORS.muted)
            .font("Helvetica-Bold")
            .fontSize(7.4)
            .text(`${k} `, cellX, cellY + 2.5, {
              width: halfW - 12,
              lineBreak: false,
            });

          const keyW = doc.widthOfString(`${k} `);
          doc
            .fillColor(COLORS.ink)
            .font("Helvetica-Bold")
            .fontSize(7.4)
            .text(v, cellX + keyW, cellY + 2.5, {
              width: halfW - 12 - keyW,
              lineBreak: false,
            });
        });

        const bottomY = py + pGridH;
        doc
          .rect(px, bottomY, contentWidth, pBottomRowH)
          .fill(COLORS.surfaceAlt);
        doc
          .moveTo(px, bottomY)
          .lineTo(px + contentWidth, bottomY)
          .lineWidth(0.5)
          .strokeColor(COLORS.primaryBorder)
          .stroke();

        const methodVal = strVal(prog.method);
        const unitVal = strVal(prog.unit);

        doc
          .fillColor(COLORS.muted)
          .font("Helvetica-Bold")
          .fontSize(7.4)
          .text("Method: ", px + 8, bottomY + 4, {
            continued: true,
            lineBreak: false,
          });
        doc
          .fillColor(COLORS.primaryDark)
          .font("Helvetica-Bold")
          .fontSize(7.4)
          .text(methodVal, { lineBreak: false });

        doc
          .fillColor(COLORS.muted)
          .font("Helvetica-Bold")
          .fontSize(7.4)
          .text("Unit: ", px + halfW + 8, bottomY + 4, {
            continued: true,
            lineBreak: false,
          });
        doc
          .fillColor(COLORS.primary)
          .font("Helvetica-Bold")
          .fontSize(7.4)
          .text(unitVal, { lineBreak: false });

        doc
          .roundedRect(px, py, contentWidth, pCardH, 5)
          .lineWidth(0.8)
          .strokeColor(COLORS.primaryBorder)
          .stroke();

        doc.rect(px, py, 3.5, pCardH).fill(COLORS.primaryDark);

        doc.y = py + pCardH + 6;
      });
    }

    // Page Footers
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      const footerY = doc.page.height - 17;
      doc
        .fillColor(COLORS.muted)
        .font("Helvetica")
        .fontSize(7.2)
        .text(`Biobase Myanmar · Lot ${strVal(lotNo)}`, contentLeft, footerY, {
          width: contentWidth / 2,
          align: "left",
          lineBreak: false,
        });
      doc
        .fillColor(COLORS.muted)
        .font("Helvetica")
        .fontSize(7.2)
        .text(
          `Page ${i + 1} of ${range.count}`,
          contentLeft + contentWidth / 2,
          footerY,
          { width: contentWidth / 2, align: "right", lineBreak: false },
        );
    }

    doc.end();
  });
}
