/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Central, WorkGroup, DailyReport, UserProfile, RepairRecord, CustomTableSchema, RepairColumnMapping, SystemDataBackup } from './types';
import {
  loadCentrales, saveCentrales,
  loadWorkGroups, saveWorkGroups,
  loadReports, saveReports,
  loadRepairRecords, saveRepairRecords,
  loadCustomTables, saveCustomTables,
  loadRepairColumnMapping, saveRepairColumnMapping,
  resetToDefaultData
} from './data/mockData';
import { Header } from './components/Header';
import { Navigation } from './components/Navigation';
import { DashboardGeneral } from './components/DashboardGeneral';
import { AnalisisSemanalHistorico } from './components/AnalisisSemanalHistorico';
import { TecnicaInstaladaView } from './components/TecnicaInstaladaView';
import { MatrizDiferenciasView } from './components/MatrizDiferenciasView';
import { ImportExcelView } from './components/ImportExcelView';
import { CentralesGruposView } from './components/CentralesGruposView';
import { RegistroDiarioView } from './components/RegistroDiarioView';
import { HistorialView } from './components/HistorialView';
import { GoogleDriveBackupView } from './components/GoogleDriveBackupView';
import { AjustesView } from './components/AjustesView';
import { ExportReportModal } from './components/ExportReportModal';
import { getTodayStr, getPastDateStr } from './utils/dateUtils';
import { saveZones, saveCableRules, saveParsedIpData, savePrintedServices, saveCablePendingTasks, saveCableAfectaciones } from './utils/ipCablesStorage';
import { loadReportSettings, saveReportSettings } from './utils/settingsUtils';
import { saveWordReportProfiles } from './utils/wordProfileUtils';
import { saveIncoherentConfig } from './utils/incoherentAuditHelper';
import { buildFullSystemBackupPayload } from './utils/exportUtils';
import {
  saveOperarios,
  saveAttendanceReasons,
  saveAttendanceStore,
  saveAttendanceNotesStore,
  saveOperariosPlanConfig,
  saveIntReparadasUploadMeta,
  saveOperariosWordSettings
} from './utils/operariosStorage';
import {
  processHubReportesExcel,
  processHubIpCablesExcel,
  processHubIntReparadasExcel
} from './utils/hubExcelImporter';
import {
  saveCentrosTelefonicos,
  savePlanesCalidad,
  saveQualityCustomization,
  saveQualityDailyRecord
} from './utils/qualityIndicatorsStorage';
import { ReportSettings } from './types';
import {
  ADMIN_EMAIL,
  getStoredUserProfile,
  saveStoredUserProfile,
  getAutoDriveBackupEnabled,
  uploadBackupToDrive
} from './utils/googleDriveService';
import { WelcomeLandingView } from './components/WelcomeLandingView';
import { ModulesHubView } from './components/ModulesHubView';
import { AnalisisIpView } from './components/AnalisisIpView';
import { AnalisisReparacionesView } from './components/AnalisisReparacionesView';
import { OperariosView } from './components/OperariosView';
import { ComparativaMultiPeriodoView } from './components/ComparativaMultiPeriodoView';
import { PortalUser, PortalModuleId } from './types';
import { getActivePortalSession, clearActivePortalSession } from './utils/authService';
import { LogOut, CloudUpload, ShieldAlert, CheckCircle2, RefreshCw } from 'lucide-react';

