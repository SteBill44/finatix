/**
 * Vector PDF of the Sidebar certificate. Text stays selectable; shapes and the
 * QR code are drawn, not screenshotted. Loaded only when a download starts.
 */
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import QRCode from "qrcode";
import { formatLongDate } from "@/lib/formatDate";
import {
  CERTIFICATE_DISCLAIMER,
  CERTIFICATE_HEIGHT,
  CERTIFICATE_PASSED_LINE,
  CERTIFICATE_WIDTH,
  certificateVerifyUrl,
  formatCertificateCourseTitle,
} from "@/lib/certificate";

export interface CertificatePdfInput {
  studentName: string;
  courseName: string;
  certificateNumber: string;
  issuedAt: string | Date;
  passedFinalExam?: boolean;
  courseSlug?: string | null;
}

export interface CertificatePdfFonts {
  regular: Uint8Array;
  medium: Uint8Array;
  semibold: Uint8Array;
  bold: Uint8Array;
}

const PAGE_W = 841.89;
const PAGE_H = 595.28;
const SX = PAGE_W / CERTIFICATE_WIDTH;
const SY = PAGE_H / CERTIFICATE_HEIGHT;

const hsl = (h: number, s: number, l: number) => {
  const sat = s / 100;
  const lig = l / 100;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return lig - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
  };
  return rgb(f(0), f(8), f(4));
};

const C = {
  background: hsl(30, 20, 98),
  foreground: hsl(20, 10, 10),
  primary: hsl(20, 98, 41),
  primaryText: hsl(20, 98, 37),
  darkPrimary: hsl(20, 98, 50),
  muted: hsl(20, 5, 38),
  border: hsl(30, 10, 87),
  band: hsl(20, 10, 10),
  bandFg: hsl(30, 20, 96),
  bandMuted: hsl(30, 8, 70),
  white: rgb(1, 1, 1),
};

