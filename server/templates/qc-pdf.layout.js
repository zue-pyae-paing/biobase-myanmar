
import puppeteer from "puppeteer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  strVal,
  formatValueWithUnit,
} from "./qc-pdf.evaluator.js";

// --------------------------------------------------
// Paths
// --------------------------------------------------

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FONT_DIR = path.resolve(
  __dirname,
  "../assets/fonts",
);

const REGULAR_FONT_PATH = path.join(
  FONT_DIR,
  "NotoSansMyanmar-Regular.ttf",
);

const BOLD_FONT_PATH = path.join(
  FONT_DIR,
  "NotoSansMyanmar-Bold.ttf",
);

// --------------------------------------------------
// HTML Helpers
// --------------------------------------------------

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function safe(value, fallback = "-") {
  return escapeHtml(strVal(value, fallback));
}

function formatList(value) {
  if (Array.isArray(value)) {
    return value.length
      ? value.map((item) => strVal(item)).join(", ")
      : "-";
  }

  return strVal(value);
}

function getResultClass(value) {
  const normalized = String(value ?? "")
    .trim()
    .toUpperCase();

  if (
    normalized === "PASS" ||
    normalized === "QC PASS" ||
    normalized === "SAMPLE PASS"
  ) {
    return "result-pass";
  }

  if (
    normalized === "FAIL" ||
    normalized === "FAILED"
  ) {
    return "result-fail";
  }

  return "result-neutral";
}

function buildResult(value) {
  const result = strVal(value);

  return `
    <span class="result ${getResultClass(result)}">
      ${escapeHtml(result)}
    </span>
  `;
}

function buildInfoRow(label, value) {
  return `
    <div class="info-row">
      <div class="info-label">${safe(label)}</div>
      <div class="info-value">${safe(value)}</div>
    </div>
  `;
}

// --------------------------------------------------
// QC Record
// --------------------------------------------------

function buildQcRecordCard(record, index) {
  const unit = record.unit || "";

  return `
    <section class="record-card">
      <div class="record-header">
        <div>
          <div class="record-title">
            TEST #${index + 1}
          </div>

          <div class="record-date">
            ${safe(record.qcDate)}
          </div>
        </div>

        ${buildResult(record.qcResult)}
      </div>

      <table class="data-table">
        <thead>
          <tr>
            <th>QC Value</th>
            <th>QC Range</th>
            <th>QC Result</th>
            <th>Known Sample</th>
            <th>Known Result</th>
          </tr>
        </thead>

        <tbody>
          <tr>
            <td>
              ${safe(
                formatValueWithUnit(
                  record.qcValue,
                  unit,
                ),
              )}
            </td>

            <td>${safe(record.qcRange)}</td>

            <td>${buildResult(record.qcResult)}</td>

            <td>
              ${safe(
                formatValueWithUnit(
                  record.knownSampleValue,
                  unit,
                ),
              )}
            </td>

            <td>${buildResult(record.knownSampleResult)}</td>
          </tr>
        </tbody>
      </table>

      <div class="record-details">
        <div class="detail-item">
          <div class="detail-label">Precision</div>
          <div class="detail-value">
            ${safe(formatList(record.precision))}
          </div>
        </div>

        <div class="detail-item">
          <div class="detail-label">Tested By</div>
          <div class="detail-value">
            ${safe(record.testedBy)}
          </div>
        </div>

        <div class="detail-item">
          <div class="detail-label">Remarks</div>
          <div class="detail-value">
            ${safe(record.remarks)}
          </div>
        </div>
      </div>
    </section>
  `;
}

// --------------------------------------------------
// Program Parameters
// --------------------------------------------------