export default function App() {
  const [centrales, setCentrales] = useState<Central[]>([]);
  const [workGroups, setWorkGroups] = useState<WorkGroup[]>([]);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [repairRecords, setRepairRecords] = useState<RepairRecord[]>([]);
  const [customTables, setCustomTables] = useState<CustomTableSchema[]>([]);
  const [columnMapping, setColumnMapping] = useState<RepairColumnMapping>(loadRepairColumnMapping());
  const [reportSettings, setReportSettings] = useState<ReportSettings>(loadReportSettings());
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [activeModule, setActiveModule] = useState<PortalModuleId | 'hub'>('hub');
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'idle'>('synced');

  // Dark / Light Mode Theme State
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('app_theme');
    return (saved === 'light' || saved === 'dark') ? saved : 'dark';
  });

  useEffect(() => {
    localStorage.setItem('app_theme', theme);
    if (theme === 'light') {
      document.documentElement.classList.add('light-mode');
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.remove('light-mode');
      document.documentElement.classList.add('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  // Logout Modal Confirmation State
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState<boolean>(false);
  const [isSavingBeforeLogout, setIsSavingBeforeLogout] = useState<boolean>(false);

  // Portal Session & User Profile State
  const [portalUser, setPortalUser] = useState<PortalUser | null>(() => {
    const session = getActivePortalSession();
    return session ? session.portalUser : null;
  });

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const session = getActivePortalSession();
    if (session) return session.userProfile;
    return getStoredUserProfile();
  });

  // Export Modal State
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [exportModalInitialFormat, setExportModalInitialFormat] = useState<'pdf' | 'word'>('word');

  // Load user data on change of currentUser
  useEffect(() => {
    const userEmail = currentUser?.email;
    const c = loadCentrales(userEmail);
    const wg = loadWorkGroups(userEmail);
    const r = loadReports(userEmail);
    const rep = loadRepairRecords(userEmail);
    const tbls = loadCustomTables(userEmail);
    const map = loadRepairColumnMapping(userEmail);

    setCentrales(c);
    setWorkGroups(wg);
    setReports(r);
    setRepairRecords(rep);
    setCustomTables(tbls);
    setColumnMapping(map);
    setIsLoaded(true);
  }, [currentUser?.email]);

  // Handle Login Success from Welcome Landing Screen
  const handleLoginSuccess = (profile: UserProfile, pUser: PortalUser) => {
    setCurrentUser(profile);
    setPortalUser(pUser);
    saveStoredUserProfile(profile);

    // Load data for this user
    const c = loadCentrales(profile.email);
    const wg = loadWorkGroups(profile.email);
    const r = loadReports(profile.email);
    const rep = loadRepairRecords(profile.email);
    const tbls = loadCustomTables(profile.email);
    const map = loadRepairColumnMapping(profile.email);

    setCentrales(c);
    setWorkGroups(wg);
    setReports(r);
    setRepairRecords(rep);
    setCustomTables(tbls);
    setColumnMapping(map);

    setActiveModule('hub');
    setActiveTab('dashboard');
  };

  // Helper for Auto-Drive-Backup
  const triggerAutoDriveBackup = (
    updatedCentrales: Central[],
    updatedWorkGroups: WorkGroup[],
    updatedReports: DailyReport[],
    updatedRepairs: RepairRecord[] = repairRecords,
    updatedCustomTables: CustomTableSchema[] = customTables,
    updatedMapping: RepairColumnMapping = columnMapping
  ) => {
    if (getAutoDriveBackupEnabled() && currentUser?.isAuthenticated && currentUser.accessToken) {
      setSyncStatus('syncing');
      const fullPayload = buildFullSystemBackupPayload(
        updatedCentrales,
        updatedWorkGroups,
        updatedReports,
        updatedRepairs,
        updatedCustomTables,
        updatedMapping,
        currentUser?.email
      );
      uploadBackupToDrive(currentUser.accessToken, fullPayload, 'auto')
        .then(() => setSyncStatus('synced'))
        .catch(err => {
          console.warn('Auto drive backup error:', err);
          setSyncStatus('idle');
        });
    }
  };

  // Update handlers
  const handleUpdateCentrales = (updated: Central[]) => {
    setCentrales(updated);
    saveCentrales(updated, currentUser?.email);
    triggerAutoDriveBackup(updated, workGroups, reports);
  };

  const handleUpdateWorkGroups = (updated: WorkGroup[]) => {
    setWorkGroups(updated);
    saveWorkGroups(updated, currentUser?.email);
    triggerAutoDriveBackup(centrales, updated, reports);
  };

  const handleUpdateRepairRecords = (updated: RepairRecord[]) => {
    setRepairRecords(updated);
    saveRepairRecords(updated, currentUser?.email);
    triggerAutoDriveBackup(centrales, workGroups, reports, updated);
  };

  const handleUpdateCustomTables = (updated: CustomTableSchema[]) => {
    setCustomTables(updated);
    saveCustomTables(updated, currentUser?.email);
    triggerAutoDriveBackup(centrales, workGroups, reports, repairRecords, updated);
  };

  const handleUpdateColumnMapping = (updated: RepairColumnMapping) => {
    setColumnMapping(updated);
    saveRepairColumnMapping(updated, currentUser?.email);
  };

  const handleImportBackup = (backup: SystemDataBackup) => {
    const isConfigOnly = backup.backupType === 'configuration';
    const isHistoryOnly = backup.backupType === 'history';

    // 1. Apply Configurations (if not history-only)
    if (!isHistoryOnly) {
      if (backup.centrales && Array.isArray(backup.centrales)) {
        setCentrales(backup.centrales);
        saveCentrales(backup.centrales, currentUser?.email);
      }
      if (backup.workGroups && Array.isArray(backup.workGroups)) {
        setWorkGroups(backup.workGroups);
        saveWorkGroups(backup.workGroups, currentUser?.email);
      }
      if (backup.repairColumnMapping) {
        setColumnMapping(backup.repairColumnMapping);
        saveRepairColumnMapping(backup.repairColumnMapping, currentUser?.email);
      }
      if (backup.reportSettings) {
        setReportSettings(backup.reportSettings);
        saveReportSettings(backup.reportSettings);
      }
      if (backup.ipZones && Array.isArray(backup.ipZones)) {
        saveZones(backup.ipZones);
      }
      if (backup.ipCableRules) {
        saveCableRules(backup.ipCableRules);
      }
      if (backup.cablePendingTasks && Array.isArray(backup.cablePendingTasks)) {
        saveCablePendingTasks(backup.cablePendingTasks);
      }
      if (backup.cableAfectaciones && Array.isArray(backup.cableAfectaciones)) {
        saveCableAfectaciones(backup.cableAfectaciones);
      }
      if (backup.wordReportProfiles && Array.isArray(backup.wordReportProfiles)) {
        saveWordReportProfiles(backup.wordReportProfiles);
      }
      if (backup.incoherentConfig) {
        saveIncoherentConfig(backup.incoherentConfig, currentUser?.email);
      }
      if (backup.qualityCentros && Array.isArray(backup.qualityCentros)) {
        saveCentrosTelefonicos(backup.qualityCentros);
      }
      if (backup.qualityPlanes && typeof backup.qualityPlanes === 'object') {
        savePlanesCalidad(backup.qualityPlanes);
      }
      if (backup.qualityCustomization && typeof backup.qualityCustomization === 'object') {
        saveQualityCustomization(backup.qualityCustomization);
      }
      if (backup.operariosConfig) {
        if (Array.isArray(backup.operariosConfig.operarios)) {
          saveOperarios(backup.operariosConfig.operarios);
        }
        if (Array.isArray(backup.operariosConfig.reasons)) {
          saveAttendanceReasons(backup.operariosConfig.reasons);
        }
        if (backup.operariosConfig.planConfig) {
          saveOperariosPlanConfig(backup.operariosConfig.planConfig);
        }
        if (backup.operariosConfig.wordSettings) {
          saveOperariosWordSettings(backup.operariosConfig.wordSettings);
        }
      }
      if (backup.customTableDefinitions && Array.isArray(backup.customTableDefinitions) && !backup.customTables) {
        const existingById = new Map<string, CustomTableSchema>(customTables.map(t => [t.id, t]));
        let changed = false;
        const mergedSchemas: CustomTableSchema[] = [...customTables];
        backup.customTableDefinitions.forEach(def => {
          const existing = existingById.get(def.id);
          if (!existing) {
            mergedSchemas.push({
              ...def,
              rowCount: 0,
              data: []
            });
            changed = true;
          }
        });
        if (changed) {
          setCustomTables(mergedSchemas);
          saveCustomTables(mergedSchemas, currentUser?.email);
        }
      }
    }

    // 2. Apply History & Data (if not config-only)
    if (!isConfigOnly) {
      if (backup.reports && Array.isArray(backup.reports)) {
        setReports(backup.reports);
        saveReports(backup.reports, currentUser?.email);
      }
      if (backup.repairRecords && Array.isArray(backup.repairRecords)) {
        setRepairRecords(backup.repairRecords);
        saveRepairRecords(backup.repairRecords, currentUser?.email);
      }
      if (backup.customTables && Array.isArray(backup.customTables)) {
        setCustomTables(backup.customTables);
        saveCustomTables(backup.customTables, currentUser?.email);
      }
      if (backup.ipParsedData) {
        saveParsedIpData(backup.ipParsedData);
      }
      if (backup.ipPrintedServices) {
        savePrintedServices(backup.ipPrintedServices);
      }
      if (backup.qualityDailyRecords && Array.isArray(backup.qualityDailyRecords)) {
        backup.qualityDailyRecords.forEach(r => saveQualityDailyRecord(r));
      }
      if (backup.operariosData) {
        if (backup.operariosData.attendanceStore) {
          saveAttendanceStore(backup.operariosData.attendanceStore);
        }
        if (backup.operariosData.attendanceNotesStore) {
          saveAttendanceNotesStore(backup.operariosData.attendanceNotesStore);
        }
        if (backup.operariosData.intReparadasUploadMeta) {
          saveIntReparadasUploadMeta(backup.operariosData.intReparadasUploadMeta);
        }
      }
    }

    // Notify active module views (Operarios, Incoherent Audit, etc.) to reload restored stores
    window.dispatchEvent(new CustomEvent('telecomstat_backup_imported'));

    // Trigger auto backup to Drive
    triggerAutoDriveBackup(
      backup.centrales || centrales,
      backup.workGroups || workGroups,
      backup.reports || reports,
      backup.repairRecords || repairRecords,
      backup.customTables || customTables,
      backup.repairColumnMapping || columnMapping
    );
  };

  const handleClearAllReports = () => {
    setReports([]);
    saveReports([], currentUser?.email);
    triggerAutoDriveBackup(centrales, workGroups, []);
  };

  const handleDeleteDateReports = (targetDate: string) => {
    const updated = reports.filter(r => r.date !== targetDate);
    setReports(updated);
    saveReports(updated, currentUser?.email);
    triggerAutoDriveBackup(centrales, workGroups, updated);
  };

  const handleLogoutConfirmSave = async () => {
    setIsSavingBeforeLogout(true);
    if (currentUser?.accessToken) {
      try {
        const fullPayload = buildFullSystemBackupPayload(
          centrales,
          workGroups,
          reports,
          repairRecords,
          customTables,
          columnMapping,
          currentUser?.email
        );
        await uploadBackupToDrive(currentUser.accessToken, fullPayload, 'logout_backup');
      } catch (err) {
        console.warn('Error saving backup before logout:', err);
      }
    }
    setIsSavingBeforeLogout(false);
    setIsLogoutModalOpen(false);
    clearActivePortalSession();
    saveStoredUserProfile(null);
    setCurrentUser(null);
    setPortalUser(null);
    setActiveModule('hub');
  };

  const handleLogoutDirect = () => {
    setIsLogoutModalOpen(false);
    clearActivePortalSession();
    saveStoredUserProfile(null);
    setCurrentUser(null);
    setPortalUser(null);
    setActiveModule('hub');
  };

  const handleResetData = () => {
    localStorage.clear();
    const reset = resetToDefaultData();
    setCentrales(reset.centrales);
    setWorkGroups(reset.workGroups);
    setReports(reset.reports);
  };

  const handleOpenExportModal = (format: 'pdf' | 'word') => {
    setExportModalInitialFormat(format);
    setIsExportModalOpen(true);
  };

  const handleImportExcelReportsAdvanced = (
    newReports: DailyReport[],
    affectedDates: string[],
    mode: 'replace' | 'append' = 'replace',
    newCentralesToAdd?: Central[],
    newWorkGroupsToAdd?: WorkGroup[]
  ) => {
    let updatedCentrales = [...centrales];
    if (newCentralesToAdd && newCentralesToAdd.length > 0) {
      updatedCentrales = [...updatedCentrales, ...newCentralesToAdd];
      setCentrales(updatedCentrales);
      saveCentrales(updatedCentrales, currentUser?.email);
    }

    let updatedWorkGroups = [...workGroups];
    if (newWorkGroupsToAdd && newWorkGroupsToAdd.length > 0) {
      updatedWorkGroups = [...updatedWorkGroups, ...newWorkGroupsToAdd];
      setWorkGroups(updatedWorkGroups);
      saveWorkGroups(updatedWorkGroups, currentUser?.email);
    }

    let finalReports = [...reports];

    if (mode === 'replace') {
      // Remove existing reports for all affected dates
      finalReports = finalReports.filter(r => !affectedDates.includes(r.date));
      finalReports = [...finalReports, ...newReports];
    } else {
      // Append mode: merge new report counts with existing report counts
      const reportMap = new Map<string, DailyReport>();
      finalReports.forEach(r => {
        reportMap.set(`${r.date}_${r.centralId}_${r.workGroupId}`, { ...r });
      });

      newReports.forEach(r => {
        const key = `${r.date}_${r.centralId}_${r.workGroupId}`;
        if (reportMap.has(key)) {
          const existing = reportMap.get(key)!;
          reportMap.set(key, {
            ...existing,
            reportCount: existing.reportCount + r.reportCount,
            updatedAt: new Date().toISOString()
          });
        } else {
          reportMap.set(key, { ...r });
        }
      });

      finalReports = Array.from(reportMap.values());
    }

    setReports(finalReports);
    saveReports(finalReports, currentUser?.email);
    triggerAutoDriveBackup(updatedCentrales, updatedWorkGroups, finalReports);
  };

  const handleSaveDailyGrid = (reportsToSave: DailyReport[], targetDate: string) => {
    const filteredOut = reports.filter(r => r.date !== targetDate);
    const updatedReports = [...filteredOut, ...reportsToSave];

    setReports(updatedReports);
    saveReports(updatedReports, currentUser?.email);
    triggerAutoDriveBackup(centrales, workGroups, updatedReports);
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-sm font-semibold">
        Cargando Sistema Estadístico de Telecomunicaciones...
      </div>
    );
  }

  // Display Welcome Landing Page if user is not logged in
  if (!currentUser || !currentUser.isAuthenticated) {
    return <WelcomeLandingView onLoginSuccess={handleLoginSuccess} />;
  }

  // Fallback portal user if needed
  const activePortalUser: PortalUser = portalUser || {
    id: 'usr_admin',
    username: 'Admin',
    name: currentUser.name || 'Administrador General',
    role: currentUser.role === 'admin' ? 'admin' : 'operator',
    permissions: ['report_analysis', 'ip_analysis', 'repairs_analysis', 'operarios'],
    active: true,
    createdAt: ''
  };

  const handleQuickUploadReportesFromHub = async (file: File): Promise<string> => {
    const res = await processHubReportesExcel(file, centrales, workGroups);
    handleImportExcelReportsAdvanced(
      res.reports,
      res.uniqueDates,
      'replace',
      res.centralesToAdd,
      res.groupsToAdd
    );
    return res.summaryText;
  };

  const handleQuickUploadIpCablesFromHub = async (file: File): Promise<string> => {
    const res = await processHubIpCablesExcel(file);
    return res.summaryText;
  };

  const handleQuickUploadReparadasFromHub = async (file: File): Promise<string> => {
    const res = await processHubIntReparadasExcel(
      file,
      columnMapping,
      repairRecords,
      centrales,
      workGroups
    );
    if (res.updatedMapping) {
      handleUpdateColumnMapping(res.updatedMapping);
    }
    handleUpdateRepairRecords(res.merged);
    return res.summaryText;
  };

  // 1. Modules Hub View ("Cuadrados")
  if (activeModule === 'hub') {
    return (
      <>
        <ModulesHubView
          portalUser={activePortalUser}
          onSelectModule={(modId) => setActiveModule(modId)}
          onLogout={() => setIsLogoutModalOpen(true)}
          syncStatus={syncStatus}
          isDarkMode={theme === 'dark'}
          onToggleTheme={toggleTheme}
          onQuickUploadReportes={handleQuickUploadReportesFromHub}
          onQuickUploadIpCables={handleQuickUploadIpCablesFromHub}
          onQuickUploadReparadas={handleQuickUploadReparadasFromHub}
        />

        {/* Logout Modal */}
        {isLogoutModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 text-white space-y-5 shadow-2xl animate-in fade-in zoom-in duration-200">
              <div className="flex items-center space-x-3 text-rose-400">
                <div className="p-3 bg-rose-500/10 rounded-2xl border border-rose-500/20">
                  <LogOut className="w-6 h-6 text-rose-400" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-white">¿Cerrar Sesión de Trabajo?</h3>
                  <p className="text-xs text-slate-400">Usuario: {activePortalUser.username}</p>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-4 rounded-2xl border border-slate-800">
                ¿Desea realizar una copia de seguridad en su cuenta de <strong>Google Drive ({ADMIN_EMAIL})</strong> antes de salir para asegurar todos los folios y cambios recientes?
              </p>

              <div className="space-y-2 pt-1">
                <button
                  onClick={handleLogoutConfirmSave}
                  disabled={isSavingBeforeLogout}
                  className="w-full flex items-center justify-center space-x-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-3 px-4 rounded-xl transition-all shadow-lg shadow-emerald-600/20"
                >
                  {isSavingBeforeLogout ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Guardando en Google Drive y Saliendo...</span>
                    </>
                  ) : (
                    <>
                      <CloudUpload className="w-4 h-4" />
                      <span>Guardar Respaldo en Drive y Salir</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleLogoutDirect}
                  disabled={isSavingBeforeLogout}
                  className="w-full flex items-center justify-center space-x-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs py-2.5 px-4 rounded-xl border border-slate-700 transition-colors"
                >
                  <span>Cerrar Sesión sin Guardar</span>
                </button>

                <button
                  onClick={() => setIsLogoutModalOpen(false)}
                  disabled={isSavingBeforeLogout}
                  className="w-full text-center text-xs text-slate-400 hover:text-white py-1.5 transition-colors"
                >
                  Cancelar y Permanecer en la App
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // 2. Análisis de IP Module View
  if (activeModule === 'ip_analysis') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          <AnalisisIpView
            onBackToHub={() => setActiveModule('hub')}
            centrales={centrales}
            workGroups={workGroups}
            reports={reports}
            repairRecords={repairRecords}
            customTables={customTables}
            repairColumnMapping={columnMapping}
            onImportBackup={handleImportBackup}
            currentUser={currentUser}
            onUpdateCurrentUser={setCurrentUser}
          />
        </div>
      </div>
    );
  }

  // 3. Análisis Reparaciones Module View
  if (activeModule === 'repairs_analysis') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          <AnalisisReparacionesView
            onBackToHub={() => setActiveModule('hub')}
            reports={reports}
            centrales={centrales}
            workGroups={workGroups}
            repairRecords={repairRecords}
            onUpdateRepairRecords={handleUpdateRepairRecords}
            customTables={customTables}
            onUpdateCustomTables={handleUpdateCustomTables}
            columnMapping={columnMapping}
            onUpdateColumnMapping={handleUpdateColumnMapping}
            onImportBackup={handleImportBackup}
            currentUser={currentUser}
            onUpdateCurrentUser={setCurrentUser}
            isDarkMode={theme === 'dark'}
            onToggleTheme={toggleTheme}
          />
        </div>
      </div>
    );
  }

  // 4. OPERARIOS Module View
  if (activeModule === 'operarios') {
    return (
      <OperariosView
        onBackToHub={() => setActiveModule('hub')}
        repairRecords={repairRecords}
      />
    );
  }

  // 4. Análisis de Reporte (Full NOC System)
  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-800 flex flex-col">
      
      {/* Top NOC Header */}
      <Header
        centrales={centrales}
        workGroups={workGroups}
        reports={reports}
        repairRecords={repairRecords}
        customTables={customTables}
        columnMapping={columnMapping}
        onImportBackup={handleImportBackup}
        onOpenExportModal={handleOpenExportModal}
        activeTab={activeTab}
        currentUser={currentUser}
        onNavigateToDrive={() => setActiveTab('drive_backup')}
        onLogout={() => setIsLogoutModalOpen(true)}
        onBackToHub={() => setActiveModule('hub')}
        syncStatus={syncStatus}
        isDarkMode={theme === 'dark'}
        onToggleTheme={toggleTheme}
      />

      {/* Module Navigation */}
      <Navigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onBackToHub={() => setActiveModule('hub')}
      />

      {/* Active Module Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8" id="active-view-container">
        
        {activeTab === 'dashboard' && (
          <DashboardGeneral
            centrales={centrales}
            workGroups={workGroups}
            reports={reports}
          />
        )}

        {activeTab === 'semanal' && (
          <AnalisisSemanalHistorico
            centrales={centrales}
            workGroups={workGroups}
            reports={reports}
            onNavigateToComparativa={() => setActiveTab('comparativa')}
          />
        )}

        {activeTab === 'comparativa' && (
          <ComparativaMultiPeriodoView
            centrales={centrales}
            workGroups={workGroups}
            reports={reports}
          />
        )}

        {activeTab === 'tecnica' && (
          <TecnicaInstaladaView
            centrales={centrales}
            workGroups={workGroups}
            reports={reports}
            onUpdateCentrales={handleUpdateCentrales}
          />
        )}

        {activeTab === 'diferencias' && (
          <MatrizDiferenciasView
            centrales={centrales}
            workGroups={workGroups}
            reports={reports}
          />
        )}

        {activeTab === 'excel' && (
          <ImportExcelView
            centrales={centrales}
            workGroups={workGroups}
            onImportReports={handleImportExcelReportsAdvanced}
          />
        )}

        {activeTab === 'centrales' && (
          <CentralesGruposView
            centrales={centrales}
            workGroups={workGroups}
            onUpdateCentrales={handleUpdateCentrales}
            onUpdateWorkGroups={handleUpdateWorkGroups}
          />
        )}

        {activeTab === 'registro' && (
          <RegistroDiarioView
            centrales={centrales}
            workGroups={workGroups}
            reports={reports}
            onSaveDailyGrid={handleSaveDailyGrid}
          />
        )}

        {activeTab === 'historial' && (
          <HistorialView
            centrales={centrales}
            workGroups={workGroups}
            reports={reports}
            repairRecords={repairRecords}
            customTables={customTables}
            onImportBackup={handleImportBackup}
            onClearAllReports={handleClearAllReports}
            onDeleteDateReports={handleDeleteDateReports}
          />
        )}

        {activeTab === 'drive_backup' && (
          <GoogleDriveBackupView
            centrales={centrales}
            workGroups={workGroups}
            reports={reports}
            repairRecords={repairRecords}
            customTables={customTables}
            repairColumnMapping={columnMapping}
            onImportBackup={handleImportBackup}
            currentUser={currentUser}
            onUpdateCurrentUser={setCurrentUser}
          />
        )}

        {activeTab === 'ajustes' && (
          <AjustesView
            settings={reportSettings}
            onUpdateSettings={setReportSettings}
            centrales={centrales}
            workGroups={workGroups}
            repairColumnMapping={columnMapping}
            customTables={customTables}
            onImportBackup={handleImportBackup}
          />
        )}

      </main>

      {/* Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 py-4 text-center text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>TelecomStat NOC &copy; {new Date().getFullYear()} — Plataforma de Estadística Operativa de Redes</span>
          <span>Soporte Técnico de Telecomunicaciones — Fechas limitadas a ≤ Hoy</span>
        </div>
      </footer>

      {/* Export Report Modal */}
      <ExportReportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        centrales={centrales}
        workGroups={workGroups}
        reports={reports}
        repairRecords={repairRecords}
        startDate={getPastDateStr(30)}
        endDate={getTodayStr()}
        settings={reportSettings}
        onOpenSettingsTab={() => setActiveTab('ajustes')}
      />

      {/* Logout Confirmation Modal with Backup Proposal */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 text-white space-y-5 shadow-2xl animate-in fade-in zoom-in duration-200">
            
            <div className="flex items-center space-x-3 text-rose-400">
              <div className="p-3 bg-rose-500/10 rounded-2xl border border-rose-500/20">
                <LogOut className="w-6 h-6 text-rose-400" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-white">¿Cerrar Sesión de Trabajo?</h3>
                <p className="text-xs text-slate-400">Sesión actual: {currentUser?.email}</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed bg-slate-950 p-4 rounded-2xl border border-slate-800">
              ¿Desea realizar una copia de seguridad en su cuenta de <strong>Google Drive</strong> antes de salir para asegurar todos los folios y cambios recientes?
            </p>

            <div className="space-y-2 pt-1">
              <button
                onClick={handleLogoutConfirmSave}
                disabled={isSavingBeforeLogout}
                className="w-full flex items-center justify-center space-x-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-3 px-4 rounded-xl transition-all shadow-lg shadow-emerald-600/20"
              >
                {isSavingBeforeLogout ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Guardando en Google Drive y Saliendo...</span>
                  </>
                ) : (
                  <>
                    <CloudUpload className="w-4 h-4" />
                    <span>Guardar Respaldo en Drive y Salir</span>
                  </>
                )}
              </button>

              <button
                onClick={handleLogoutDirect}
                disabled={isSavingBeforeLogout}
                className="w-full flex items-center justify-center space-x-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs py-2.5 px-4 rounded-xl border border-slate-700 transition-colors"
              >
                <span>Cerrar Sesión sin Guardar</span>
              </button>

              <button
                onClick={() => setIsLogoutModalOpen(false)}
                disabled={isSavingBeforeLogout}
                className="w-full text-center text-xs text-slate-400 hover:text-white py-1.5 transition-colors"
              >
                Cancelar y Permanecer en la App
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
