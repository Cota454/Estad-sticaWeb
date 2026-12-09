import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  Users,
  CalendarDays,
  Settings,
  FileText,
  Download,
  Eye,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Lock,
  AlertTriangle,
  CheckCircle2,
  Briefcase,
  UserX,
  HeartPulse,
  Plane,
  CalendarOff,
  Stethoscope,
  GraduationCap,
  ShieldAlert,
  Truck,
  Coffee,
  Clock,
  Umbrella,
  Home,
  Wrench,
  Award,
  Car,
  PhoneOff,
  Sun,
  Star,
  AlertCircle,
  Hammer,
  FileSpreadsheet,
  SlidersHorizontal
} from 'lucide-react';
import { RepairRecord } from '../types';
import {
  OperarioIconKey,
  Operario,
  AttendanceReason,
  OperariosAttendanceStore,
  OperariosAttendanceNotesStore,
  OperariosPlanConfig,
  OperariosWordSettings,
  OperariosPdfSectionsConfig,
  DEFAULT_OPERARIOS_WORD_SETTINGS,
  DEFAULT_OPERARIOS_PDF_SECTIONS
} from '../types/operarios';
import {
  loadOperarios,
  saveOperarios,
  loadAttendanceReasons,
  saveAttendanceReasons,
  loadAttendanceStore,
  loadAttendanceStoreAsync,
  saveAttendanceStore,
  loadAttendanceNotesStore,
  loadAttendanceNotesStoreAsync,
  saveAttendanceNotesStore,
  loadOperariosPlanConfig,
  saveOperariosPlanConfig,
  loadIntReparadasUploadMeta,
  loadOperariosWordSettings,
  saveOperariosWordSettings
} from '../utils/operariosStorage';
import {
  getLocalPcTodayStr,
  computeOperariosReport,
  extractIntReparadasRows,
  cleanCodeWhitespace,
  normalizeOperarioCodeForMatch,
  MONTH_NAMES_FULL_ES
} from '../utils/operariosAnalyzer';
import { buildOperariosPdfBlob } from '../utils/operariosPdfGenerator';
import { savePdfDocument } from '../utils/fileDownloadHelper';

interface OperariosViewProps {
  onBackToHub: () => void;
  repairRecords: RepairRecord[];
}

export const ICON_CATALOG: { key: OperarioIconKey; label: string }[] = [
  { key: 'briefcase', label: 'Maletín' },
  { key: 'user-x', label: 'Ausencia' },
  { key: 'heart-pulse', label: 'Salud' },
  { key: 'stethoscope', label: 'Médico' },
  { key: 'plane', label: 'Viaje' },
  { key: 'calendar-off', label: 'Permiso' },
  { key: 'graduation-cap', label: 'Curso' },
  { key: 'shield-alert', label: 'Alerta' },
  { key: 'truck', label: 'Comisión' },
  { key: 'coffee', label: 'Descanso' },
  { key: 'clock', label: 'Horario' },
  { key: 'umbrella', label: 'Vacaciones' },
  { key: 'home', label: 'Domicilio' },
  { key: 'wrench', label: 'Taller' },
  { key: 'award', label: 'Mérito' },
  { key: 'file-text', label: 'Licencia' },
  { key: 'car', label: 'Transporte' },
  { key: 'phone-off', label: 'Sin señal' },
  { key: 'sun', label: 'Libre' },
  { key: 'star', label: 'Especial' },
  { key: 'alert-circle', label: 'Incidencia' },
  { key: 'hammer', label: 'Obra' }
];

