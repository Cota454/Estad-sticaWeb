import {
  Operario,
  OperarioIconKey,
  AttendanceReason,
  OperariosAttendanceStore,
  OperariosAttendanceNotesStore,
  OperariosPlanConfig,
  IntReparadasUploadMeta,
  OperariosWordSettings,
  DEFAULT_ATTENDANCE_REASONS,
  DEFAULT_PLAN_CONFIG,
  DEFAULT_OPERARIOS_WORD_SETTINGS,
  DEFAULT_OPERARIOS_PDF_SECTIONS
} from '../types/operarios';
import { getIdbItem, setIdbItem } from './indexedDbStorage';

const KEYS = {
  OPERARIOS: 'noc_operarios_list_v1',
  REASONS: 'noc_operarios_reasons_v1',
  ATTENDANCE: 'noc_operarios_attendance_v1',
  ATTENDANCE_NOTES: 'noc_operarios_attendance_notes_v1',
  PLAN: 'noc_operarios_plan_v1',
  REPARADAS_META: 'noc_int_reparadas_meta_v1',
  WORD_SETTINGS: 'noc_operarios_word_settings_v1'
};

const ALL_OPERARIO_ICONS: OperarioIconKey[] = [
  'file-text', 'alert-circle', 'calendar-off', 'clock', 'umbrella', 'home',
  'heart-pulse', 'stethoscope', 'plane', 'graduation-cap', 'shield-alert', 'truck',
  'coffee', 'wrench', 'award', 'car', 'phone-off', 'sun', 'star', 'hammer',
  'briefcase', 'user-x'
];

export function loadOperarios(): Operario[] {
  try {
    const raw = localStorage.getItem(KEYS.OPERARIOS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn('Error loading operarios:', e);
  }
  return [];
}

export function saveOperarios(list: Operario[]): void {
  try {
    localStorage.setItem(KEYS.OPERARIOS, JSON.stringify(list));
    setIdbItem(KEYS.OPERARIOS, list).catch(() => {});
  } catch (e) {
    console.error('Error saving operarios:', e);
  }
}

export function loadAttendanceReasons(): AttendanceReason[] {
  try {
    const raw = localStorage.getItem(KEYS.REASONS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Ensure the three required default options always exist without icon collisions
        const hasWorking = parsed.some((r: AttendanceReason) => r.id === 'reason_working');
        const hasUnjust = parsed.some((r: AttendanceReason) => r.id === 'reason_unjustified');
        const hasOther = parsed.some((r: AttendanceReason) => r.id === 'reason_other');
        const merged = [...parsed];
        if (!hasWorking) merged.unshift(DEFAULT_ATTENDANCE_REASONS[0]);
        if (!hasUnjust) merged.splice(1, 0, DEFAULT_ATTENDANCE_REASONS[1]);
        if (!hasOther) {
          const usedIcons = new Set(merged.map((r: AttendanceReason) => r.iconKey));
          const otherBase = DEFAULT_ATTENDANCE_REASONS[2];
          const chosenIcon = usedIcons.has(otherBase.iconKey)
            ? (ALL_OPERARIO_ICONS.find(ic => !usedIcons.has(ic)) || otherBase.iconKey)
            : otherBase.iconKey;
          const insertIdx = Math.min(2, merged.length);
          merged.splice(insertIdx, 0, { ...otherBase, iconKey: chosenIcon });
        }
        return merged;
      }
    }
  } catch (e) {
    console.warn('Error loading attendance reasons:', e);
  }
  return [...DEFAULT_ATTENDANCE_REASONS];
}

export function saveAttendanceReasons(reasons: AttendanceReason[]): void {
  try {
    localStorage.setItem(KEYS.REASONS, JSON.stringify(reasons));
    setIdbItem(KEYS.REASONS, reasons).catch(() => {});
  } catch (e) {
    console.error('Error saving attendance reasons:', e);
  }
}

