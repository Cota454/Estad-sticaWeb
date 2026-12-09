import { RepairRecord } from '../types';
import {
  Operario,
  AttendanceReason,
  OperariosAttendanceStore,
  OperariosAttendanceNotesStore,
  OperariosPlanConfig,
  OperarioWordReportRow,
  OperarioJustificationDetail,
  OperarioConflictItem,
  OperariosWordSettings,
  DEFAULT_OPERARIOS_WORD_SETTINGS,
  CentralGrupoRow,
  CentralGrupoReportData,
  CentralDemoraAfectacionColumn,
  CentralDemoraAfectacionRow,
  CentralDemoraAfectacionReportData
} from '../types/operarios';
import {
  loadCableAfectaciones,
  loadCablePendingTasks,
  isReportDateWithinRange
} from './ipCablesStorage';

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
 * Collapses multiple/non-breaking/tab/newline whitespace into a single space and trims ends.
 */
export function cleanCodeWhitespace(value: string | undefined | null): string {
  return String(value ?? '').replace(/[\s\u00A0]+/g, ' ').trim();
}

/**
 * Normalizes Despachador / Código de Operario for comparison by removing all whitespace characters.
 */
export function normalizeOperarioCodeForMatch(value: string | undefined | null): string {
  return String(value ?? '').replace(/[\s\u00A0]+/g, '').trim();
}

/**
 * Matches a search query against a target string ignoring extra, leading/trailing, or internal whitespace differences.
 */
export function matchesNormalizedSearchTerm(value: string | undefined | null, query: string): boolean {
  const cleanQ = cleanCodeWhitespace(query).toLowerCase();
  if (!cleanQ) return true;
  const compactQ = normalizeOperarioCodeForMatch(query).toLowerCase();
  const cleanVal = cleanCodeWhitespace(value).toLowerCase();
  const compactVal = normalizeOperarioCodeForMatch(value).toLowerCase();
  return cleanVal.includes(cleanQ) || (compactQ !== '' && compactVal.includes(compactQ));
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
      const val = cleanCodeWhitespace(String(raw[exactKey]));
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
  fechaReporteDay: string | null; // YYYY-MM-DD
  telefonoOrServicio: string;
  central: string;
  grupo: string;
  demoraEnDias: number | null;
  recordId: string;
}

