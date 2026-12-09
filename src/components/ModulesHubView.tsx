import React, { useState } from 'react';
import {
  BarChart3,
  Network,
  Wrench,
  Users,
  LogOut,
  ShieldCheck,
  ArrowRight,
  HardDrive,
  Activity,
  CheckCircle2,
  Sun,
  Moon,
  FileSpreadsheet,
  Upload,
  RefreshCw,
  AlertTriangle,
  X
} from 'lucide-react';
import { PortalUser, PortalModuleId } from '../types';
import { UserManagementModal } from './UserManagementModal';

type HubExcelKey = 'reportes' | 'ip_cables' | 'reparadas';

interface QuickUploadFeedback {
  key: HubExcelKey;
  type: 'success' | 'error';
  message: string;
  targetModule: PortalModuleId;
}

interface ModulesHubViewProps {
  portalUser: PortalUser;
  onSelectModule: (moduleId: PortalModuleId) => void;
  onLogout: () => void;
  syncStatus?: 'synced' | 'syncing' | 'idle';
  isDarkMode?: boolean;
  onToggleTheme?: () => void;
  onQuickUploadReportes?: (file: File) => Promise<string>;
  onQuickUploadIpCables?: (file: File) => Promise<string>;
  onQuickUploadReparadas?: (file: File) => Promise<string>;
}

