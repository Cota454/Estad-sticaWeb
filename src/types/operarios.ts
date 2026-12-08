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
  }
];

export const DEFAULT_PLAN_CONFIG: OperariosPlanConfig = {
  mode: 'preset',
  presetValue: 10,
  customValue: 10,
  planBasis: 'attendance'
};

export interface OperariosWordSettings {
  companyOrDept: string;
  recipient: string;
  preparedBy: string;
  reportTitle: string;
  observations: string;
}

export const DEFAULT_OPERARIOS_WORD_SETTINGS: OperariosWordSettings = {
  companyOrDept: 'GERENCIA DE OPERACIONES · PLANTA EXTERNA Y REPARACIONES',
  recipient: 'Dirección Operativa / Jefatura de Área y Supervisión',
  preparedBy: 'Coordinación de Control Operativo NOC',
  reportTitle: 'INFORME EJECUTIVO DE PRODUCTIVIDAD Y ASISTENCIA DE OPERARIOS',
  observations: ''
};