export function loadAttendanceStore(): OperariosAttendanceStore {
  try {
    const raw = localStorage.getItem(KEYS.ATTENDANCE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {
    console.warn('Error loading attendance store:', e);
  }
  return {};
}

export async function loadAttendanceStoreAsync(): Promise<OperariosAttendanceStore> {
  try {
    const fromIdb = await getIdbItem<OperariosAttendanceStore>(KEYS.ATTENDANCE);
    if (fromIdb && typeof fromIdb === 'object') return fromIdb;
  } catch {
    // fallback to localStorage
  }
  return loadAttendanceStore();
}

export function saveAttendanceStore(store: OperariosAttendanceStore): void {
  try {
    localStorage.setItem(KEYS.ATTENDANCE, JSON.stringify(store));
  } catch (e) {
    console.warn('localStorage attendance save warning:', e);
  }
  setIdbItem(KEYS.ATTENDANCE, store).catch(() => {});
}

export function loadAttendanceNotesStore(): OperariosAttendanceNotesStore {
  try {
    const raw = localStorage.getItem(KEYS.ATTENDANCE_NOTES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {
    console.warn('Error loading attendance notes store:', e);
  }
  return {};
}

export async function loadAttendanceNotesStoreAsync(): Promise<OperariosAttendanceNotesStore> {
  try {
    const fromIdb = await getIdbItem<OperariosAttendanceNotesStore>(KEYS.ATTENDANCE_NOTES);
    if (fromIdb && typeof fromIdb === 'object') return fromIdb;
  } catch {
    // fallback to localStorage
  }
  return loadAttendanceNotesStore();
}

export function saveAttendanceNotesStore(store: OperariosAttendanceNotesStore): void {
  try {
    localStorage.setItem(KEYS.ATTENDANCE_NOTES, JSON.stringify(store));
  } catch (e) {
    console.warn('localStorage attendance notes save warning:', e);
  }
  setIdbItem(KEYS.ATTENDANCE_NOTES, store).catch(() => {});
}

export function loadOperariosPlanConfig(): OperariosPlanConfig {
  try {
    const raw = localStorage.getItem(KEYS.PLAN);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_PLAN_CONFIG, ...parsed };
      }
    }
  } catch (e) {
    console.warn('Error loading plan config:', e);
  }
  return { ...DEFAULT_PLAN_CONFIG };
}

export function saveOperariosPlanConfig(config: OperariosPlanConfig): void {
  try {
    localStorage.setItem(KEYS.PLAN, JSON.stringify(config));
    setIdbItem(KEYS.PLAN, config).catch(() => {});
  } catch (e) {
    console.error('Error saving plan config:', e);
  }
}

export function loadIntReparadasUploadMeta(): IntReparadasUploadMeta | null {
  try {
    const raw = localStorage.getItem(KEYS.REPARADAS_META);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return null;
}

export function saveIntReparadasUploadMeta(meta: IntReparadasUploadMeta): void {
  try {
    localStorage.setItem(KEYS.REPARADAS_META, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

export function loadOperariosWordSettings(): OperariosWordSettings {
  try {
    const raw = localStorage.getItem(KEYS.WORD_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const mergedSections = {
          ...DEFAULT_OPERARIOS_PDF_SECTIONS,
          ...(parsed.pdfSections || {})
        };
        // Enforce mandatory rule: comments cannot be enabled if their parent table is disabled
        if (!mergedSections.showKpiSummary) mergedSections.showKpiComments = false;
        if (!mergedSections.showProductivityTable) mergedSections.showProductivityComments = false;
        if (!mergedSections.showAttendanceTable) mergedSections.showAttendanceComments = false;
        if (!mergedSections.showAuditSection) mergedSections.showAuditComments = false;
        if (!mergedSections.showCentralGrupoTable) mergedSections.showCentralGrupoComments = false;
        if (!mergedSections.showDemoraAfectacionesTable) mergedSections.showDemoraAfectacionesComments = false;

        const upgradedCompany =
          !parsed.companyOrDept ||
          parsed.companyOrDept === 'GERENCIA DE OPERACIONES · PLANTA EXTERNA Y REPARACIONES'
            ? DEFAULT_OPERARIOS_WORD_SETTINGS.companyOrDept
            : parsed.companyOrDept;

        return {
          ...DEFAULT_OPERARIOS_WORD_SETTINGS,
          ...parsed,
          companyOrDept: upgradedCompany,
          pdfSections: mergedSections
        };
      }
    }
  } catch {
    // ignore
  }
  return {
    ...DEFAULT_OPERARIOS_WORD_SETTINGS,
    pdfSections: { ...DEFAULT_OPERARIOS_PDF_SECTIONS }
  };
}

export function saveOperariosWordSettings(settings: OperariosWordSettings): void {
  try {
    localStorage.setItem(KEYS.WORD_SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