function buildProgramParameterCard(parameter, index) {
  const fields = [
    ["Primary Wave", parameter.priWave],
    ["Secondary Wave", parameter.senWave],
    ["Temperature", parameter.temperature],
    ["Zero Setting", parameter.zeroSetting],
    ["Start Point", parameter.startPoint],
    ["End Point", parameter.endPoint],
    ["Sample Volume", parameter.sampleVolume],
    ["R1 Volume", parameter.r1Vol],
    ["R2 Volume", parameter.r2Vol],
    ["Method", parameter.method],
    ["Unit", parameter.unit],
  ];

  return `
    <section class="parameter-card">
      <div class="parameter-title">
        Parameter Set ${index + 1}
      </div>

      <div class="parameter-grid">
        ${fields
          .map(
            ([label, value]) => `
              <div class="parameter-item">
                <div class="detail-label">
                  ${safe(label)}
                </div>

                <div class="detail-value">
                  ${safe(value)}
                </div>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

// --------------------------------------------------
// HTML Template
// --------------------------------------------------

function buildHtml({
  category,
  productName,
  lotNo,
  assemblyDate,
  qcRecords = [],
  programParameters = [],
  regularFontBase64,
  boldFontBase64,
}) {
  const recordsHtml = qcRecords.length
    ? qcRecords
        .map((record, index) =>
          buildQcRecordCard(record, index),
        )
        .join("")
    : `
      <div class="empty-state">
        No QC records available.
      </div>
    `;

  const parametersHtml = programParameters.length
    ? programParameters
        .map((parameter, index) =>
          buildProgramParameterCard(parameter, index),
        )
        .join("")
    : `
      <div class="empty-state">
        No program parameters available.
      </div>
    `;

  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />

        <style>
          @font-face {
            font-family: "NotoMyanmar";
            src: url(
              data:font/truetype;charset=utf-8;base64,${regularFontBase64}
            ) format("truetype");
            font-weight: 400;
          }

          @font-face {
            font-family: "NotoMyanmar";
            src: url(
              data:font/truetype;charset=utf-8;base64,${boldFontBase64}
            ) format("truetype");
            font-weight: 700;
          }

          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            padding: 0;
            background: #ffffff;
            color: #242424;
            font-family: "NotoMyanmar", sans-serif;
            font-size: 9px;
            line-height: 1.7;
          }

          .top-line {
            height: 7px;
            background: #D71920;
            margin-bottom: 22px;
          }

          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            padding-bottom: 16px;
            border-bottom: 1px solid #e5e5e5;
          }

          .brand {
            color: #D71920;
            font-size: 20px;
            font-weight: 700;
          }

          .brand-subtitle {
            color: #777777;
            font-size: 8px;
          }

          .report-title {
            text-align: right;
          }

          .report-title h1 {
            margin: 0;
            font-size: 19px;
            font-weight: 700;
          }

          .category {
            display: inline-block;
            margin-top: 5px;
            padding: 3px 10px;
            border-radius: 20px;
            background: #fff0f0;
            color: #D71920;
            font-size: 8px;
          }

          .section {
            margin-top: 21px;
          }

          .section-title {
            margin-bottom: 10px;
            padding-bottom: 6px;
            border-bottom: 1px solid #f0cccc;
            color: #D71920;
            font-size: 12px;
            font-weight: 700;
          }

          .lot-card {
            padding: 10px 13px;
            border: 1px solid #e8e8e8;
            border-radius: 7px;
          }

          .info-row {
            display: grid;
            grid-template-columns: 34% 66%;
            gap: 8px;
            padding: 5px 0;
            border-bottom: 1px solid #f1f1f1;
            break-inside: avoid;
          }

          .info-row:last-child {
            border-bottom: none;
          }

          .info-label,
          .detail-label {
            color: #777777;
          }

          .info-value,
          .detail-value {
            color: #252525;
            font-weight: 700;
            overflow-wrap: anywhere;
          }

          .record-card {
            margin-bottom: 13px;
            padding: 12px;
            border: 1px solid #e6e6e6;
            border-radius: 8px;
            break-inside: avoid;
          }

          .record-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 11px;
          }

          .record-title {
            color: #D71920;
            font-size: 11px;
            font-weight: 700;
          }

          .record-date {
            margin-top: 2px;
            color: #777777;
          }

          .result {
            display: inline-block;
            padding: 3px 7px;
            border-radius: 20px;
            font-size: 8px;
            font-weight: 700;
            white-space: nowrap;
          }

          .result-pass {
            color: #137547;
            background: #e5f6ed;
          }

          .result-fail {
            color: #b42318;
            background: #fde8e7;
          }

          .result-neutral {
            color: #555555;
            background: #eeeeee;
          }

          .data-table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
          }

          .data-table th {
            padding: 7px 5px;
            border: 1px solid #e6e6e6;
            background: #f7f7f7;
            color: #666666;
            font-size: 7px;
            font-weight: 700;
            text-align: left;
            overflow-wrap: anywhere;
          }

          .data-table td {
            padding: 7px 5px;
            border: 1px solid #e6e6e6;
            font-size: 8px;
            vertical-align: top;
            overflow-wrap: anywhere;
          }

          .record-details {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 9px 15px;
            margin-top: 11px;
          }

          .detail-item {
            min-width: 0;
          }

          .detail-label {
            margin-bottom: 2px;
            font-size: 8px;
          }

          .detail-value {
            overflow-wrap: anywhere;
          }

          .parameter-card {
            margin-bottom: 10px;
            padding: 12px;
            border: 1px solid #e6e6e6;
            border-radius: 7px;
            break-inside: avoid;
          }

          .parameter-title {
            margin-bottom: 9px;
            color: #D71920;
            font-weight: 700;
            font-size: 10px;
          }

          .parameter-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px 16px;
          }

          .empty-state {
            padding: 14px;
            border: 1px dashed #dddddd;
            border-radius: 6px;
            color: #888888;
            text-align: center;
          }

          .footer {
            margin-top: 22px;
            padding-top: 9px;
            border-top: 1px solid #e5e5e5;
            color: #888888;
            font-size: 8px;
            text-align: center;
          }
        </style>
      </head>

      <body>
        <div class="top-line"></div>

        <header class="header">
          <div>
            <div class="brand">BIOBASE Myanmar</div>
            <div class="brand-subtitle">
              Laboratory Management System
            </div>
          </div>

          <div class="report-title">
            <h1>QC Record</h1>
            <div class="category">
              ${safe(category)}
            </div>
          </div>
        </header>

        <section class="section">
          <div class="section-title">
            Lot Information
          </div>

          <div class="lot-card">
            ${buildInfoRow("Product Name", productName)}
            ${buildInfoRow("Lot No", lotNo)}
            ${buildInfoRow("Assembly Date", assemblyDate)}
          </div>
        </section>

        <section class="section">
          <div class="section-title">
            QC Records
          </div>

          ${recordsHtml}
        </section>

        <section class="section">
          <div class="section-title">
            Program Parameters
          </div>

          ${parametersHtml}
        </section>

        <footer class="footer">
          BIOBASE Myanmar - QC Report
        </footer>
      </body>
    </html>
  `;
}

// --------------------------------------------------
// Generate PDF Buffer
// --------------------------------------------------

export async function buildPdfBufferWithPdfKit(data) {
  if (!fs.existsSync(REGULAR_FONT_PATH)) {
    throw new Error(
      `Noto Sans Myanmar regular font not found: ${REGULAR_FONT_PATH}`,
    );
  }

  const regularFontBase64 = fs
    .readFileSync(REGULAR_FONT_PATH)
    .toString("base64");

  const boldFontPath = fs.existsSync(BOLD_FONT_PATH)
    ? BOLD_FONT_PATH
    : REGULAR_FONT_PATH;

  const boldFontBase64 = fs
    .readFileSync(boldFontPath)
    .toString("base64");

  let browser;

  try {
    browser = await puppeteer.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
      ],
    });

    const page = await browser.newPage();

    await page.setContent(
      buildHtml({
        ...data,
        regularFontBase64,
        boldFontBase64,
      }),
      {
        waitUntil: "load",
      },
    );

    await page.evaluate(async () => {
      await document.fonts.ready;
    });

    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,

      margin: {
        top: "12mm",
        right: "12mm",
        bottom: "18mm",
        left: "12mm",
      },

      headerTemplate: "<div></div>",

      footerTemplate: `
        <div style="
          width: 100%;
          padding: 0 12mm;
          display: flex;
          justify-content: space-between;
          font-family: sans-serif;
          font-size: 8px;
          color: #888;
        ">
          <span>BIOBASE Myanmar</span>

          <span>
            Page
            <span class="pageNumber"></span>
            of
            <span class="totalPages"></span>
          </span>
        </div>
      `,
    });

    return Buffer.from(pdfBuffer);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
