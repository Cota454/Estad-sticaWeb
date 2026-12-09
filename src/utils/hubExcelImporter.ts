import { Central, WorkGroup, DailyReport, RepairRecord, RepairColumnMapping } from '../types';
import { IpCableExcelParseResult } from '../types/ipCablesTypes';
import { getTodayStr } from './dateUtils';
import {
  parseExcelFile,
  parseCsvFile,
  detectColumnIndices,
  processRawMatrixData
} from './excelFolioParser';
import { parseIpCablesExcelFile } from './ipCablesExcelParser';
import { loadCableRules, saveParsedIpData } from './ipCablesStorage';
import {
  parseExcelFileToRawTable,
  processRepairRowsWithMapping,
  mergeNewRepairRecords
} from './excelRepairParser';
import { saveIntReparadasUploadMeta } from './operariosStorage';

export interface HubReportesImportResult {
  reports: DailyReport[];
  uniqueDates: string[];
  validFoliosCount: number;
  centralesToAdd: Central[];
  groupsToAdd: WorkGroup[];
  summaryText: string;
}

export interface HubIpCablesImportResult {
  parsed: IpCableExcelParseResult;
  summaryText: string;
}

export interface HubReparadasImportResult {
  merged: RepairRecord[];
  updatedMapping: RepairColumnMapping | null;
  addedCount: number;
  skippedCount: number;
  summaryText: string;
}

/**
 * Shortcut 1: Parses & analyzes Excel 1 (Reportes / Folios) directly from the Hub
 */
export async function processHubReportesExcel(
  file: File,
  centrales: Central[],
  workGroups: WorkGroup[]
): Promise<HubReportesImportResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  let data: any[][] = [];

  if (ext === 'xlsx' || ext === 'xls') {
    data = await parseExcelFile(file);
  } else if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    data = await parseCsvFile(file);
  } else {
    throw new Error('Formato no soportado para Excel de Reportes. Utilice .xlsx, .xls o .csv.');
  }

  if (!data || data.length < 2) {
    throw new Error(`El archivo "${file.name}" está vacío o no contiene filas de datos.`);
  }

  const detectedHeaders = data[0].map((c: any) => String(c || '').trim());
  const mapping = detectColumnIndices(detectedHeaders);
  const todayStr = getTodayStr();

  let audit = processRawMatrixData(data, mapping, todayStr, centrales, workGroups);

  // Auto-map unmatched centrales and work groups if discovered so no valid folios are lost
  if (audit.suggestedCentralesToCreate.length > 0 || audit.suggestedGroupsToCreate.length > 0) {
    const autoCentralMappings: Record<string, string> = {};
    const autoGroupMappings: Record<string, string> = {};
    audit.suggestedCentralesToCreate.forEach(sc => {
      autoCentralMappings[sc.name] = sc.id;
    });
    audit.suggestedGroupsToCreate.forEach(sg => {
      autoGroupMappings[sg.name] = sg.id;
    });
    audit = processRawMatrixData(
      data,
      mapping,
      todayStr,
      centrales,
      workGroups,
      autoCentralMappings,
      autoGroupMappings
    );
  }

  if (!audit.aggregatedReports || audit.aggregatedReports.length === 0) {
    throw new Error(
      `No se detectaron folios válidos en "${file.name}". Verifique las columnas (Folio, Central, Grupo, Fecha).`
    );
  }

  return {
    reports: audit.aggregatedReports,
    uniqueDates: audit.uniqueDates,
    validFoliosCount: audit.validFoliosCount,
    centralesToAdd: audit.suggestedCentralesToCreate,
    groupsToAdd: audit.suggestedGroupsToCreate,
    summaryText: `Reportes "${file.name}" analizado: ${audit.validFoliosCount.toLocaleString()} folios en ${audit.uniqueDates.length} fecha(s) (${audit.aggregatedReports.length} registros).`
  };
}

/**
 * Shortcut 2: Parses & analyzes Excel 2 (Cables IP / Análisis de IP) directly from the Hub
 */
