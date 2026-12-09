export type OperarioIconKey =
  | 'briefcase'
  | 'user-x'
  | 'heart-pulse'
  | 'plane'
  | 'calendar-off'
  | 'stethoscope'
  | 'graduation-cap'
  | 'shield-alert'
  | 'truck'
  | 'coffee'
  | 'clock'
  | 'umbrella'
  | 'home'
  | 'wrench'
  | 'award'
  | 'file-text'
  | 'car'
  | 'phone-off'
  | 'sun'
  | 'star'
  | 'alert-circle'
  | 'hammer';

export interface Operario {
  id: string;
  name: string;
  code: string;
  createdAt: string;
}

export type AttendanceReasonKind = 'working' | 'unjustified' | 'justified';

export interface AttendanceReason {
  id: string;
  name: string;
  description: string;
  iconKey: OperarioIconKey;
  color: 'emerald' | 'rose' | 'amber' | 'sky' | 'violet' | 'teal' | 'orange' | 'indigo';
  isDefault?: boolean;
  kind: AttendanceReasonKind;
}

/**
 * Attendance stored as:
 * [monthKey 'YYYY-MM'][operarioId][dateStr 'YYYY-MM-DD'] = reasonId
 */
export type OperariosAttendanceStore = Record<string, Record<string, Record<string, string>>>;

/**
 * Custom written reasons per day (primarily for 'reason_other' / Otros Motivos):
 * [monthKey 'YYYY-MM'][operarioId][dateStr 'YYYY-MM-DD'] = noteText
 */
export type OperariosAttendanceNotesStore = Record<string, Record<string, Record<string, string>>>;

export interface OperariosPlanConfig {
  mode: 'preset' | 'custom';
  presetValue: number; // 5..15
  customValue: number; // numeric custom value
  planBasis: 'attendance' | 'excel_days'; // default 'attendance'
}

export interface IntReparadasUploadMeta {
  fileName: string;
  uploadedAt: string;
  totalRows: number;
}

export interface OperarioJustificationDetail {
  reasonId: string;
  reasonName: string;
  description: string;
  kind: AttendanceReasonKind;
  count: number;
  dates: string[]; // YYYY-MM-DD sorted
  customNotesByDate?: Record<string, string>;
}

export interface OperarioConflictItem {
  dateStr: string;
  reasonName: string;
  excelRepairsCount: number;
}

export interface OperarioWordReportRow {
  operario: Operario;
  displayNameAndCode: string;
  diasTrabajadosExcel: number; // Unique days from Fecha de Cierre
  diasLaboralesAsistencia: number; // Days marked as 'Trabajando' in Asistencia
  repEfectivas: number; // Count of Telefono/Servicio rows matched by exact Despachador code
  planDiario: number;
  totalPlan: number; // Product of working days * daily plan
  diferencia: number; // repEfectivas - totalPlan
  ausenciasInjustificadas: number;
  ausenciaInjustificadaDates: string[];
  justificaciones: OperarioJustificationDetail[]; // User-created reasons
  totalDiasJustificados: number;
  conflicts: OperarioConflictItem[]; // Days marked absent/justified in attendance but with Excel repairs
}

export const DEFAULT_ATTENDANCE_REASONS: AttendanceReason[] = [
  {
    id: 'reason_working',
    name: 'Trabajando',
    description: 'Que trabajó normalmente en su jornada laboral.',
    iconKey: 'briefcase',
    color: 'emerald',
    isDefault: true,
    kind: 'working'
  },
  {
    id: 'reason_unjustified',
    name: 'Ausencia Injustificada',
    description: 'Que faltó sin motivos ni justificación.',
    iconKey: 'user-x',
    color: 'rose',
    isDefault: true,
    kind: 'unjustified'
  },
  {
    id: 'reason_other',
    name: 'Otros Motivos',
    description: 'Motivo específico redactado manualmente para el día seleccionado.',
    iconKey: 'file-text',
    color: 'amber',
    isDefault: true,
    kind: 'justified'
  }
];

export const DEFAULT_PLAN_CONFIG: OperariosPlanConfig = {
  mode: 'preset',
  presetValue: 10,
  customValue: 10,
  planBasis: 'attendance'
};

export interface OperariosPdfSectionsConfig {
  showKpiSummary: boolean;
  showKpiComments: boolean;
  showProductivityTable: boolean;
  showProductivityComments: boolean;
  showAttendanceTable: boolean;
  showAttendanceComments: boolean;
  showAuditSection: boolean;
  showAuditComments: boolean;
  showConclusionsSection: boolean;
  showCentralGrupoTable: boolean;
  showCentralGrupoComments: boolean;
  showDemoraAfectacionesTable: boolean;
  showDemoraAfectacionesComments: boolean;
}

export const DEFAULT_OPERARIOS_PDF_SECTIONS: OperariosPdfSectionsConfig = {
  showKpiSummary: true,
  showKpiComments: true,
  showProductivityTable: true,
  showProductivityComments: true,
  showAttendanceTable: true,
  showAttendanceComments: true,
  showAuditSection: true,
  showAuditComments: true,
  showConclusionsSection: true,
  showCentralGrupoTable: true,
  showCentralGrupoComments: true,
  showDemoraAfectacionesTable: true,
  showDemoraAfectacionesComments: true
};

export interface OperariosWordSettings {
  companyOrDept: string;
  recipient: string;
  preparedBy: string;
  excelSourceOverride: string;
  reportTitle: string;
  observations: string;
  pdfSections: OperariosPdfSectionsConfig;
}

export const DEFAULT_OPERARIOS_WORD_SETTINGS: OperariosWordSettings = {
  companyOrDept: 'Centro de Telecomunicaciones CTA SE',
  recipient: 'Dirección Operativa / Jefatura de Área y Supervisión',
  preparedBy: 'Coordinación de Control Operativo NOC',
  excelSourceOverride: '',
  reportTitle: 'INFORME EJECUTIVO DE PRODUCTIVIDAD Y ASISTENCIA DE OPERARIOS',
  observations: '',
  pdfSections: { ...DEFAULT_OPERARIOS_PDF_SECTIONS }
};

export interface CentralGrupoRow {
  central: string;
  countsByGroup: Record<string, number>;
  totalGeneral: number;
}

export interface CentralGrupoReportData {
  groups: string[];
  rows: CentralGrupoRow[];
  totalsByGroup: Record<string, number>;
  grandTotal: number;
}

export interface CentralDemoraAfectacionColumn {
  id: string;
  label: string; // e.g., 'Motivo: Huracán'
  motivo: string;
  fechaInicio?: string;
  fechaFin?: string;
}

export interface CentralDemoraAfectacionRow {
  central: string;
  delay1Dia: number;     // Demora < 2
  delay3Dias: number;    // 2 <= Demora < 4
  delayMas3Dias: number; // Demora > 3
  afectacionesCounts: Record<string, number>; // keyed by col.id
  totalGeneral: number;  // sum of row cells
}

export interface CentralDemoraAfectacionReportData {
  afectacionCols: CentralDemoraAfectacionColumn[];
  rows: CentralDemoraAfectacionRow[];
  totalDelay1Dia: number;
  totalDelay3Dias: number;
  totalDelayMas3Dias: number;
  totalsByAfectacion: Record<string, number>;
  grandTotal: number;
}


