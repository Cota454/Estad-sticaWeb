import { RepairRecord } from '../types';
import {
  Operario,
  AttendanceReason,
  OperariosAttendanceStore,
  OperariosPlanConfig,
  OperarioWordReportRow,
  OperarioJustificationDetail,
  OperarioConflictItem
} from '../types/operarios';

export interface CalendarDayInfo {
  dayNum: number;
  dateStr: string; // YYYY-MM-DD
  headerLabel: string; // e.g. 'mart-01'
  dayOfWeek: number; // 0 = Sun, 1 = Mon, ... 6 = Sat
  isSunday: boolean;
  isFuture: boolean; // > PC today
  isToday: boolean;
}

const SHORT_DAY_ES: Record<number, string> = {
  0: 'dom',
  1: 'lun',
  2: 'mart',
  3: 'miér',
  4: 'juev',
  5: 'vier',
  6: 'sáb'
};

export const MONTH_NAMES_FULL_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

/**
 * Generates the local PC date string YYYY-MM-DD (zero-padded).
 */
export function getLocalPcTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Builds calendar columns for a given YYYY-MM month, marking Sundays and future days (> PC today).
 */
export function buildMonthCalendarDays(monthKey: string): CalendarDayInfo[] {
  const [yStr, mStr] = monthKey.split('-');
  const year = parseInt(yStr, 10);
  const monthIdx = parseInt(mStr, 10) - 1; // 0-indexed
  if (isNaN(year) || isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) return [];

  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const pcTodayStr = getLocalPcTodayStr();
  const result: CalendarDayInfo[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateObj = new Date(year, monthIdx, d);
    const dow = dateObj.getDay();
    const dd = String(d).padStart(2, '0');
    const mm = String(monthIdx + 1).padStart(2, '0');
    const dateStr = `${year}-${mm}-${dd}`;
    const shortName = SHORT_DAY_ES[dow] || '';

    result.push({
      dayNum: d,
      dateStr,
      headerLabel: `${shortName}-${dd}`,
      dayOfWeek: dow,
      isSunday: dow === 0,
      isFuture: dateStr > pcTodayStr,
      isToday: dateStr === pcTodayStr
    });
  }

  return result;
}

/**
 * Normalizes column names for resilient Excel header lookup.
 */