export async function processHubIpCablesExcel(file: File): Promise<HubIpCablesImportResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (!['xlsx', 'xls', 'csv'].includes(ext)) {
    throw new Error('Formato no soportado para Excel de Cables IP. Utilice .xlsx, .xls o .csv.');
  }

  const rules = loadCableRules();
  const parsed = await parseIpCablesExcelFile(file, rules);

  if (!parsed || !parsed.consolidatedRows || parsed.consolidatedRows.length === 0) {
    throw new Error(`El archivo "${file.name}" no contiene servicios o cables IP reconocibles.`);
  }

  await saveParsedIpData(parsed);

  return {
    parsed,
    summaryText: `Cables IP "${file.name}" analizado: ${parsed.uniqueServicesCount.toLocaleString()} servicios, ${parsed.uniqueCables.length.toLocaleString()} cables y ${parsed.uniqueCentrales.length} centrales.`
  };
}

/**
 * Shortcut 3: Parses & analyzes Excel 3 (IntReparadas / Módulo 3 y Operarios) directly from the Hub
 */
export async function processHubIntReparadasExcel(
  file: File,
  currentColumnMapping: RepairColumnMapping,
  currentRepairRecords: RepairRecord[],
  centrales: Central[],
  workGroups: WorkGroup[]
): Promise<HubReparadasImportResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (!['xlsx', 'xls', 'csv'].includes(ext)) {
    throw new Error('Formato no soportado para IntReparadas. Utilice .xlsx, .xls o .csv.');
  }

  const parsedData = await parseExcelFileToRawTable(file);
  if (!parsedData || parsedData.rows.length === 0 || parsedData.headers.length === 0) {
    throw new Error(`El archivo "${file.name}" está vacío o no contiene filas procesables.`);
  }

  const headers = parsedData.headers;
  const findCol = (keywords: string[]) =>
    headers.find(h => keywords.some(k => h.toLowerCase().includes(k))) || headers[0] || '';

  const hasValidSavedMapping =
    Boolean(currentColumnMapping && currentColumnMapping.dateCol && currentColumnMapping.centralCol) &&
    headers.includes(currentColumnMapping.dateCol) &&
    headers.includes(currentColumnMapping.serviceCol || '');

  const updatedMapping: RepairColumnMapping = hasValidSavedMapping
    ? currentColumnMapping
    : {
        dateCol: findCol(['fecha de cierre', 'fecha cierre', 'fechacierre', 'fecha', 'date', 'atencion', 'dia']),
        reportDateCol: findCol(['reporte', 'ingreso', 'solicitud', 'creacion']),
        centralCol: findCol(['central', 'cta', 'nodo', 'sucursal']),
        serviceCol: findCol(['telefono', 'teléfono', 'servicio', 'tel', 'linea', 'abonado', 'numero', 'folio']),
        ticketCol: findCol(['folio', 'ticket', 'orden', 'codigo', 'id']),
        technicianCol: findCol(['despachador', 'despacho', 'tecnico', 'técnico', 'brigada', 'contrata', 'personal']),
        cableCol: findCol(['cable', 'falla', 'averia', 'incidencia']),
        terminalCol: findCol(['terminal', 'term', 'caja', 'bloque', 'trm', 'regleta', 'dispersion']),
        pairCol: findCol(['par', 'pares', 'par_sec', 'par_prim', 'par_telefonico']),
        grupoCol: findCol(['grupo', 'estado', 'status', 'condicion', 'departamento']),
        claveCol: findCol(['clave', 'code', 'codigo', 'cierre', 'causa']),
        issueCol: findCol(['cable', 'falla', 'averia']),
        statusCol: findCol(['grupo', 'estado']),
        mttrCol: findCol(['mttr', 'horas', 'tiempo', 'duracion']),
        startRow: 2
      };

  saveIntReparadasUploadMeta({
    fileName: file.name,
    uploadedAt: new Date().toISOString(),
    totalRows: parsedData.totalRows
  });

  const processed = processRepairRowsWithMapping(
    parsedData.rows,
    updatedMapping,
    centrales,
    workGroups
  );

  if (processed.length === 0) {
    throw new Error(
      `No se extrajeron reparaciones válidas de "${file.name}". Verifique las columnas o configure el mapeo dentro del Módulo 3.`
    );
  }

  const { merged, addedCount, skippedCount } = mergeNewRepairRecords(currentRepairRecords, processed);

  const dupInfo = skippedCount > 0 ? ` (${skippedCount.toLocaleString()} duplicados omitidos)` : '';

  return {
    merged,
    updatedMapping: hasValidSavedMapping ? null : updatedMapping,
    addedCount,
    skippedCount,
    summaryText: `IntReparadas "${file.name}" analizado: +${addedCount.toLocaleString()} registros nuevos${dupInfo}. Total historial: ${merged.length.toLocaleString()}.`
  };
}
