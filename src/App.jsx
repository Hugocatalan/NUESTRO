import React, { useState, useMemo } from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  Users,
  Bike,
  Settings,
  UtensilsCrossed,
  CheckCircle2,
  HardDrive,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import { useBeneficioStore } from './hooks/useBeneficioStore';
import { DashboardView } from './components/DashboardView';
import { PurchasesView } from './components/PurchasesView';
import { OrdersView } from './components/OrdersView';
import { DeliveryView } from './components/DeliveryView';
import { SettingsModal } from './components/SettingsModal';
import { Modal } from './components/Modal';

const TABS = [
  { id: 'dashboard', label: 'Resumen', icon: LayoutDashboard },
  { id: 'purchases', label: 'Compras', icon: ShoppingBag },
  { id: 'orders', label: 'Pedidos', icon: Users },
  { id: 'delivery', label: 'Repartidor', icon: Bike },
];

export default function App() {
  const {
    state,
    syncStatus,
    updateCampaign,
    addOrganizer,
    removeOrganizer,
    addMaterial,
    markMaterialBought,
    revertMaterialToPending,
    updateMaterial,
    deleteMaterial,
    addOrder,
    updateOrder,
    deleteOrder,
    resetToDemoData,
    clearForNewCampaign,
    importState,
  } = useBeneficioStore();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [showSettings, setShowSettings] = useState(false);
  const [showNewSaleModal, setShowNewSaleModal] = useState(false);
  const [newSaleName, setNewSaleName] = useState('');

  const openNewSaleModal = () => {
    setNewSaleName(state.campaign.name || 'Venta de Empanadas a Beneficio');
    setShowNewSaleModal(true);
  };

  const handleConfirmNewSale = (e) => {
    e.preventDefault();
    clearForNewCampaign(newSaleName, 'Venta nueva — lista para cargar compras y pedidos');
    setShowNewSaleModal(false);
    setActiveTab('dashboard');
  };

  const badges = useMemo(() => {
    const pendingPurchases = state.materials.filter((m) => m.status === 'por_comprar').length;
    const pendingDeliveries = state.orders.filter(
      (o) => o.deliveryType === 'reparto' && o.deliveryStatus !== 'entregado' && o.deliveryStatus !== 'cancelado'
    ).length;
    const activeOrders = state.orders.filter((o) => o.deliveryStatus !== 'cancelado').length;
    return { pendingPurchases, pendingDeliveries, activeOrders };
  }, [state.materials, state.orders]);

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 pb-20 md:pb-8">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Brand & Campaign */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-stone-900 truncate leading-tight">
                {state.campaign.name}
              </h1>
              <p className="text-[11px] text-stone-500 truncate">
                {state.campaign.subtitle || 'Gestión de Ventas a Beneficio'}
              </p>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 bg-stone-100/90 p-1 rounded-2xl">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const badgeCount =
                tab.id === 'purchases'
                  ? badges.pendingPurchases
                  : tab.id === 'delivery'
                    ? badges.pendingDeliveries
                    : tab.id === 'orders'
                      ? badges.activeOrders
                      : 0;

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-amber-600' : 'text-stone-400'}`} />
                  <span>{tab.label}</span>
                  {badgeCount > 0 && (
                    <span
                      className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                        tab.id === 'delivery'
                          ? 'bg-sky-100 text-sky-800'
                          : tab.id === 'purchases'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span
              className="hidden lg:inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-500"
              title="Los cambios se guardan automáticamente"
            >
              {syncStatus === 'synced' ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Guardado
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5 text-amber-600" /> Local
                </>
              )}
            </span>
            <button
              type="button"
              onClick={openNewSaleModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2.5 sm:px-3 py-2 text-xs font-bold text-rose-700 transition-colors cursor-pointer"
              title="Borrar todo y empezar una venta nueva"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Nueva venta</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 px-2.5 sm:px-3 py-2 text-xs font-bold text-stone-700 transition-colors cursor-pointer"
              title="Configuración, precios y respaldos"
            >
              <Settings className="w-4 h-4 text-stone-500" />
              <span className="hidden sm:inline">Configurar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5 sm:py-6">
        {activeTab === 'dashboard' && (
          <DashboardView
            state={state}
            onNavigate={setActiveTab}
            onStartNewSale={openNewSaleModal}
          />
        )}

        {activeTab === 'purchases' && (
          <PurchasesView
            materials={state.materials}
            organizers={state.organizers}
            onAddMaterial={addMaterial}
            onMarkBought={markMaterialBought}
            onRevertToPending={revertMaterialToPending}
            onUpdateMaterial={updateMaterial}
            onDeleteMaterial={deleteMaterial}
            onAddOrganizer={addOrganizer}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersView
            orders={state.orders}
            organizers={state.organizers}
            campaign={state.campaign}
            onAddOrder={addOrder}
            onUpdateOrder={updateOrder}
            onDeleteOrder={deleteOrder}
          />
        )}

        {activeTab === 'delivery' && (
          <DeliveryView
            orders={state.orders}
            organizers={state.organizers}
            campaign={state.campaign}
            onUpdateOrder={updateOrder}
            onUpdateCampaign={updateCampaign}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200 px-2 py-1.5">
        <div className="grid grid-cols-4 gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const badgeCount =
              tab.id === 'purchases'
                ? badges.pendingPurchases
                : tab.id === 'delivery'
                  ? badges.pendingDeliveries
                  : 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors cursor-pointer ${
                  isActive ? 'text-amber-700 bg-amber-50' : 'text-stone-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-bold mt-0.5">{tab.label}</span>
                {badgeCount > 0 && (
                  <span className="absolute top-1 right-3 min-w-[16px] h-4 px-1 rounded-full bg-amber-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Settings Modal */}
      <SettingsModal
        open={showSettings}
        onClose={() => setShowSettings(false)}
        state={state}
        onUpdateCampaign={updateCampaign}
        onAddOrganizer={addOrganizer}
        onRemoveOrganizer={removeOrganizer}
        onResetDemo={resetToDemoData}
        onClearCampaign={clearForNewCampaign}
        onImportState={importState}
      />

      {/* Modal: Clear all and start a new sale */}
      <Modal
        open={showNewSaleModal}
        onClose={() => setShowNewSaleModal(false)}
        title="Borrar todo y empezar una venta nueva"
        subtitle="Limpiá los datos de ejemplo o de la venta anterior para arrancar de cero"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmNewSale} className="space-y-4">
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5 text-xs text-rose-900">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Esto va a borrar todos los insumos, pedidos y movimientos cargados.</p>
              <p className="text-rose-800/90">
                Se mantienen tu equipo (<strong>{state.organizers.map((o) => o.name).join(', ')}</strong>), los precios y la ciudad para Google Maps.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Nombre de la nueva venta
            </label>
            <input
              type="text"
              required
              autoFocus
              value={newSaleName}
              onChange={(e) => setNewSaleName(e.target.value)}
              placeholder="Ej: Venta de Empanadas — Sábado 10/01"
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowNewSaleModal(false)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-600 hover:bg-stone-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-sm font-extrabold shadow-xs cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Sí, borrar todo y empezar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