const x = (n: number) => n * SX;
const yFromTop = (top: number, height = 0) => PAGE_H - (top + height) * SY;
const s = (n: number) => n * SX;

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    if (font.widthOfTextAtSize(word, size) <= maxWidth) {
      current = word;
    } else {
      let chunk = "";
      for (const ch of word) {
        const trial = chunk + ch;
        if (font.widthOfTextAtSize(trial, size) <= maxWidth) chunk = trial;
        else {
          if (chunk) lines.push(chunk);
          chunk = ch;
        }
      }
      current = chunk;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function fitLines(
  text: string,
  font: PDFFont,
  maxWidth: number,
  maxHeight: number,
  maxSize: number,
  minSize: number,
  preferSingle: number,
): { size: number; lines: string[] } {
  for (let size = maxSize; size >= Math.ceil(maxSize * preferSingle); size--) {
    if (font.widthOfTextAtSize(text, size) <= maxWidth && size * 1.12 <= maxHeight) {
      return { size, lines: [text] };
    }
  }
  const start = Math.min(maxSize - 1, Math.floor(maxSize * (preferSingle > 0.75 ? 1 : 0.85)));
  for (let size = start; size >= minSize; size--) {
    const lines = wrapText(text, font, size, maxWidth);
    const height = lines.length * size * 1.12;
    if (height <= maxHeight && lines.length <= 2) return { size, lines };
  }
  for (let size = start; size >= minSize; size--) {
    const lines = wrapText(text, font, size, maxWidth);
    if (lines.length * size * 1.12 <= maxHeight) return { size, lines };
  }
  return { size: minSize, lines: wrapText(text, font, minSize, maxWidth) };
}

function drawLogoMark(page: PDFPage, left: number, top: number, size: number) {
  page.drawSvgPath("M25 10 L75 10 L95 50 L75 90 L25 90 L5 50 Z", {
    x: left,
    y: PAGE_H - top * SY,
    scale: size / 100,
    color: C.darkPrimary,
  });
  const bar = (rx: number, ry: number, rw: number, rh: number) => {
    page.drawRectangle({
      x: left + (rx / 100) * size,
      y: PAGE_H - top * SY - ((ry + rh) / 100) * size,
      width: (rw / 100) * size,
      height: (rh / 100) * size,
      color: C.white,
    });
  };
  bar(32, 28, 12, 44);
  bar(44, 28, 26, 10);
  bar(44, 46, 18, 10);
}

export async function buildCertificatePdf(
  input: CertificatePdfInput,
  fonts: CertificatePdfFonts,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const regular = await pdf.embedFont(fonts.regular, { subset: true });
  const medium = await pdf.embedFont(fonts.medium, { subset: true });
  const semibold = await pdf.embedFont(fonts.semibold, { subset: true });
  const bold = await pdf.embedFont(fonts.bold, { subset: true });

  const page = pdf.addPage([PAGE_W, PAGE_H]);
  const courseTitle = formatCertificateCourseTitle(input.courseName, input.courseSlug);
  const verifyUrl = certificateVerifyUrl(input.certificateNumber);
  const dateLabel = formatLongDate(input.issuedAt);
  const passed = input.passedFinalExam === true;

  page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.background });
  page.drawRectangle({ x: 0, y: 0, width: x(450), height: PAGE_H, color: C.band });
  page.drawRectangle({ x: x(450), y: 0, width: x(9), height: PAGE_H, color: C.primary });

  const hex = (points: number[][], color: ReturnType<typeof rgb>, thickness: number) => {
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      page.drawLine({
        start: { x: x(a[0]), y: yFromTop(a[1]) },
        end: { x: x(b[0]), y: yFromTop(b[1]) },
        thickness: s(thickness),
        color,
      });
    }
  };
  hex(
    [
      [187, 446.2],
      [263, 446.2],
      [293.4, 507],
      [263, 567.8],
      [187, 567.8],
      [156.6, 507],
    ],
    C.darkPrimary,
    2,
  );
  hex(
    [
      [195, 459],
      [255, 459],
      [279, 507],
      [255, 555],
      [195, 555],
      [171, 507],
    ],
    rgb(0.9, 0.88, 0.84),
    1.3,
  );
  hex(
    [
      [203, 471.8],
      [247, 471.8],
      [264.6, 507],
      [247, 542.2],
      [203, 542.2],
      [185.4, 507],
    ],
    rgb(0.9, 0.88, 0.84),
    1.3,
  );
  page.drawLine({
    start: { x: x(206), y: yFromTop(507) },
    end: { x: x(219), y: yFromTop(520) },
    thickness: s(5),
    color: C.bandFg,
  });
  page.drawLine({
    start: { x: x(219), y: yFromTop(520) },
    end: { x: x(245), y: yFromTop(493) },
    thickness: s(5),
    color: C.bandFg,
  });
  page.drawLine({
    start: { x: x(50), y: yFromTop(507) },
    end: { x: x(130), y: yFromTop(507) },
    thickness: s(1.3),
    color: rgb(0.88, 0.86, 0.82),
  });
  page.drawLine({
    start: { x: x(320), y: yFromTop(507) },
    end: { x: x(400), y: yFromTop(507) },
    thickness: s(1.3),
    color: rgb(0.88, 0.86, 0.82),
  });

  const logoSize = s(58);
  const logoLeft = x(47);
  const logoTop = 65;
  drawLogoMark(page, logoLeft, logoTop, logoSize);

  const logoTextY = yFromTop(65 + 39);
  page.drawText("Fin", {
    x: logoLeft + logoSize + s(12),
    y: logoTextY,
    size: s(39),
    font: bold,
    color: C.white,
  });
  const finWidth = bold.widthOfTextAtSize("Fin", s(39));
  page.drawText("atix", {
    x: logoLeft + logoSize + s(12) + finWidth,
    y: logoTextY,
    size: s(39),
    font: bold,
    color: C.darkPrimary,
  });

  page.drawText("COURSE COMPLETION RECORD", {
    x: x(50),
    y: yFromTop(193 + 15),
    size: s(15),
    font: semibold,
    color: C.darkPrimary,
  });

  const titleSize = s(53);
  const titleX = x(48);
  let titleY = yFromTop(222 + 53);
  page.drawText("Finatix", { x: titleX, y: titleY, size: titleSize, font: bold, color: C.bandFg });
  titleY -= titleSize * 1.08;
  page.drawText("Certificate", { x: titleX, y: titleY, size: titleSize, font: bold, color: C.bandFg });
  titleY -= titleSize * 1.08;
  page.drawText("of Completion", { x: titleX, y: titleY, size: titleSize, font: bold, color: C.darkPrimary });

  const qr = QRCode.create(verifyUrl, { errorCorrectionLevel: "M" });
  const modules = qr.modules;
  const qrSize = s(166);
  const qrX = x(50);
  const qrY = yFromTop(626 + 166);
  page.drawRectangle({ x: qrX, y: qrY, width: qrSize, height: qrSize, color: C.white });
  const cell = qrSize / modules.size;
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (!modules.get(row, col)) continue;
      page.drawRectangle({
        x: qrX + col * cell,
        y: qrY + (modules.size - 1 - row) * cell,
        width: cell,
        height: cell,
        color: C.foreground,
      });
    }
  }
  page.drawText("Scan to Verify", {
    x: x(50 + 166 + 24),
    y: yFromTop(626 + 70),
    size: s(16),
    font: semibold,
    color: C.bandFg,
  });
  page.drawText("finatix.io", {
    x: x(50 + 166 + 24),
    y: yFromTop(626 + 96),
    size: s(16),
    font: regular,
    color: C.bandMuted,
  });

  page.drawLine({
    start: { x: x(50), y: yFromTop(815) },
    end: { x: x(400), y: yFromTop(815) },
    thickness: s(1),
    color: rgb(0.88, 0.86, 0.82),
  });
  page.drawText("DATE OF ISSUE", {
    x: x(50),
    y: yFromTop(837 + 14),
    size: s(14),
    font: semibold,
    color: C.bandMuted,
  });
  page.drawText(dateLabel, {
    x: x(50),
    y: yFromTop(837 + 14 + 10 + 23),
    size: s(23),
    font: medium,
    color: C.bandFg,
  });
  page.drawText("CERTIFICATE NO.", {
    x: x(50),
    y: yFromTop(920 + 14),
    size: s(14),
    font: semibold,
    color: C.bandMuted,
  });
  page.drawText(input.certificateNumber, {
    x: x(50),
    y: yFromTop(920 + 14 + 10 + 22),
    size: s(22),
    font: medium,
    color: C.bandFg,
  });

  const flowLeft = 525;
  const flowWidth = 885;
  const nameFit = fitLines(input.studentName, semibold, flowWidth, 238, 100, 46, 0.72);
  const courseFit = fitLines(courseTitle, semibold, flowWidth, 150, 49, 30, 0.78);

  const blocks: Array<{ h: number; draw: (top: number) => void }> = [];
  blocks.push({
    h: 23 * 1.3,
    draw: (top) => {
      page.drawText("This is to certify that", {
        x: x(flowLeft),
        y: yFromTop(top + 23),
        size: s(23),
        font: regular,
        color: C.muted,
      });
    },
  });
  const nameH = nameFit.lines.length * nameFit.size * 1.12 + 9;
  blocks.push({
    h: nameH,
    draw: (top) => {
      nameFit.lines.forEach((line, i) => {
        page.drawText(line, {
          x: x(flowLeft),
          y: yFromTop(top + 3 + nameFit.size + i * nameFit.size * 1.12),
          size: s(nameFit.size),
          font: semibold,
          color: C.foreground,
        });
      });
    },
  });
  blocks.push({
    h: 4 + 10,
    draw: (top) => {
      page.drawRectangle({
        x: x(flowLeft),
        y: yFromTop(top + 5 + 4),
        width: x(100),
        height: s(4),
        color: C.primary,
      });
    },
  });
  blocks.push({
    h: 23 * 1.3,
    draw: (top) => {
      page.drawText("has successfully completed the course", {
        x: x(flowLeft),
        y: yFromTop(top + 23),
        size: s(23),
        font: regular,
        color: C.muted,
      });
    },
  });
  const courseH = courseFit.lines.length * courseFit.size * 1.12 + 9;
  blocks.push({
    h: courseH,
    draw: (top) => {
      courseFit.lines.forEach((line, i) => {
        page.drawText(line, {
          x: x(flowLeft),
          y: yFromTop(top + 3 + courseFit.size + i * courseFit.size * 1.12),
          size: s(courseFit.size),
          font: semibold,
          color: C.primaryText,
        });
      });
    },
  });
  if (passed) {
    blocks.push({
      h: 21 * 1.35,
      draw: (top) => {
        page.drawText(CERTIFICATE_PASSED_LINE, {
          x: x(flowLeft),
          y: yFromTop(top + 21),
          size: s(21),
          font: regular,
          color: C.muted,
        });
      },
    });
  }

  const gap = 24;
  const totalH = blocks.reduce((sum, b) => sum + b.h, 0) + gap * (blocks.length - 1);
  let cursor = 85 + Math.max(0, (777 - totalH) / 2);
  for (const block of blocks) {
    block.draw(cursor);
    cursor += block.h + gap;
  }

  page.drawLine({
    start: { x: x(525), y: yFromTop(873) },
    end: { x: x(1485 - 75), y: yFromTop(873) },
    thickness: s(1),
    color: C.border,
  });
  const disclaimerLines = wrapText(CERTIFICATE_DISCLAIMER, regular, 15, 850);
  disclaimerLines.forEach((line, i) => {
    page.drawText(line, {
      x: x(525),
      y: yFromTop(899 + 15 + i * 15 * 1.6),
      size: s(15),
      font: regular,
      color: C.muted,
    });
  });

  pdf.setTitle(`Finatix Certificate of Completion — ${input.studentName}`);
  pdf.setAuthor("Finatix");
  pdf.setSubject(courseTitle);
  return pdf.save();
}

export async function loadCertificatePdfFonts(): Promise<CertificatePdfFonts> {
  const load = async (file: string) => {
    const url = new URL(`../assets/fonts/${file}`, import.meta.url).href;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load ${file}`);
    return new Uint8Array(await response.arrayBuffer());
  };
  const [regular, medium, semibold, bold] = await Promise.all([
    load("Inter-Regular.ttf"),
    load("Inter-Medium.ttf"),
    load("Inter-SemiBold.ttf"),
    load("Inter-Bold.ttf"),
  ]);
  return { regular, medium, semibold, bold };
}
