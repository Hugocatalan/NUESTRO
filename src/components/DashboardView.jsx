import React, { useMemo } from 'react';
import {
  TrendingUp,
  ShoppingBag,
  Users,
  Bike,
  Flame,
  Snowflake,
  Wallet,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import {
  formatCurrency,
  formatDateTime,
  calculateItemUnits,
  formatDozens,
} from '../utils/formatters';

export function DashboardView({ state, onNavigate, onStartNewSale }) {
  const { materials, orders, organizers, activityLog } = state;

  const stats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.deliveryStatus !== 'cancelado');

    const totalExpectedRevenue = activeOrders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
    const totalCollected = activeOrders.reduce((s, o) => s + (Number(o.paidAmount) || 0), 0);
    const totalPendingCollection = Math.max(0, totalExpectedRevenue - totalCollected);

    const boughtMaterials = materials.filter((m) => m.status === 'comprado');
    const pendingMaterials = materials.filter((m) => m.status === 'por_comprar');
    const totalSpent = boughtMaterials.reduce((s, m) => s + (Number(m.actualCost) || 0), 0);
    const estimatedRemainingCost = pendingMaterials.reduce(
      (s, m) => s + (Number(m.estimatedCost) || 0),
      0
    );

    const netCashProfit = totalCollected - totalSpent;
    const projectedProfit = totalExpectedRevenue - (totalSpent + estimatedRemainingCost);

    let unitsCocidas = 0;
    let unitsCrudas = 0;
    activeOrders.forEach((order) => {
      (order.items || []).forEach((item) => {
        const units = calculateItemUnits(item);
        if (item.state === 'cocidas') unitsCocidas += units;
        else unitsCrudas += units;
      });
    });

    const deliveryOrders = activeOrders.filter((o) => o.deliveryType === 'reparto');
    const deliveredCount = deliveryOrders.filter((o) => o.deliveryStatus === 'entregado').length;
    const pendingDeliveries = deliveryOrders.filter((o) => o.deliveryStatus !== 'entregado').length;

    // Spend by organizer
    const byOrganizerMap = new Map();
    organizers.forEach((org) => {
      byOrganizerMap.set(org.name, { name: org.name, role: org.role, spent: 0, count: 0 });
    });
    boughtMaterials.forEach((m) => {
      const key = m.boughtByName || 'Sin asignar';
      const current = byOrganizerMap.get(key) || { name: key, role: 'Organizador', spent: 0, count: 0 };
      current.spent += Number(m.actualCost) || 0;
      current.count += 1;
      byOrganizerMap.set(key, current);
    });
    const organizerBreakdown = Array.from(byOrganizerMap.values()).sort((a, b) => b.spent - a.spent);

    return {
      activeOrdersCount: activeOrders.length,
      totalExpectedRevenue,
      totalCollected,
      totalPendingCollection,
      boughtCount: boughtMaterials.length,
      pendingCount: pendingMaterials.length,
      totalSpent,
      estimatedRemainingCost,
      netCashProfit,
      projectedProfit,
      unitsCocidas,
      unitsCrudas,
      totalUnits: unitsCocidas + unitsCrudas,
      deliveryTotal: deliveryOrders.length,
      deliveredCount,
      pendingDeliveries,
      organizerBreakdown,
    };
  }, [materials, orders, organizers]);

  return (
    <div className="space-y-6">
      {/* Top Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-white border border-stone-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Recaudado (Cobrado)</span>
            <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-stone-900 mt-2">
            {formatCurrency(stats.totalCollected)}
          </p>
          <p className="text-xs text-stone-500 mt-1">
            De <span className="font-semibold text-stone-700">{formatCurrency(stats.totalExpectedRevenue)}</span> en pedidos
            {stats.totalPendingCollection > 0 && (
              <span className="text-amber-700 font-medium"> · Falta {formatCurrency(stats.totalPendingCollection)}</span>
            )}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Gastado en Compras</span>
            <span className="p-1.5 rounded-lg bg-rose-50 text-rose-600">
              <ShoppingBag className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-stone-900 mt-2">
            {formatCurrency(stats.totalSpent)}
          </p>
          <p className="text-xs text-stone-500 mt-1">
            {stats.boughtCount} comprados ·{' '}
            <span className="font-semibold text-amber-700">{stats.pendingCount} por comprar</span>
            {stats.estimatedRemainingCost > 0 && ` (~${formatCurrency(stats.estimatedRemainingCost)})`}
          </p>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-amber-600 to-orange-600 text-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-100">
            <span>Balance Actual (Caja)</span>
            <span className="p-1.5 rounded-lg bg-white/15 text-white">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold mt-2">{formatCurrency(stats.netCashProfit)}</p>
          <p className="text-xs text-amber-100 mt-1">
            Ganancia proyectada:{' '}
            <span className="font-bold text-white">{formatCurrency(stats.projectedProfit)}</span>
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200/90 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
            <span>Entregas a Domicilio</span>
            <span className="p-1.5 rounded-lg bg-sky-50 text-sky-600">
              <Bike className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-stone-900 mt-2">
            {stats.deliveredCount}{' '}
            <span className="text-base font-semibold text-stone-400">/ {stats.deliveryTotal}</span>
          </p>
          <div className="mt-2 h-2 w-full rounded-full bg-stone-100 overflow-hidden">
            <div
              className="h-full bg-sky-500 rounded-full transition-all"
              style={{
                width: stats.deliveryTotal
                  ? `${Math.round((stats.deliveredCount / stats.deliveryTotal) * 100)}%`
                  : '0%',
              }}
            />
          </div>
        </div>
      </div>

      {/* Production Summary + Quick Access */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-stone-200/90 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-stone-900">Producción de Empanadas</h2>
              <p className="text-xs text-stone-500">
                Totales calculados automáticamente según los pedidos activos ({stats.activeOrdersCount} clientes)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
            >
              Ver pedidos <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-stone-50 border border-stone-200/80 p-3.5">
              <p className="text-xs font-semibold text-stone-500">Total a preparar</p>
              <p className="text-2xl font-extrabold text-stone-900 mt-1">
                {formatDozens(stats.totalUnits)} <span className="text-sm font-semibold text-stone-500">doc.</span>
              </p>
              <p className="text-xs text-stone-500 mt-0.5">{stats.totalUnits} empanadas en total</p>
            </div>

            <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <Flame className="w-3.5 h-3.5" /> Cocidas
              </p>
              <p className="text-2xl font-extrabold text-amber-950 mt-1">
                {formatDozens(stats.unitsCocidas)}{' '}
                <span className="text-sm font-semibold text-amber-700">doc.</span>
              </p>
              <p className="text-xs text-amber-800/80 mt-0.5">{stats.unitsCocidas} unidades</p>
            </div>

            <div className="rounded-xl bg-sky-50/70 border border-sky-200/80 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-sky-800">
                <Snowflake className="w-3.5 h-3.5" /> Crudas
              </p>
              <p className="text-2xl font-extrabold text-sky-950 mt-1">
                {formatDozens(stats.unitsCrudas)}{' '}
                <span className="text-sm font-semibold text-sky-700">doc.</span>
              </p>
              <p className="text-xs text-sky-800/80 mt-0.5">{stats.unitsCrudas} unidades</p>
            </div>
          </div>

          {/* Quick action shortcuts */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('purchases')}
              className="flex items-center justify-between rounded-xl border border-stone-200 hover:border-amber-300 hover:bg-amber-50/40 px-3.5 py-2.5 text-left transition-colors cursor-pointer"
            >
              <div>
                <p className="text-xs font-bold text-stone-800">Lista de Compras</p>
                <p className="text-[11px] text-stone-500">{stats.pendingCount} insumos pendientes</p>
              </div>
              <ShoppingBag className="w-4 h-4 text-amber-600" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="flex items-center justify-between rounded-xl border border-stone-200 hover:border-amber-300 hover:bg-amber-50/40 px-3.5 py-2.5 text-left transition-colors cursor-pointer"
            >
              <div>
                <p className="text-xs font-bold text-stone-800">Clientes y Pedidos</p>
                <p className="text-[11px] text-stone-500">{stats.activeOrdersCount} pedidos activos</p>
              </div>
              <Users className="w-4 h-4 text-amber-600" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('delivery')}
              className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50/40 hover:bg-sky-50 px-3.5 py-2.5 text-left transition-colors cursor-pointer"
            >
              <div>
                <p className="text-xs font-bold text-sky-900">Modo Repartidor</p>
                <p className="text-[11px] text-sky-700">{stats.pendingDeliveries} entregas por hacer</p>
              </div>
              <Bike className="w-4 h-4 text-sky-600" />
            </button>
          </div>
        </div>

        {/* Organizer Expense Breakdown */}
        <div className="rounded-2xl bg-white border border-stone-200/90 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold text-stone-900">Gastos por Organizador</h2>
              <p className="text-xs text-stone-500">Para rendición y devolución</p>
            </div>
          </div>

          <div className="space-y-2.5 flex-1">
            {stats.organizerBreakdown.map((org) => (
              <div
                key={org.name}
                className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2.5 border border-stone-100"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-800 truncate">{org.name}</p>
                  <p className="text-[11px] text-stone-500">
                    {org.role} ·{' '}
                    {org.count === 0
                      ? 'Sin compras'
                      : `${org.count} ${org.count === 1 ? 'compra' : 'compras'}`}
                  </p>
                </div>
                <span
                  className={`text-sm font-bold ${org.spent > 0 ? 'text-stone-900' : 'text-stone-400'}`}
                >
                  {formatCurrency(org.spent)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Global Activity Audit Log */}
      <div className="rounded-2xl bg-white border border-stone-200/90 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-stone-400" />
            <h2 className="text-base font-bold text-stone-900">Registro de Movimientos</h2>
          </div>
          <span className="text-xs text-stone-400">Últimos {Math.min(activityLog.length, 10)} eventos</span>
        </div>

        {activityLog.length === 0 ? (
          <p className="text-sm text-stone-500 text-center py-6">
            Todavía no hay movimientos registrados.
          </p>
        ) : (
          <div className="divide-y divide-stone-100">
            {activityLog.slice(0, 10).map((entry) => (
              <div key={entry.id} className="py-2.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={`mt-0.5 p-1 rounded-full shrink-0 ${
                      entry.type === 'compra'
                        ? 'bg-amber-100 text-amber-700'
                        : entry.type === 'entrega'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-sky-100 text-sky-700'
                    }`}
                  >
                    {entry.type === 'entrega' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : entry.type === 'compra' ? (
                      <ShoppingBag className="w-3.5 h-3.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-stone-800">{entry.title}</p>
                    <p className="text-xs text-stone-500">{entry.detail}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] font-medium text-stone-400">
                    {formatDateTime(entry.date)}
                  </p>
                  {entry.by && <p className="text-[11px] text-stone-500">{entry.by}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Clear & Start New Sale Banner */}
      {onStartNewSale && (
        <div className="rounded-2xl bg-rose-50/70 border border-rose-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-rose-950">¿Querés arrancar una venta nueva desde cero?</p>
            <p className="text-xs text-rose-800/90 mt-0.5">
              Borrá todos los pedidos, compras y movimientos actuales (se mantienen Cami y Hugo, los precios y la ciudad).
            </p>
          </div>
          <button
            type="button"
            onClick={onStartNewSale}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold px-4 py-2.5 shadow-2xs transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Borrar todo y empezar venta nueva
          </button>
        </div>
      )}
    </div>
  );
}
