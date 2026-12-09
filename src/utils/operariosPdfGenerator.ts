import { jsPDF } from 'jspdf';
import {
  OperarioWordReportRow,
  OperariosWordSettings,
  DEFAULT_OPERARIOS_WORD_SETTINGS,
  DEFAULT_OPERARIOS_PDF_SECTIONS,
  CentralGrupoReportData,
  CentralDemoraAfectacionReportData
} from '../types/operarios';
import { MONTH_NAMES_FULL_ES } from './operariosAnalyzer';

interface PdfGeneratorParams {
  reportRows: OperarioWordReportRow[];
  monthKey: string;
  dailyPlan: number;
  planBasis: 'attendance' | 'excel_days';
  excelRowsInMonth: number;
  excelFileName?: string;
  wordSettings?: OperariosWordSettings;
  centralGrupoData: CentralGrupoReportData;
  centralDemoraAfectacionData: CentralDemoraAfectacionReportData;
}

const COLORS = {
  navy: [15, 23, 42] as [number, number, number],
  slateDark: [30, 41, 59] as [number, number, number],
  navyMid: [30, 58, 95] as [number, number, number],
  cobalt: [2, 132, 199] as [number, number, number],
  skyLight: [56, 189, 248] as [number, number, number],
  textMain: [30, 41, 59] as [number, number, number],
  textMuted: [100, 116, 139] as [number, number, number],
  border: [203, 213, 225] as [number, number, number],
  borderDark: [51, 65, 85] as [number, number, number],
  bgLight: [248, 250, 252] as [number, number, number],
  bgHeaderCell: [241, 245, 249] as [number, number, number],
  bgTotalLight: [226, 232, 240] as [number, number, number],
  greenBg: [220, 252, 231] as [number, number, number],
  greenText: [22, 101, 52] as [number, number, number],
  greenBorder: [187, 247, 208] as [number, number, number],
  greenCardBg: [240, 253, 244] as [number, number, number],
  redBg: [254, 226, 226] as [number, number, number],
  redText: [153, 27, 27] as [number, number, number],
  redCardBg: [254, 242, 242] as [number, number, number],
  amberBg: [254, 243, 199] as [number, number, number],
  amberCardBg: [255, 251, 235] as [number, number, number],
  amberText: [146, 64, 14] as [number, number, number],
  amberBorder: [245, 158, 11] as [number, number, number],
  skyText: [3, 105, 161] as [number, number, number],
  skySoftBg: [224, 242, 254] as [number, number, number],
  white: [255, 255, 255] as [number, number, number]
};

function formatShortDate(iso: string): string {
  const parts = iso.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso;
}

/**
 * Generates an executive, 100% vector-drawn corporate A4 PDF report for Operarios
 * with configurable sections/comments, page-break protection, repeating headers,
 * and Central Telefónica / Demora / Afectaciones analytical tables.
 */
