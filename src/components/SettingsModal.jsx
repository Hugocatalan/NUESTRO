import React, { useState, useRef } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Trash2,
  UserPlus,
  MapPin,
  DollarSign,
  Sparkles,
  Check,
} from 'lucide-react';
import { Modal } from './Modal';

export function SettingsModal({
  open,
  onClose,
  state,
  onUpdateCampaign,
  onAddOrganizer,
  onRemoveOrganizer,
  onResetDemo,
  onClearCampaign,
  onImportState,
}) {
  const { campaign, organizers } = state;
  const [name, setName] = useState(campaign.name);
  const [subtitle, setSubtitle] = useState(campaign.subtitle || '');
  const [eventDate, setEventDate] = useState(campaign.eventDate || '');
  const [cityContext, setCityContext] = useState(campaign.cityContext || '');
  const [prices, setPrices] = useState({ ...campaign.prices });

  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgRole, setNewOrgRole] = useState('');
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInputRef = useRef(null);

  const handleSaveCampaign = (e) => {
    e.preventDefault();
    onUpdateCampaign({
      name: name.trim() || 'Venta a Beneficio',
      subtitle: subtitle.trim(),
      eventDate,
      cityContext: cityContext.trim(),
      prices: {
        docenaCocida: Number(prices.docenaCocida) || 0,
        mediaDocenaCocida: Number(prices.mediaDocenaCocida) || 0,
        docenaCruda: Number(prices.docenaCruda) || 0,
        mediaDocenaCruda: Number(prices.mediaDocenaCruda) || 0,
      },
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handleAddOrg = (e) => {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    onAddOrganizer({ name: newOrgName, role: newOrgRole || 'Organizador' });
    setNewOrgName('');
    setNewOrgRole('');
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `venta-beneficio-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const ok = onImportState(parsed);
        if (ok) {
          onClose();
        } else {
          alert('El archivo no tiene el formato válido de Venta a Beneficio.');
        }
      } catch {
        alert('No se pudo leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Configuración de la Venta"
      subtitle="Precios, ciudad para Google Maps, equipo organizador y respaldos"
      maxWidth="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Campaign & Prices */}
        <form onSubmit={handleSaveCampaign} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Nombre del evento / campaña
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Subtítulo / horario
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Ej: Sábado 12:30 hs — Club Barrio Sur"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Fecha del evento
              </label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-stone-600 mb-1">
                <MapPin className="w-3.5 h-3.5 text-sky-600" />
                Ciudad / Localidad por defecto (para Google Maps)
              </label>
              <input
                type="text"
                value={cityContext}
                onChange={(e) => setCityContext(e.target.value)}
                placeholder="Ej: Córdoba, Argentina (se agrega automáticamente a cada dirección)"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500"
              />
            </div>
          </div>

          <div className="rounded-xl bg-amber-50/70 border border-amber-200/70 p-3.5">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 mb-3">
              <DollarSign className="w-3.5 h-3.5" />
              Lista de precios sugeridos (Empanadas)
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Docena Cocidas
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={prices.docenaCocida}
                  onChange={(e) => setPrices({ ...prices, docenaCocida: e.target.value })}
                  className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  ½ Docena Cocidas
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={prices.mediaDocenaCocida}
                  onChange={(e) => setPrices({ ...prices, mediaDocenaCocida: e.target.value })}
                  className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  Docena Crudas
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={prices.docenaCruda}
                  onChange={(e) => setPrices({ ...prices, docenaCruda: e.target.value })}
                  className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-stone-600 mb-1">
                  ½ Docena Crudas
                </label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={prices.mediaDocenaCruda}
                  onChange={(e) => setPrices({ ...prices, mediaDocenaCruda: e.target.value })}
                  className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-sm font-semibold"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm px-4 py-2 transition-colors cursor-pointer"
            >
              {savedFeedback ? (
                <>
                  <Check className="w-4 h-4" /> Guardado
                </>
              ) : (
                'Guardar configuración'
              )}
            </button>
          </div>
        </form>

        <hr className="border-stone-200" />

        {/* Organizers */}
        <div className="space-y-3">
          <h4 className="text-sm font-bold text-stone-800">Equipo Organizador y Repartidores</h4>
          <div className="flex flex-wrap gap-2">
            {organizers.map((org) => (
              <div
                key={org.id}
                className="inline-flex items-center gap-2 rounded-full bg-stone-100 border border-stone-200 pl-3 pr-2 py-1 text-xs"
              >
                <span className="font-semibold text-stone-800">{org.name}</span>
                <span className="text-stone-500">({org.role})</span>
                {organizers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveOrganizer(org.id)}
                    className="p-0.5 text-stone-400 hover:text-rose-600 transition-colors cursor-pointer"
                    title="Quitar organizador"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={handleAddOrg} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
              placeholder="Nombre del organizador / repartidor"
              className="flex-1 rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
            <input
              type="text"
              value={newOrgRole}
              onChange={(e) => setNewOrgRole(e.target.value)}
              placeholder="Rol (ej: Compras, Repartidor)"
              className="sm:w-44 rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-semibold px-3.5 py-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" /> Sumar
            </button>
          </form>
        </div>

        <hr className="border-stone-200" />

        {/* Backup & Reset */}
        <div className="space-y-3">
          <h4 className="text-sm font-bold text-stone-800">Respaldo y Datos de Ejemplo</h4>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold px-3 py-2 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Exportar respaldo JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold px-3 py-2 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Importar JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                onResetDemo();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold px-3 py-2 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> Cargar ejemplo empanadas
            </button>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold px-3 py-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Empezar en blanco
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClearCampaign(name);
                  setConfirmClear(false);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold px-3 py-2 cursor-pointer"
              >
                Confirmar borrar pedidos e insumos
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