function parseDemoraNumber(rawVal: string): number | null {
  if (!rawVal) return null;
  const cleaned = rawVal.replace(',', '.').trim();
  const match = cleaned.match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const n = parseFloat(match[0]);
  return isNaN(n) ? null : n;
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

    // 1. Despachador (cleaned of redundant/NBSP whitespace; may be empty for general central totals)
    let despachador = getFieldFromRaw(raw, [
      'despachador',
      'despacho',
      'coddespachador',
      'codigodespachador',
      'operario',
      'despachadopor'
    ]);
    if (!despachador && r.technician && cleanCodeWhitespace(r.technician) !== 'Brigada de Campo') {
      despachador = cleanCodeWhitespace(r.technician);
    }

    // 2. Fecha Cierre (only day YYYY-MM-DD)
    const rawFechaCierre = getFieldFromRaw(raw, [
      'fechacierre',
      'fechadecierre',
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

    if (!telOrServ) return;

    // 4. Central Telefónica
    let central = getFieldFromRaw(raw, [
      'centraltelefonica',
      'central',
      'cta',
      'nodo',
      'sucursal',
      'zona'
    ]);
    if (!central && r.centralName && r.centralName !== 'Central General') {
      central = r.centralName.trim();
    }
    if (!central) central = 'Sin Central';

    // 5. Grupo
    let grupo = getFieldFromRaw(raw, [
      'grupo',
      'grupodetrabajo',
      'estado',
      'departamento',
      'area'
    ]);
    if (!grupo && r.grupo) {
      grupo = r.grupo.trim();
    }
    if (!grupo) grupo = 'Sin Grupo';

    // 6. Fecha de Reporte & Demora en Días
    const rawFechaReporte = getFieldFromRaw(raw, [
      'fechadereporte',
      'fechareporte',
      'freporte',
      'fechaingreso',
      'fechasolicitud',
      'reporte'
    ]);
    const fechaReporteDay = parseFechaCierreToDay(rawFechaReporte) || parseFechaCierreToDay(r.reportDate);

    const rawDemora = getFieldFromRaw(raw, [
      'demoraendias',
      'demoradias',
      'diasdemora',
      'demoradia',
      'demora'
    ]);
    let demoraEnDias = parseDemoraNumber(rawDemora);
    if (demoraEnDias === null && fechaReporteDay) {
      const cierreMs = new Date(`${parsedDay}T00:00:00Z`).getTime();
      const repMs = new Date(`${fechaReporteDay}T00:00:00Z`).getTime();
      if (!isNaN(cierreMs) && !isNaN(repMs)) {
        demoraEnDias = Math.max(0, Math.round((cierreMs - repMs) / 86400000));
      }
    }

    monthSet.add(parsedDay.slice(0, 7));
    extracted.push({
      despachadorCode: cleanCodeWhitespace(despachador),
      fechaCierreDay: parsedDay,
      fechaReporteDay,
      telefonoOrServicio: cleanCodeWhitespace(telOrServ),
      central: cleanCodeWhitespace(central),
      grupo: cleanCodeWhitespace(grupo),
      demoraEnDias,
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
 * Builds pivot table: Central Telefónica (rows) × Grupo (columns) + Total General (Teléfono/Servicio count).
 */
export function computeCentralGrupoReport(monthIntRows: ExtractedIntReparadasRow[]): CentralGrupoReportData {
  const groupSet = new Set<string>();
  const centralMap = new Map<string, Map<string, number>>();

  monthIntRows.forEach(r => {
    const central = r.central || 'Sin Central';
    const grupo = r.grupo || 'Sin Grupo';
    groupSet.add(grupo);
    if (!centralMap.has(central)) {
      centralMap.set(central, new Map<string, number>());
    }
    const gMap = centralMap.get(central)!;
    gMap.set(grupo, (gMap.get(grupo) || 0) + 1);
  });

  const groups = Array.from(groupSet).sort((a, b) => {
    if (a === 'Sin Grupo') return 1;
    if (b === 'Sin Grupo') return -1;
    return a.localeCompare(b, 'es');
  });

  const centrals = Array.from(centralMap.keys()).sort((a, b) => {
    if (a === 'Sin Central') return 1;
    if (b === 'Sin Central') return -1;
    return a.localeCompare(b, 'es');
  });

  const totalsByGroup: Record<string, number> = {};
  groups.forEach(g => {
    totalsByGroup[g] = 0;
  });

  let grandTotal = 0;
  const rows: CentralGrupoRow[] = centrals.map(central => {
    const gMap = centralMap.get(central)!;
    const countsByGroup: Record<string, number> = {};
    let rowTotal = 0;
    groups.forEach(g => {
      const cnt = gMap.get(g) || 0;
      countsByGroup[g] = cnt;
      totalsByGroup[g] += cnt;
      rowTotal += cnt;
    });
    grandTotal += rowTotal;
    return {
      central,
      countsByGroup,
      totalGeneral: rowTotal
    };
  });

  return {
    groups,
    rows,
    totalsByGroup,
    grandTotal
  };
}

/**
 * Builds table: Central Telefónica (rows) × [1 día (<2), 3 días (<4), +3 días (>3), Afectaciones from Module 2] + Total General.
 */
export function computeCentralDemoraAfectacionReport(
  monthIntRows: ExtractedIntReparadasRow[]
): CentralDemoraAfectacionReportData {
  // Collect all active AFECTACIONES rules from Module 2 (grouped by motivo, using exact dropdown label "Motivo: <motivo>")
  const cableAfectaciones = loadCableAfectaciones().filter(a => a.activo !== false && Boolean(a.motivo?.trim()));
  const cableTasks = loadCablePendingTasks().filter(t => t.hasAfectacion && Boolean(t.afectacionMotivo?.trim()));

  interface DateIntervalRule {
    fechaInicio?: string;
    fechaFin?: string;
  }

  const motivoRulesMap = new Map<string, DateIntervalRule[]>();
  cableAfectaciones.forEach(a => {
    const m = a.motivo.trim();
    if (!a.fechaInicio && !a.fechaFin) return;
    if (!motivoRulesMap.has(m)) motivoRulesMap.set(m, []);
    motivoRulesMap.get(m)!.push({ fechaInicio: a.fechaInicio, fechaFin: a.fechaFin });
  });
  cableTasks.forEach(t => {
    const m = (t.afectacionMotivo || '').trim();
    if (!m || (!t.afectacionFechaInicio && !t.afectacionFechaFin)) return;
    if (!motivoRulesMap.has(m)) motivoRulesMap.set(m, []);
    motivoRulesMap.get(m)!.push({ fechaInicio: t.afectacionFechaInicio, fechaFin: t.afectacionFechaFin });
  });

  const sortedMotivos = Array.from(motivoRulesMap.keys()).sort((a, b) => a.localeCompare(b, 'es'));
  const afectacionCols: CentralDemoraAfectacionColumn[] = sortedMotivos.map((motivo, idx) => {
    const firstRule = motivoRulesMap.get(motivo)![0];
    return {
      id: `af_${idx}_${motivo.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      label: `Motivo: ${motivo}`,
      motivo,
      fechaInicio: firstRule?.fechaInicio,
      fechaFin: firstRule?.fechaFin
    };
  });

  const centralBuckets = new Map<
    string,
    {
      delay1Dia: number;
      delay3Dias: number;
      delayMas3Dias: number;
      afectacionesCounts: Record<string, number>;
    }
  >();

  monthIntRows.forEach(r => {
    const central = r.central || 'Sin Central';
    if (!centralBuckets.has(central)) {
      const afInit: Record<string, number> = {};
      afectacionCols.forEach(c => {
        afInit[c.id] = 0;
      });
      centralBuckets.set(central, {
        delay1Dia: 0,
        delay3Dias: 0,
        delayMas3Dias: 0,
        afectacionesCounts: afInit
      });
    }
    const bucket = centralBuckets.get(central)!;

    // Demora en Días buckets: 1 día (< 2), 3 días (2..3, i.e. < 4 without overlapping > 3), +3 días (> 3)
    if (r.demoraEnDias !== null) {
      if (r.demoraEnDias < 2) {
        bucket.delay1Dia++;
      } else if (r.demoraEnDias <= 3) {
        bucket.delay3Dias++;
      } else {
        bucket.delayMas3Dias++;
      }
    }

    // Match repairs whose Fecha de Cierre falls within each Module 2 AFECTACIONES date interval
    afectacionCols.forEach(col => {
      const rules = motivoRulesMap.get(col.motivo) || [];
      const matchesAnyInterval = rules.some(rule =>
        isReportDateWithinRange(r.fechaCierreDay, rule.fechaInicio, rule.fechaFin)
      );
      if (matchesAnyInterval) {
        bucket.afectacionesCounts[col.id] = (bucket.afectacionesCounts[col.id] || 0) + 1;
      }
    });
  });

  const centrals = Array.from(centralBuckets.keys()).sort((a, b) => {
    if (a === 'Sin Central') return 1;
    if (b === 'Sin Central') return -1;
    return a.localeCompare(b, 'es');
  });

  let totalDelay1Dia = 0;
  let totalDelay3Dias = 0;
  let totalDelayMas3Dias = 0;
  const totalsByAfectacion: Record<string, number> = {};
  afectacionCols.forEach(c => {
    totalsByAfectacion[c.id] = 0;
  });
  let grandTotal = 0;

  const rows: CentralDemoraAfectacionRow[] = centrals.map(central => {
    const b = centralBuckets.get(central)!;
    let afSum = 0;
    afectacionCols.forEach(c => {
      const val = b.afectacionesCounts[c.id] || 0;
      totalsByAfectacion[c.id] += val;
      afSum += val;
    });

    const rowTotal = b.delay1Dia + b.delay3Dias + b.delayMas3Dias + afSum;
    totalDelay1Dia += b.delay1Dia;
    totalDelay3Dias += b.delay3Dias;
    totalDelayMas3Dias += b.delayMas3Dias;
    grandTotal += rowTotal;

    return {
      central,
      delay1Dia: b.delay1Dia,
      delay3Dias: b.delay3Dias,
      delayMas3Dias: b.delayMas3Dias,
      afectacionesCounts: b.afectacionesCounts,
      totalGeneral: rowTotal
    };
  });

  return {
    afectacionCols,
    rows,
    totalDelay1Dia,
    totalDelay3Dias,
    totalDelayMas3Dias,
    totalsByAfectacion,
    grandTotal
  };
}

/**
 * Computes full analysis rows for the selected month, crossing Asistencia + IntReparadas Excel data.
 */
export function computeOperariosReport(params: {
  operarios: Operario[];
  reasons: AttendanceReason[];
  attendanceStore: OperariosAttendanceStore;
  attendanceNotesStore?: OperariosAttendanceNotesStore;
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
  centralGrupoData: CentralGrupoReportData;
  centralDemoraAfectacionData: CentralDemoraAfectacionReportData;
} {
  const { operarios, reasons, attendanceStore, attendanceNotesStore, monthKey, planConfig, repairRecords } = params;
  const calendarDays = buildMonthCalendarDays(monthKey);
  const { rows: allIntRows, monthsAvailable, hasUploadedExcelRows } = extractIntReparadasRows(repairRecords);

  const monthIntRows = allIntRows.filter(r => r.fechaCierreDay.startsWith(monthKey));
  const dailyPlan = Math.max(1, planConfig.mode === 'preset' ? planConfig.presetValue : planConfig.customValue);
  const monthAtt = attendanceStore[monthKey] || {};
  const monthNotes = (attendanceNotesStore && attendanceNotesStore[monthKey]) || {};
  const reasonMap = new Map<string, AttendanceReason>(reasons.map(r => [r.id, r]));

  const centralGrupoData = computeCentralGrupoReport(monthIntRows);
  const centralDemoraAfectacionData = computeCentralDemoraAfectacionReport(monthIntRows);

  const reportRows: OperarioWordReportRow[] = operarios.map(op => {
    const normalizedOpCode = normalizeOperarioCodeForMatch(op.code);
    // Match against Despachador column ignoring leading/trailing/multiple/internal whitespace
    const opExcelRows = normalizedOpCode
      ? monthIntRows.filter(r => normalizeOperarioCodeForMatch(r.despachadorCode) === normalizedOpCode)
      : [];

    // Count unique days worked from Fecha de Cierre + repairs per day
    const excelDayCountMap = new Map<string, number>();
    opExcelRows.forEach(r => {
      excelDayCountMap.set(r.fechaCierreDay, (excelDayCountMap.get(r.fechaCierreDay) || 0) + 1);
    });

    const diasTrabajadosExcel = excelDayCountMap.size;
    const repEfectivas = opExcelRows.length;

    // Attendance analysis (only non-Sunday, non-future days)
    const opAtt = monthAtt[op.id] || {};
    const opNotes = monthNotes[op.id] || {};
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
          // User-created or 'Otros Motivos' justified reason
          const existing = customReasonMap.get(reason.id) || {
            reasonId: reason.id,
            reasonName: reason.name,
            description: reason.description,
            kind: reason.kind,
            count: 0,
            dates: [],
            customNotesByDate: {}
          };
          existing.count++;
          existing.dates.push(day.dateStr);
          const customNote = (opNotes[day.dateStr] || '').trim();
          if (customNote) {
            if (!existing.customNotesByDate) existing.customNotesByDate = {};
            existing.customNotesByDate[day.dateStr] = customNote;
          }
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
      displayNameAndCode: `${cleanCodeWhitespace(op.name)} (${cleanCodeWhitespace(op.code)})`,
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
    dailyPlan,
    centralGrupoData,
    centralDemoraAfectacionData
  };
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates an executive, corporate-grade Microsoft Word (.doc) report
 * formatted specifically for MSO Word XML Print View, formal hierarchy,
 * KPI summary cards, structured tables, attendance breakdown, audit, and sign-off.
 */
export function buildOperariosWordHtml(params: {
  reportRows: OperarioWordReportRow[];
  monthKey: string;
  dailyPlan: number;
  planBasis: 'attendance' | 'excel_days';
  excelRowsInMonth: number;
  excelFileName?: string;
  wordSettings?: OperariosWordSettings;
}): string {
  const {
    reportRows,
    monthKey,
    dailyPlan,
    planBasis,
    excelRowsInMonth,
    excelFileName,
    wordSettings
  } = params;

  const settings = { ...DEFAULT_OPERARIOS_WORD_SETTINGS, ...(wordSettings || {}) };
  const [yStr, mStr] = monthKey.split('-');
  const mIdx = parseInt(mStr, 10) - 1;
  const monthLabel = `${MONTH_NAMES_FULL_ES[mIdx] || monthKey} ${yStr}`;
  const now = new Date();
  const generatedAt = now.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  }) + ' · ' + now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const docCode = `INF-OP-${monthKey.replace('-', '')}`;

  const totDiasTrabajadosExcel = reportRows.reduce((s, r) => s + r.diasTrabajadosExcel, 0);
  const totDiasAsistencia = reportRows.reduce((s, r) => s + r.diasLaboralesAsistencia, 0);
  const totRepEfectivas = reportRows.reduce((s, r) => s + r.repEfectivas, 0);
  const totPlan = reportRows.reduce((s, r) => s + r.totalPlan, 0);
  const totDiff = totRepEfectivas - totPlan;
  const totJustificados = reportRows.reduce((s, r) => s + r.totalDiasJustificados, 0);
  const totInjustificados = reportRows.reduce((s, r) => s + r.ausenciasInjustificadas, 0);
  const totConflicts = reportRows.reduce((s, r) => s + r.conflicts.length, 0);

  const cumplimientoGlobal = totPlan > 0 ? Math.round((totRepEfectivas / totPlan) * 1000) / 10 : 0;
  const basisDaysTotal = planBasis === 'excel_days' ? totDiasTrabajadosExcel : totDiasAsistencia;
  const avgRepDiaGlobal = basisDaysTotal > 0 ? (totRepEfectivas / basisDaysTotal).toFixed(1) : '0.0';

  const cumplenPlan = reportRows.filter(r => r.diferencia >= 0);
  const superanPlan = reportRows.filter(r => r.diferencia > 0);
  const bajoPlan = reportRows.filter(r => r.diferencia < 0);
  const conInjustificadas = reportRows.filter(r => r.ausenciasInjustificadas > 0);
  const topPerformer = [...reportRows].sort((a, b) => b.diferencia - a.diferencia || b.repEfectivas - a.repEfectivas)[0];

  const formatDiffCell = (diff: number, isTotalRow = false) => {
    const sign = diff > 0 ? `+${diff}` : String(diff);
    const borderCol = isTotalRow ? '#334155' : '#cbd5e1';
    if (diff > 0) {
      return `<td style="padding: 7px 8px; border: 1px solid ${borderCol}; text-align: center; background-color: #dcfce7; color: #166534; font-weight: bold; font-size: 9.5pt;">${sign}</td>`;
    }
    if (diff < 0) {
      return `<td style="padding: 7px 8px; border: 1px solid ${borderCol}; text-align: center; background-color: #fee2e2; color: #991b1b; font-weight: bold; font-size: 9.5pt;">${sign}</td>`;
    }
    return `<td style="padding: 7px 8px; border: 1px solid ${borderCol}; text-align: center; background-color: #f1f5f9; color: #334155; font-weight: bold; font-size: 9.5pt;">0</td>`;
  };

  const formatShortDate = (iso: string) => {
    const parts = iso.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}` : iso;
  };

  const planBasisLabel = planBasis === 'attendance'
    ? 'Días Laborales (Asistencia: Trabajando)'
    : 'Días Trabajados (Fecha de Cierre Excel)';

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(settings.reportTitle)} - ${escapeHtml(monthLabel)}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page {
      size: A4 portrait;
      margin: 1.6cm 1.5cm 1.8cm 1.5cm;
      mso-header-margin: 0.8cm;
      mso-footer-margin: 0.8cm;
      mso-header: h1;
      mso-footer: f1;
    }
    @page Section1 {
      size: 595.3pt 841.9pt;
      margin: 45pt 42pt 50pt 42pt;
      mso-header-margin: 22pt;
      mso-footer-margin: 22pt;
      mso-header: h1;
      mso-footer: f1;
    }
    div.Section1 { page: Section1; }
    body {
      font-family: Calibri, "Segoe UI", Arial, sans-serif;
      color: #1e293b;
      font-size: 10pt;
      line-height: 1.38;
      margin: 0;
      padding: 0;
      background-color: #ffffff;
    }
    table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    tr { page-break-inside: avoid; }
    .sec-title {
      font-size: 11.5pt;
      font-weight: bold;
      color: #0f172a;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      border-bottom: 2px solid #0284c7;
      padding-bottom: 4px;
      margin: 16px 0 8px 0;
      page-break-after: avoid;
    }
    .sub-title {
      font-size: 10pt;
      font-weight: bold;
      color: #1e3a5f;
      margin: 12px 0 6px 0;
      page-break-after: avoid;
    }
    p.hf { margin: 0; font-size: 8pt; color: #64748b; }
    .avoid-break { page-break-inside: avoid; }
  </style>
</head>
<body>
<div class="Section1">

  <!-- Running Header & Footer definitions for Microsoft Word -->
  <div style="mso-element:header; display:none;" id="h1">
    <table width="100%" cellspacing="0" cellpadding="0" style="width: 100%; border-bottom: 1px solid #cbd5e1; margin-bottom: 6px;">
      <tr>
        <td style="padding-bottom: 4px; font-size: 8pt; color: #475569; font-weight: bold;">
          ${escapeHtml(settings.companyOrDept)}
        </td>
        <td style="padding-bottom: 4px; font-size: 8pt; color: #64748b; text-align: right;">
          ${docCode} &nbsp;|&nbsp; Período: ${escapeHtml(monthLabel)}
        </td>
      </tr>
    </table>
  </div>
  <div style="mso-element:footer; display:none;" id="f1">
    <table width="100%" cellspacing="0" cellpadding="0" style="width: 100%; border-top: 1px solid #cbd5e1;">
      <tr>
        <td style="padding-top: 5px; font-size: 8pt; color: #64748b;">
          Documento Oficial de Gestión Operativa · Uso Interno
        </td>
        <td style="padding-top: 5px; font-size: 8pt; color: #64748b; text-align: right;">
          Página <span style="mso-field-code:' PAGE '">1</span> de <span style="mso-field-code:' NUMPAGES '">1</span>
        </td>
      </tr>
    </table>
  </div>

  <!-- CORPORATE LETTERHEAD / BANNER -->
  <table width="100%" cellspacing="0" cellpadding="0" style="width: 100%; border: 1px solid #0f172a; margin-bottom: 12px;">
    <tr>
      <td width="72%" style="background-color: #0f172a; color: #ffffff; padding: 14px 16px; vertical-align: middle; border-bottom: 4px solid #0284c7;">
        <div style="font-size: 8.5pt; color: #38bdf8; font-weight: bold; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 4px;">
          ${escapeHtml(settings.companyOrDept)}
        </div>
        <div style="font-size: 14.5pt; font-weight: bold; color: #ffffff; line-height: 1.2;">
          ${escapeHtml(settings.reportTitle)}
        </div>
      </td>
      <td width="28%" style="background-color: #1e293b; color: #e2e8f0; padding: 12px 14px; vertical-align: middle; border-left: 1px solid #334155; border-bottom: 4px solid #0284c7;">
        <table width="100%" cellspacing="0" cellpadding="2" style="width: 100%; font-size: 8.5pt; color: #e2e8f0;">
          <tr>
            <td style="color: #94a3b8; font-weight: bold;">CÓDIGO:</td>
            <td style="text-align: right; font-weight: bold; color: #ffffff;">${docCode}</td>
          </tr>
          <tr>
            <td style="color: #94a3b8; font-weight: bold;">PERÍODO:</td>
            <td style="text-align: right; font-weight: bold; color: #38bdf8;">${escapeHtml(monthLabel)}</td>
          </tr>
          <tr>
            <td style="color: #94a3b8; font-weight: bold;">ESTADO:</td>
            <td style="text-align: right; font-weight: bold; color: #86efac;">INFORME OFICIAL</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>

  <!-- FORMAL MEMO METADATA GRID -->
  <table width="100%" cellspacing="0" cellpadding="0" style="width: 100%; border: 1px solid #cbd5e1; background-color: #f8fafc; margin-bottom: 14px; font-size: 9pt;">
    <tr>
      <td width="18%" style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #334155; background-color: #f1f5f9;">DIRIGIDO A:</td>
      <td width="34%" style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0; color: #0f172a;">${escapeHtml(settings.recipient)}</td>
      <td width="18%" style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #334155; background-color: #f1f5f9;">FECHA DE EMISIÓN:</td>
      <td width="30%" style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; color: #0f172a;">${escapeHtml(generatedAt)}</td>
    </tr>
    <tr>
      <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #334155; background-color: #f1f5f9;">ELABORADO POR:</td>
      <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0; color: #0f172a;">${escapeHtml(settings.preparedBy)}</td>
      <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; font-weight: bold; color: #334155; background-color: #f1f5f9;">PLAN DIARIO:</td>
      <td style="padding: 6px 10px; border-bottom: 1px solid #e2e8f0; color: #0f172a;"><strong>${dailyPlan}</strong> rep./día</td>
    </tr>
    <tr>
      <td style="padding: 6px 10px; font-weight: bold; color: #334155; background-color: #f1f5f9;">FUENTE EXCEL:</td>
      <td style="padding: 6px 10px; border-right: 1px solid #e2e8f0; color: #0f172a;">${escapeHtml(excelFileName || 'IntReparadas (Módulo 3)')} — <strong>${excelRowsInMonth}</strong> reg.</td>
      <td style="padding: 6px 10px; font-weight: bold; color: #334155; background-color: #f1f5f9;">BASE TOTAL PLAN:</td>
      <td style="padding: 6px 10px; color: #0f172a;">${escapeHtml(planBasisLabel)}</td>
    </tr>
  </table>

  <!-- SECTION 1: EXECUTIVE KPI SUMMARY -->
  <div class="sec-title">1. Resumen Ejecutivo e Indicadores Globales del Período</div>

  <table width="100%" cellspacing="6" cellpadding="0" style="width: 100%; margin-bottom: 10px;">
    <tr>
      <td width="25%" style="border: 1px solid #cbd5e1; border-top: 3px solid #0f172a; background-color: #f8fafc; padding: 9px 10px; vertical-align: top;">
        <div style="font-size: 7.5pt; font-weight: bold; color: #475569; text-transform: uppercase;">Personal Evaluado</div>
        <div style="font-size: 15pt; font-weight: bold; color: #0f172a; margin: 3px 0;">${reportRows.length}</div>
        <div style="font-size: 8pt; color: #64748b;">${totDiasTrabajadosExcel} días cierre · ${totDiasAsistencia} asist.</div>
      </td>
      <td width="25%" style="border: 1px solid #cbd5e1; border-top: 3px solid #0284c7; background-color: #f8fafc; padding: 9px 10px; vertical-align: top;">
        <div style="font-size: 7.5pt; font-weight: bold; color: #475569; text-transform: uppercase;">Reparaciones Efectivas</div>
        <div style="font-size: 15pt; font-weight: bold; color: #0369a1; margin: 3px 0;">${totRepEfectivas}</div>
        <div style="font-size: 8pt; color: #64748b;">Meta Plan Total: ${totPlan} (${avgRepDiaGlobal}/día)</div>
      </td>
      <td width="25%" style="border: 1px solid #cbd5e1; border-top: 3px solid ${totDiff >= 0 ? '#16a34a' : '#dc2626'}; background-color: ${totDiff > 0 ? '#f0fdf4' : totDiff < 0 ? '#fef2f2' : '#f8fafc'}; padding: 9px 10px; vertical-align: top;">
        <div style="font-size: 7.5pt; font-weight: bold; color: #475569; text-transform: uppercase;">Balance vs. Plan</div>
        <div style="font-size: 15pt; font-weight: bold; color: ${totDiff > 0 ? '#166534' : totDiff < 0 ? '#991b1b' : '#0f172a'}; margin: 3px 0;">${totDiff > 0 ? `+${totDiff}` : totDiff}</div>
        <div style="font-size: 8pt; color: #475569;">Cumplimiento: <strong>${cumplimientoGlobal}%</strong></div>
      </td>
      <td width="25%" style="border: 1px solid #cbd5e1; border-top: 3px solid #d97706; background-color: #f8fafc; padding: 9px 10px; vertical-align: top;">
        <div style="font-size: 7.5pt; font-weight: bold; color: #475569; text-transform: uppercase;">Incidencias Asistencia</div>
        <div style="font-size: 15pt; font-weight: bold; color: #b45309; margin: 3px 0;">${totJustificados + totInjustificados}</div>
        <div style="font-size: 8pt; color: #64748b;">${totJustificados} justif. · ${totInjustificados} injustif.</div>
      </td>
    </tr>
  </table>

  <table width="100%" cellspacing="0" cellpadding="0" style="width: 100%; border: 1px solid #cbd5e1; border-left: 4px solid #0284c7; background-color: #f8fafc; margin-bottom: 12px;">
    <tr>
      <td style="padding: 9px 12px; font-size: 9.2pt; color: #1e293b; text-align: justify;">
        <strong>Síntesis Gerencial:</strong> Durante el período de <strong>${escapeHtml(monthLabel)}</strong> se evaluó el desempeño de <strong>${reportRows.length} operario(s)</strong> frente a un plan diario establecido de <strong>${dailyPlan} reparaciones/día</strong>, alcanzando un total de <strong>${totRepEfectivas} reparaciones efectivas</strong> frente a una meta acumulada de <strong>${totPlan}</strong> (cumplimiento global del <strong>${cumplimientoGlobal}%</strong>, con una diferencia neta de <strong>${totDiff > 0 ? `+${totDiff}` : totDiff}</strong> servicios y un rendimiento promedio de <strong>${avgRepDiaGlobal}</strong> rep./día). Del equipo evaluado, <strong>${cumplenPlan.length}</strong> operario(s) cumplieron o superaron la meta asignada y <strong>${bajoPlan.length}</strong> quedaron por debajo del plan.
      </td>
    </tr>
  </table>

  <!-- SECTION 2: OFFICIAL PRODUCTIVITY COMPARISON TABLE -->
  <div class="sec-title">2. Cuadro Oficial de Productividad y Cumplimiento por Operario</div>

  <table width="100%" cellspacing="0" cellpadding="0" style="width: 100%; border: 1px solid #94a3b8; font-size: 9pt; margin-bottom: 6px;">
    <thead>
      <tr style="background-color: #0f172a; color: #ffffff;">
        <th width="5%" style="padding: 8px 6px; border: 1px solid #334155; text-align: center; font-weight: bold;">N°</th>
        <th width="31%" style="padding: 8px 10px; border: 1px solid #334155; text-align: left; font-weight: bold;">Nombre + Código</th>
        <th width="13%" style="padding: 8px 6px; border: 1px solid #334155; text-align: center; font-weight: bold;">Días Trabajado</th>
        <th width="13%" style="padding: 8px 6px; border: 1px solid #334155; text-align: center; font-weight: bold;">Rep. Efectivas</th>
        <th width="12%" style="padding: 8px 6px; border: 1px solid #334155; text-align: center; font-weight: bold;">Total Plan</th>
        <th width="13%" style="padding: 8px 6px; border: 1px solid #334155; text-align: center; font-weight: bold;">Diferencia</th>
        <th width="13%" style="padding: 8px 6px; border: 1px solid #334155; text-align: center; font-weight: bold;">% Cumpl. / Prom.</th>
      </tr>
    </thead>
    <tbody>
      ${reportRows.map((row, idx) => {
        const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
        const pct = row.totalPlan > 0 ? Math.round((row.repEfectivas / row.totalPlan) * 100) : (row.repEfectivas > 0 ? 100 : 0);
        const avgDay = row.diasTrabajadosExcel > 0 ? (row.repEfectivas / row.diasTrabajadosExcel).toFixed(1) : '0.0';
        return `
        <tr style="background-color: ${bg};">
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: center; color: #64748b;">${idx + 1}</td>
          <td style="padding: 7px 10px; border: 1px solid #cbd5e1; font-weight: bold; color: #0f172a;">${escapeHtml(row.displayNameAndCode)}</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: center; color: #1e293b;">${row.diasTrabajadosExcel}</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; color: #0f172a;">${row.repEfectivas}</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: center; color: #334155;">${row.totalPlan}</td>
          ${formatDiffCell(row.diferencia, false)}
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: center; color: #334155; font-size: 8.5pt;"><strong>${pct}%</strong> <span style="color:#64748b;">(${avgDay}/d)</span></td>
        </tr>`;
      }).join('')}
      <tr style="background-color: #1e293b; color: #ffffff; font-weight: bold;">
        <td colspan="2" style="padding: 8px 10px; border: 1px solid #334155; text-align: left;">TOTAL GENERAL (${reportRows.length} OPERARIOS)</td>
        <td style="padding: 8px 6px; border: 1px solid #334155; text-align: center;">${totDiasTrabajadosExcel}</td>
        <td style="padding: 8px 6px; border: 1px solid #334155; text-align: center;">${totRepEfectivas}</td>
        <td style="padding: 8px 6px; border: 1px solid #334155; text-align: center;">${totPlan}</td>
        ${formatDiffCell(totDiff, true)}
        <td style="padding: 8px 6px; border: 1px solid #334155; text-align: center;">${cumplimientoGlobal}% (${avgRepDiaGlobal}/d)</td>
      </tr>
    </tbody>
  </table>
  <p style="margin: 3px 0 12px 0; font-size: 8pt; color: #64748b; font-style: italic;">
    Nota metodológica: "Días Trabajado" contabiliza fechas únicas en la columna Fecha de Cierre (cruce exacto Código = Despachador). "Rep. Efectivas" suma los registros en Teléfono/Servicio. "Diferencia" se resalta en verde (&gt; 0) y rojo suave (&lt; 0).
  </p>

  <!-- SECTION 3: CONSOLIDATED ATTENDANCE, JUSTIFICATIONS & UNJUSTIFIED ABSENCES -->
  <div class="sec-title">3. Resumen de Días Justificados y Ausencias Injustificadas por Operario</div>

  <table width="100%" cellspacing="0" cellpadding="0" style="width: 100%; border: 1px solid #94a3b8; font-size: 8.8pt; margin-bottom: 12px;">
    <thead>
      <tr style="background-color: #1e3a5f; color: #ffffff;">
        <th width="26%" style="padding: 7px 9px; border: 1px solid #334155; text-align: left;">Nombre + Código</th>
        <th width="12%" style="padding: 7px 6px; border: 1px solid #334155; text-align: center;">Asistencia (Trabajando)</th>
        <th width="11%" style="padding: 7px 6px; border: 1px solid #334155; text-align: center;">Días Justif.</th>
        <th width="12%" style="padding: 7px 6px; border: 1px solid #334155; text-align: center;">Aus. Injustif.</th>
        <th width="39%" style="padding: 7px 9px; border: 1px solid #334155; text-align: left;">Detalle de Motivos y Fechas Registradas</th>
      </tr>
    </thead>
    <tbody>
      ${reportRows.map((row, idx) => {
        const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
        const hasJust = row.justificaciones.length > 0;
        const hasUnjust = row.ausenciasInjustificadas > 0;

        let detailHtml = '<span style="color: #166534;">Asistencia regular sin ausencias ni novedades.</span>';
        if (hasJust || hasUnjust) {
          const items: string[] = [];
          row.justificaciones.forEach(j => {
            items.push(
              `<div style="margin-bottom: 3px;"><strong>• ${escapeHtml(j.reasonName)}</strong> (Justificado, ${j.count}d): <span style="color:#0369a1;">${j.dates.map(formatShortDate).join(', ')}</span>${j.description ? ` <span style="color:#64748b;">— ${escapeHtml(j.description)}</span>` : ''}</div>`
            );
          });
          if (hasUnjust) {
            items.push(
              `<div style="color: #991b1b;"><strong>• Ausencia Injustificada</strong> (${row.ausenciasInjustificadas}d): <strong>${row.ausenciaInjustificadaDates.map(formatShortDate).join(', ')}</strong></div>`
            );
          }
          detailHtml = items.join('');
        }

        return `
        <tr style="background-color: ${bg};">
          <td style="padding: 7px 9px; border: 1px solid #cbd5e1; font-weight: bold; color: #0f172a; vertical-align: top;">${escapeHtml(row.displayNameAndCode)}</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: center; vertical-align: top; font-weight: bold; color: #166534;">${row.diasLaboralesAsistencia}</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: center; vertical-align: top; font-weight: bold; color: ${row.totalDiasJustificados > 0 ? '#0369a1' : '#64748b'};">${row.totalDiasJustificados}</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: center; vertical-align: top; font-weight: bold; background-color: ${row.ausenciasInjustificadas > 0 ? '#fee2e2' : bg}; color: ${row.ausenciasInjustificadas > 0 ? '#991b1b' : '#64748b'};">${row.ausenciasInjustificadas}</td>
          <td style="padding: 7px 9px; border: 1px solid #cbd5e1; vertical-align: top; font-size: 8.5pt;">${detailHtml}</td>
        </tr>`;
      }).join('')}
      <tr style="background-color: #e2e8f0; font-weight: bold; color: #0f172a;">
        <td style="padding: 7px 9px; border: 1px solid #94a3b8;">TOTALES DE ASISTENCIA</td>
        <td style="padding: 7px 6px; border: 1px solid #94a3b8; text-align: center;">${totDiasAsistencia}</td>
        <td style="padding: 7px 6px; border: 1px solid #94a3b8; text-align: center;">${totJustificados}</td>
        <td style="padding: 7px 6px; border: 1px solid #94a3b8; text-align: center; color: ${totInjustificados > 0 ? '#991b1b' : '#0f172a'};">${totInjustificados}</td>
        <td style="padding: 7px 9px; border: 1px solid #94a3b8; font-size: 8.3pt; color: #334155;">Consolidado mensual de jornadas registradas</td>
      </tr>
    </tbody>
  </table>

  <!-- SECTION 4: CONSISTENCY AUDIT (ATTENDANCE VS EXCEL) -->
  <div class="avoid-break">
    <div class="sec-title">4. Auditoría de Consistencia (Asistencia vs. IntReparadas)</div>
    ${totConflicts === 0 ? `
      <table width="100%" cellspacing="0" cellpadding="0" style="width: 100%; border: 1px solid #bbf7d0; background-color: #f0fdf4; margin-bottom: 12px;">
        <tr>
          <td style="padding: 8px 12px; font-size: 9pt; color: #166534;">
            <strong>Verificación Conforme:</strong> No se detectaron inconsistencias entre el registro diario de asistencia (días justificados o ausencias) y las órdenes cerradas en el archivo <em>IntReparadas</em>.
          </td>
        </tr>
      </table>
    ` : `
      <table width="100%" cellspacing="0" cellpadding="0" style="width: 100%; border: 1px solid #f59e0b; font-size: 8.8pt; margin-bottom: 12px;">
        <thead>
          <tr style="background-color: #fef3c7; color: #92400e;">
            <th width="34%" style="padding: 6px 9px; border: 1px solid #fcd34d; text-align: left;">Operario</th>
            <th width="16%" style="padding: 6px 8px; border: 1px solid #fcd34d; text-align: center;">Fecha</th>
            <th width="30%" style="padding: 6px 9px; border: 1px solid #fcd34d; text-align: left;">Estado en Asistencia</th>
            <th width="20%" style="padding: 6px 8px; border: 1px solid #fcd34d; text-align: center;">Rep. en Excel</th>
          </tr>
        </thead>
        <tbody>
          ${reportRows.flatMap(r => r.conflicts.map(c => `
            <tr style="background-color: #fffbeb;">
              <td style="padding: 6px 9px; border: 1px solid #fde68a; font-weight: bold; color: #0f172a;">${escapeHtml(r.displayNameAndCode)}</td>
              <td style="padding: 6px 8px; border: 1px solid #fde68a; text-align: center;">${formatShortDate(c.dateStr)}</td>
              <td style="padding: 6px 9px; border: 1px solid #fde68a; color: #92400e;">${escapeHtml(c.reasonName)}</td>
              <td style="padding: 6px 8px; border: 1px solid #fde68a; text-align: center; font-weight: bold; color: #b45309;">${c.excelRepairsCount} cierre(s)</td>
            </tr>
          `)).join('')}
        </tbody>
      </table>
    `}
  </div>

  <!-- SECTION 5: CONCLUSIONS, OBSERVATIONS & OFFICIAL SIGN-OFF -->
  <div class="avoid-break">
    <div class="sec-title">5. Conclusiones Operativas y Validación del Informe</div>
    <table width="100%" cellspacing="0" cellpadding="0" style="width: 100%; border: 1px solid #cbd5e1; background-color: #f8fafc; margin-bottom: 18px; font-size: 9pt;">
      <tr>
        <td style="padding: 10px 14px; color: #1e293b;">
          <div style="font-weight: bold; color: #0f172a; margin-bottom: 5px;">Puntos Clave para Seguimiento de Jefatura:</div>
          <ul style="margin: 0 0 6px 18px; padding: 0;">
            ${topPerformer ? `<li style="margin-bottom: 3px;"><strong>Mayor Productividad / Cumplimiento:</strong> ${escapeHtml(topPerformer.displayNameAndCode)} con <strong>${topPerformer.repEfectivas}</strong> reparaciones efectivas y diferencia de <strong>${topPerformer.diferencia > 0 ? `+${topPerformer.diferencia}` : topPerformer.diferencia}</strong> respecto a su plan.</li>` : ''}
            <li style="margin-bottom: 3px;"><strong>Balance de Cumplimiento:</strong> ${superanPlan.length} operario(s) superaron la meta asignada; ${bajoPlan.length} operario(s) registraron saldo negativo respecto al plan diario de ${dailyPlan} rep./día.</li>
            <li style="margin-bottom: 3px;"><strong>Disciplina y Asistencia:</strong> ${conInjustificadas.length === 0 ? 'No se reportaron ausencias injustificadas en el período.' : `${conInjustificadas.length} operario(s) acumularon ${totInjustificados} ausencia(s) injustificada(s) (${conInjustificadas.map(r => escapeHtml(r.displayNameAndCode)).join(', ')}).`}</li>
            ${settings.observations.trim() ? `<li style="margin-top: 4px;"><strong>Observaciones de Coordinación:</strong> ${escapeHtml(settings.observations.trim())}</li>` : ''}
          </ul>
        </td>
      </tr>
    </table>

    <!-- SIGNATURE BLOCK -->
    <table width="100%" cellspacing="14" cellpadding="0" style="width: 100%; margin-top: 20px; font-size: 8.8pt; text-align: center;">
      <tr>
        <td width="33%" style="vertical-align: bottom; padding-top: 26px;">
          <div style="border-top: 1px solid #334155; padding-top: 5px; font-weight: bold; color: #0f172a;">ELABORADO POR</div>
          <div style="color: #475569; font-size: 8pt; margin-top: 2px;">${escapeHtml(settings.preparedBy)}</div>
        </td>
        <td width="33%" style="vertical-align: bottom; padding-top: 26px;">
          <div style="border-top: 1px solid #334155; padding-top: 5px; font-weight: bold; color: #0f172a;">REVISADO POR</div>
          <div style="color: #475569; font-size: 8pt; margin-top: 2px;">Supervisión Técnica de Operaciones</div>
        </td>
        <td width="34%" style="vertical-align: bottom; padding-top: 26px;">
          <div style="border-top: 1px solid #334155; padding-top: 5px; font-weight: bold; color: #0f172a;">APROBADO / VISTO BUENO</div>
          <div style="color: #475569; font-size: 8pt; margin-top: 2px;">${escapeHtml(settings.recipient)}</div>
        </td>
      </tr>
    </table>
  </div>

</div>
</body>
</html>`;
}