export function buildOperariosPdfBlob(params: PdfGeneratorParams): Blob {
  const {
    reportRows,
    monthKey,
    dailyPlan,
    planBasis,
    excelRowsInMonth,
    excelFileName,
    wordSettings,
    centralGrupoData,
    centralDemoraAfectacionData
  } = params;

  const settings: OperariosWordSettings = {
    ...DEFAULT_OPERARIOS_WORD_SETTINGS,
    ...(wordSettings || {}),
    pdfSections: {
      ...DEFAULT_OPERARIOS_PDF_SECTIONS,
      ...(wordSettings?.pdfSections || {})
    }
  };

  // Enforce mandatory rule: comments are only active if parent table/section is active
  const sec = {
    showKpiSummary: settings.pdfSections.showKpiSummary,
    showKpiComments: settings.pdfSections.showKpiSummary && settings.pdfSections.showKpiComments,
    showProductivityTable: settings.pdfSections.showProductivityTable,
    showProductivityComments: settings.pdfSections.showProductivityTable && settings.pdfSections.showProductivityComments,
    showAttendanceTable: settings.pdfSections.showAttendanceTable,
    showAttendanceComments: settings.pdfSections.showAttendanceTable && settings.pdfSections.showAttendanceComments,
    showAuditSection: settings.pdfSections.showAuditSection,
    showAuditComments: settings.pdfSections.showAuditSection && settings.pdfSections.showAuditComments,
    showConclusionsSection: settings.pdfSections.showConclusionsSection,
    showCentralGrupoTable: settings.pdfSections.showCentralGrupoTable,
    showCentralGrupoComments: settings.pdfSections.showCentralGrupoTable && settings.pdfSections.showCentralGrupoComments,
    showDemoraAfectacionesTable: settings.pdfSections.showDemoraAfectacionesTable,
    showDemoraAfectacionesComments:
      settings.pdfSections.showDemoraAfectacionesTable && settings.pdfSections.showDemoraAfectacionesComments
  };

  const [yStr, mStr] = monthKey.split('-');
  const mIdx = parseInt(mStr, 10) - 1;
  const monthLabel = `${MONTH_NAMES_FULL_ES[mIdx] || monthKey} ${yStr}`;
  const now = new Date();
  const generatedAt =
    now.toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' }) +
    ' · ' +
    now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const shortTimestamp =
    now.toLocaleDateString('es-ES') + ' ' + now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const docCode = `INF-OP-${monthKey.replace('-', '')}`;

  const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth(); // 210
  const pageHeight = doc.internal.pageSize.getHeight(); // 297
  const marginX = 14;
  const contentW = pageWidth - marginX * 2; // 182mm
  const subPageTopY = 22;
  const maxBottomY = pageHeight - 20; // 277mm

  let y = 12;
  let secNum = 1;

  const ensureSpace = (neededHeight: number): boolean => {
    if (y + neededHeight > maxBottomY) {
      doc.addPage();
      y = subPageTopY;
      return true;
    }
    return false;
  };

  const drawSectionHeading = (title: string, minFollowingSpace = 22) => {
    const numberedTitle = `${secNum++}. ${title}`;
    ensureSpace(10 + minFollowingSpace);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.navy);
    doc.text(numberedTitle.toUpperCase(), marginX, y + 4);
    y += 5.8;
    doc.setDrawColor(...COLORS.cobalt);
    doc.setLineWidth(0.65);
    doc.line(marginX, y, marginX + contentW, y);
    y += 4.2;
  };

  const drawNoteBelowTable = (noteText: string) => {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.4);
    const noteLines = doc.splitTextToSize(noteText, contentW - 4);
    ensureSpace(noteLines.length * 3.5 + 3);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(noteLines, marginX + 1, y + 2.8);
    y += noteLines.length * 3.5 + 6;
  };

  // --- Aggregate Metrics ---
  const totDiasTrabajadosExcel = reportRows.reduce((s, r) => s + r.diasTrabajadosExcel, 0);
  const totDiasAsistencia = reportRows.reduce((s, r) => s + r.diasLaboralesAsistencia, 0);
  const totRepEfectivas = reportRows.reduce((s, r) => s + r.repEfectivas, 0);
  const totPlan = reportRows.reduce((s, r) => s + r.totalPlan, 0);
  const totDiff = totRepEfectivas - totPlan;
  const totJustificados = reportRows.reduce((s, r) => s + r.totalDiasJustificados, 0);
  const totInjustificados = reportRows.reduce((s, r) => s + r.ausenciasInjustificadas, 0);
  const allConflicts = reportRows.flatMap(r =>
    r.conflicts.map(c => ({
      operarioLabel: r.displayNameAndCode,
      dateStr: c.dateStr,
      reasonName: c.reasonName,
      excelRepairsCount: c.excelRepairsCount
    }))
  );

  const cumplimientoGlobal = totPlan > 0 ? Math.round((totRepEfectivas / totPlan) * 1000) / 10 : 0;
  const basisDaysTotal = planBasis === 'excel_days' ? totDiasTrabajadosExcel : totDiasAsistencia;
  const avgRepDiaGlobal = basisDaysTotal > 0 ? (totRepEfectivas / basisDaysTotal).toFixed(1) : '0.0';
  const cumplenPlan = reportRows.filter(r => r.diferencia >= 0);
  const superanPlan = reportRows.filter(r => r.diferencia > 0);
  const bajoPlan = reportRows.filter(r => r.diferencia < 0);
  const conInjustificadas = reportRows.filter(r => r.ausenciasInjustificadas > 0);
  const asistenciaPerfecta = reportRows.filter(r => r.totalDiasJustificados === 0 && r.ausenciasInjustificadas === 0);
  const topPerformer = [...reportRows].sort(
    (a, b) => b.diferencia - a.diferencia || b.repEfectivas - a.repEfectivas
  )[0];

  const planBasisLabel =
    planBasis === 'attendance'
      ? 'Días Laborales (Asistencia: Trabajando)'
      : 'Días Trabajados (Fecha Cierre Excel)';

  const excelSourceDisplay = settings.excelSourceOverride.trim()
    ? settings.excelSourceOverride.trim()
    : `${excelFileName || 'IntReparadas (Módulo 3)'} (${excelRowsInMonth} reg.)`;

  // =========================================================================
  // 0. CORPORATE LETTERHEAD BANNER (PAGE 1)
  // =========================================================================
  const leftBannerW = 132;
  const rightBannerW = contentW - leftBannerW; // 50mm
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const titleLines = doc.splitTextToSize(settings.reportTitle, leftBannerW - 10);
  const bannerH = Math.max(23, 12 + titleLines.length * 5.2);

  doc.setFillColor(...COLORS.navy);
  doc.rect(marginX, y, leftBannerW, bannerH, 'F');
  doc.setFillColor(...COLORS.slateDark);
  doc.rect(marginX + leftBannerW, y, rightBannerW, bannerH, 'F');
  doc.setDrawColor(...COLORS.navy);
  doc.setLineWidth(0.3);
  doc.rect(marginX, y, contentW, bannerH, 'S');
  doc.setFillColor(...COLORS.cobalt);
  doc.rect(marginX, y + bannerH - 1.3, contentW, 1.3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...COLORS.skyLight);
  const deptLines = doc.splitTextToSize(settings.companyOrDept, leftBannerW - 10);
  doc.text(deptLines[0] || '', marginX + 5, y + 5.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.8);
  doc.setTextColor(...COLORS.white);
  doc.text(titleLines, marginX + 5, y + 11.8);

  const rx = marginX + leftBannerW + 4;
  const rRight = marginX + contentW - 4;
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(148, 163, 184);
  doc.text('CÓDIGO:', rx, y + 6.5);
  doc.text('PERÍODO:', rx, y + 12.2);
  doc.text('ESTADO:', rx, y + 17.9);

  doc.setTextColor(...COLORS.white);
  doc.text(docCode, rRight, y + 6.5, { align: 'right' });
  doc.setTextColor(...COLORS.skyLight);
  doc.text(monthLabel, rRight, y + 12.2, { align: 'right' });
  doc.setTextColor(134, 239, 172);
  doc.text('INFORME OFICIAL', rRight, y + 17.9, { align: 'right' });

  y += bannerH + 3.5;

  // =========================================================================
  // FORMAL MEMO METADATA GRID
  // =========================================================================
  const metaRows = [
    {
      lLabel: 'DIRIGIDO A:',
      lVal: settings.recipient,
      rLabel: 'FECHA EMISIÓN:',
      rVal: generatedAt
    },
    {
      lLabel: 'ELABORADO POR:',
      lVal: settings.preparedBy,
      rLabel: 'PLAN DIARIO:',
      rVal: `${dailyPlan} reparaciones / día`
    },
    {
      lLabel: 'FUENTE EXCEL:',
      lVal: excelSourceDisplay,
      rLabel: 'BASE TOTAL PLAN:',
      rVal: planBasisLabel
    }
  ];

  const colLW1 = 30;
  const colLV1 = 65;
  const colRW1 = 30;
  const colRV1 = contentW - colLW1 - colLV1 - colRW1; // 57mm

  metaRows.forEach(mr => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    const lLines = doc.splitTextToSize(mr.lVal || '-', colLV1 - 4);
    const rLines = doc.splitTextToSize(mr.rVal || '-', colRV1 - 4);
    const rowH = Math.max(6.8, Math.max(lLines.length, rLines.length) * 3.8 + 3);

    doc.setFillColor(...COLORS.bgHeaderCell);
    doc.rect(marginX, y, colLW1, rowH, 'F');
    doc.rect(marginX + colLW1 + colLV1, y, colRW1, rowH, 'F');

    doc.setFillColor(...COLORS.bgLight);
    doc.rect(marginX + colLW1, y, colLV1, rowH, 'F');
    doc.rect(marginX + colLW1 + colLV1 + colRW1, y, colRV1, rowH, 'F');

    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.25);
    doc.rect(marginX, y, colLW1, rowH, 'S');
    doc.rect(marginX + colLW1, y, colLV1, rowH, 'S');
    doc.rect(marginX + colLW1 + colLV1, y, colRW1, rowH, 'S');
    doc.rect(marginX + colLW1 + colLV1 + colRW1, y, colRV1, rowH, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(...COLORS.borderDark);
    doc.text(mr.lLabel, marginX + 2.2, y + 4.4);
    doc.text(mr.rLabel, marginX + colLW1 + colLV1 + 2.2, y + 4.4);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLORS.navy);
    doc.text(lLines, marginX + colLW1 + 2.2, y + 4.4);
    doc.text(rLines, marginX + colLW1 + colLV1 + colRW1 + 2.2, y + 4.4);

    y += rowH;
  });

  y += 5.5;

  // =========================================================================
  // SECTION: EXECUTIVE KPI DASHBOARD + NARRATIVE BELOW
  // =========================================================================
  if (sec.showKpiSummary) {
    drawSectionHeading('Resumen Ejecutivo e Indicadores Globales del Período', sec.showKpiComments ? 38 : 24);

    const kpiGap = 3;
    const kpiW = (contentW - kpiGap * 3) / 4; // 43.25mm
    const kpiH = 20;

    const kpiCards = [
      {
        topColor: COLORS.navy,
        bgColor: COLORS.bgLight,
        valColor: COLORS.navy,
        title: 'PERSONAL EVALUADO',
        value: String(reportRows.length),
        sub: `${totDiasTrabajadosExcel}d cierre · ${totDiasAsistencia}d asist.`
      },
      {
        topColor: COLORS.cobalt,
        bgColor: COLORS.bgLight,
        valColor: COLORS.skyText,
        title: 'REP. EFECTIVAS',
        value: String(totRepEfectivas),
        sub: `Meta Plan: ${totPlan} (${avgRepDiaGlobal}/d)`
      },
      {
        topColor: totDiff >= 0 ? ([22, 163, 74] as [number, number, number]) : ([220, 38, 38] as [number, number, number]),
        bgColor: totDiff > 0 ? COLORS.greenCardBg : totDiff < 0 ? COLORS.redCardBg : COLORS.bgLight,
        valColor: totDiff > 0 ? COLORS.greenText : totDiff < 0 ? COLORS.redText : COLORS.navy,
        title: 'BALANCE VS. PLAN',
        value: totDiff > 0 ? `+${totDiff}` : String(totDiff),
        sub: `Cumplimiento: ${cumplimientoGlobal}%`
      },
      {
        topColor: COLORS.amberBorder,
        bgColor: COLORS.bgLight,
        valColor: COLORS.amberText,
        title: 'NOVEDADES ASIST.',
        value: String(totJustificados + totInjustificados),
        sub: `${totJustificados} justif. · ${totInjustificados} injustif.`
      }
    ];

    kpiCards.forEach((card, i) => {
      const cx = marginX + i * (kpiW + kpiGap);
      doc.setFillColor(...card.bgColor);
      doc.rect(cx, y, kpiW, kpiH, 'F');
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.25);
      doc.rect(cx, y, kpiW, kpiH, 'S');
      doc.setFillColor(...card.topColor);
      doc.rect(cx, y, kpiW, 1.1, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(...COLORS.textMuted);
      doc.text(card.title, cx + 2.8, y + 4.8);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(...card.valColor);
      doc.text(card.value, cx + 2.8, y + 12.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.1);
      doc.setTextColor(...COLORS.textMuted);
      doc.text(card.sub, cx + 2.8, y + 17.4);
    });

    y += kpiH + (sec.showKpiComments ? 3.5 : 6);

    if (sec.showKpiComments) {
      const execText = `Síntesis Gerencial: Durante el período de ${monthLabel} se evaluó el desempeño de ${reportRows.length} operario(s) frente a un plan diario establecido de ${dailyPlan} reparaciones/día (${planBasisLabel}). El equipo alcanzó ${totRepEfectivas} reparaciones efectivas contra una meta acumulada de ${totPlan} (cumplimiento global del ${cumplimientoGlobal}%, balance neto de ${totDiff > 0 ? `+${totDiff}` : totDiff} servicios y promedio operativo de ${avgRepDiaGlobal} rep./día). Del total analizado, ${cumplenPlan.length} operario(s) cumplieron o superaron el plan y ${bajoPlan.length} finalizaron por debajo de la meta.`;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.3);
      const execLines = doc.splitTextToSize(execText, contentW - 8);
      const execBoxH = execLines.length * 4.1 + 5;
      ensureSpace(execBoxH + 2);

      doc.setFillColor(...COLORS.bgLight);
      doc.rect(marginX, y, contentW, execBoxH, 'F');
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.25);
      doc.rect(marginX, y, contentW, execBoxH, 'S');
      doc.setFillColor(...COLORS.cobalt);
      doc.rect(marginX, y, 1.2, execBoxH, 'F');

      doc.setTextColor(...COLORS.textMain);
      doc.text(execLines, marginX + 4.5, y + 4.8);
      y += execBoxH + 6;
    }
  }

  // =========================================================================
  // SECTION: OFFICIAL PRODUCTIVITY COMPARISON TABLE
  // =========================================================================
  if (sec.showProductivityTable) {
    drawSectionHeading('Cuadro Oficial de Productividad y Cumplimiento por Operario', 26);

    const prodCols = [
      { label: 'N°', w: 9, align: 'center' as const },
      { label: 'Nombre + Código', w: 63, align: 'left' as const },
      { label: 'Días Trabajado', w: 22, align: 'center' as const },
      { label: 'Rep. Efectivas', w: 22, align: 'center' as const },
      { label: 'Total Plan', w: 20, align: 'center' as const },
      { label: 'Diferencia', w: 22, align: 'center' as const },
      { label: '% Cumpl. / Prom.', w: 24, align: 'center' as const }
    ];

    const drawProdTableHeader = () => {
      const hdrH = 8.5;
      doc.setFillColor(...COLORS.navy);
      doc.rect(marginX, y, contentW, hdrH, 'F');
      let cx = marginX;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(...COLORS.white);
      prodCols.forEach(col => {
        doc.setDrawColor(...COLORS.borderDark);
        doc.setLineWidth(0.25);
        doc.rect(cx, y, col.w, hdrH, 'S');
        if (col.align === 'left') {
          doc.text(col.label, cx + 2.5, y + 5.5);
        } else {
          doc.text(col.label, cx + col.w / 2, y + 5.5, { align: 'center' });
        }
        cx += col.w;
      });
      y += hdrH;
    };

    drawProdTableHeader();

    reportRows.forEach((row, idx) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.1);
      const nameLines = doc.splitTextToSize(row.displayNameAndCode, prodCols[1].w - 5);
      const rowH = Math.max(7.2, nameLines.length * 3.8 + 3.2);

      if (ensureSpace(rowH)) {
        drawProdTableHeader();
      }

      const rowBg = idx % 2 === 0 ? COLORS.white : COLORS.bgLight;
      const pct = row.totalPlan > 0 ? Math.round((row.repEfectivas / row.totalPlan) * 100) : row.repEfectivas > 0 ? 100 : 0;
      const avgDay = row.diasTrabajadosExcel > 0 ? (row.repEfectivas / row.diasTrabajadosExcel).toFixed(1) : '0.0';

      const diffBg = row.diferencia > 0 ? COLORS.greenBg : row.diferencia < 0 ? COLORS.redBg : COLORS.bgHeaderCell;
      const diffTextCol = row.diferencia > 0 ? COLORS.greenText : row.diferencia < 0 ? COLORS.redText : COLORS.textMain;
      const diffStr = row.diferencia > 0 ? `+${row.diferencia}` : String(row.diferencia);

      const values = [
        String(idx + 1),
        nameLines,
        String(row.diasTrabajadosExcel),
        String(row.repEfectivas),
        String(row.totalPlan),
        diffStr,
        `${pct}% (${avgDay}/d)`
      ];

      let cx = marginX;
      prodCols.forEach((col, cIdx) => {
        const fillCol = cIdx === 5 ? diffBg : rowBg;
        doc.setFillColor(...fillCol);
        doc.rect(cx, y, col.w, rowH, 'F');
        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.22);
        doc.rect(cx, y, col.w, rowH, 'S');

        if (cIdx === 5) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.3);
          doc.setTextColor(...diffTextCol);
        } else if (cIdx === 1 || cIdx === 3) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.1);
          doc.setTextColor(...COLORS.navy);
        } else if (cIdx === 0) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.8);
          doc.setTextColor(...COLORS.textMuted);
        } else {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(...COLORS.textMain);
        }

        const val = values[cIdx];
        if (Array.isArray(val)) {
          doc.text(val, cx + 2.5, y + 4.6);
        } else {
          doc.text(val, cx + col.w / 2, y + rowH / 2 + 1.2, { align: 'center' });
        }
        cx += col.w;
      });

      y += rowH;
    });

    const totRowH = 8.2;
    if (ensureSpace(totRowH)) {
      drawProdTableHeader();
    }
    const totDiffStr = totDiff > 0 ? `+${totDiff}` : String(totDiff);
    const totDiffBg = totDiff > 0 ? COLORS.greenBg : totDiff < 0 ? COLORS.redBg : COLORS.bgHeaderCell;
    const totDiffText = totDiff > 0 ? COLORS.greenText : totDiff < 0 ? COLORS.redText : COLORS.navy;

    let tcx = marginX;
    const firstTwoW = prodCols[0].w + prodCols[1].w;
    doc.setFillColor(...COLORS.slateDark);
    doc.rect(tcx, y, firstTwoW, totRowH, 'F');
    doc.setDrawColor(...COLORS.borderDark);
    doc.rect(tcx, y, firstTwoW, totRowH, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.white);
    doc.text(`TOTAL GENERAL (${reportRows.length} OPERARIOS)`, tcx + 2.5, y + 5.2);
    tcx += firstTwoW;

    const totCells = [
      String(totDiasTrabajadosExcel),
      String(totRepEfectivas),
      String(totPlan),
      totDiffStr,
      `${cumplimientoGlobal}% (${avgRepDiaGlobal}/d)`
    ];
    totCells.forEach((val, i) => {
      const col = prodCols[i + 2];
      const isDiff = i === 3;
      doc.setFillColor(...(isDiff ? totDiffBg : COLORS.slateDark));
      doc.rect(tcx, y, col.w, totRowH, 'F');
      doc.setDrawColor(...COLORS.borderDark);
      doc.rect(tcx, y, col.w, totRowH, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.1);
      doc.setTextColor(...(isDiff ? totDiffText : COLORS.white));
      doc.text(val, tcx + col.w / 2, y + 5.2, { align: 'center' });
      tcx += col.w;
    });

    y += totRowH + (sec.showProductivityComments ? 2.5 : 6);

    if (sec.showProductivityComments) {
      drawNoteBelowTable(
        'Nota Metodológica: "Días Trabajado" cuenta fechas únicas en la columna Fecha Cierre (cruce exacto Código = Despachador). "Rep. Efectivas" contabiliza los trabajos en Teléfono o Servicio. "Total Plan" multiplica los días laborales por el plan diario. "Diferencia" se destaca en verde (> 0) y rojo suave (< 0).'
      );
    }
  }

  // =========================================================================
  // SECTION: JUSTIFIED DAYS & UNJUSTIFIED ABSENCES BY OPERARIO
  // =========================================================================
  if (sec.showAttendanceTable) {
    drawSectionHeading('Resumen de Días Justificados y Ausencias Injustificadas por Operario', 26);

    const attCols = [
      { label: 'Nombre + Código', w: 48, align: 'left' as const },
      { label: 'Trabajando', w: 20, align: 'center' as const },
      { label: 'Días Justif.', w: 20, align: 'center' as const },
      { label: 'Aus. Injust.', w: 22, align: 'center' as const },
      { label: 'Detalle de Motivos Justificados y Ausencias (Fechas)', w: 72, align: 'left' as const }
    ];

    const drawAttTableHeader = () => {
      const hdrH = 8.5;
      doc.setFillColor(...COLORS.navyMid);
      doc.rect(marginX, y, contentW, hdrH, 'F');
      let cx = marginX;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...COLORS.white);
      attCols.forEach(col => {
        doc.setDrawColor(...COLORS.borderDark);
        doc.setLineWidth(0.25);
        doc.rect(cx, y, col.w, hdrH, 'S');
        if (col.align === 'left') {
          doc.text(col.label, cx + 2.5, y + 5.5);
        } else {
          doc.text(col.label, cx + col.w / 2, y + 5.5, { align: 'center' });
        }
        cx += col.w;
      });
      y += hdrH;
    };

    drawAttTableHeader();

    reportRows.forEach((row, idx) => {
      const hasJust = row.justificaciones.length > 0;
      const hasUnjust = row.ausenciasInjustificadas > 0;

      const detailTextParts: string[] = [];
      if (!hasJust && !hasUnjust) {
        detailTextParts.push('Asistencia regular sin ausencias ni novedades.');
      } else {
        row.justificaciones.forEach(j => {
          const notesMap = j.customNotesByDate || {};
          const hasPerDateNotes = Object.keys(notesMap).length > 0;
          const dateStrings = j.dates.map(d => {
            const shortD = formatShortDate(d);
            const note = notesMap[d];
            return note ? `${shortD} ("${note}")` : shortD;
          });
          const descPart = !hasPerDateNotes && j.description ? ` — ${j.description}` : '';
          detailTextParts.push(
            `• ${j.reasonName} (Justificado, ${j.count}d): ${dateStrings.join(', ')}${descPart}`
          );
        });
        if (hasUnjust) {
          detailTextParts.push(
            `• Ausencia Injustificada (${row.ausenciasInjustificadas}d): ${row.ausenciaInjustificadaDates.map(formatShortDate).join(', ')}`
          );
        }
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      const nameLines = doc.splitTextToSize(row.displayNameAndCode, attCols[0].w - 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      const detailLines: string[] = [];
      detailTextParts.forEach(part => {
        const wrapped = doc.splitTextToSize(part, attCols[4].w - 5);
        detailLines.push(...wrapped);
      });

      const maxLines = Math.max(nameLines.length, detailLines.length);
      const rowH = Math.max(7.6, maxLines * 3.7 + 3.4);

      if (ensureSpace(rowH)) {
        drawAttTableHeader();
      }

      const rowBg = idx % 2 === 0 ? COLORS.white : COLORS.bgLight;
      let cx = marginX;

      doc.setFillColor(...rowBg);
      doc.rect(cx, y, attCols[0].w, rowH, 'F');
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.22);
      doc.rect(cx, y, attCols[0].w, rowH, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.navy);
      doc.text(nameLines, cx + 2.5, y + 4.6);
      cx += attCols[0].w;

      doc.setFillColor(...rowBg);
      doc.rect(cx, y, attCols[1].w, rowH, 'F');
      doc.rect(cx, y, attCols[1].w, rowH, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...COLORS.greenText);
      doc.text(String(row.diasLaboralesAsistencia), cx + attCols[1].w / 2, y + 4.8, { align: 'center' });
      cx += attCols[1].w;

      doc.setFillColor(...rowBg);
      doc.rect(cx, y, attCols[2].w, rowH, 'F');
      doc.rect(cx, y, attCols[2].w, rowH, 'S');
      doc.setTextColor(...(row.totalDiasJustificados > 0 ? COLORS.skyText : COLORS.textMuted));
      doc.text(String(row.totalDiasJustificados), cx + attCols[2].w / 2, y + 4.8, { align: 'center' });
      cx += attCols[2].w;

      doc.setFillColor(...(hasUnjust ? COLORS.redBg : rowBg));
      doc.rect(cx, y, attCols[3].w, rowH, 'F');
      doc.rect(cx, y, attCols[3].w, rowH, 'S');
      doc.setTextColor(...(hasUnjust ? COLORS.redText : COLORS.textMuted));
      doc.text(String(row.ausenciasInjustificadas), cx + attCols[3].w / 2, y + 4.8, { align: 'center' });
      cx += attCols[3].w;

      doc.setFillColor(...rowBg);
      doc.rect(cx, y, attCols[4].w, rowH, 'F');
      doc.rect(cx, y, attCols[4].w, rowH, 'S');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...(!hasJust && !hasUnjust ? COLORS.greenText : COLORS.textMain));
      doc.text(detailLines, cx + 2.5, y + 4.6);

      y += rowH;
    });

    const attTotH = 7.8;
    if (ensureSpace(attTotH)) {
      drawAttTableHeader();
    }
    let acx = marginX;
    const attTotCells = [
      { text: 'TOTALES DE ASISTENCIA', w: attCols[0].w, align: 'left' as const, col: COLORS.navy },
      { text: String(totDiasAsistencia), w: attCols[1].w, align: 'center' as const, col: COLORS.greenText },
      { text: String(totJustificados), w: attCols[2].w, align: 'center' as const, col: COLORS.skyText },
      {
        text: String(totInjustificados),
        w: attCols[3].w,
        align: 'center' as const,
        col: totInjustificados > 0 ? COLORS.redText : COLORS.navy
      },
      { text: `Asistencia perfecta: ${asistenciaPerfecta.length} operario(s)`, w: attCols[4].w, align: 'left' as const, col: COLORS.borderDark }
    ];
    attTotCells.forEach(cell => {
      doc.setFillColor(...COLORS.bgTotalLight);
      doc.rect(acx, y, cell.w, attTotH, 'F');
      doc.setDrawColor(...COLORS.border);
      doc.rect(acx, y, cell.w, attTotH, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...cell.col);
      if (cell.align === 'left') {
        doc.text(cell.text, acx + 2.5, y + 5.1);
      } else {
        doc.text(cell.text, acx + cell.w / 2, y + 5.1, { align: 'center' });
      }
      acx += cell.w;
    });

    y += attTotH + (sec.showAttendanceComments ? 2.5 : 6);

    if (sec.showAttendanceComments) {
      drawNoteBelowTable(
        `Resumen de Asistencia: Se registraron ${totDiasAsistencia} jornadas trabajadas, ${totJustificados} día(s) justificado(s) bajo motivos autorizados y ${totInjustificados} ausencia(s) injustificada(s) durante el mes de ${monthLabel}.`
      );
    }
  }

  // =========================================================================
  // SECTION: CONSISTENCY AUDIT (ASISTENCIA VS INTREPARADAS)
  // =========================================================================
  if (sec.showAuditSection) {
    drawSectionHeading('Auditoría de Consistencia (Asistencia vs. IntReparadas)', 18);

    if (allConflicts.length === 0) {
      const okText =
        'Verificación Conforme: No se detectaron discrepancias entre el registro diario de asistencia (días justificados o ausencias) y las reparaciones cerradas en el archivo IntReparadas.';
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      const okLines = doc.splitTextToSize(okText, contentW - 10);
      const okH = okLines.length * 4 + 5;
      ensureSpace(okH + 4);
      doc.setFillColor(...COLORS.greenCardBg);
      doc.rect(marginX, y, contentW, okH, 'F');
      doc.setDrawColor(...COLORS.greenBorder);
      doc.rect(marginX, y, contentW, okH, 'S');
      doc.setTextColor(...COLORS.greenText);
      doc.text(okLines, marginX + 4, y + 4.8);
      y += okH + (sec.showAuditComments ? 2.5 : 6);
    } else {
      const audCols = [
        { label: 'Operario', w: 62, align: 'left' as const },
        { label: 'Fecha', w: 24, align: 'center' as const },
        { label: 'Estado en Asistencia', w: 62, align: 'left' as const },
        { label: 'Cierres Excel', w: 34, align: 'center' as const }
      ];

      const drawAudHeader = () => {
        const hh = 7.5;
        doc.setFillColor(...COLORS.amberBg);
        doc.rect(marginX, y, contentW, hh, 'F');
        let cx = marginX;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.6);
        doc.setTextColor(...COLORS.amberText);
        audCols.forEach(c => {
          doc.setDrawColor(...COLORS.amberBorder);
          doc.rect(cx, y, c.w, hh, 'S');
          if (c.align === 'left') doc.text(c.label, cx + 2.5, y + 5);
          else doc.text(c.label, cx + c.w / 2, y + 5, { align: 'center' });
          cx += c.w;
        });
        y += hh;
      };

      drawAudHeader();
      allConflicts.forEach(cf => {
        const rh = 7;
        if (ensureSpace(rh)) drawAudHeader();
        let cx = marginX;
        const vals = [cf.operarioLabel, formatShortDate(cf.dateStr), cf.reasonName, `${cf.excelRepairsCount} cierre(s)`];
        audCols.forEach((c, idx) => {
          doc.setFillColor(...COLORS.amberCardBg);
          doc.rect(cx, y, c.w, rh, 'F');
          doc.setDrawColor(...COLORS.amberBorder);
          doc.rect(cx, y, c.w, rh, 'S');
          doc.setFont('helvetica', idx === 0 || idx === 3 ? 'bold' : 'normal');
          doc.setFontSize(7.8);
          doc.setTextColor(...COLORS.amberText);
          if (c.align === 'left') doc.text(vals[idx], cx + 2.5, y + 4.7);
          else doc.text(vals[idx], cx + c.w / 2, y + 4.7, { align: 'center' });
          cx += c.w;
        });
        y += rh;
      });
      y += sec.showAuditComments ? 2.5 : 6;
    }

    if (sec.showAuditComments) {
      drawNoteBelowTable(
        'Nota de Auditoría: Se contrasta automáticamente el código Despachador y la Fecha Cierre de IntReparadas contra los días marcados como ausencia o justificación en la pestaña Asistencia.'
      );
    }
  }

  // =========================================================================
  // SECTION: CONCLUSIONS
  // =========================================================================
  if (sec.showConclusionsSection) {
    const conclusionBullets: string[] = [];
    if (topPerformer) {
      conclusionBullets.push(
        `• Mayor Productividad / Cumplimiento: ${topPerformer.displayNameAndCode} con ${topPerformer.repEfectivas} reparaciones efectivas y una diferencia de ${topPerformer.diferencia > 0 ? `+${topPerformer.diferencia}` : topPerformer.diferencia} respecto a su plan.`
      );
    }
    conclusionBullets.push(
      `• Balance de Cumplimiento: ${superanPlan.length} operario(s) superaron la meta asignada y ${bajoPlan.length} presentaron saldo negativo respecto al plan diario de ${dailyPlan} rep./día.`
    );
    conclusionBullets.push(
      conInjustificadas.length === 0
        ? '• Disciplina y Asistencia: No se reportaron ausencias injustificadas durante el período evaluado.'
        : `• Disciplina y Asistencia: ${conInjustificadas.length} operario(s) acumularon ${totInjustificados} ausencia(s) injustificada(s) (${conInjustificadas.map(r => r.displayNameAndCode).join(', ')}).`
    );
    if (settings.observations.trim()) {
      conclusionBullets.push(`• Observaciones de Coordinación: ${settings.observations.trim()}`);
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    const bulletWrappedLines: string[] = [];
    conclusionBullets.forEach(b => {
      bulletWrappedLines.push(...doc.splitTextToSize(b, contentW - 10));
    });
    const conclBoxH = bulletWrappedLines.length * 4 + 10;

    drawSectionHeading('Conclusiones Operativas del Período', Math.min(conclBoxH + 6, 80));

    ensureSpace(conclBoxH + 4);
    doc.setFillColor(...COLORS.bgLight);
    doc.rect(marginX, y, contentW, conclBoxH, 'F');
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.25);
    doc.rect(marginX, y, contentW, conclBoxH, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    doc.setTextColor(...COLORS.navy);
    doc.text('Puntos Clave para Seguimiento de Jefatura:', marginX + 4, y + 5.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.textMain);
    doc.text(bulletWrappedLines, marginX + 4, y + 10.2);
    y += conclBoxH + 6;
  }

  // =========================================================================
  // SECTION: REPARACIONES POR CENTRAL TELEFÓNICA (CENTRAL × GRUPO + TOTAL)
  // =========================================================================
  if (sec.showCentralGrupoTable) {
    drawSectionHeading('Reparaciones por Central Telefónica', 28);

    if (centralGrupoData.rows.length === 0) {
      const emptyH = 12;
      ensureSpace(emptyH + 4);
      doc.setFillColor(...COLORS.bgLight);
      doc.rect(marginX, y, contentW, emptyH, 'F');
      doc.setDrawColor(...COLORS.border);
      doc.rect(marginX, y, contentW, emptyH, 'S');
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.textMuted);
      doc.text(
        `No existen reparaciones registradas en IntReparadas para el período ${monthLabel}.`,
        marginX + contentW / 2,
        y + 7.2,
        { align: 'center' }
      );
      y += emptyH + (sec.showCentralGrupoComments ? 2.5 : 6);
    } else {
      const groups = centralGrupoData.groups;
      const totalColW = 24;
      const centralColW = Math.max(36, Math.min(54, contentW - totalColW - groups.length * 19));
      const remainingW = contentW - centralColW - totalColW;
      const groupColW = groups.length > 0 ? remainingW / groups.length : remainingW;
      const cgFontSize = groups.length > 7 ? 6.8 : groups.length > 4 ? 7.3 : 7.8;

      const cgCols = [
        { key: '__central__', label: 'Central Telefónica', w: centralColW, align: 'left' as const },
        ...groups.map(g => ({ key: g, label: g, w: groupColW, align: 'center' as const })),
        { key: '__total__', label: 'Total General', w: totalColW, align: 'center' as const }
      ];

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(cgFontSize);
      const wrappedHeaders = cgCols.map(c => doc.splitTextToSize(c.label, Math.max(8, c.w - 3)));
      const maxHdrLines = Math.max(1, ...wrappedHeaders.map(w => w.length));
      const cgHdrH = Math.max(8.5, maxHdrLines * 3.4 + 4);

      const drawCgHeader = () => {
        ensureSpace(cgHdrH + 8);
        doc.setFillColor(...COLORS.navy);
        doc.rect(marginX, y, contentW, cgHdrH, 'F');
        let cx = marginX;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(cgFontSize);
        doc.setTextColor(...COLORS.white);
        cgCols.forEach((col, i) => {
          doc.setDrawColor(...COLORS.borderDark);
          doc.setLineWidth(0.25);
          doc.rect(cx, y, col.w, cgHdrH, 'S');
          const lines = wrappedHeaders[i];
          const startY = y + (cgHdrH - (lines.length - 1) * 3.4) / 2 + 1.1;
          if (col.align === 'left') {
            doc.text(lines, cx + 2.2, startY);
          } else {
            doc.text(lines, cx + col.w / 2, startY, { align: 'center' });
          }
          cx += col.w;
        });
        y += cgHdrH;
      };

      drawCgHeader();

      centralGrupoData.rows.forEach((row, idx) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(cgFontSize);
        const centralLines = doc.splitTextToSize(row.central, centralColW - 4);
        const rowH = Math.max(7, centralLines.length * 3.6 + 3);

        if (ensureSpace(rowH)) {
          drawCgHeader();
        }

        const rowBg = idx % 2 === 0 ? COLORS.white : COLORS.bgLight;
        let cx = marginX;

        // Central
        doc.setFillColor(...rowBg);
        doc.rect(cx, y, centralColW, rowH, 'F');
        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.22);
        doc.rect(cx, y, centralColW, rowH, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(cgFontSize);
        doc.setTextColor(...COLORS.navy);
        doc.text(centralLines, cx + 2.2, y + 4.5);
        cx += centralColW;

        // Group cells
        groups.forEach(g => {
          const val = row.countsByGroup[g] || 0;
          doc.setFillColor(...rowBg);
          doc.rect(cx, y, groupColW, rowH, 'F');
          doc.rect(cx, y, groupColW, rowH, 'S');
          doc.setFont('helvetica', val > 0 ? 'bold' : 'normal');
          doc.setFontSize(cgFontSize);
          doc.setTextColor(...(val > 0 ? COLORS.textMain : COLORS.textMuted));
          doc.text(String(val), cx + groupColW / 2, y + rowH / 2 + 1.1, { align: 'center' });
          cx += groupColW;
        });

        // Total General column
        doc.setFillColor(...COLORS.skySoftBg);
        doc.rect(cx, y, totalColW, rowH, 'F');
        doc.rect(cx, y, totalColW, rowH, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(cgFontSize + 0.2);
        doc.setTextColor(...COLORS.skyText);
        doc.text(String(row.totalGeneral), cx + totalColW / 2, y + rowH / 2 + 1.1, { align: 'center' });

        y += rowH;
      });

      // Bottom Total General Row
      const totH = 8;
      if (ensureSpace(totH)) {
        drawCgHeader();
      }
      let tcx = marginX;
      doc.setFillColor(...COLORS.slateDark);
      doc.rect(tcx, y, centralColW, totH, 'F');
      doc.setDrawColor(...COLORS.borderDark);
      doc.rect(tcx, y, centralColW, totH, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(cgFontSize);
      doc.setTextColor(...COLORS.white);
      doc.text('Total General', tcx + 2.2, y + 5.1);
      tcx += centralColW;

      groups.forEach(g => {
        doc.setFillColor(...COLORS.slateDark);
        doc.rect(tcx, y, groupColW, totH, 'F');
        doc.rect(tcx, y, groupColW, totH, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(cgFontSize);
        doc.setTextColor(...COLORS.white);
        doc.text(String(centralGrupoData.totalsByGroup[g] || 0), tcx + groupColW / 2, y + 5.1, { align: 'center' });
        tcx += groupColW;
      });

      doc.setFillColor(...COLORS.navy);
      doc.rect(tcx, y, totalColW, totH, 'F');
      doc.rect(tcx, y, totalColW, totH, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(cgFontSize + 0.3);
      doc.setTextColor(...COLORS.skyLight);
      doc.text(String(centralGrupoData.grandTotal), tcx + totalColW / 2, y + 5.1, { align: 'center' });

      y += totH + (sec.showCentralGrupoComments ? 2.5 : 6);
    }

    if (sec.showCentralGrupoComments) {
      drawNoteBelowTable(
        'Nota Metodológica: Distribución de trabajos reparados extraídos del archivo IntReparadas (filas = Central Telefónica, columnas = Grupo) contabilizando el total de Teléfonos/Servicios cerrados en cada central.'
      );
    }
  }

  // =========================================================================
  // SECTION: REPARACIONES POR DEMORA EN DÍAS Y AFECTACIONES
  // =========================================================================
  if (sec.showDemoraAfectacionesTable) {
    drawSectionHeading('Reparaciones por Demora en Días y Afectaciones', 28);

    if (centralDemoraAfectacionData.rows.length === 0) {
      const emptyH = 12;
      ensureSpace(emptyH + 4);
      doc.setFillColor(...COLORS.bgLight);
      doc.rect(marginX, y, contentW, emptyH, 'F');
      doc.setDrawColor(...COLORS.border);
      doc.rect(marginX, y, contentW, emptyH, 'S');
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.textMuted);
      doc.text(
        `No existen datos de demora o afectaciones en IntReparadas para el período ${monthLabel}.`,
        marginX + contentW / 2,
        y + 7.2,
        { align: 'center' }
      );
      y += emptyH + (sec.showDemoraAfectacionesComments ? 2.5 : 6);
    } else {
      const afCols = centralDemoraAfectacionData.afectacionCols;
      const metricColCount = 3 + afCols.length;
      const totalColW = 22;
      const centralColW = Math.max(34, Math.min(48, contentW - totalColW - metricColCount * 19));
      const remW = contentW - centralColW - totalColW;
      const delayW = metricColCount <= 4 ? 19 : Math.max(14, Math.min(20, remW / metricColCount));
      const usedDelayW = delayW * 3;
      const afColW = afCols.length > 0 ? Math.max(14, (remW - usedDelayW) / afCols.length) : 0;
      const dFontSize = metricColCount > 7 ? 6.6 : metricColCount > 5 ? 7 : 7.5;

      const daCols = [
        { id: '__central__', label: 'Central Telefónica', w: centralColW, align: 'left' as const },
        { id: 'd1', label: '1 día (< 2)', w: delayW, align: 'center' as const },
        { id: 'd3', label: '3 días (< 4)', w: delayW, align: 'center' as const },
        { id: 'd3p', label: '+3 días (> 3)', w: delayW, align: 'center' as const },
        ...afCols.map(c => ({ id: c.id, label: c.label, w: afColW, align: 'center' as const })),
        { id: '__total__', label: 'Total General', w: totalColW, align: 'center' as const }
      ];

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(dFontSize);
      const wrappedDaHeaders = daCols.map(c => doc.splitTextToSize(c.label, Math.max(8, c.w - 2.4)));
      const maxHdrLines = Math.max(1, ...wrappedDaHeaders.map(w => w.length));
      const daHdrH = Math.max(9, maxHdrLines * 3.3 + 4);

      const drawDaHeader = () => {
        ensureSpace(daHdrH + 8);
        doc.setFillColor(...COLORS.navyMid);
        doc.rect(marginX, y, contentW, daHdrH, 'F');
        let cx = marginX;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(dFontSize);
        doc.setTextColor(...COLORS.white);
        daCols.forEach((col, i) => {
          doc.setDrawColor(...COLORS.borderDark);
          doc.setLineWidth(0.25);
          doc.rect(cx, y, col.w, daHdrH, 'S');
          const lines = wrappedDaHeaders[i];
          const startY = y + (daHdrH - (lines.length - 1) * 3.3) / 2 + 1.1;
          if (col.align === 'left') {
            doc.text(lines, cx + 2.2, startY);
          } else {
            doc.text(lines, cx + col.w / 2, startY, { align: 'center' });
          }
          cx += col.w;
        });
        y += daHdrH;
      };

      drawDaHeader();

      centralDemoraAfectacionData.rows.forEach((row, idx) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(dFontSize);
        const centralLines = doc.splitTextToSize(row.central, centralColW - 4);
        const rowH = Math.max(7, centralLines.length * 3.6 + 3);

        if (ensureSpace(rowH)) {
          drawDaHeader();
        }

        const rowBg = idx % 2 === 0 ? COLORS.white : COLORS.bgLight;
        let cx = marginX;

        // Central
        doc.setFillColor(...rowBg);
        doc.rect(cx, y, centralColW, rowH, 'F');
        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.22);
        doc.rect(cx, y, centralColW, rowH, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(dFontSize);
        doc.setTextColor(...COLORS.navy);
        doc.text(centralLines, cx + 2.2, y + 4.5);
        cx += centralColW;

        const delayVals = [
          { v: row.delay1Dia, col: delayW, bg: rowBg, tc: row.delay1Dia > 0 ? COLORS.greenText : COLORS.textMuted },
          { v: row.delay3Dias, col: delayW, bg: rowBg, tc: row.delay3Dias > 0 ? COLORS.skyText : COLORS.textMuted },
          {
            v: row.delayMas3Dias,
            col: delayW,
            bg: row.delayMas3Dias > 0 ? COLORS.redCardBg : rowBg,
            tc: row.delayMas3Dias > 0 ? COLORS.redText : COLORS.textMuted
          }
        ];

        delayVals.forEach(dv => {
          doc.setFillColor(...dv.bg);
          doc.rect(cx, y, dv.col, rowH, 'F');
          doc.rect(cx, y, dv.col, rowH, 'S');
          doc.setFont('helvetica', dv.v > 0 ? 'bold' : 'normal');
          doc.setFontSize(dFontSize);
          doc.setTextColor(...dv.tc);
          doc.text(String(dv.v), cx + dv.col / 2, y + rowH / 2 + 1.1, { align: 'center' });
          cx += dv.col;
        });

        afCols.forEach(afCol => {
          const val = row.afectacionesCounts[afCol.id] || 0;
          doc.setFillColor(...(val > 0 ? COLORS.amberCardBg : rowBg));
          doc.rect(cx, y, afColW, rowH, 'F');
          doc.rect(cx, y, afColW, rowH, 'S');
          doc.setFont('helvetica', val > 0 ? 'bold' : 'normal');
          doc.setFontSize(dFontSize);
          doc.setTextColor(...(val > 0 ? COLORS.amberText : COLORS.textMuted));
          doc.text(String(val), cx + afColW / 2, y + rowH / 2 + 1.1, { align: 'center' });
          cx += afColW;
        });

        // Row Total General
        doc.setFillColor(...COLORS.skySoftBg);
        doc.rect(cx, y, totalColW, rowH, 'F');
        doc.rect(cx, y, totalColW, rowH, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(dFontSize + 0.2);
        doc.setTextColor(...COLORS.skyText);
        doc.text(String(row.totalGeneral), cx + totalColW / 2, y + rowH / 2 + 1.1, { align: 'center' });

        y += rowH;
      });

      // Bottom Total General Row
      const totH = 8;
      if (ensureSpace(totH)) {
        drawDaHeader();
      }
      let tcx = marginX;
      doc.setFillColor(...COLORS.slateDark);
      doc.rect(tcx, y, centralColW, totH, 'F');
      doc.setDrawColor(...COLORS.borderDark);
      doc.rect(tcx, y, centralColW, totH, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(dFontSize);
      doc.setTextColor(...COLORS.white);
      doc.text('Total General', tcx + 2.2, y + 5.1);
      tcx += centralColW;

      const totDelayVals = [
        centralDemoraAfectacionData.totalDelay1Dia,
        centralDemoraAfectacionData.totalDelay3Dias,
        centralDemoraAfectacionData.totalDelayMas3Dias
      ];
      totDelayVals.forEach(tv => {
        doc.setFillColor(...COLORS.slateDark);
        doc.rect(tcx, y, delayW, totH, 'F');
        doc.rect(tcx, y, delayW, totH, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(dFontSize);
        doc.setTextColor(...COLORS.white);
        doc.text(String(tv), tcx + delayW / 2, y + 5.1, { align: 'center' });
        tcx += delayW;
      });

      afCols.forEach(afCol => {
        const tv = centralDemoraAfectacionData.totalsByAfectacion[afCol.id] || 0;
        doc.setFillColor(...COLORS.slateDark);
        doc.rect(tcx, y, afColW, totH, 'F');
        doc.rect(tcx, y, afColW, totH, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(dFontSize);
        doc.setTextColor(...COLORS.white);
        doc.text(String(tv), tcx + afColW / 2, y + 5.1, { align: 'center' });
        tcx += afColW;
      });

      doc.setFillColor(...COLORS.navy);
      doc.rect(tcx, y, totalColW, totH, 'F');
      doc.rect(tcx, y, totalColW, totH, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(dFontSize + 0.3);
      doc.setTextColor(...COLORS.skyLight);
      doc.text(String(centralDemoraAfectacionData.grandTotal), tcx + totalColW / 2, y + 5.1, { align: 'center' });

      y += totH + (sec.showDemoraAfectacionesComments ? 2.5 : 6);
    }

    if (sec.showDemoraAfectacionesComments) {
      const afSummary =
        centralDemoraAfectacionData.afectacionCols.length > 0
          ? ` Las columnas de Afectaciones (${centralDemoraAfectacionData.afectacionCols.map(c => c.label).join(', ')}) cuentan las reparaciones cuya columna "Fecha Cierre" coincide con el intervalo de fechas configurado en el Módulo 2.`
          : ' No hay afectaciones con rango de fechas activo configuradas actualmente en el Módulo 2.';
      drawNoteBelowTable(
        `Nota Metodológica: Clasificación según la columna "Demora en Días" de IntReparadas: 1 día (< 2), 3 días (< 4, rango 2 a 3 días) y +3 días (> 3).${afSummary}`
      );
    }
  }

  // =========================================================================
  // RUNNING HEADERS (PAGES 2+) & FOOTERS (ALL PAGES)
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    if (p >= 2) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...COLORS.textMuted);
      doc.text(settings.companyOrDept, marginX, 11.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`${docCode}  |  Período: ${monthLabel}`, pageWidth - marginX, 11.5, { align: 'right' });

      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.3);
      doc.line(marginX, 14, pageWidth - marginX, 14);
    }

    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageHeight - 15, pageWidth - marginX, pageHeight - 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...COLORS.textMuted);
    doc.text('Documento Oficial de Gestión Operativa · Uso Interno', marginX, pageHeight - 10.5);

    doc.setFont('helvetica', 'bold');
    doc.text(
      `Generado: ${shortTimestamp}   |   Página ${p} de ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 10.5,
      { align: 'right' }
    );
  }

  return doc.output('blob');
}