const REASON_COLORS: {
  id: AttendanceReason['color'];
  label: string;
  chipClass: string;
  iconClass: string;
}[] = [
  { id: 'emerald', label: 'Verde', chipClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300', iconClass: 'text-emerald-400' },
  { id: 'rose', label: 'Rojo', chipClass: 'bg-rose-500/15 border-rose-500/40 text-rose-300', iconClass: 'text-rose-400' },
  { id: 'amber', label: 'Ámbar', chipClass: 'bg-amber-500/15 border-amber-500/40 text-amber-300', iconClass: 'text-amber-400' },
  { id: 'sky', label: 'Azul', chipClass: 'bg-sky-500/15 border-sky-500/40 text-sky-300', iconClass: 'text-sky-400' },
  { id: 'violet', label: 'Violeta', chipClass: 'bg-violet-500/15 border-violet-500/40 text-violet-300', iconClass: 'text-violet-400' },
  { id: 'teal', label: 'Turquesa', chipClass: 'bg-teal-500/15 border-teal-500/40 text-teal-300', iconClass: 'text-teal-400' },
  { id: 'orange', label: 'Naranja', chipClass: 'bg-orange-500/15 border-orange-500/40 text-orange-300', iconClass: 'text-orange-400' },
  { id: 'indigo', label: 'Índigo', chipClass: 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300', iconClass: 'text-indigo-400' }
];

export const OperarioReasonIcon: React.FC<{ iconKey: OperarioIconKey; className?: string }> = ({
  iconKey,
  className = 'w-4 h-4'
}) => {
  switch (iconKey) {
    case 'briefcase': return <Briefcase className={className} />;
    case 'user-x': return <UserX className={className} />;
    case 'heart-pulse': return <HeartPulse className={className} />;
    case 'plane': return <Plane className={className} />;
    case 'calendar-off': return <CalendarOff className={className} />;
    case 'stethoscope': return <Stethoscope className={className} />;
    case 'graduation-cap': return <GraduationCap className={className} />;
    case 'shield-alert': return <ShieldAlert className={className} />;
    case 'truck': return <Truck className={className} />;
    case 'coffee': return <Coffee className={className} />;
    case 'clock': return <Clock className={className} />;
    case 'umbrella': return <Umbrella className={className} />;
    case 'home': return <Home className={className} />;
    case 'wrench': return <Wrench className={className} />;
    case 'award': return <Award className={className} />;
    case 'file-text': return <FileText className={className} />;
    case 'car': return <Car className={className} />;
    case 'phone-off': return <PhoneOff className={className} />;
    case 'sun': return <Sun className={className} />;
    case 'star': return <Star className={className} />;
    case 'alert-circle': return <AlertCircle className={className} />;
    case 'hammer': return <Hammer className={className} />;
    default: return <Briefcase className={className} />;
  }
};

function getColorMeta(color: AttendanceReason['color']) {
  return REASON_COLORS.find(c => c.id === color) || REASON_COLORS[3];
}

function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const idx = parseInt(mStr, 10) - 1;
  return `${MONTH_NAMES_FULL_ES[idx] || monthKey} ${yStr}`;
}

export const OperariosView: React.FC<OperariosViewProps> = ({
  onBackToHub,
  repairRecords
}) => {
  const pcTodayStr = getLocalPcTodayStr();
  const pcCurrentMonthKey = pcTodayStr.slice(0, 7);

  const [activeTab, setActiveTab] = useState<'asistencia' | 'configuracion'>('asistencia');
  const [configSubTab, setConfigSubTab] = useState<'operarios_motivos' | 'informe_pdf'>('operarios_motivos');
  const [selectedMonth, setSelectedMonth] = useState<string>(pcCurrentMonthKey);

  // Persisted states
  const [operarios, setOperarios] = useState<Operario[]>(() => loadOperarios());
  const [reasons, setReasons] = useState<AttendanceReason[]>(() => loadAttendanceReasons());
  const [attendanceStore, setAttendanceStore] = useState<OperariosAttendanceStore>(() => loadAttendanceStore());
  const [attendanceNotesStore, setAttendanceNotesStore] = useState<OperariosAttendanceNotesStore>(() => loadAttendanceNotesStore());
  const [planConfig, setPlanConfig] = useState<OperariosPlanConfig>(() => loadOperariosPlanConfig());
  const [wordSettings, setWordSettings] = useState<OperariosWordSettings>(() => loadOperariosWordSettings());

  // Modal state for "Otros Motivos" daily written reason
  const [otherReasonModal, setOtherReasonModal] = useState<{
    operarioId: string;
    operarioName: string;
    dateStr: string;
    headerLabel: string;
    noteText: string;
    error: string | null;
  } | null>(null);

  // Sync from IndexedDB and react to full-system backup imports
  useEffect(() => {
    let mounted = true;
    loadAttendanceStoreAsync().then(store => {
      if (mounted && store && Object.keys(store).length > 0) {
        setAttendanceStore(prev => (Object.keys(prev).length === 0 ? store : prev));
      }
    });
    loadAttendanceNotesStoreAsync().then(notes => {
      if (mounted && notes && Object.keys(notes).length > 0) {
        setAttendanceNotesStore(prev => (Object.keys(prev).length === 0 ? notes : prev));
      }
    });

    const handleBackupSync = () => {
      setOperarios(loadOperarios());
      setReasons(loadAttendanceReasons());
      setAttendanceStore(loadAttendanceStore());
      setAttendanceNotesStore(loadAttendanceNotesStore());
      setPlanConfig(loadOperariosPlanConfig());
      setWordSettings(loadOperariosWordSettings());
    };
    window.addEventListener('telecomstat_backup_imported', handleBackupSync);
    return () => {
      mounted = false;
      window.removeEventListener('telecomstat_backup_imported', handleBackupSync);
    };
  }, []);

  // Batch mark working day selector
  const [batchDateStr, setBatchDateStr] = useState<string>(pcTodayStr);

  // Preview Modal & Notifications
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const [showWordConfig, setShowWordConfig] = useState<boolean>(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Operarios form state (Configuración)
  const [opNameInput, setOpNameInput] = useState<string>('');
  const [opCodeInput, setOpCodeInput] = useState<string>('');
  const [editingOpId, setEditingOpId] = useState<string | null>(null);
  const [opFormError, setOpFormError] = useState<string | null>(null);

  // Reason form state (Configuración)
  const [reasonNameInput, setReasonNameInput] = useState<string>('');
  const [reasonDescInput, setReasonDescInput] = useState<string>('');
  const [reasonColorInput, setReasonColorInput] = useState<AttendanceReason['color']>('sky');
  const [reasonIconInput, setReasonIconInput] = useState<OperarioIconKey | ''>('');
  const [editingReasonId, setEditingReasonId] = useState<string | null>(null);
  const [reasonFormError, setReasonFormError] = useState<string | null>(null);

  const uploadMeta = useMemo(() => loadIntReparadasUploadMeta(), [repairRecords]);

  // Compute full report & calendar
  const {
    reportRows,
    calendarDays,
    hasUploadedExcelRows,
    excelRowsInMonth,
    monthsAvailable,
    dailyPlan,
    centralGrupoData,
    centralDemoraAfectacionData
  } = useMemo(() => {
    return computeOperariosReport({
      operarios,
      reasons,
      attendanceStore,
      attendanceNotesStore,
      monthKey: selectedMonth,
      planConfig,
      repairRecords
    });
  }, [operarios, reasons, attendanceStore, attendanceNotesStore, selectedMonth, planConfig, repairRecords]);

  // Unlocked working days in the selected month (for batch action)
  const unlockedWorkDays = useMemo(() => {
    return calendarDays.filter(d => !d.isSunday && !d.isFuture);
  }, [calendarDays]);

  // Keep batchDateStr synced to an unlocked workday inside selectedMonth
  useEffect(() => {
    if (unlockedWorkDays.length === 0) {
      setBatchDateStr('');
      return;
    }
    const stillValid = unlockedWorkDays.some(d => d.dateStr === batchDateStr);
    if (!stillValid) {
      const todayMatch = unlockedWorkDays.find(d => d.dateStr === pcTodayStr);
      setBatchDateStr(todayMatch ? todayMatch.dateStr : unlockedWorkDays[unlockedWorkDays.length - 1].dateStr);
    }
  }, [unlockedWorkDays, batchDateStr, pcTodayStr]);

  // Fast map of conflicts per operarioId -> dateStr -> excelRepairsCount
  const conflictMapByOpDay = useMemo(() => {
    const map = new Map<string, Map<string, number>>();
    reportRows.forEach(row => {
      const dMap = new Map<string, number>();
      row.conflicts.forEach(c => dMap.set(c.dateStr, c.excelRepairsCount));
      map.set(row.operario.id, dMap);
    });
    return map;
  }, [reportRows]);

  const totalConflictsCount = useMemo(
    () => reportRows.reduce((sum, r) => sum + r.conflicts.length, 0),
    [reportRows]
  );

  // Excel raw summary for banner
  const excelSummary = useMemo(() => extractIntReparadasRows(repairRecords), [repairRecords]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedbackMsg({ type, text });
    setTimeout(() => setFeedbackMsg(null), 3500);
  };

  // --- Attendance handlers ---
  const openOtherReasonPrompt = (op: Operario, dateStr: string, headerLabel: string) => {
    const existingNote = attendanceNotesStore[selectedMonth]?.[op.id]?.[dateStr] || '';
    setOtherReasonModal({
      operarioId: op.id,
      operarioName: `${op.name} (${op.code})`,
      dateStr,
      headerLabel,
      noteText: existingNote,
      error: null
    });
  };

  const handleCellChange = (op: Operario, dateStr: string, headerLabel: string, reasonId: string) => {
    if (reasonId === 'reason_other') {
      openOtherReasonPrompt(op, dateStr, headerLabel);
      return;
    }

    setAttendanceStore(prev => {
      const next: OperariosAttendanceStore = { ...prev };
      const monthBlock = { ...(next[selectedMonth] || {}) };
      const opBlock = { ...(monthBlock[op.id] || {}) };

      if (!reasonId) {
        delete opBlock[dateStr];
      } else {
        opBlock[dateStr] = reasonId;
      }

      monthBlock[op.id] = opBlock;
      next[selectedMonth] = monthBlock;
      saveAttendanceStore(next);
      return next;
    });

    // Clear any stale custom note if switching away from Otros Motivos
    if (attendanceNotesStore[selectedMonth]?.[op.id]?.[dateStr]) {
      setAttendanceNotesStore(prev => {
        const next: OperariosAttendanceNotesStore = { ...prev };
        const monthBlock = { ...(next[selectedMonth] || {}) };
        const opNotes = { ...(monthBlock[op.id] || {}) };
        delete opNotes[dateStr];
        monthBlock[op.id] = opNotes;
        next[selectedMonth] = monthBlock;
        saveAttendanceNotesStore(next);
        return next;
      });
    }
  };

  const handleSaveOtherReasonNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!otherReasonModal) return;
    const trimmed = otherReasonModal.noteText.trim();
    if (!trimmed) {
      setOtherReasonModal(prev => (prev ? { ...prev, error: 'Por favor escriba el motivo por el cual no pudo trabajar ese día.' } : null));
      return;
    }

    const { operarioId, operarioName, dateStr, headerLabel } = otherReasonModal;

    setAttendanceStore(prev => {
      const next: OperariosAttendanceStore = { ...prev };
      const monthBlock = { ...(next[selectedMonth] || {}) };
      const opBlock = { ...(monthBlock[operarioId] || {}) };
      opBlock[dateStr] = 'reason_other';
      monthBlock[operarioId] = opBlock;
      next[selectedMonth] = monthBlock;
      saveAttendanceStore(next);
      return next;
    });

    setAttendanceNotesStore(prev => {
      const next: OperariosAttendanceNotesStore = { ...prev };
      const monthBlock = { ...(next[selectedMonth] || {}) };
      const opNotes = { ...(monthBlock[operarioId] || {}) };
      opNotes[dateStr] = trimmed;
      monthBlock[operarioId] = opNotes;
      next[selectedMonth] = monthBlock;
      saveAttendanceNotesStore(next);
      return next;
    });

    setOtherReasonModal(null);
    showToast('success', `Motivo guardado para ${operarioName} el día ${headerLabel}.`);
  };

  const handleMarkAllWorkingForDay = (onlyEmpty: boolean) => {
    if (!batchDateStr || operarios.length === 0) return;
    const dayObj = unlockedWorkDays.find(d => d.dateStr === batchDateStr);
    if (!dayObj) return;

    setAttendanceStore(prev => {
      const next: OperariosAttendanceStore = { ...prev };
      const monthBlock = { ...(next[selectedMonth] || {}) };

      operarios.forEach(op => {
        const opBlock = { ...(monthBlock[op.id] || {}) };
        if (!onlyEmpty || !opBlock[batchDateStr]) {
          opBlock[batchDateStr] = 'reason_working';
        }
        monthBlock[op.id] = opBlock;
      });

      next[selectedMonth] = monthBlock;
      saveAttendanceStore(next);
      return next;
    });

    showToast(
      'success',
      `Se marcó "Trabajando" para ${operarios.length} operario(s) el día ${dayObj.headerLabel}.`
    );
  };

  // --- Plan config handlers ---
  const updatePlan = (patch: Partial<OperariosPlanConfig>) => {
    setPlanConfig(prev => {
      const next = { ...prev, ...patch };
      saveOperariosPlanConfig(next);
      return next;
    });
  };

  const handlePlanDropdownChange = (val: string) => {
    if (val === 'custom') {
      updatePlan({ mode: 'custom' });
    } else {
      const num = parseInt(val, 10);
      if (!isNaN(num)) {
        updatePlan({ mode: 'preset', presetValue: num });
      }
    }
  };

  const handleCustomPlanInput = (raw: string) => {
    const digitsOnly = raw.replace(/[^0-9]/g, '');
    const parsed = digitsOnly === '' ? 1 : Math.max(1, parseInt(digitsOnly, 10));
    updatePlan({ mode: 'custom', customValue: parsed });
  };

  const updateWordSettings = (patch: Partial<OperariosWordSettings>) => {
    setWordSettings(prev => {
      const next = { ...prev, ...patch };
      saveOperariosWordSettings(next);
      return next;
    });
  };

  const updatePdfSections = (patch: Partial<OperariosPdfSectionsConfig>) => {
    setWordSettings(prev => {
      const mergedSections: OperariosPdfSectionsConfig = {
        ...DEFAULT_OPERARIOS_PDF_SECTIONS,
        ...(prev.pdfSections || {}),
        ...patch
      };
      // Mandatory constraint: comments cannot stay enabled if their parent table is disabled
      if (!mergedSections.showKpiSummary) mergedSections.showKpiComments = false;
      if (!mergedSections.showProductivityTable) mergedSections.showProductivityComments = false;
      if (!mergedSections.showAttendanceTable) mergedSections.showAttendanceComments = false;
      if (!mergedSections.showAuditSection) mergedSections.showAuditComments = false;
      if (!mergedSections.showCentralGrupoTable) mergedSections.showCentralGrupoComments = false;
      if (!mergedSections.showDemoraAfectacionesTable) mergedSections.showDemoraAfectacionesComments = false;

      const next: OperariosWordSettings = { ...prev, pdfSections: mergedSections };
      saveOperariosWordSettings(next);
      return next;
    });
  };

  // --- PDF Export handler ---
  const handleExportPdf = async () => {
    if (operarios.length === 0 && !hasUploadedExcelRows) {
      showToast('error', 'Debe crear al menos un operario o cargar IntReparadas antes de exportar el PDF.');
      return;
    }
    const blob = buildOperariosPdfBlob({
      reportRows,
      monthKey: selectedMonth,
      dailyPlan,
      planBasis: planConfig.planBasis,
      excelRowsInMonth,
      excelFileName: uploadMeta?.fileName,
      wordSettings,
      centralGrupoData,
      centralDemoraAfectacionData
    });
    const ok = await savePdfDocument(blob, `Informe_Oficial_Operarios_${selectedMonth}`);
    if (ok) {
      showToast('success', 'Informe ejecutivo en PDF generado y descargado correctamente.');
    }
  };

  // --- Operario CRUD ---
  const resetOpForm = () => {
    setOpNameInput('');
    setOpCodeInput('');
    setEditingOpId(null);
    setOpFormError(null);
  };

  const handleSaveOperario = (e: React.FormEvent) => {
    e.preventDefault();
    setOpFormError(null);

    const name = cleanCodeWhitespace(opNameInput);
    const code = cleanCodeWhitespace(opCodeInput);
    const normalizedCode = normalizeOperarioCodeForMatch(code);

    if (!name) {
      setOpFormError('El nombre del operario es obligatorio.');
      return;
    }
    if (!normalizedCode) {
      setOpFormError('El código del operario es obligatorio y no puede contener solo espacios en blanco.');
      return;
    }

    const duplicateCode = operarios.some(
      o => normalizeOperarioCodeForMatch(o.code) === normalizedCode && o.id !== editingOpId
    );
    if (duplicateCode) {
      setOpFormError(`Ya existe otro operario registrado con el código "${code}" (comparación validando espacios en blanco).`);
      return;
    }

    let nextList: Operario[];
    if (editingOpId) {
      nextList = operarios.map(o =>
        o.id === editingOpId ? { ...o, name, code } : o
      );
      showToast('success', `Operario "${name}" (${code}) actualizado.`);
    } else {
      const newOp: Operario = {
        id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        code,
        createdAt: new Date().toISOString()
      };
      nextList = [...operarios, newOp];
      showToast('success', `Operario "${name}" (${code}) creado.`);
    }

    setOperarios(nextList);
    saveOperarios(nextList);
    resetOpForm();
  };

  const handleEditOperario = (op: Operario) => {
    setEditingOpId(op.id);
    setOpNameInput(op.name);
    setOpCodeInput(op.code);
    setOpFormError(null);
  };

  const handleDeleteOperario = (op: Operario) => {
    const nextList = operarios.filter(o => o.id !== op.id);
    setOperarios(nextList);
    saveOperarios(nextList);
    if (editingOpId === op.id) resetOpForm();
    showToast('success', `Operario "${op.name}" eliminado.`);
  };

  // --- Reason / Icon CRUD (strict non-reusable icons) ---
  const usedIconsMap = useMemo(() => {
    const map = new Map<OperarioIconKey, AttendanceReason>();
    reasons.forEach(r => {
      if (r.id !== editingReasonId) {
        map.set(r.iconKey, r);
      }
    });
    return map;
  }, [reasons, editingReasonId]);

  const availableIconsCount = useMemo(
    () => ICON_CATALOG.filter(ic => !usedIconsMap.has(ic.key)).length,
    [usedIconsMap]
  );

  const resetReasonForm = () => {
    setReasonNameInput('');
    setReasonDescInput('');
    setReasonColorInput('sky');
    setReasonIconInput('');
    setEditingReasonId(null);
    setReasonFormError(null);
  };

  const handleSaveReason = (e: React.FormEvent) => {
    e.preventDefault();
    setReasonFormError(null);

    const name = reasonNameInput.trim();
    const description = reasonDescInput.trim();

    if (!name) {
      setReasonFormError('El nombre de la opción es obligatorio.');
      return;
    }
    if (!description) {
      setReasonFormError('La descripción del motivo es obligatoria.');
      return;
    }
    if (!reasonIconInput) {
      setReasonFormError('Debe seleccionar un ícono disponible que no esté en uso por otra opción.');
      return;
    }

    if (usedIconsMap.has(reasonIconInput)) {
      setReasonFormError('Ese ícono ya está asignado a otra opción. Los íconos no se pueden reutilizar.');
      return;
    }

    const duplicateName = reasons.some(
      r => r.name.trim().toLowerCase() === name.toLowerCase() && r.id !== editingReasonId
    );
    if (duplicateName) {
      setReasonFormError(`Ya existe una opción llamada "${name}".`);
      return;
    }

    let nextReasons: AttendanceReason[];
    if (editingReasonId) {
      nextReasons = reasons.map(r =>
        r.id === editingReasonId
          ? { ...r, name, description, color: reasonColorInput, iconKey: reasonIconInput }
          : r
      );
      showToast('success', `Motivo "${name}" actualizado.`);
    } else {
      const created: AttendanceReason = {
        id: `reason_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        description,
        color: reasonColorInput,
        iconKey: reasonIconInput,
        isDefault: false,
        kind: 'justified'
      };
      nextReasons = [...reasons, created];
      showToast('success', `Motivo "${name}" creado con ícono exclusivo.`);
    }

    setReasons(nextReasons);
    saveAttendanceReasons(nextReasons);
    resetReasonForm();
  };

  const handleEditReason = (reason: AttendanceReason) => {
    if (reason.isDefault) return;
    setEditingReasonId(reason.id);
    setReasonNameInput(reason.name);
    setReasonDescInput(reason.description);
    setReasonColorInput(reason.color);
    setReasonIconInput(reason.iconKey);
    setReasonFormError(null);
  };

  const handleDeleteReason = (reason: AttendanceReason) => {
    if (reason.isDefault) return;
    const nextReasons = reasons.filter(r => r.id !== reason.id);
    setReasons(nextReasons);
    saveAttendanceReasons(nextReasons);
    if (editingReasonId === reason.id) resetReasonForm();
    showToast('success', `Opción "${reason.name}" eliminada.`);
  };

  const reasonById = useMemo(
    () => new Map<string, AttendanceReason>(reasons.map(r => [r.id, r])),
    [reasons]
  );

  const reportTotals = useMemo(() => {
    const diasExcel = reportRows.reduce((s, r) => s + r.diasTrabajadosExcel, 0);
    const diasAsist = reportRows.reduce((s, r) => s + r.diasLaboralesAsistencia, 0);
    const repEf = reportRows.reduce((s, r) => s + r.repEfectivas, 0);
    const plan = reportRows.reduce((s, r) => s + r.totalPlan, 0);
    return {
      diasExcel,
      diasAsist,
      repEf,
      plan,
      diff: repEf - plan
    };
  }, [reportRows]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 sm:p-6 lg:p-8">
      <div className="max-w-[1600px] mx-auto space-y-5">

        {/* Top Module Header */}
        <header className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <button
              onClick={onBackToHub}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Portal</span>
            </button>
            <div>
              <div className="flex items-center gap-2 text-xs text-sky-400 font-mono uppercase tracking-wider">
                <span>Módulo 4</span>
                <span className="text-slate-600">/</span>
                <span>Control de Personal y Productividad</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-0.5 flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-400 shrink-0" />
                <span>OPERARIOS</span>
              </h1>
            </div>
          </div>

          {/* Right Controls: Month, Plan Selector, Preview & Export Word */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Month selector */}
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5">
              <CalendarDays className="w-4 h-4 text-sky-400 shrink-0" />
              <label htmlFor="operarios-month" className="text-[11px] font-semibold text-slate-400 uppercase whitespace-nowrap">
                Mes:
              </label>
              <input
                id="operarios-month"
                type="month"
                value={selectedMonth}
                max={pcCurrentMonthKey}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && val <= pcCurrentMonthKey) setSelectedMonth(val);
                }}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none font-mono tabular-nums cursor-pointer"
              />
            </div>

            {/* Plan General Dropdown (5..15 + Otros) */}
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5">
              <SlidersHorizontal className="w-4 h-4 text-emerald-400 shrink-0" />
              <label htmlFor="operarios-plan-select" className="text-[11px] font-semibold text-slate-400 uppercase whitespace-nowrap">
                Plan Diario:
              </label>
              <select
                id="operarios-plan-select"
                value={planConfig.mode === 'custom' ? 'custom' : String(planConfig.presetValue)}
                onChange={(e) => handlePlanDropdownChange(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-semibold text-white focus:outline-none focus:border-sky-500 font-mono tabular-nums cursor-pointer"
              >
                {Array.from({ length: 11 }, (_, i) => i + 5).map(val => (
                  <option key={val} value={String(val)}>
                    {val} rep/día
                  </option>
                ))}
                <option value="custom">Otros (manual)</option>
              </select>

              {planConfig.mode === 'custom' && (
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Valor manual del plan diario"
                  value={planConfig.customValue}
                  onChange={(e) => handleCustomPlanInput(e.target.value)}
                  className="w-16 bg-slate-900 border border-sky-500/60 rounded-lg px-2 py-1 text-xs font-bold text-sky-300 text-center font-mono tabular-nums focus:outline-none focus:border-sky-400"
                  placeholder="N°"
                />
              )}
            </div>

            {/* Preview Modal Trigger */}
            <button
              onClick={() => setIsPreviewOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-sky-400" />
              <span>Vista Previa Resumen</span>
            </button>

            {/* Export PDF Button */}
            <button
              onClick={handleExportPdf}
              className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Exportar a PDF (.pdf)</span>
            </button>
          </div>
        </header>

        {/* Feedback Toast Banner */}
        {feedbackMsg && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
              feedbackMsg.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedbackMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span>{feedbackMsg.text}</span>
            </div>
            <button onClick={() => setFeedbackMsg(null)} className="text-slate-400 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Improvement 5: IntReparadas Data-Source Status Bar + Total Plan Basis Toggle */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className={`w-4 h-4 shrink-0 ${hasUploadedExcelRows ? 'text-emerald-400' : 'text-amber-400'}`} />
              <span className="font-semibold text-slate-200">Fuente IntReparadas (Módulo 3):</span>
            </div>

            {hasUploadedExcelRows ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-300">
                {uploadMeta?.fileName && (
                  <span className="font-mono text-emerald-300 font-semibold">{uploadMeta.fileName}</span>
                )}
                <span className="text-slate-500">·</span>
                <span className="tabular-nums">
                  <strong className="text-white font-mono">{excelRowsInMonth}</strong> registro(s) en {formatMonthLabel(selectedMonth)}
                </span>
                <span className="text-slate-500">·</span>
                <span className="tabular-nums text-slate-400">
                  Total histórico cargado: <strong className="text-slate-200 font-mono">{excelSummary.rows.length}</strong>
                </span>
              </div>
            ) : (
              <span className="text-amber-300">
                No se detectó archivo Excel IntReparadas cargado en el 3er recuadro (3. Análisis de Reparadas). Súbalo allí o desde el inicio para cruzar Despachador, Fecha Cierre y Teléfono/Servicio.
              </span>
            )}

            {monthsAvailable.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400">Meses con datos:</span>
                {monthsAvailable
                  .filter(m => m <= pcCurrentMonthKey)
                  .slice(0, 6)
                  .map(m => (
                    <button
                      key={m}
                      onClick={() => setSelectedMonth(m)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                        m === selectedMonth
                          ? 'bg-sky-600 text-white font-bold'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Total Plan calculation basis toggle + conflict alert */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {totalConflictsCount > 0 && (
              <button
                onClick={() => setIsPreviewOpen(true)}
                className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/15 border border-amber-500/40 rounded-lg text-amber-300 text-[11px] font-semibold cursor-pointer hover:bg-amber-500/25"
                title="Ver conflictos detectados entre Asistencia e IntReparadas"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="tabular-nums">{totalConflictsCount} conflicto(s) Asistencia vs Excel</span>
              </button>
            )}

            <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl p-1 text-[11px]">
              <span className="px-2 text-slate-400 font-medium whitespace-nowrap">Base Total Plan:</span>
              <button
                onClick={() => updatePlan({ planBasis: 'attendance' })}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  planConfig.planBasis === 'attendance'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Días Trabajando
              </button>
              <button
                onClick={() => updatePlan({ planBasis: 'excel_days' })}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  planConfig.planBasis === 'excel_days'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Días Fecha Cierre
              </button>
            </div>
          </div>
        </div>

        {/* Sub-Tabs Navigation */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <button
            onClick={() => setActiveTab('asistencia')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'asistencia'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>Asistencia</span>
          </button>

          <button
            onClick={() => setActiveTab('configuracion')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'configuracion'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Configuración</span>
            <span className="text-[11px] font-mono tabular-nums opacity-80">({operarios.length})</span>
          </button>
        </div>

        {/* TAB 1: ASISTENCIA */}
        {activeTab === 'asistencia' && (
          <div className="space-y-4">
            {operarios.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-3">
                <Users className="w-10 h-10 text-slate-500 mx-auto" />
                <h2 className="text-base font-bold text-white">No hay operarios configurados todavía</h2>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Cree primero los operarios (Nombre y Código) y sus motivos de asistencia personalizados en la pestaña Configuración para habilitar el almanaque de asistencia.
                </p>
                <button
                  onClick={() => setActiveTab('configuracion')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                  <span>Ir a Configuración</span>
                </button>
              </div>
            ) : (
              <>
                {/* Batch action & Legend bar (Improvement 1) */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-semibold text-slate-300 whitespace-nowrap">
                      Acción rápida por día:
                    </span>
                    <select
                      value={batchDateStr}
                      onChange={(e) => setBatchDateStr(e.target.value)}
                      disabled={unlockedWorkDays.length === 0}
                      className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-white font-mono focus:outline-none focus:border-sky-500"
                    >
                      {unlockedWorkDays.length === 0 ? (
                        <option value="">Sin días laborales habilitados</option>
                      ) : (
                        unlockedWorkDays.map(d => (
                          <option key={d.dateStr} value={d.dateStr}>
                            {d.headerLabel} ({d.dateStr}){d.isToday ? ' — Hoy' : ''}
                          </option>
                        ))
                      )}
                    </select>

                    <button
                      onClick={() => handleMarkAllWorkingForDay(false)}
                      disabled={!batchDateStr}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Marcar todos Trabajando</span>
                    </button>

                    <button
                      onClick={() => handleMarkAllWorkingForDay(true)}
                      disabled={!batchDateStr}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      title="Solo llena las celdas que aún no tienen motivo asignado"
                    >
                      <span>Solo sin marcar</span>
                    </button>
                  </div>

                  {/* Miniature Icons Legend */}
                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    {reasons.map(r => {
                      const cMeta = getColorMeta(r.color);
                      return (
                        <div key={r.id} className="flex items-center gap-1.5 text-slate-300">
                          <span className={`inline-flex items-center justify-center w-5 h-5 rounded-md border ${cMeta.chipClass}`}>
                            <OperarioReasonIcon iconKey={r.iconKey} className="w-3 h-3" />
                          </span>
                          <span className="font-medium">{r.name}</span>
                        </div>
                      );
                    })}
                    <div className="flex items-center gap-1 text-slate-400">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Domingos / Días futuros bloqueados (Hoy: {pcTodayStr})</span>
                    </div>
                  </div>
                </div>

                {/* Almanac Matrix Table */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto max-h-[68vh]">
                    <table className="w-full border-collapse text-xs">
                      <thead className="sticky top-0 z-20 bg-slate-950 text-slate-300 border-b border-slate-800">
                        <tr>
                          <th className="sticky left-0 z-30 bg-slate-950 text-left px-4 py-3 border-r border-slate-800 min-w-[230px]">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                              Operario (Nombre + Código)
                            </div>
                            <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                              {formatMonthLabel(selectedMonth)} · Contadores Trab / Just / Aus
                            </div>
                          </th>
                          {calendarDays.map(day => (
                            <th
                              key={day.dateStr}
                              className={`px-2 py-2.5 text-center border-r border-slate-800/80 min-w-[116px] font-mono tabular-nums ${
                                day.isSunday
                                  ? 'bg-slate-900/90 text-slate-500'
                                  : day.isFuture
                                  ? 'bg-slate-950/70 text-slate-600'
                                  : day.isToday
                                  ? 'bg-sky-950/60 text-sky-300 border-b-2 border-b-sky-500'
                                  : 'text-slate-200'
                              }`}
                            >
                              <div className="flex items-center justify-center gap-1 font-bold text-[11px]">
                                <span>{day.headerLabel}</span>
                                {(day.isFuture || day.isSunday) && (
                                  <Lock className="w-3 h-3 opacity-60 shrink-0" />
                                )}
                              </div>
                              <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                                {day.isSunday ? 'No laboral' : day.isFuture ? 'Bloqueado' : day.isToday ? 'Hoy' : 'Laboral'}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {reportRows.map(row => {
                          const op = row.operario;
                          const opAttendance = attendanceStore[selectedMonth]?.[op.id] || {};
                          const opConflicts = conflictMapByOpDay.get(op.id);

                          return (
                            <tr key={op.id} className="hover:bg-slate-800/30 transition-colors">
                              {/* Sticky Operario Identity + Row Counters */}
                              <td className="sticky left-0 z-10 bg-slate-900 border-r border-slate-800 px-4 py-2.5">
                                <div className="font-bold text-white text-xs truncate max-w-[210px]" title={row.displayNameAndCode}>
                                  {op.name}
                                </div>
                                <div className="flex items-center justify-between gap-2 mt-1">
                                  <span className="font-mono text-[11px] text-sky-400 font-semibold">
                                    Cód: {op.code}
                                  </span>
                                  <div className="flex items-center gap-1.5 text-[10px] font-mono tabular-nums">
                                    <span className="text-emerald-400" title="Días Trabajando">T:{row.diasLaboralesAsistencia}</span>
                                    <span className="text-sky-400" title="Días Justificados">J:{row.totalDiasJustificados}</span>
                                    <span className="text-rose-400" title="Ausencias Injustificadas">A:{row.ausenciasInjustificadas}</span>
                                  </div>
                                </div>
                              </td>

                              {/* Day Cells */}
                              {calendarDays.map(day => {
                                if (day.isSunday) {
                                  return (
                                    <td
                                      key={day.dateStr}
                                      className="px-2 py-2 border-r border-slate-800/60 bg-slate-950/60 text-center text-[10px] text-slate-600 select-none"
                                      title="Domingo — Día no laboral"
                                    >
                                      Domingo
                                    </td>
                                  );
                                }

                                if (day.isFuture) {
                                  return (
                                    <td
                                      key={day.dateStr}
                                      className="px-2 py-2 border-r border-slate-800/60 bg-slate-950/40 text-center text-[10px] text-slate-600 select-none"
                                      title={`Día futuro bloqueado hasta ${day.dateStr}`}
                                    >
                                      <span className="inline-flex items-center gap-1 opacity-60">
                                        <Lock className="w-3 h-3" />
                                        <span>Bloq.</span>
                                      </span>
                                    </td>
                                  );
                                }

                                const currentReasonId = opAttendance[day.dateStr] || '';
                                const selectedReason = currentReasonId ? reasonById.get(currentReasonId) : undefined;
                                const colorMeta = selectedReason ? getColorMeta(selectedReason.color) : null;
                                const conflictCount = opConflicts?.get(day.dateStr) || 0;
                                const savedNote = currentReasonId === 'reason_other'
                                  ? (attendanceNotesStore[selectedMonth]?.[op.id]?.[day.dateStr] || '')
                                  : '';

                                return (
                                  <td
                                    key={day.dateStr}
                                    className={`px-1.5 py-1.5 border-r border-slate-800/60 align-middle ${
                                      conflictCount > 0 ? 'bg-amber-950/30' : ''
                                    }`}
                                  >
                                    <div className="flex items-center gap-1">
                                      {/* Miniature unique icon */}
                                      {selectedReason && colorMeta ? (
                                        <span
                                          className={`inline-flex items-center justify-center w-6 h-6 rounded-md border shrink-0 ${colorMeta.chipClass}`}
                                          title={
                                            savedNote
                                              ? `${selectedReason.name}: "${savedNote}"`
                                              : `${selectedReason.name}: ${selectedReason.description}`
                                          }
                                        >
                                          <OperarioReasonIcon iconKey={selectedReason.iconKey} className="w-3.5 h-3.5" />
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-md border border-slate-800 bg-slate-950 text-slate-600 shrink-0 text-[10px]">
                                          —
                                        </span>
                                      )}

                                      <select
                                        value={currentReasonId}
                                        aria-label={`${op.name} ${day.headerLabel}`}
                                        onChange={(e) => handleCellChange(op, day.dateStr, day.headerLabel, e.target.value)}
                                        title={savedNote ? `Motivo: ${savedNote}` : undefined}
                                        className="w-full min-w-[74px] bg-slate-950 border border-slate-700/80 hover:border-slate-600 rounded-md px-1.5 py-1 text-[11px] text-slate-100 focus:outline-none focus:border-sky-500 cursor-pointer"
                                      >
                                        <option value="">--</option>
                                        {reasons.map(r => (
                                          <option key={r.id} value={r.id}>
                                            {r.name}
                                          </option>
                                        ))}
                                      </select>

                                      {currentReasonId === 'reason_other' && (
                                        <button
                                          type="button"
                                          onClick={() => openOtherReasonPrompt(op, day.dateStr, day.headerLabel)}
                                          className="p-1 rounded-md bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 shrink-0 cursor-pointer"
                                          title={savedNote ? `Motivo: "${savedNote}" (clic para editar)` : 'Escribir motivo'}
                                        >
                                          <Edit2 className="w-3 h-3" />
                                        </button>
                                      )}

                                      {conflictCount > 0 && (
                                        <span
                                          title={`Conflicto: marcado "${selectedReason?.name}", pero IntReparadas muestra ${conflictCount} reparación(es) el ${day.dateStr}.`}
                                          className="text-amber-400 shrink-0"
                                        >
                                          <AlertTriangle className="w-3.5 h-3.5" />
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: CONFIGURACIÓN */}
        {activeTab === 'configuracion' && (
          <div className="space-y-4">
            {/* Configuration Sub-tabs */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setConfigSubTab('operarios_motivos')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  configSubTab === 'operarios_motivos'
                    ? 'bg-slate-800 border-sky-500/60 text-sky-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Operarios y Motivos</span>
              </button>

              <button
                onClick={() => setConfigSubTab('informe_pdf')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  configSubTab === 'informe_pdf'
                    ? 'bg-slate-800 border-sky-500/60 text-sky-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Informe PDF (Membrete y Secciones)</span>
              </button>
            </div>

            {configSubTab === 'operarios_motivos' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">

                {/* Panel A: Operarios Management (5 cols) */}
                <section className="xl:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-400" />
                  <span>Gestión de Operarios</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  El <strong>Código</strong> se cruza contra la columna <strong>Despachador</strong> del archivo Excel <em>IntReparadas</em> validando automáticamente los espacios en blanco.
                </p>
              </div>

              <form onSubmit={handleSaveOperario} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="text-xs font-bold text-slate-200">
                  {editingOpId ? 'Editar Operario' : 'Nuevo Operario'}
                </div>

                {opFormError && (
                  <div className="p-2.5 bg-rose-950/60 border border-rose-500/40 rounded-lg text-xs text-rose-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{opFormError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                      Nombre Completo
                    </label>
                    <input
                      type="text"
                      value={opNameInput}
                      onChange={(e) => setOpNameInput(e.target.value)}
                      placeholder="Ej. Carlos Pérez"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                      Código (Despachador)
                    </label>
                    <input
                      type="text"
                      value={opCodeInput}
                      onChange={(e) => setOpCodeInput(e.target.value)}
                      placeholder="Ej. OP-104"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  {editingOpId && (
                    <button
                      type="button"
                      onClick={resetOpForm}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{editingOpId ? 'Actualizar Operario' : 'Agregar Operario'}</span>
                  </button>
                </div>
              </form>

              {/* Operarios Table */}
              <div className="border border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                    <tr>
                      <th className="px-3.5 py-2.5">Nombre</th>
                      <th className="px-3.5 py-2.5">Código</th>
                      <th className="px-3.5 py-2.5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {operarios.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-6 text-center text-slate-500">
                          Aún no hay operarios registrados.
                        </td>
                      </tr>
                    ) : (
                      operarios.map(op => (
                        <tr key={op.id} className="hover:bg-slate-800/40">
                          <td className="px-3.5 py-2.5 font-semibold text-white">{op.name}</td>
                          <td className="px-3.5 py-2.5 font-mono text-sky-400 font-semibold">{op.code}</td>
                          <td className="px-3.5 py-2.5 text-right space-x-1">
                            <button
                              onClick={() => handleEditOperario(op)}
                              className="p-1.5 text-slate-400 hover:text-sky-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                              title="Editar operario"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteOperario(op)}
                              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                              title="Eliminar operario"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Panel B: Attendance Reasons & Unique Icon Assignment (7 cols) */}
            <section className="xl:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <CalendarOff className="w-4 h-4 text-amber-400" />
                  <span>Opciones de Lista Desplegable y Íconos Exclusivos</span>
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Las opciones personalizadas se contabilizan como <strong>días justificados</strong> en el resumen de Word. Cada ícono solo puede usarse una vez.
                </p>
              </div>

              {/* Create/Edit Custom Reason Form */}
              <form onSubmit={handleSaveReason} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">
                    {editingReasonId ? 'Editar Motivo Justificado' : 'Crear Nueva Opción Justificada'}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    Íconos disponibles: {availableIconsCount}/{ICON_CATALOG.length}
                  </span>
                </div>

                {reasonFormError && (
                  <div className="p-2.5 bg-rose-950/60 border border-rose-500/40 rounded-lg text-xs text-rose-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{reasonFormError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                      Nombre en Lista
                    </label>
                    <input
                      type="text"
                      value={reasonNameInput}
                      onChange={(e) => setReasonNameInput(e.target.value)}
                      placeholder="Ej. Enfermo"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                      Descripción
                    </label>
                    <input
                      type="text"
                      value={reasonDescInput}
                      onChange={(e) => setReasonDescInput(e.target.value)}
                      placeholder="Ej. Certificado médico / reposo autorizado"
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                {/* Color Selection */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-slate-400 uppercase">
                    Color del Ícono en Miniatura
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {REASON_COLORS.map(c => (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => setReasonColorInput(c.id)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                          reasonColorInput === c.id
                            ? `${c.chipClass} ring-1 ring-white/40`
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Unique Icon Picker Grid */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-slate-400 uppercase">
                    Seleccionar Ícono Único (los ocupados aparecen bloqueados)
                  </label>
                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                    {ICON_CATALOG.map(ic => {
                      const usedBy = usedIconsMap.get(ic.key);
                      const isSelected = reasonIconInput === ic.key;
                      const isLocked = !!usedBy;

                      return (
                        <button
                          type="button"
                          key={ic.key}
                          disabled={isLocked}
                          onClick={() => setReasonIconInput(ic.key)}
                          title={isLocked ? `En uso por "${usedBy.name}" (no reutilizable)` : ic.label}
                          className={`relative flex flex-col items-center justify-center gap-1 p-2 rounded-xl border text-[10px] transition-colors ${
                            isLocked
                              ? 'bg-slate-900/40 border-slate-800/60 text-slate-600 cursor-not-allowed opacity-50'
                              : isSelected
                              ? 'bg-sky-600/25 border-sky-400 text-white font-bold cursor-pointer'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600 cursor-pointer'
                          }`}
                        >
                          <OperarioReasonIcon iconKey={ic.key} className="w-4 h-4" />
                          <span className="truncate max-w-full">{ic.label}</span>
                          {isLocked && (
                            <Lock className="w-2.5 h-2.5 absolute top-1 right-1 text-slate-500" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  {editingReasonId && (
                    <button
                      type="button"
                      onClick={resetReasonForm}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={availableIconsCount === 0 && !editingReasonId}
                    className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{editingReasonId ? 'Guardar Cambios' : 'Crear Opción'}</span>
                  </button>
                </div>
              </form>

              {/* Configured Reasons List */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Opciones Activas en Lista Desplegable ({reasons.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {reasons.map(r => {
                    const cMeta = getColorMeta(r.color);
                    return (
                      <div
                        key={r.id}
                        className="flex items-start justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl p-3"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border shrink-0 ${cMeta.chipClass}`}>
                            <OperarioReasonIcon iconKey={r.iconKey} className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-white truncate">{r.name}</span>
                              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                {r.isDefault ? 'Por defecto' : 'Justificado'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{r.description}</p>
                          </div>
                        </div>

                        {!r.isDefault && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => handleEditReason(r)}
                              className="p-1.5 text-slate-400 hover:text-sky-400 hover:bg-slate-800 rounded-lg cursor-pointer"
                              title="Editar opción"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteReason(r)}
                              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg cursor-pointer"
                              title="Eliminar opción"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
            )}

            {/* SUB-TAB 2: INFORME PDF (MEMBRETE Y VISIBILIDAD DE TABLAS/COMENTARIOS) */}
            {configSubTab === 'informe_pdf' && (() => {
              const pdfSec = {
                ...DEFAULT_OPERARIOS_PDF_SECTIONS,
                ...(wordSettings.pdfSections || {})
              };
              const pdfSectionItems: {
                id: string;
                title: string;
                desc: string;
                tableKey: keyof OperariosPdfSectionsConfig;
                commentKey: keyof OperariosPdfSectionsConfig | null;
              }[] = [
                {
                  id: 'kpi',
                  title: 'Resumen Ejecutivo e Indicadores Globales',
                  desc: 'Tarjetas KPI del período y síntesis gerencial debajo.',
                  tableKey: 'showKpiSummary',
                  commentKey: 'showKpiComments'
                },
                {
                  id: 'prod',
                  title: 'Cuadro de Productividad y Cumplimiento por Operario',
                  desc: 'Tabla Nombre + Código, Días Trabajado, Rep. Efectivas, Total Plan y Diferencia.',
                  tableKey: 'showProductivityTable',
                  commentKey: 'showProductivityComments'
                },
                {
                  id: 'att',
                  title: 'Resumen de Días Justificados y Ausencias Injustificadas',
                  desc: 'Desglose por operario de motivos justificados y ausencias injustificadas.',
                  tableKey: 'showAttendanceTable',
                  commentKey: 'showAttendanceComments'
                },
                {
                  id: 'aud',
                  title: 'Auditoría de Consistencia (Asistencia vs. IntReparadas)',
                  desc: 'Verificación de conflictos entre asistencia registrada y cierres en Excel.',
                  tableKey: 'showAuditSection',
                  commentKey: 'showAuditComments'
                },
                {
                  id: 'concl',
                  title: 'Conclusiones Operativas del Período',
                  desc: 'Puntos clave de productividad, disciplina y observaciones de coordinación.',
                  tableKey: 'showConclusionsSection',
                  commentKey: null
                },
                {
                  id: 'cg',
                  title: 'Reparaciones por Central Telefónica (Central × Grupo)',
                  desc: 'Tabla cruzada de Central Telefónica contra Grupo con Total General de Teléfonos/Servicios.',
                  tableKey: 'showCentralGrupoTable',
                  commentKey: 'showCentralGrupoComments'
                },
                {
                  id: 'da',
                  title: 'Reparaciones por Demora en Días y Afectaciones',
                  desc: 'Tabla por Central Telefónica con 1 día (<2), 3 días (<4), +3 días (>3) y Afectaciones del Módulo 2.',
                  tableKey: 'showDemoraAfectacionesTable',
                  commentKey: 'showDemoraAfectacionesComments'
                }
              ];

              return (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                  {/* Left: Editable Header & Left Column Metadata */}
                  <section className="xl:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-base font-bold text-white flex items-center gap-2">
                          <FileText className="w-4 h-4 text-sky-400" />
                          <span>Encabezado y Datos del Membrete PDF</span>
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                          Edite el encabezado principal y los tres textos de la columna izquierda del informe PDF.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setWordSettings(DEFAULT_OPERARIOS_WORD_SETTINGS);
                          saveOperariosWordSettings(DEFAULT_OPERARIOS_WORD_SETTINGS);
                          showToast('success', 'Configuración del informe PDF restaurada a valores predeterminados.');
                        }}
                        className="text-[11px] text-slate-400 hover:text-white underline whitespace-nowrap cursor-pointer"
                      >
                        Restaurar
                      </button>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                          Encabezado Superior (Centro / Departamento)
                        </label>
                        <input
                          type="text"
                          value={wordSettings.companyOrDept}
                          onChange={(e) => updateWordSettings({ companyOrDept: e.target.value })}
                          placeholder="Centro de Telecomunicaciones CTA SE"
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                          Título Principal del Informe
                        </label>
                        <input
                          type="text"
                          value={wordSettings.reportTitle}
                          onChange={(e) => updateWordSettings({ reportTitle: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>

                      <div className="pt-2 border-t border-slate-800 space-y-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                          Columna Izquierda del Cuadro de Datos
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                            1. Dirigido a
                          </label>
                          <input
                            type="text"
                            value={wordSettings.recipient}
                            onChange={(e) => updateWordSettings({ recipient: e.target.value })}
                            className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-sky-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                            2. Elaborado por
                          </label>
                          <input
                            type="text"
                            value={wordSettings.preparedBy}
                            onChange={(e) => updateWordSettings({ preparedBy: e.target.value })}
                            className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-sky-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                            3. Fuente Excel (opcional — vacío usa archivo subido)
                          </label>
                          <input
                            type="text"
                            value={wordSettings.excelSourceOverride}
                            onChange={(e) => updateWordSettings({ excelSourceOverride: e.target.value })}
                            placeholder={uploadMeta?.fileName ? `Automático: ${uploadMeta.fileName} (${excelRowsInMonth} reg.)` : 'Automático: IntReparadas (Módulo 3)'}
                            className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-sky-500"
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-800">
                        <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                          Observaciones de Coordinación (opcional)
                        </label>
                        <textarea
                          rows={3}
                          value={wordSettings.observations}
                          onChange={(e) => updateWordSettings({ observations: e.target.value })}
                          placeholder="Notas adicionales para la sección de Conclusiones..."
                          className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                    </div>
                  </section>

                  {/* Right: Enable/Disable Tables and Comments */}
                  <section className="xl:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-bold text-white flex items-center gap-2">
                          <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
                          <span>Tablas y Comentarios Visibles en el PDF</span>
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                          Active o desactive las tablas del informe PDF y sus notas explicativas. <strong>Para mostrar comentarios es obligatorio tener habilitada la tabla correspondiente.</strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updatePdfSections({ ...DEFAULT_OPERARIOS_PDF_SECTIONS })}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-[11px] font-semibold cursor-pointer"
                        >
                          Activar Todo
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updatePdfSections({
                              showKpiSummary: true,
                              showKpiComments: false,
                              showProductivityTable: true,
                              showProductivityComments: false,
                              showAttendanceTable: true,
                              showAttendanceComments: false,
                              showAuditSection: true,
                              showAuditComments: false,
                              showConclusionsSection: true,
                              showCentralGrupoTable: true,
                              showCentralGrupoComments: false,
                              showDemoraAfectacionesTable: true,
                              showDemoraAfectacionesComments: false
                            })
                          }
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-[11px] font-semibold cursor-pointer"
                        >
                          Solo Tablas (Sin Comentarios)
                        </button>
                      </div>
                    </div>

                    <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden bg-slate-950">
                      {pdfSectionItems.map((item, idx) => {
                        const tableEnabled = pdfSec[item.tableKey];
                        const commentEnabled = item.commentKey ? pdfSec[item.commentKey] : false;

                        return (
                          <div
                            key={item.id}
                            className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                              tableEnabled ? 'bg-slate-950' : 'bg-slate-950/50 opacity-75'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white flex items-center gap-2">
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-slate-800 text-sky-400 font-mono text-[11px] shrink-0">
                                  {idx + 1}
                                </span>
                                <span>{item.title}</span>
                              </div>
                              <p className="text-[11px] text-slate-400 mt-0.5 pl-7">{item.desc}</p>
                            </div>

                            <div className="flex items-center gap-3 shrink-0 pl-7 sm:pl-0">
                              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 text-[11px] font-semibold text-slate-200 cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={tableEnabled}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    const patch: Partial<OperariosPdfSectionsConfig> = {
                                      [item.tableKey]: checked
                                    };
                                    if (!checked && item.commentKey) {
                                      patch[item.commentKey] = false;
                                    }
                                    updatePdfSections(patch);
                                  }}
                                  className="w-3.5 h-3.5 accent-sky-500 rounded cursor-pointer"
                                />
                                <span>Mostrar Tabla</span>
                              </label>

                              {item.commentKey ? (
                                <label
                                  title={!tableEnabled ? 'Obligatorio habilitar primero la tabla correspondiente' : 'Mostrar nota/comentario debajo de la tabla'}
                                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[11px] font-semibold select-none ${
                                    !tableEnabled
                                      ? 'border-slate-800/60 bg-slate-900/40 text-slate-500 cursor-not-allowed'
                                      : 'border-slate-800 bg-slate-900 text-slate-200 cursor-pointer'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    disabled={!tableEnabled}
                                    checked={tableEnabled && commentEnabled}
                                    onChange={(e) => {
                                      if (!tableEnabled || !item.commentKey) return;
                                      updatePdfSections({ [item.commentKey]: e.target.checked });
                                    }}
                                    className="w-3.5 h-3.5 accent-emerald-500 rounded cursor-pointer disabled:cursor-not-allowed"
                                  />
                                  <span>Comentarios</span>
                                  {!tableEnabled && <Lock className="w-3 h-3 text-slate-500" />}
                                </label>
                              ) : (
                                <span className="text-[10px] text-slate-500 italic px-2">Bloque de texto</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              );
            })()}
          </div>
        )}

        {/* Word Summary Preview Modal (Improvement 2 - Corporate Executive Layout) */}
        {isPreviewOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl">
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <FileText className="w-5 h-5 text-sky-400" />
                    <span>Vista Previa del Informe Ejecutivo — {formatMonthLabel(selectedMonth)}</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                    Plan diario: {dailyPlan} · Base: {planConfig.planBasis === 'attendance' ? 'Asistencia (Trabajando)' : 'Fecha Cierre (Excel)'} · Reg. IntReparadas: {excelRowsInMonth}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setShowWordConfig(prev => !prev)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      showWordConfig
                        ? 'bg-sky-600/20 border-sky-500/50 text-sky-300'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    }`}
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Personalizar Membrete</span>
                  </button>
                  <button
                    onClick={handleExportPdf}
                    className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Descargar PDF (.pdf)</span>
                  </button>
                  <button
                    onClick={() => setIsPreviewOpen(false)}
                    className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-5">
                {/* Optional Corporate Letterhead Customizer */}
                {showWordConfig && (
                  <div className="bg-slate-950 border border-sky-500/30 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-sky-300 uppercase tracking-wider">
                        Datos del Membrete PDF (también editables en Configuración → Informe PDF)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setWordSettings(DEFAULT_OPERARIOS_WORD_SETTINGS);
                          saveOperariosWordSettings(DEFAULT_OPERARIOS_WORD_SETTINGS);
                        }}
                        className="text-[11px] text-slate-400 hover:text-white underline cursor-pointer"
                      >
                        Restaurar predeterminados
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Encabezado Superior (Centro / Área)</label>
                        <input
                          type="text"
                          value={wordSettings.companyOrDept}
                          onChange={(e) => updateWordSettings({ companyOrDept: e.target.value })}
                          className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Título del Informe</label>
                        <input
                          type="text"
                          value={wordSettings.reportTitle}
                          onChange={(e) => updateWordSettings({ reportTitle: e.target.value })}
                          className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Dirigido a</label>
                        <input
                          type="text"
                          value={wordSettings.recipient}
                          onChange={(e) => updateWordSettings({ recipient: e.target.value })}
                          className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Elaborado por</label>
                        <input
                          type="text"
                          value={wordSettings.preparedBy}
                          onChange={(e) => updateWordSettings({ preparedBy: e.target.value })}
                          className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Fuente Excel (opcional)</label>
                        <input
                          type="text"
                          value={wordSettings.excelSourceOverride}
                          onChange={(e) => updateWordSettings({ excelSourceOverride: e.target.value })}
                          placeholder="Vacío = automático del archivo cargado"
                          className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Observaciones adicionales (opcional)</label>
                        <input
                          type="text"
                          value={wordSettings.observations}
                          onChange={(e) => updateWordSettings({ observations: e.target.value })}
                          placeholder="Comentarios para la sección de Conclusiones..."
                          className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-sky-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {operarios.length === 0 && !hasUploadedExcelRows ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    No hay operarios configurados ni archivo IntReparadas cargado para mostrar en el informe.
                  </p>
                ) : (() => {
                  const pSec = {
                    ...DEFAULT_OPERARIOS_PDF_SECTIONS,
                    ...(wordSettings.pdfSections || {})
                  };
                  const showKpi = pSec.showKpiSummary;
                  const showKpiNotes = pSec.showKpiSummary && pSec.showKpiComments;
                  const showProd = pSec.showProductivityTable;
                  const showProdNotes = pSec.showProductivityTable && pSec.showProductivityComments;
                  const showAtt = pSec.showAttendanceTable;
                  const showAttNotes = pSec.showAttendanceTable && pSec.showAttendanceComments;
                  const showAud = pSec.showAuditSection;
                  const showAudNotes = pSec.showAuditSection && pSec.showAuditComments;
                  const showConcl = pSec.showConclusionsSection;
                  const showCg = pSec.showCentralGrupoTable;
                  const showCgNotes = pSec.showCentralGrupoTable && pSec.showCentralGrupoComments;
                  const showDa = pSec.showDemoraAfectacionesTable;
                  const showDaNotes = pSec.showDemoraAfectacionesTable && pSec.showDemoraAfectacionesComments;

                  let secCounter = 1;
                  const nextLabel = (t: string) => `${secCounter++}. ${t}`;
                  const excelSourceLabel = wordSettings.excelSourceOverride.trim()
                    ? wordSettings.excelSourceOverride.trim()
                    : `${uploadMeta?.fileName || 'IntReparadas (Módulo 3)'} (${excelRowsInMonth} reg.)`;

                  return (
                  <div className="bg-white text-slate-800 rounded-xl p-6 sm:p-8 shadow-inner space-y-6">
                    {/* Corporate Letterhead Preview */}
                    <div className="border border-slate-900 overflow-hidden">
                      <div className="grid grid-cols-1 sm:grid-cols-12">
                        <div className="sm:col-span-8 bg-slate-900 text-white p-4 border-b-4 border-sky-600">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                            {wordSettings.companyOrDept}
                          </div>
                          <div className="text-base sm:text-lg font-bold leading-snug mt-1">
                            {wordSettings.reportTitle}
                          </div>
                        </div>
                        <div className="sm:col-span-4 bg-slate-800 text-slate-200 p-3.5 border-b-4 border-sky-600 text-[11px] space-y-1">
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-bold">CÓDIGO:</span>
                            <span className="font-mono font-bold text-white">INF-OP-{selectedMonth.replace('-', '')}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-bold">PERÍODO:</span>
                            <span className="font-bold text-sky-300">{formatMonthLabel(selectedMonth)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400 font-bold">ESTADO:</span>
                            <span className="font-bold text-emerald-300">INFORME OFICIAL</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Memo Metadata Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 border border-slate-300 bg-slate-50 text-xs">
                      <div className="p-2.5 border-b sm:border-r border-slate-200">
                        <span className="font-bold text-slate-600">DIRIGIDO A: </span>
                        <span className="text-slate-900">{wordSettings.recipient}</span>
                      </div>
                      <div className="p-2.5 border-b border-slate-200">
                        <span className="font-bold text-slate-600">PLAN DIARIO: </span>
                        <span className="font-bold text-slate-900">{dailyPlan} rep./día</span>
                      </div>
                      <div className="p-2.5 border-b sm:border-b-0 sm:border-r border-slate-200">
                        <span className="font-bold text-slate-600">ELABORADO POR: </span>
                        <span className="text-slate-900">{wordSettings.preparedBy}</span>
                      </div>
                      <div className="p-2.5">
                        <span className="font-bold text-slate-600">FUENTE EXCEL: </span>
                        <span className="text-slate-900">{excelSourceLabel}</span>
                      </div>
                    </div>

                    {/* KPI Cards */}
                    {showKpi && (
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b-2 border-sky-600 pb-1">
                        {nextLabel('Resumen Ejecutivo e Indicadores Globales')}
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="border border-slate-300 border-t-4 border-t-slate-900 bg-slate-50 p-3">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Personal Evaluado</div>
                          <div className="text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">{reportRows.length}</div>
                          <div className="text-[10px] text-slate-500">{reportTotals.diasExcel} días cierre · {reportTotals.diasAsist} asist.</div>
                        </div>
                        <div className="border border-slate-300 border-t-4 border-t-sky-600 bg-slate-50 p-3">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Rep. Efectivas</div>
                          <div className="text-xl font-bold text-sky-700 font-mono tabular-nums mt-0.5">{reportTotals.repEf}</div>
                          <div className="text-[10px] text-slate-500">Meta Total Plan: {reportTotals.plan}</div>
                        </div>
                        <div className={`border border-slate-300 border-t-4 p-3 ${reportTotals.diff >= 0 ? 'border-t-emerald-600 bg-emerald-50/70' : 'border-t-rose-600 bg-rose-50/70'}`}>
                          <div className="text-[10px] font-bold uppercase text-slate-500">Balance vs. Plan</div>
                          <div className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${reportTotals.diff > 0 ? 'text-emerald-700' : reportTotals.diff < 0 ? 'text-rose-700' : 'text-slate-900'}`}>
                            {reportTotals.diff > 0 ? `+${reportTotals.diff}` : reportTotals.diff}
                          </div>
                          <div className="text-[10px] text-slate-600">
                            Cumplimiento: {reportTotals.plan > 0 ? Math.round((reportTotals.repEf / reportTotals.plan) * 1000) / 10 : 0}%
                          </div>
                        </div>
                        <div className="border border-slate-300 border-t-4 border-t-amber-600 bg-slate-50 p-3">
                          <div className="text-[10px] font-bold uppercase text-slate-500">Incidencias Asist.</div>
                          <div className="text-xl font-bold text-amber-700 font-mono tabular-nums mt-0.5">
                            {reportRows.reduce((s, r) => s + r.totalDiasJustificados + r.ausenciasInjustificadas, 0)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {reportRows.reduce((s, r) => s + r.totalDiasJustificados, 0)} justif. · {reportRows.reduce((s, r) => s + r.ausenciasInjustificadas, 0)} injustif.
                          </div>
                        </div>
                      </div>
                      {showKpiNotes && (
                        <div className="border border-slate-300 border-l-4 border-l-sky-600 bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed">
                          <strong>Síntesis Gerencial:</strong> Durante el período de <strong>{formatMonthLabel(selectedMonth)}</strong> se evaluó a <strong>{reportRows.length} operario(s)</strong> frente a un plan diario de <strong>{dailyPlan} rep./día</strong>, logrando <strong>{reportTotals.repEf}</strong> reparaciones efectivas contra una meta de <strong>{reportTotals.plan}</strong> (cumplimiento global del <strong>{reportTotals.plan > 0 ? Math.round((reportTotals.repEf / reportTotals.plan) * 1000) / 10 : 0}%</strong>).
                        </div>
                      )}
                    </div>
                    )}

                    {/* Productivity Comparison Table */}
                    {showProd && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b-2 border-sky-600 pb-1">
                        {nextLabel('Cuadro Oficial de Productividad y Cumplimiento por Operario')}
                      </h3>
                      <div className="border border-slate-300 overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead className="bg-slate-900 text-white">
                            <tr>
                              <th className="px-3 py-2.5 text-center font-bold border border-slate-700">N°</th>
                              <th className="px-3 py-2.5 text-left font-bold border border-slate-700">Nombre + Código</th>
                              <th className="px-3 py-2.5 text-center font-bold border border-slate-700">Días Trabajado</th>
                              <th className="px-3 py-2.5 text-center font-bold border border-slate-700">Rep. Efectivas</th>
                              <th className="px-3 py-2.5 text-center font-bold border border-slate-700">Total Plan</th>
                              <th className="px-3 py-2.5 text-center font-bold border border-slate-700">Diferencia</th>
                              <th className="px-3 py-2.5 text-center font-bold border border-slate-700">% Cumpl. / Prom.</th>
                            </tr>
                          </thead>
                          <tbody>
                            {reportRows.map((row, idx) => {
                              const pct = row.totalPlan > 0 ? Math.round((row.repEfectivas / row.totalPlan) * 100) : (row.repEfectivas > 0 ? 100 : 0);
                              const avgDay = row.diasTrabajadosExcel > 0 ? (row.repEfectivas / row.diasTrabajadosExcel).toFixed(1) : '0.0';
                              return (
                                <tr key={row.operario.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                  <td className="px-3 py-2 text-center border border-slate-300 text-slate-500 font-mono">{idx + 1}</td>
                                  <td className="px-3 py-2 font-bold border border-slate-300 text-slate-900">{row.displayNameAndCode}</td>
                                  <td className="px-3 py-2 text-center border border-slate-300 font-mono tabular-nums">{row.diasTrabajadosExcel}</td>
                                  <td className="px-3 py-2 text-center border border-slate-300 font-mono tabular-nums font-bold">{row.repEfectivas}</td>
                                  <td className="px-3 py-2 text-center border border-slate-300 font-mono tabular-nums">{row.totalPlan}</td>
                                  <td
                                    className={`px-3 py-2 text-center border border-slate-300 font-mono tabular-nums font-bold ${
                                      row.diferencia > 0
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : row.diferencia < 0
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-slate-100 text-slate-700'
                                    }`}
                                  >
                                    {row.diferencia > 0 ? `+${row.diferencia}` : row.diferencia}
                                  </td>
                                  <td className="px-3 py-2 text-center border border-slate-300 font-mono tabular-nums text-[11px]">
                                    <strong>{pct}%</strong> <span className="text-slate-500">({avgDay}/d)</span>
                                  </td>
                                </tr>
                              );
                            })}
                            <tr className="bg-slate-800 text-white font-bold">
                              <td colSpan={2} className="px-3 py-2.5 border border-slate-700">TOTAL GENERAL ({reportRows.length} operarios)</td>
                              <td className="px-3 py-2.5 text-center border border-slate-700 font-mono tabular-nums">{reportTotals.diasExcel}</td>
                              <td className="px-3 py-2.5 text-center border border-slate-700 font-mono tabular-nums">{reportTotals.repEf}</td>
                              <td className="px-3 py-2.5 text-center border border-slate-700 font-mono tabular-nums">{reportTotals.plan}</td>
                              <td
                                className={`px-3 py-2.5 text-center border border-slate-700 font-mono tabular-nums ${
                                  reportTotals.diff > 0
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : reportTotals.diff < 0
                                    ? 'bg-rose-100 text-rose-900'
                                    : 'bg-slate-100 text-slate-800'
                                }`}
                              >
                                {reportTotals.diff > 0 ? `+${reportTotals.diff}` : reportTotals.diff}
                              </td>
                              <td className="px-3 py-2.5 text-center border border-slate-700 font-mono tabular-nums">
                                {reportTotals.plan > 0 ? Math.round((reportTotals.repEf / reportTotals.plan) * 1000) / 10 : 0}%
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      {showProdNotes && (
                        <p className="text-[11px] italic text-slate-500">
                          Nota Metodológica: "Días Trabajado" cuenta fechas únicas en Fecha Cierre (cruce exacto Código = Despachador). "Rep. Efectivas" suma los trabajos en Teléfono/Servicio. "Diferencia" se destaca en verde (&gt; 0) y rojo suave (&lt; 0).
                        </p>
                      )}
                    </div>
                    )}

                    {/* Consolidated Attendance Table */}
                    {showAtt && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b-2 border-sky-600 pb-1">
                        {nextLabel('Resumen de Días Justificados y Ausencias Injustificadas por Operario')}
                      </h3>
                      <div className="border border-slate-300 overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead className="bg-slate-800 text-white">
                            <tr>
                              <th className="px-3 py-2 text-left font-bold border border-slate-700">Nombre + Código</th>
                              <th className="px-3 py-2 text-center font-bold border border-slate-700">Trabajando</th>
                              <th className="px-3 py-2 text-center font-bold border border-slate-700">Justif.</th>
                              <th className="px-3 py-2 text-center font-bold border border-slate-700">Aus. Injustif.</th>
                              <th className="px-3 py-2 text-left font-bold border border-slate-700">Detalle de Motivos y Fechas</th>
                            </tr>
                          </thead>
                          <tbody>
                            {reportRows.map((row, idx) => {
                              const hasJust = row.justificaciones.length > 0;
                              const hasUnjust = row.ausenciasInjustificadas > 0;
                              return (
                                <tr key={row.operario.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                  <td className="px-3 py-2 border border-slate-300 font-bold text-slate-900 align-top">
                                    {row.displayNameAndCode}
                                  </td>
                                  <td className="px-3 py-2 border border-slate-300 text-center font-mono tabular-nums font-bold text-emerald-700 align-top">
                                    {row.diasLaboralesAsistencia}
                                  </td>
                                  <td className="px-3 py-2 border border-slate-300 text-center font-mono tabular-nums font-bold text-sky-700 align-top">
                                    {row.totalDiasJustificados}
                                  </td>
                                  <td className={`px-3 py-2 border border-slate-300 text-center font-mono tabular-nums font-bold align-top ${hasUnjust ? 'bg-rose-100 text-rose-800' : 'text-slate-500'}`}>
                                    {row.ausenciasInjustificadas}
                                  </td>
                                  <td className="px-3 py-2 border border-slate-300 text-[11px] align-top">
                                    {!hasJust && !hasUnjust ? (
                                      <span className="text-emerald-700">Asistencia regular sin novedades.</span>
                                    ) : (
                                      <div className="space-y-1">
                                        {row.justificaciones.map(j => {
                                          const notesMap = j.customNotesByDate || {};
                                          const hasNotes = Object.keys(notesMap).length > 0;
                                          return (
                                            <div key={j.reasonId}>
                                              <strong>• {j.reasonName}</strong> ({j.count}d):{' '}
                                              <span className="text-sky-700 font-mono">
                                                {j.dates.map(d => {
                                                  const shortD = d.slice(8) + '/' + d.slice(5, 7);
                                                  return notesMap[d] ? `${shortD} ("${notesMap[d]}")` : shortD;
                                                }).join(', ')}
                                              </span>
                                              {!hasNotes && j.description && <span className="text-slate-500"> — {j.description}</span>}
                                            </div>
                                          );
                                        })}
                                        {hasUnjust && (
                                          <div className="text-rose-700 font-semibold">
                                            • Ausencia Injustificada ({row.ausenciasInjustificadas}d):{' '}
                                            <span className="font-mono">
                                              {row.ausenciaInjustificadaDates.map(d => d.slice(8) + '/' + d.slice(5, 7)).join(', ')}
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                            <tr className="bg-slate-200 font-bold text-slate-900">
                              <td className="px-3 py-2 border border-slate-300">TOTALES DE ASISTENCIA</td>
                              <td className="px-3 py-2 text-center border border-slate-300 font-mono tabular-nums text-emerald-800">{reportTotals.diasAsist}</td>
                              <td className="px-3 py-2 text-center border border-slate-300 font-mono tabular-nums text-sky-800">{reportRows.reduce((s, r) => s + r.totalDiasJustificados, 0)}</td>
                              <td className="px-3 py-2 text-center border border-slate-300 font-mono tabular-nums text-rose-800">{reportRows.reduce((s, r) => s + r.ausenciasInjustificadas, 0)}</td>
                              <td className="px-3 py-2 border border-slate-300 text-[11px] text-slate-700">Consolidado mensual de jornadas registradas</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      {showAttNotes && (
                        <p className="text-[11px] italic text-slate-500">
                          Resumen de Asistencia: Se registraron {reportTotals.diasAsist} jornadas trabajadas, {reportRows.reduce((s, r) => s + r.totalDiasJustificados, 0)} día(s) justificado(s) y {reportRows.reduce((s, r) => s + r.ausenciasInjustificadas, 0)} ausencia(s) injustificada(s).
                        </p>
                      )}
                    </div>
                    )}

                    {/* Consistency Audit */}
                    {showAud && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b-2 border-sky-600 pb-1">
                        {nextLabel('Auditoría de Consistencia (Asistencia vs. IntReparadas)')}
                      </h3>
                      {totalConflictsCount === 0 ? (
                        <div className="border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800">
                          <strong>Verificación Conforme:</strong> Sin discrepancias entre asistencia y cierres registrados en Excel.
                        </div>
                      ) : (
                        <div className="border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                          <div className="font-bold">Conflictos detectados ({totalConflictsCount}):</div>
                          <ul className="list-disc pl-5 space-y-0.5">
                            {reportRows.flatMap(r =>
                              r.conflicts.map(c => (
                                <li key={`${r.operario.id}_${c.dateStr}`}>
                                  <strong>{r.displayNameAndCode}</strong> — {c.dateStr}: marcado como <em>"{c.reasonName}"</em> con <strong>{c.excelRepairsCount}</strong> cierre(s) en Excel.
                                </li>
                              ))
                            )}
                          </ul>
                        </div>
                      )}
                      {showAudNotes && (
                        <p className="text-[11px] italic text-slate-500">
                          Nota de Auditoría: Contraste automático entre códigos Despachador en IntReparadas y ausencias o justificaciones registradas en Asistencia.
                        </p>
                      )}
                    </div>
                    )}

                    {/* Conclusions (NO bottom signature block) */}
                    {showConcl && (
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b-2 border-sky-600 pb-1">
                        {nextLabel('Conclusiones Operativas del Período')}
                      </h3>
                      <div className="border border-slate-300 bg-slate-50 p-3.5 text-xs text-slate-700 space-y-1.5">
                        <div className="font-bold text-slate-900">Puntos Clave para Seguimiento de Jefatura:</div>
                        <ul className="list-disc pl-5 space-y-1">
                          <li>
                            <strong>Balance de Cumplimiento:</strong> {reportRows.filter(r => r.diferencia > 0).length} operario(s) superaron la meta asignada y {reportRows.filter(r => r.diferencia < 0).length} presentaron saldo negativo respecto al plan de {dailyPlan} rep./día.
                          </li>
                          <li>
                            <strong>Disciplina y Asistencia:</strong> {reportRows.filter(r => r.ausenciasInjustificadas > 0).length === 0 ? 'No se reportaron ausencias injustificadas en el período.' : `${reportRows.filter(r => r.ausenciasInjustificadas > 0).length} operario(s) registraron ausencias injustificadas.`}
                          </li>
                          {wordSettings.observations.trim() && (
                            <li><strong>Observaciones de Coordinación:</strong> {wordSettings.observations.trim()}</li>
                          )}
                        </ul>
                      </div>
                    </div>
                    )}

                    {/* Reparaciones por Central Telefónica (Central × Grupo) */}
                    {showCg && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b-2 border-sky-600 pb-1">
                        {nextLabel('Reparaciones por Central Telefónica')}
                      </h3>
                      {centralGrupoData.rows.length === 0 ? (
                        <div className="border border-slate-300 bg-slate-50 p-3 text-xs text-slate-500 text-center italic">
                          No existen reparaciones registradas en IntReparadas para el período {formatMonthLabel(selectedMonth)}.
                        </div>
                      ) : (
                        <div className="border border-slate-300 overflow-x-auto">
                          <table className="w-full text-xs border-collapse">
                            <thead className="bg-slate-900 text-white">
                              <tr>
                                <th className="px-3 py-2 text-left font-bold border border-slate-700">Central Telefónica</th>
                                {centralGrupoData.groups.map(g => (
                                  <th key={g} className="px-2.5 py-2 text-center font-bold border border-slate-700">{g}</th>
                                ))}
                                <th className="px-3 py-2 text-center font-bold border border-slate-700 bg-sky-900">Total General</th>
                              </tr>
                            </thead>
                            <tbody>
                              {centralGrupoData.rows.map((row, idx) => (
                                <tr key={row.central} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                  <td className="px-3 py-2 border border-slate-300 font-bold text-slate-900">{row.central}</td>
                                  {centralGrupoData.groups.map(g => (
                                    <td key={g} className="px-2.5 py-2 border border-slate-300 text-center font-mono tabular-nums">
                                      {row.countsByGroup[g] || 0}
                                    </td>
                                  ))}
                                  <td className="px-3 py-2 border border-slate-300 text-center font-mono tabular-nums font-bold bg-sky-50 text-sky-800">
                                    {row.totalGeneral}
                                  </td>
                                </tr>
                              ))}
                              <tr className="bg-slate-800 text-white font-bold">
                                <td className="px-3 py-2 border border-slate-700">Total General</td>
                                {centralGrupoData.groups.map(g => (
                                  <td key={g} className="px-2.5 py-2 border border-slate-700 text-center font-mono tabular-nums">
                                    {centralGrupoData.totalsByGroup[g] || 0}
                                  </td>
                                ))}
                                <td className="px-3 py-2 border border-slate-700 text-center font-mono tabular-nums bg-slate-950 text-sky-300">
                                  {centralGrupoData.grandTotal}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      )}
                      {showCgNotes && (
                        <p className="text-[11px] italic text-slate-500">
                          Nota Metodológica: Distribución de trabajos reparados extraídos del archivo IntReparadas (filas = Central Telefónica, columnas = Grupo) contabilizando el total de Teléfonos/Servicios cerrados en cada central.
                        </p>
                      )}
                    </div>
                    )}

                    {/* Reparaciones por Demora en Días y Afectaciones */}
                    {showDa && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b-2 border-sky-600 pb-1">
                        {nextLabel('Reparaciones por Demora en Días y Afectaciones')}
                      </h3>
                      {centralDemoraAfectacionData.rows.length === 0 ? (
                        <div className="border border-slate-300 bg-slate-50 p-3 text-xs text-slate-500 text-center italic">
                          No existen datos de demora o afectaciones en IntReparadas para el período {formatMonthLabel(selectedMonth)}.
                        </div>
                      ) : (
                        <div className="border border-slate-300 overflow-x-auto">
                          <table className="w-full text-xs border-collapse">
                            <thead className="bg-slate-800 text-white">
                              <tr>
                                <th className="px-3 py-2 text-left font-bold border border-slate-700">Central Telefónica</th>
                                <th className="px-2.5 py-2 text-center font-bold border border-slate-700">1 día (&lt; 2)</th>
                                <th className="px-2.5 py-2 text-center font-bold border border-slate-700">3 días (&lt; 4)</th>
                                <th className="px-2.5 py-2 text-center font-bold border border-slate-700">+3 días (&gt; 3)</th>
                                {centralDemoraAfectacionData.afectacionCols.map(c => (
                                  <th key={c.id} className="px-2.5 py-2 text-center font-bold border border-slate-700 bg-amber-950/60">
                                    {c.label}
                                  </th>
                                ))}
                                <th className="px-3 py-2 text-center font-bold border border-slate-700 bg-sky-900">Total General</th>
                              </tr>
                            </thead>
                            <tbody>
                              {centralDemoraAfectacionData.rows.map((row, idx) => (
                                <tr key={row.central} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                  <td className="px-3 py-2 border border-slate-300 font-bold text-slate-900">{row.central}</td>
                                  <td className="px-2.5 py-2 border border-slate-300 text-center font-mono tabular-nums text-emerald-700 font-semibold">
                                    {row.delay1Dia}
                                  </td>
                                  <td className="px-2.5 py-2 border border-slate-300 text-center font-mono tabular-nums text-sky-700 font-semibold">
                                    {row.delay3Dias}
                                  </td>
                                  <td className={`px-2.5 py-2 border border-slate-300 text-center font-mono tabular-nums font-semibold ${row.delayMas3Dias > 0 ? 'bg-rose-50 text-rose-700' : 'text-slate-500'}`}>
                                    {row.delayMas3Dias}
                                  </td>
                                  {centralDemoraAfectacionData.afectacionCols.map(c => {
                                    const v = row.afectacionesCounts[c.id] || 0;
                                    return (
                                      <td
                                        key={c.id}
                                        className={`px-2.5 py-2 border border-slate-300 text-center font-mono tabular-nums ${v > 0 ? 'bg-amber-50 text-amber-800 font-semibold' : 'text-slate-500'}`}
                                      >
                                        {v}
                                      </td>
                                    );
                                  })}
                                  <td className="px-3 py-2 border border-slate-300 text-center font-mono tabular-nums font-bold bg-sky-50 text-sky-800">
                                    {row.totalGeneral}
                                  </td>
                                </tr>
                              ))}
                              <tr className="bg-slate-800 text-white font-bold">
                                <td className="px-3 py-2 border border-slate-700">Total General</td>
                                <td className="px-2.5 py-2 border border-slate-700 text-center font-mono tabular-nums">
                                  {centralDemoraAfectacionData.totalDelay1Dia}
                                </td>
                                <td className="px-2.5 py-2 border border-slate-700 text-center font-mono tabular-nums">
                                  {centralDemoraAfectacionData.totalDelay3Dias}
                                </td>
                                <td className="px-2.5 py-2 border border-slate-700 text-center font-mono tabular-nums">
                                  {centralDemoraAfectacionData.totalDelayMas3Dias}
                                </td>
                                {centralDemoraAfectacionData.afectacionCols.map(c => (
                                  <td key={c.id} className="px-2.5 py-2 border border-slate-700 text-center font-mono tabular-nums">
                                    {centralDemoraAfectacionData.totalsByAfectacion[c.id] || 0}
                                  </td>
                                ))}
                                <td className="px-3 py-2 border border-slate-700 text-center font-mono tabular-nums bg-slate-950 text-sky-300">
                                  {centralDemoraAfectacionData.grandTotal}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      )}
                      {showDaNotes && (
                        <p className="text-[11px] italic text-slate-500">
                          Nota Metodológica: Clasificación según "Demora en Días": 1 día (&lt; 2), 3 días (&lt; 4, 2 a 3 días) y +3 días (&gt; 3).{' '}
                          {centralDemoraAfectacionData.afectacionCols.length > 0
                            ? `Las columnas de Afectaciones (${centralDemoraAfectacionData.afectacionCols.map(c => c.label).join(', ')}) cuentan las reparaciones cuya columna "Fecha Cierre" cae dentro del intervalo configurado en el Módulo 2.`
                            : 'No hay afectaciones con rango de fechas activo configuradas actualmente en el Módulo 2.'}
                        </p>
                      )}
                    </div>
                    )}
                  </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {/* Modal Prompt for "Otros Motivos" written explanation */}
        {otherReasonModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg border bg-amber-500/15 border-amber-500/40 text-amber-300 shrink-0">
                    <FileText className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white truncate">Otros Motivos — Justificación</h3>
                    <p className="text-[11px] text-slate-400 truncate font-mono">
                      {otherReasonModal.operarioName} · {otherReasonModal.headerLabel} ({otherReasonModal.dateStr})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOtherReasonModal(null)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveOtherReasonNote} className="p-5 space-y-4">
                <div>
                  <label htmlFor="otros-motivos-textarea" className="block text-xs font-semibold text-slate-200 mb-1.5">
                    Escriba el motivo por el cual no pudo trabajar este día:
                  </label>
                  <textarea
                    id="otros-motivos-textarea"
                    autoFocus
                    rows={4}
                    value={otherReasonModal.noteText}
                    onChange={(e) =>
                      setOtherReasonModal(prev =>
                        prev ? { ...prev, noteText: e.target.value, error: null } : null
                      )
                    }
                    placeholder="Ej. Cita médica especializada, gestión familiar urgente, apoyo a brigada externa..."
                    className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  {otherReasonModal.error && (
                    <p className="text-xs text-rose-400 mt-1.5 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{otherReasonModal.error}</span>
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setOtherReasonModal(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Guardar Motivo</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