function normalizeHeaderName(key: string): string {
  return key
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Finds the value from rawRowData matching any of the candidate normalized header keys.
 */
function getFieldFromRaw(raw: Record<string, any> | undefined, candidates: string[]): string {
  if (!raw) return '';
  const keys = Object.keys(raw);
  for (const cand of candidates) {
    const exactKey = keys.find(k => normalizeHeaderName(k) === cand);
    if (exactKey !== undefined && raw[exactKey] !== undefined && raw[exactKey] !== null) {
      const val = String(raw[exactKey]).trim();
      if (val !== '') return val;
    }
  }
  return '';
}

/**
 * Parses `Fecha de Cierre` formatted as `d/m/a hh/mm/ss`, `d/m/yyyy hh:mm:ss`, `yyyy-mm-dd`, etc.
 * Returns normalized `YYYY-MM-DD` or null if unparseable.
 */
export function parseFechaCierreToDay(rawVal: any): string | null {
  if (rawVal === undefined || rawVal === null || rawVal === '') return null;

  if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
    const y = rawVal.getFullYear();
    const m = String(rawVal.getMonth() + 1).padStart(2, '0');
    const d = String(rawVal.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const str = String(rawVal).trim();
  if (!str) return null;

  // Strip time portion (`hh:mm:ss` or `hh/mm/ss` separated by space or T)
  const datePart = str.split(/[\sT]+/)[0].trim();

  // Case 1: YYYY-MM-DD or YYYY/MM/DD
  const ymdMatch = datePart.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})$/);
  if (ymdMatch) {
    const y = parseInt(ymdMatch[1], 10);
    const m = parseInt(ymdMatch[2], 10);
    const d = parseInt(ymdMatch[3], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Case 2: d/m/a or dd/mm/yyyy or d-m-yyyy
  const dmyMatch = datePart.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
  if (dmyMatch) {
    const d = parseInt(dmyMatch[1], 10);
    const m = parseInt(dmyMatch[2], 10);
    let y = parseInt(dmyMatch[3], 10);
    if (y < 100) y += 2000;
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Case 3: Excel numeric date
  const num = Number(str);
  if (!isNaN(num) && num > 25000 && num < 70000) {
    const excelEpoch = new Date(1899, 11, 30);
    const dt = new Date(excelEpoch.getTime() + num * 86400000);
    if (!isNaN(dt.getTime())) {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  return null;
}

export interface ExtractedIntReparadasRow {
  despachadorCode: string;
  fechaCierreDay: string; // YYYY-MM-DD
  telefonoOrServicio: string;
  recordId: string;
}

/**
 * Extracts normalized IntReparadas rows from module 3 `repairRecords`.
 * Filters out seed demo records if uploaded Excel records exist (or checks exact raw columns).
 */
export function extractIntReparadasRows(repairRecords: RepairRecord[]): {
  rows: ExtractedIntReparadasRow[];
  monthsAvailable: string[];
  hasUploadedExcelRows: boolean;
} {
  const excelOnly = repairRecords.filter(r => r.id.startsWith('rep_excel_') || (r.rawRowData && (
    getFieldFromRaw(r.rawRowData, ['despachador', 'despacho', 'codigodespachador', 'despachado']) !== '' ||
    getFieldFromRaw(r.rawRowData, ['fechadecierre', 'fechacierre', 'fcierre']) !== ''
  )));

  const hasUploadedExcelRows = excelOnly.length > 0;
  const sourceRecords = hasUploadedExcelRows ? excelOnly : [];

  const extracted: ExtractedIntReparadasRow[] = [];
  const monthSet = new Set<string>();

  sourceRecords.forEach(r => {
    const raw = r.rawRowData;

    // 1. Despachador (exact value trimmed)
    let despachador = getFieldFromRaw(raw, [
      'despachador',
      'despacho',
      'coddespachador',
      'codigodespachador',
      'operario',
      'despachadopor'
    ]);
    if (!despachador && r.technician && r.technician !== 'Brigada de Campo') {
      despachador = r.technician.trim();
    }

    // 2. Fecha de Cierre (only day YYYY-MM-DD)
    const rawFechaCierre = getFieldFromRaw(raw, [
      'fechadecierre',
      'fechacierre',
      'fcierre',
      'fechaliquidacion',
      'fechareparacion'
    ]);
    const parsedDay = parseFechaCierreToDay(rawFechaCierre) || parseFechaCierreToDay(r.date);
    if (!parsedDay) return;

    // 3. Telefono o Servicio (may appear under either column name)
    let telOrServ = getFieldFromRaw(raw, [
      'telefono',
      'telefonos',
      'servicio',
      'servicios',
      'abonado',
      'linea',
      'numero'
    ]);
    if (!telOrServ && r.serviceNumber && !r.serviceNumber.startsWith('SRV-')) {
      telOrServ = r.serviceNumber.trim();
    }

    if (!despachador || !telOrServ) return;

    monthSet.add(parsedDay.slice(0, 7));
    extracted.push({
      despachadorCode: despachador.trim(),
      fechaCierreDay: parsedDay,
      telefonoOrServicio: telOrServ.trim(),
      recordId: r.id
    });
  });

  const monthsAvailable = Array.from(monthSet).sort((a, b) => b.localeCompare(a));
  return {
    rows: extracted,
    monthsAvailable,
    hasUploadedExcelRows
  };
}

/**
 * Computes full analysis rows for the selected month, crossing Asistencia + IntReparadas Excel data.
 */
export function computeOperariosReport(params: {
  operarios: Operario[];
  reasons: AttendanceReason[];
  attendanceStore: OperariosAttendanceStore;
  monthKey: string;
  planConfig: OperariosPlanConfig;
  repairRecords: RepairRecord[];
}): {
  reportRows: OperarioWordReportRow[];
  calendarDays: CalendarDayInfo[];
  hasUploadedExcelRows: boolean;
  excelRowsInMonth: number;
  monthsAvailable: string[];
  dailyPlan: number;
} {
  const { operarios, reasons, attendanceStore, monthKey, planConfig, repairRecords } = params;
  const calendarDays = buildMonthCalendarDays(monthKey);
  const { rows: allIntRows, monthsAvailable, hasUploadedExcelRows } = extractIntReparadasRows(repairRecords);

  const monthIntRows = allIntRows.filter(r => r.fechaCierreDay.startsWith(monthKey));
  const dailyPlan = Math.max(1, planConfig.mode === 'preset' ? planConfig.presetValue : planConfig.customValue);
  const monthAtt = attendanceStore[monthKey] || {};
  const reasonMap = new Map<string, AttendanceReason>(reasons.map(r => [r.id, r]));

  const reportRows: OperarioWordReportRow[] = operarios.map(op => {
    const codeTrimmed = op.code.trim();
    // Exact match against Despachador column
    const opExcelRows = monthIntRows.filter(r => r.despachadorCode === codeTrimmed);

    // Count unique days worked from Fecha de Cierre + repairs per day
    const excelDayCountMap = new Map<string, number>();
    opExcelRows.forEach(r => {
      excelDayCountMap.set(r.fechaCierreDay, (excelDayCountMap.get(r.fechaCierreDay) || 0) + 1);
    });

    const diasTrabajadosExcel = excelDayCountMap.size;
    const repEfectivas = opExcelRows.length;

    // Attendance analysis (only non-Sunday, non-future days)
    const opAtt = monthAtt[op.id] || {};
    let diasLaboralesAsistencia = 0;
    let ausenciasInjustificadas = 0;
    const ausenciaInjustificadaDates: string[] = [];
    const customReasonMap = new Map<string, OperarioJustificationDetail>();
    const conflicts: OperarioConflictItem[] = [];

    calendarDays.forEach(day => {
      if (day.isSunday || day.isFuture) return;
      const assignedReasonId = opAtt[day.dateStr];
      const reason = assignedReasonId ? reasonMap.get(assignedReasonId) : undefined;

      const excelCountOnDay = excelDayCountMap.get(day.dateStr) || 0;

      if (reason) {
        if (reason.kind === 'working') {
          diasLaboralesAsistencia++;
        } else if (reason.kind === 'unjustified') {
          ausenciasInjustificadas++;
          ausenciaInjustificadaDates.push(day.dateStr);
          if (excelCountOnDay > 0) {
            conflicts.push({
              dateStr: day.dateStr,
              reasonName: reason.name,
              excelRepairsCount: excelCountOnDay
            });
          }
        } else {
          // User-created justified reason
          const existing = customReasonMap.get(reason.id) || {
            reasonId: reason.id,
            reasonName: reason.name,
            description: reason.description,
            kind: reason.kind,
            count: 0,
            dates: []
          };
          existing.count++;
          existing.dates.push(day.dateStr);
          customReasonMap.set(reason.id, existing);

          if (excelCountOnDay > 0) {
            conflicts.push({
              dateStr: day.dateStr,
              reasonName: reason.name,
              excelRepairsCount: excelCountOnDay
            });
          }
        }
      }
    });

    const justificaciones = Array.from(customReasonMap.values());
    const totalDiasJustificados = justificaciones.reduce((acc, j) => acc + j.count, 0);

    const basisDays = planConfig.planBasis === 'excel_days'
      ? diasTrabajadosExcel
      : diasLaboralesAsistencia;
    const totalPlan = basisDays * dailyPlan;
    const diferencia = repEfectivas - totalPlan;

    return {
      operario: op,
      displayNameAndCode: `${op.name} (${op.code})`,
      diasTrabajadosExcel,
      diasLaboralesAsistencia,
      repEfectivas,
      planDiario: dailyPlan,
      totalPlan,
      diferencia,
      ausenciasInjustificadas,
      ausenciaInjustificadaDates,
      justificaciones,
      totalDiasJustificados,
      conflicts
    };
  });

  return {
    reportRows,
    calendarDays,
    hasUploadedExcelRows,
    excelRowsInMonth: monthIntRows.length,
    monthsAvailable,
    dailyPlan
  };
}

/**
 * Generates clean, formal HTML for Word (.doc) export matching the user's exact specification.
 */
export function buildOperariosWordHtml(params: {
  reportRows: OperarioWordReportRow[];
  monthKey: string;
  dailyPlan: number;
  planBasis: 'attendance' | 'excel_days';
  excelRowsInMonth: number;
}): string {
  const { reportRows, monthKey, dailyPlan, planBasis, excelRowsInMonth } = params;
  const [yStr, mStr] = monthKey.split('-');
  const mIdx = parseInt(mStr, 10) - 1;
  const monthLabel = `${MONTH_NAMES_FULL_ES[mIdx] || monthKey} ${yStr}`;
  const generatedAt = new Date().toLocaleString('es-ES');

  const totDiasTrabajados = reportRows.reduce((s, r) => s + r.diasTrabajadosExcel, 0);
  const totRepEfectivas = reportRows.reduce((s, r) => s + r.repEfectivas, 0);
  const totPlan = reportRows.reduce((s, r) => s + r.totalPlan, 0);
  const totDiff = totRepEfectivas - totPlan;

  const formatDiffCell = (diff: number, bold = false) => {
    const sign = diff > 0 ? `+${diff}` : String(diff);
    if (diff > 0) {
      return `<td style="padding: 8px 10px; border: 1px solid #cbd5e1; text-align: center; background-color: #dcfce7; color: #166534; font-weight: ${bold ? '800' : '700'};">${sign}</td>`;
    }
    if (diff < 0) {
      return `<td style="padding: 8px 10px; border: 1px solid #cbd5e1; text-align: center; background-color: #fee2e2; color: #991b1b; font-weight: ${bold ? '800' : '700'};">${sign}</td>`;
    }
    return `<td style="padding: 8px 10px; border: 1px solid #cbd5e1; text-align: center; background-color: #f8fafc; color: #334155; font-weight: ${bold ? '800' : '600'};">0</td>`;
  };

  const formatShortDate = (iso: string) => {
    const parts = iso.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso;
  };

  return `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>Resumen de Operarios - ${monthLabel}</title>
  <style>
    body { font-family: Calibri, Arial, sans-serif; color: #1e293b; font-size: 11pt; line-height: 1.4; }
    h1 { font-size: 16pt; color: #0f172a; margin: 0 0 4px 0; border-bottom: 2px solid #0284c7; padding-bottom: 6px; }
    h2 { font-size: 13pt; color: #0f172a; margin: 18px 0 8px 0; }
    p.meta { font-size: 9.5pt; color: #475569; margin: 2px 0 12px 0; }
    table { border-collapse: collapse; width: 100%; margin-top: 8px; font-size: 10pt; }
    th { background-color: #0f172a; color: #ffffff; padding: 9px 10px; border: 1px solid #334155; text-align: center; font-weight: bold; }
    th.left { text-align: left; }
    td { padding: 8px 10px; border: 1px solid #cbd5e1; }
    .box { border: 1px solid #cbd5e1; background-color: #f8fafc; padding: 10px 12px; margin-bottom: 10px; }
    .op-title { font-weight: bold; color: #0f172a; font-size: 10.5pt; margin-bottom: 4px; }
    ul { margin: 4px 0 0 18px; padding: 0; }
    li { margin: 2px 0; font-size: 9.5pt; }
  </style>
</head>
<body>
  <h1>INFORME DE RENDIMIENTO Y ASISTENCIA DE OPERARIOS</h1>
  <p class="meta">
    <strong>Período:</strong> ${monthLabel} &nbsp;|&nbsp;
    <strong>Plan Diario General:</strong> ${dailyPlan} reparaciones/día &nbsp;|&nbsp;
    <strong>Base Total Plan:</strong> ${planBasis === 'attendance' ? 'Días Laborales (Asistencia - Trabajando)' : 'Días Trabajados (Fecha de Cierre Excel)'} &nbsp;|&nbsp;
    <strong>Registros IntReparadas analizados:</strong> ${excelRowsInMonth} &nbsp;|&nbsp;
    <strong>Generado:</strong> ${generatedAt}
  </p>

  <h2>1. Cuadro Comparativo de Productividad por Operario</h2>
  <table>
    <thead>
      <tr>
        <th class="left">Nombre + Código</th>
        <th>Días Trabajado</th>
        <th>Rep. Efectivas</th>
        <th>Total Plan</th>
        <th>Diferencia</th>
      </tr>
    </thead>
    <tbody>
      ${reportRows.map((row, idx) => `
        <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
          <td style="font-weight: bold; color: #0f172a;">${row.displayNameAndCode}</td>
          <td style="text-align: center;">${row.diasTrabajadosExcel}</td>
          <td style="text-align: center; font-weight: bold;">${row.repEfectivas}</td>
          <td style="text-align: center;">${row.totalPlan}</td>
          ${formatDiffCell(row.diferencia)}
        </tr>
      `).join('')}
      <tr style="background-color: #e2e8f0; font-weight: bold;">
        <td>TOTAL GENERAL (${reportRows.length} operarios)</td>
        <td style="text-align: center;">${totDiasTrabajados}</td>
        <td style="text-align: center;">${totRepEfectivas}</td>
        <td style="text-align: center;">${totPlan}</td>
        ${formatDiffCell(totDiff, true)}
      </tr>
    </tbody>
  </table>

  <h2>2. Resumen de Días Justificados y Ausencias Injustificadas por Operario</h2>
  ${reportRows.map(row => {
    const hasJustifications = row.justificaciones.length > 0;
    const hasUnjustified = row.ausenciasInjustificadas > 0;
    return `
      <div class="box">
        <div class="op-title">${row.displayNameAndCode} — Días Asistidos (Trabajando): ${row.diasLaboralesAsistencia} · Justificados: ${row.totalDiasJustificados} · Ausencias Injustificadas: ${row.ausenciasInjustificadas}</div>
        ${(!hasJustifications && !hasUnjustified) ? `
          <p style="margin: 2px 0; font-size: 9.5pt; color: #166534;">Sin días justificados ni ausencias injustificadas registradas en el período.</p>
        ` : `
          <ul>
            ${row.justificaciones.map(j => `
              <li><strong>${j.reasonName}</strong> (Justificado): <strong>${j.count}</strong> día(s) — Fechas: ${j.dates.map(formatShortDate).join(', ')}${j.description ? ` <em>(${j.description})</em>` : ''}</li>
            `).join('')}
            ${hasUnjustified ? `
              <li style="color: #991b1b;"><strong>Ausencia Injustificada:</strong> <strong>${row.ausenciasInjustificadas}</strong> día(s) — Fechas: ${row.ausenciaInjustificadaDates.map(formatShortDate).join(', ')}</li>
            ` : ''}
          </ul>
        `}
      </div>
    `;
  }).join('')}
</body>
</html>
  `;
}