export const ModulesHubView: React.FC<ModulesHubViewProps> = ({
  portalUser,
  onSelectModule,
  onLogout,
  syncStatus = 'synced',
  isDarkMode = true,
  onToggleTheme,
  onQuickUploadReportes,
  onQuickUploadIpCables,
  onQuickUploadReparadas
}) => {
  const [isUserMgmtOpen, setIsUserMgmtOpen] = useState<boolean>(false);
  const [uploadingKey, setUploadingKey] = useState<HubExcelKey | null>(null);
  const [quickFeedback, setQuickFeedback] = useState<QuickUploadFeedback | null>(null);

  const isAdmin = portalUser.role === 'admin' || portalUser.username.toLowerCase() === 'admin';

  const handleQuickExcelSelect = async (
    key: HubExcelKey,
    targetModule: PortalModuleId,
    handler: ((file: File) => Promise<string>) | undefined,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !handler) return;

    setUploadingKey(key);
    setQuickFeedback(null);
    try {
      const summary = await handler(file);
      setQuickFeedback({
        key,
        type: 'success',
        message: summary,
        targetModule
      });
    } catch (err: any) {
      setQuickFeedback({
        key,
        type: 'error',
        message: err?.message || 'Error al analizar el archivo Excel.',
        targetModule
      });
    } finally {
      setUploadingKey(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      
      {/* User Portal Top Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 shadow-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
          
          {/* Brand Logo & Portal Name */}
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl shadow-lg shadow-blue-500/20 text-white">
              <Activity className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-black uppercase tracking-widest text-blue-400 font-mono">
                  Portal NOC
                </span>
                <span className="bg-slate-800 text-slate-300 text-[10px] px-2 py-0.5 rounded-md font-bold border border-slate-700">
                  v2.5 Enterprise
                </span>
              </div>
              <h1 className="text-lg font-black text-white tracking-tight">
                Consola Central de Procesamiento de Datos
              </h1>
            </div>
          </div>

          {/* User Info & Actions Bar */}
          <div className="flex items-center space-x-3">
            
            {/* Theme Toggle Button */}
            {onToggleTheme && (
              <button
                onClick={onToggleTheme}
                className="flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs px-3 py-2 rounded-xl border border-slate-700 transition-all shadow-sm"
                title={isDarkMode ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro'}
              >
                {isDarkMode ? (
                  <>
                    <Sun className="w-4 h-4 text-amber-400" />
                    <span className="hidden sm:inline">Modo Claro</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-indigo-400" />
                    <span className="hidden sm:inline">Modo Oscuro</span>
                  </>
                )}
              </button>
            )}

            {/* Google Drive Status Badge */}
            <div className="hidden lg:flex items-center space-x-1.5 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800 text-xs">
              <HardDrive className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'text-amber-400 animate-spin' : 'text-emerald-400'}`} />
              <span className="text-slate-300 font-medium text-[11px]">Drive NOC:</span>
              <span className="text-emerald-400 font-bold font-mono text-[11px]">2pacgobernador@gmail.com</span>
            </div>

            {/* Admin User Management Button */}
            {isAdmin && (
              <button
                onClick={() => setIsUserMgmtOpen(true)}
                className="flex items-center space-x-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 font-bold text-xs px-3 py-2 rounded-xl transition-all"
              >
                <Users className="w-4 h-4 text-blue-400" />
                <span>Gestión Usuarios</span>
              </button>
            )}

            {/* Profile Pill */}
            <div className="flex items-center space-x-2 bg-slate-800 p-1.5 pl-3 rounded-xl border border-slate-700">
              <ShieldCheck className={`w-4 h-4 ${isAdmin ? 'text-amber-400' : 'text-blue-400'}`} />
              <div className="text-left">
                <div className="text-xs font-black text-white leading-none">{portalUser.name}</div>
                <div className="text-[10px] text-slate-400 font-medium">
                  {isAdmin ? 'Administrador' : 'Operador NOC'}
                </div>
              </div>
              <button
                onClick={onLogout}
                className="p-1.5 hover:bg-slate-700 text-slate-400 hover:text-rose-400 rounded-lg transition-colors ml-1"
                title="Cerrar Sesión"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

          </div>

        </div>
      </header>

      {/* Main Hub Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Welcome Hero Banner with Direct Excel Upload Shortcuts on the Right */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-2xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-6">
            <div className="space-y-2.5 flex-1 min-w-0">
              <div className="text-xs font-bold text-blue-400 tracking-wide">
                Bienvenido al Portal Multifuncional NOC
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Seleccione el Módulo de Trabajo
              </h2>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-2xl">
                Cada recuadro representa una función operativa especializada. Presione cualquiera de las tarjetas para desplegar las estadísticas o cargue directamente los Excel desde los atajos de la derecha para dejar los datos preanalizados.
              </p>
            </div>

            {/* Direct Excel Shortcut Buttons */}
            <div className="xl:shrink-0 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Atajos de Carga Directa de Excel
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* Excel 1: Reportes */}
                <label
                  className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-all select-none ${
                    uploadingKey !== null
                      ? 'opacity-60 cursor-wait bg-slate-900/80 border-slate-700 text-slate-400'
                      : 'cursor-pointer bg-emerald-600/15 hover:bg-emerald-600/25 border-emerald-500/40 hover:border-emerald-400 text-emerald-200 shadow-sm'
                  }`}
                  title="Cargar y analizar Excel de Folios/Reportes para el Módulo 1"
                >
                  {uploadingKey === 'reportes' ? (
                    <RefreshCw className="w-4 h-4 text-emerald-400 animate-spin shrink-0" />
                  ) : (
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                  )}
                  <div className="text-left leading-tight">
                    <div className="text-white font-extrabold">
                      {uploadingKey === 'reportes' ? 'Analizando...' : '1. Excel Reportes'}
                    </div>
                    <div className="text-[10px] text-emerald-300/90 font-medium">Análisis de Reporte</div>
                  </div>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv,.tsv,.txt"
                    disabled={uploadingKey !== null}
                    onChange={(e) => handleQuickExcelSelect('reportes', 'report_analysis', onQuickUploadReportes, e)}
                    className="hidden"
                  />
                </label>

                {/* Excel 2: Cables IP */}
                <label
                  className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-all select-none ${
                    uploadingKey !== null
                      ? 'opacity-60 cursor-wait bg-slate-900/80 border-slate-700 text-slate-400'
                      : 'cursor-pointer bg-blue-600/15 hover:bg-blue-600/25 border-blue-500/40 hover:border-blue-400 text-blue-200 shadow-sm'
                  }`}
                  title="Cargar y analizar Excel de Cables IP para el Módulo 2"
                >
                  {uploadingKey === 'ip_cables' ? (
                    <RefreshCw className="w-4 h-4 text-blue-400 animate-spin shrink-0" />
                  ) : (
                    <Upload className="w-4 h-4 text-blue-400 shrink-0" />
                  )}
                  <div className="text-left leading-tight">
                    <div className="text-white font-extrabold">
                      {uploadingKey === 'ip_cables' ? 'Analizando...' : '2. Excel Cables IP'}
                    </div>
                    <div className="text-[10px] text-blue-300/90 font-medium">Análisis de IP</div>
                  </div>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    disabled={uploadingKey !== null}
                    onChange={(e) => handleQuickExcelSelect('ip_cables', 'ip_analysis', onQuickUploadIpCables, e)}
                    className="hidden"
                  />
                </label>

                {/* Excel 3: IntReparadas */}
                <label
                  className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-all select-none ${
                    uploadingKey !== null
                      ? 'opacity-60 cursor-wait bg-slate-900/80 border-slate-700 text-slate-400'
                      : 'cursor-pointer bg-indigo-600/15 hover:bg-indigo-600/25 border-indigo-500/40 hover:border-indigo-400 text-indigo-200 shadow-sm'
                  }`}
                  title="Cargar y analizar Excel IntReparadas para Reparadas (Módulo 3) y Operarios (Módulo 4)"
                >
                  {uploadingKey === 'reparadas' ? (
                    <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin shrink-0" />
                  ) : (
                    <FileSpreadsheet className="w-4 h-4 text-indigo-400 shrink-0" />
                  )}
                  <div className="text-left leading-tight">
                    <div className="text-white font-extrabold">
                      {uploadingKey === 'reparadas' ? 'Analizando...' : '3. Excel IntReparadas'}
                    </div>
                    <div className="text-[10px] text-indigo-300/90 font-medium">Reparadas y Operarios</div>
                  </div>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    disabled={uploadingKey !== null}
                    onChange={(e) => handleQuickExcelSelect('reparadas', 'repairs_analysis', onQuickUploadReparadas, e)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Inline Result Feedback from Quick Excel Upload */}
          {quickFeedback && (
            <div
              className={`relative z-10 mt-5 pt-4 border-t flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs ${
                quickFeedback.type === 'success'
                  ? 'border-emerald-500/30 text-emerald-200'
                  : 'border-rose-500/30 text-rose-200'
              }`}
            >
              <div className="flex items-start sm:items-center gap-2.5 font-mono tabular-nums">
                {quickFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
                )}
                <span>{quickFeedback.message}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {quickFeedback.type === 'success' && (
                  <button
                    type="button"
                    onClick={() => onSelectModule(quickFeedback.targetModule)}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-lg border border-slate-700 transition-colors whitespace-nowrap flex items-center gap-1.5"
                  >
                    <span>Abrir módulo</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setQuickFeedback(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                  aria-label="Cerrar aviso"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* The 4 Interactive Cards ("Cuadrados") */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          
          {/* CARD 1: Análisis de Reporte */}
          <div
            onClick={() => onSelectModule('report_analysis')}
            className="group cursor-pointer bg-slate-900 border-2 border-emerald-500/40 hover:border-emerald-400 rounded-3xl p-6 transition-all duration-300 hover:scale-[1.02] shadow-xl hover:shadow-emerald-500/10 flex flex-col justify-between space-y-6 relative overflow-hidden"
          >
            <div className="absolute -top-12 -right-12 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl group-hover:bg-emerald-500/20 transition-all" />

            <div className="space-y-4 relative z-10">
              <div className="flex items-center justify-between">
                <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400 group-hover:scale-110 transition-transform">
                  <BarChart3 className="w-7 h-7" />
                </div>
                <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black uppercase px-2.5 py-1 rounded-full tracking-wider font-mono">
                  MÓDULO PRINCIPAL
                </span>
              </div>

              <div>
                <h3 className="text-xl font-black text-white group-hover:text-emerald-300 transition-colors">
                  1. Análisis de Reporte
                </h3>
                <p className="text-slate-300 text-xs mt-2 leading-relaxed">
                  Consola estadística NOC completa: registro diario de folios, matriz de diferencias entre fechas, técnica instalada por grupo de trabajo y copias de seguridad en Google Drive.
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>12 Centrales CTA Registradas</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Registro Diario y Matriz de Diferencias</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Sincronización Automática con Google Drive</span>
                </div>
              </div>
            </div>

            <button className="w-full py-3 px-4 bg-emerald-600 group-hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center space-x-2 shadow-lg shadow-emerald-600/20">
              <span>Ingresar a Análisis de Reporte</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          {/* CARD 2: Análisis de IP */}
          <div
            onClick={() => onSelectModule('ip_analysis')}
            className="group cursor-pointer bg-slate-900 border border-slate-800 hover:border-blue-500/60 rounded-3xl p-6 transition-all duration-300 hover:scale-[1.02] shadow-xl hover:shadow-blue-500/10 flex flex-col justify-between space-y-6 relative overflow-hidden"
          >
            <div className="absolute -top-12 -right-12 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl group-hover:bg-blue-500/20 transition-all" />

            <div className="space-y-4 relative z-10">
              <div className="flex items-center justify-between">
                <div className="p-3.5 bg-blue-500/10 border border-blue-500/30 rounded-2xl text-blue-400 group-hover:scale-110 transition-transform">
                  <Network className="w-7 h-7" />
                </div>
                <span className="bg-blue-500/20 text-blue-300 border border-blue-500/40 text-[10px] font-black uppercase px-2.5 py-1 rounded-full tracking-wider font-mono">
                  MÓDULO ACTIVO
                </span>
              </div>

              <div>
                <h3 className="text-xl font-black text-white group-hover:text-blue-300 transition-colors">
                  2. Análisis de IP
                </h3>
                <p className="text-slate-300 text-xs mt-2 leading-relaxed">
                  Análisis consolidado de cables y pares, matrices por Centrales y Zonas vs Grupos de Trabajo, filtros por rango de fecha, clasificación de red y tickets SIPREC.
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                  <span>Matrices por Central, Zona y Cable</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                  <span>Filtro por Rango de Fecha y Demoras</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                  <span>Generador e Impresión SIPREC</span>
                </div>
              </div>
            </div>

            <button className="w-full py-3 px-4 bg-blue-600 group-hover:bg-blue-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center space-x-2 shadow-lg shadow-blue-600/20">
              <span>Ingresar a Análisis de IP</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          {/* CARD 3: Análisis Reparaciones */}
          <div
            onClick={() => onSelectModule('repairs_analysis')}
            className="group cursor-pointer bg-slate-900 border-2 border-indigo-500/40 hover:border-indigo-400 rounded-3xl p-6 transition-all duration-300 hover:scale-[1.02] shadow-xl hover:shadow-indigo-500/20 flex flex-col justify-between space-y-6 relative overflow-hidden"
          >
            <div className="absolute -top-12 -right-12 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl group-hover:bg-indigo-500/20 transition-all" />

            <div className="space-y-4 relative z-10">
              <div className="flex items-center justify-between">
                <div className="p-3.5 bg-indigo-500/10 border border-indigo-500/30 rounded-2xl text-indigo-400 group-hover:scale-110 transition-transform">
                  <Wrench className="w-7 h-7" />
                </div>
                <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[10px] font-black uppercase px-2.5 py-1 rounded-full tracking-wider font-mono">
                  MÓDULO REPARADAS
                </span>
              </div>

              <div>
                <h3 className="text-xl font-black text-white group-hover:text-indigo-300 transition-colors">
                  3. Análisis de Reparadas
                </h3>
                <p className="text-slate-300 text-xs mt-2 leading-relaxed">
                  Carga Excel, mapeo dinámico de columnas, comparativa con reportes iniciales del Historial (días/semanas), estadísticas de días con más/menos reparaciones y creación de tablas personalizadas.
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Carga de Excel y Configuración de Columnas</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Comparativa Reparadas vs Reportes Iniciales</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Días Pico, Reincidencias y Tablas a Medida</span>
                </div>
              </div>
            </div>

            <button className="w-full py-3 px-4 bg-indigo-600 group-hover:bg-indigo-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center space-x-2 shadow-lg shadow-indigo-600/20">
              <span>Ingresar a Análisis de Reparadas</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

          {/* CARD 4: OPERARIOS */}
          <div
            onClick={() => onSelectModule('operarios')}
            className="group cursor-pointer bg-slate-900 border-2 border-sky-500/40 hover:border-sky-400 rounded-3xl p-6 transition-all duration-300 hover:scale-[1.02] shadow-xl hover:shadow-sky-500/20 flex flex-col justify-between space-y-6 relative overflow-hidden"
          >
            <div className="absolute -top-12 -right-12 w-32 h-32 bg-sky-500/10 rounded-full blur-2xl group-hover:bg-sky-500/20 transition-all" />

            <div className="space-y-4 relative z-10">
              <div className="flex items-center justify-between">
                <div className="p-3.5 bg-sky-500/10 border border-sky-500/30 rounded-2xl text-sky-400 group-hover:scale-110 transition-transform">
                  <Users className="w-7 h-7" />
                </div>
                <span className="bg-sky-500/20 text-sky-300 border border-sky-500/40 text-[10px] font-black uppercase px-2.5 py-1 rounded-full tracking-wider font-mono">
                  ASISTENCIA Y PLAN
                </span>
              </div>

              <div>
                <h3 className="text-xl font-black text-white group-hover:text-sky-300 transition-colors">
                  4. OPERARIOS
                </h3>
                <p className="text-slate-300 text-xs mt-2 leading-relaxed">
                  Control diario de asistencia en almanaque con motivos e íconos exclusivos, configuración de operarios y códigos, plan diario (5–15 u otros) y exportación de informe ejecutivo en PDF cruzado con IntReparadas.
                </p>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>Almanaque Diario (Domingos y Futuros Bloqueados)</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>Operarios, Códigos y Motivos con Ícono Único</span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center space-x-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>Informe PDF: Despachador, Fecha Cierre y Plan</span>
                </div>
              </div>
            </div>

            <button className="w-full py-3 px-4 bg-sky-600 group-hover:bg-sky-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center space-x-2 shadow-lg shadow-sky-600/20 cursor-pointer">
              <span>Ingresar a OPERARIOS</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>

        </div>

      </main>

      {/* User Management Modal */}
      {isAdmin && (
        <UserManagementModal
          isOpen={isUserMgmtOpen}
          onClose={() => setIsUserMgmtOpen(false)}
          currentUsername={portalUser.username}
        />
      )}

    </div>
  );
};
