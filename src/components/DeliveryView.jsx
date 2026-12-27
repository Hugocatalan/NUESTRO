import React, { useState, useMemo } from 'react';
import {
  Navigation,
  MapPin,
  Phone,
  MessageCircle,
  CheckCircle2,
  Truck,
  AlertTriangle,
  Flame,
  Snowflake,
  DollarSign,
  StickyNote,
  ExternalLink,
  Check,
  Clock,
} from 'lucide-react';
import { PAYMENT_METHODS } from '../data/initialData';
import {
  formatCurrency,
  formatItemLabel,
  cleanPhoneForWhatsApp,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsMultiStopUrl,
  formatDateTime,
} from '../utils/formatters';
import { Modal } from './Modal';

const STATUS_PRIORITY = {
  en_camino: 0,
  pendiente: 1,
  no_estaba: 2,
  entregado: 3,
  cancelado: 4,
};

export function DeliveryView({ orders, organizers, campaign, onUpdateOrder }) {
  const [selectedDriver, setSelectedDriver] = useState('todos');
  const [showCompleted, setShowCompleted] = useState(true);
  const [includePickup, setIncludePickup] = useState(false);

  // Delivery action modal
  const [activeOrder, setActiveOrder] = useState(null);
  const [actionForm, setActionForm] = useState({
    deliveryStatus: 'entregado',
    paymentStatus: 'cobrado',
    paidAmount: '',
    paymentMethod: 'Efectivo',
    deliveryNotes: '',
    driverName: '',
  });

  const driverNames = useMemo(() => {
    const set = new Set(organizers.map((o) => o.name));
    orders.forEach((o) => {
      if (o.assignedDriver) set.add(o.assignedDriver);
    });
    return Array.from(set);
  }, [organizers, orders]);

  const deliveryOrders = useMemo(() => {
    return orders
      .filter((o) => o.deliveryStatus !== 'cancelado')
      .filter((o) => (includePickup ? true : o.deliveryType === 'reparto'))
      .filter((o) =>
        selectedDriver === 'todos'
          ? true
          : !o.assignedDriver || o.assignedDriver === selectedDriver
      )
      .sort((a, b) => {
        const pa = STATUS_PRIORITY[a.deliveryStatus] ?? 9;
        const pb = STATUS_PRIORITY[b.deliveryStatus] ?? 9;
        if (pa !== pb) return pa - pb;
        return (a.orderNumber || 0) - (b.orderNumber || 0);
      });
  }, [orders, includePickup, selectedDriver]);

  const visibleOrders = useMemo(() => {
    return showCompleted
      ? deliveryOrders
      : deliveryOrders.filter((o) => o.deliveryStatus !== 'entregado');
  }, [deliveryOrders, showCompleted]);

  const routeStats = useMemo(() => {
    const pendingStops = deliveryOrders.filter(
      (o) => o.deliveryType === 'reparto' && o.deliveryStatus !== 'entregado'
    );
    const delivered = deliveryOrders.filter((o) => o.deliveryStatus === 'entregado');
    const amountToCollect = deliveryOrders
      .filter((o) => o.deliveryStatus !== 'cancelado')
      .reduce((sum, o) => sum + Math.max(0, (Number(o.totalAmount) || 0) - (Number(o.paidAmount) || 0)), 0);
    const collectedOnDelivered = delivered.reduce((sum, o) => sum + (Number(o.paidAmount) || 0), 0);

    const multiStopUrl = buildGoogleMapsMultiStopUrl(
      pendingStops.map((o) => o.address),
      campaign.cityContext
    );

    return {
      total: deliveryOrders.length,
      pendingCount: pendingStops.length,
      deliveredCount: delivered.length,
      amountToCollect,
      collectedOnDelivered,
      multiStopUrl,
    };
  }, [deliveryOrders, campaign.cityContext]);

  const openResolutionModal = (order, presetDeliveryStatus = null) => {
    const defaultDriver =
      selectedDriver !== 'todos'
        ? selectedDriver
        : order.assignedDriver ||
          organizers.find((o) => o.role.toLowerCase().includes('repart'))?.name ||
          organizers[0]?.name ||
          'Repartidor';

    setActiveOrder(order);
    setActionForm({
      deliveryStatus: presetDeliveryStatus || (order.deliveryStatus === 'pendiente' || order.deliveryStatus === 'en_camino' ? 'entregado' : order.deliveryStatus),
      paymentStatus: order.paymentStatus === 'cobrado' ? 'cobrado' : 'cobrado',
      paidAmount: String(order.totalAmount || 0),
      paymentMethod: order.paymentMethod || 'Efectivo',
      deliveryNotes: order.deliveryNotes || '',
      driverName: defaultDriver,
    });
  };

  const handleSaveDeliveryUpdate = (e) => {
    e.preventDefault();
    if (!activeOrder) return;

    const total = Number(activeOrder.totalAmount) || 0;
    const paidAmount =
      actionForm.paymentStatus === 'cobrado'
        ? total
        : actionForm.paymentStatus === 'parcial'
          ? Number(actionForm.paidAmount) || 0
          : 0;

    const statusLabels = {
      entregado: 'Entregado',
      en_camino: 'En camino',
      no_estaba: 'No estaba / Reprogramar',
      pendiente: 'Pendiente',
    };

    const payDetail =
      actionForm.paymentStatus === 'cobrado'
        ? `Cobrado ${formatCurrency(total)} (${actionForm.paymentMethod})`
        : actionForm.paymentStatus === 'parcial'
          ? `Pago parcial ${formatCurrency(paidAmount)} (${actionForm.paymentMethod})`
          : 'Sin cobrar aún';

    const detail = `${statusLabels[actionForm.deliveryStatus] || actionForm.deliveryStatus} · ${payDetail}${
      actionForm.deliveryNotes.trim() ? ` · Nota: "${actionForm.deliveryNotes.trim()}"` : ''
    }`;

    onUpdateOrder(
      activeOrder.id,
      {
        deliveryStatus: actionForm.deliveryStatus,
        paymentStatus: actionForm.paymentStatus,
        paidAmount,
        paymentMethod: actionForm.paymentStatus !== 'pendiente' ? actionForm.paymentMethod : '',
        deliveryNotes: actionForm.deliveryNotes.trim(),
        assignedDriver: actionForm.driverName || activeOrder.assignedDriver,
      },
      actionForm.driverName || 'Repartidor',
      detail
    );

    setActiveOrder(null);
  };

  const handleQuickEnCamino = (order) => {
    const actor =
      selectedDriver !== 'todos'
        ? selectedDriver
        : order.assignedDriver || 'Repartidor';
    onUpdateOrder(
      order.id,
      { deliveryStatus: 'en_camino', assignedDriver: actor },
      actor,
      'Marcado como En camino'
    );
  };

  return (
    <div className="space-y-5">
      {/* Header + Multi-stop Google Maps Route */}
      <div className="rounded-2xl bg-gradient-to-br from-sky-700 to-indigo-800 text-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 px-2.5 py-0.5 rounded-full text-sky-100">
              <Truck className="w-3.5 h-3.5" /> Modo Repartidor
            </span>
            <h2 className="text-xl font-extrabold mt-1.5">Hoja de Ruta y Entregas</h2>
            <p className="text-xs text-sky-100/90 mt-0.5">
              Seguí cada dirección con Google Maps y registrá entrega, cobro o cualquier novedad
            </p>
          </div>

          {routeStats.multiStopUrl ? (
            <a
              href={routeStats.multiStopUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white text-sky-900 hover:bg-sky-50 font-extrabold text-sm px-4 py-3 shadow-sm transition-colors shrink-0"
            >
              <Navigation className="w-4 h-4 text-sky-600" />
              Abrir ruta en Google Maps ({Math.min(routeStats.pendingCount, 10)})
              <ExternalLink className="w-3.5 h-3.5 opacity-60" />
            </a>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/20 border border-emerald-300/30 px-4 py-2.5 text-xs font-bold text-emerald-100">
              <CheckCircle2 className="w-4 h-4" /> ¡Todas las entregas completadas!
            </div>
          )}
        </div>

        {/* Route Metrics */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-white/10 backdrop-blur-xs p-2.5 sm:p-3">
            <p className="text-[10px] sm:text-[11px] text-sky-100">Progreso</p>
            <p className="text-base sm:text-lg font-extrabold mt-0.5">
              {routeStats.deliveredCount} / {routeStats.total}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 backdrop-blur-xs p-2.5 sm:p-3 min-w-0">
            <p className="text-[10px] sm:text-[11px] text-sky-100 truncate">Falta cobrar</p>
            <p className="text-sm sm:text-lg font-extrabold text-amber-300 mt-0.5 truncate">
              {formatCurrency(routeStats.amountToCollect)}
            </p>
          </div>
          <div className="rounded-xl bg-white/10 backdrop-blur-xs p-2.5 sm:p-3">
            <p className="text-[10px] sm:text-[11px] text-sky-100">Pendientes</p>
            <p className="text-base sm:text-lg font-extrabold mt-0.5">{routeStats.pendingCount}</p>
          </div>
        </div>
      </div>

      {/* Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white p-3 rounded-2xl border border-stone-200/90">
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-stone-600">Repartidor:</label>
          <select
            value={selectedDriver}
            onChange={(e) => setSelectedDriver(e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-bold text-stone-800"
          >
            <option value="todos">Todos los envíos</option>
            {driverNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-1.5 font-semibold text-stone-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={(e) => setShowCompleted(e.target.checked)}
              className="rounded accent-sky-600"
            />
            Mostrar entregados
          </label>
          <label className="inline-flex items-center gap-1.5 font-semibold text-stone-600 cursor-pointer">
            <input
              type="checkbox"
              checked={includePickup}
              onChange={(e) => setIncludePickup(e.target.checked)}
              className="rounded accent-sky-600"
            />
            Incluir retiros en sede
          </label>
        </div>
      </div>

      {/* Delivery Cards List */}
      {visibleOrders.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-stone-300 p-10 text-center">
          <p className="text-sm font-bold text-stone-700">No hay entregas pendientes en esta vista</p>
          <p className="text-xs text-stone-500 mt-1">
            Activá &ldquo;Mostrar entregados&rdquo; o cargá pedidos con envío en la pestaña Pedidos.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visibleOrders.map((order, idx) => {
            const isDelivered = order.deliveryStatus === 'entregado';
            const isOnWay = order.deliveryStatus === 'en_camino';
            const isNoEstaba = order.deliveryStatus === 'no_estaba';
            const balanceDue = Math.max(0, (Number(order.totalAmount) || 0) - (Number(order.paidAmount) || 0));
            const mapsUrl = buildGoogleMapsDirectionsUrl(order.address, campaign.cityContext);
            const waPhone = cleanPhoneForWhatsApp(order.phone);
            const waText = encodeURIComponent(
              `¡Hola ${order.customerName}! Ya salimos para entregarte tu pedido #${order.orderNumber} de ${campaign.name}.`
            );

            return (
              <div
                key={order.id}
                className={`rounded-2xl border p-4 sm:p-5 transition-all ${
                  isDelivered
                    ? 'bg-emerald-50/40 border-emerald-200/80 opacity-90'
                    : isOnWay
                      ? 'bg-white border-sky-400 ring-2 ring-sky-500/15 shadow-sm'
                      : isNoEstaba
                        ? 'bg-rose-50/40 border-rose-200'
                        : 'bg-white border-stone-200/90 shadow-2xs'
                }`}
              >
                {/* Header Row: Stop number + Client + Payment Callout */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 ${
                        isDelivered
                          ? 'bg-emerald-600 text-white'
                          : isOnWay
                            ? 'bg-sky-600 text-white'
                            : 'bg-stone-900 text-white'
                      }`}
                    >
                      {isDelivered ? <Check className="w-5 h-5" /> : idx + 1}
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base sm:text-lg font-extrabold text-stone-900 leading-tight">
                          {order.address}
                        </h3>
                        {isOnWay && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-bold">
                            En camino
                          </span>
                        )}
                        {isDelivered && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                            Entregado
                          </span>
                        )}
                        {isNoEstaba && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold">
                            No estaba
                          </span>
                        )}
                      </div>
                      {order.addressNotes && (
                        <p className="text-xs font-semibold text-sky-800 mt-0.5">
                          Ref: {order.addressNotes}
                        </p>
                      )}
                      <p className="text-xs text-stone-500 mt-0.5">
                        Cliente: <strong className="text-stone-800">{order.customerName}</strong> · Pedido #
                        {order.orderNumber}
                      </p>
                    </div>
                  </div>

                  {/* Big Payment Callout */}
                  <div
                    className={`rounded-xl px-3.5 py-2 text-left sm:text-right shrink-0 border ${
                      balanceDue > 0
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    }`}
                  >
                    {balanceDue > 0 ? (
                      <>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                          Cobrar al entregar
                        </p>
                        <p className="text-lg font-extrabold">{formatCurrency(balanceDue)}</p>
                        {order.paidAmount > 0 && (
                          <p className="text-[10px] text-amber-800">
                            Ya abonó {formatCurrency(order.paidAmount)}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                          Ya pagado
                        </p>
                        <p className="text-sm font-extrabold">
                          {formatCurrency(order.totalAmount)}
                        </p>
                        {order.paymentMethod && (
                          <p className="text-[10px] text-emerald-700">{order.paymentMethod}</p>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* What to hand over (huge legible badges) */}
                <div className="mt-3.5 rounded-xl bg-stone-50 border border-stone-200/80 p-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400 mb-1.5">
                    Entregar en esta dirección:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(order.items || []).map((it) => (
                      <span
                        key={it.id}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-extrabold border ${
                          it.state === 'cocidas'
                            ? 'bg-amber-100/80 border-amber-300 text-amber-950'
                            : 'bg-sky-100/80 border-sky-300 text-sky-950'
                        }`}
                      >
                        {it.state === 'cocidas' ? (
                          <Flame className="w-4 h-4 text-amber-600" />
                        ) : (
                          <Snowflake className="w-4 h-4 text-sky-600" />
                        )}
                        {formatItemLabel(it)}
                      </span>
                    ))}
                  </div>
                  {order.orderNotes && (
                    <p className="text-xs text-stone-700 mt-2 bg-white rounded-lg px-2.5 py-1.5 border border-stone-200/80">
                      <strong>Nota del pedido:</strong> {order.orderNotes}
                    </p>
                  )}
                  {order.deliveryNotes && (
                    <p className="text-xs text-sky-900 mt-1.5 bg-sky-50 rounded-lg px-2.5 py-1.5 border border-sky-200/80">
                      <strong>Observación repartidor:</strong> {order.deliveryNotes}
                    </p>
                  )}
                </div>

                {/* Primary Mobile Action Buttons */}
                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  {order.deliveryType === 'reparto' && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs sm:text-sm px-4 py-2.5 shadow-2xs transition-colors"
                    >
                      <MapPin className="w-4 h-4" /> Ir con Google Maps
                    </a>
                  )}

                  {order.phone && (
                    <a
                      href={`tel:${order.phone}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-bold text-xs px-3 py-2.5"
                    >
                      <Phone className="w-4 h-4" /> Llamar
                    </a>
                  )}

                  {waPhone && (
                    <a
                      href={`https://wa.me/${waPhone}?text=${waText}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs px-3 py-2.5"
                    >
                      <MessageCircle className="w-4 h-4" /> Avisar
                    </a>
                  )}

                  <div className="flex-1" />

                  {!isDelivered && !isOnWay && (
                    <button
                      type="button"
                      onClick={() => handleQuickEnCamino(order)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 font-bold text-xs px-3 py-2.5 cursor-pointer"
                    >
                      <Truck className="w-4 h-4" /> Voy en camino
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openResolutionModal(order)}
                    className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl font-extrabold text-xs sm:text-sm px-4 py-2.5 shadow-2xs transition-colors cursor-pointer ${
                      isDelivered
                        ? 'border border-stone-300 bg-white hover:bg-stone-50 text-stone-700'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {isDelivered ? (
                      <>
                        <StickyNote className="w-4 h-4" /> Editar entrega / nota
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" /> Registrar entrega / cobro
                      </>
                    )}
                  </button>
                </div>

                {order.deliveredAt && (
                  <p className="mt-2.5 text-[11px] text-emerald-700 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Entregado el {formatDateTime(order.deliveredAt)}
                    {order.assignedDriver ? ` por ${order.assignedDriver}` : ''}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Delivery Resolution (Entregó, Cobró, Observaciones) */}
      <Modal
        open={Boolean(activeOrder)}
        onClose={() => setActiveOrder(null)}
        title={activeOrder ? `Registrar Entrega — #${activeOrder.orderNumber}` : 'Registrar Entrega'}
        subtitle={activeOrder ? `${activeOrder.customerName} · ${activeOrder.address}` : ''}
      >
        {activeOrder && (
          <form onSubmit={handleSaveDeliveryUpdate} className="space-y-4">
            {/* Delivery Status */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                ¿Qué pasó con la entrega?
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'entregado', label: 'Entregado', icon: CheckCircle2, active: 'bg-emerald-600 text-white border-emerald-600' },
                  { id: 'no_estaba', label: 'No estaba / Reprogramar', icon: AlertTriangle, active: 'bg-rose-600 text-white border-rose-600' },
                  { id: 'en_camino', label: 'En camino', icon: Truck, active: 'bg-sky-600 text-white border-sky-600' },
                  { id: 'pendiente', label: 'Dejar pendiente', icon: Clock, active: 'bg-stone-800 text-white border-stone-800' },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const selected = actionForm.deliveryStatus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setActionForm({ ...actionForm, deliveryStatus: opt.id })}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                        selected
                          ? opt.active
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Payment Status */}
            <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-950">
                  <DollarSign className="w-4 h-4 text-amber-700" /> Estado del cobro
                </span>
                <span className="text-sm font-extrabold text-stone-900">
                  Total: {formatCurrency(activeOrder.totalAmount)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'cobrado', label: 'Cobrado' },
                  { id: 'parcial', label: 'Parcial' },
                  { id: 'pendiente', label: 'Sin cobrar' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setActionForm({
                        ...actionForm,
                        paymentStatus: p.id,
                        paidAmount:
                          p.id === 'cobrado'
                            ? String(activeOrder.totalAmount)
                            : p.id === 'pendiente'
                              ? '0'
                              : actionForm.paidAmount,
                      })
                    }
                    className={`rounded-lg py-2 text-xs font-bold border cursor-pointer ${
                      actionForm.paymentStatus === p.id
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-white text-stone-700 border-amber-200'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {actionForm.paymentStatus !== 'pendiente' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      ¿Cómo pagó?
                    </label>
                    <select
                      value={actionForm.paymentMethod}
                      onChange={(e) =>
                        setActionForm({ ...actionForm, paymentMethod: e.target.value })
                      }
                      className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-2 text-xs font-bold"
                    >
                      {PAYMENT_METHODS.slice(0, 4).map((pm) => (
                        <option key={pm} value={pm}>
                          {pm}
                        </option>
                      ))}
                    </select>
                  </div>

                  {actionForm.paymentStatus === 'parcial' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Monto cobrado ($)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={activeOrder.totalAmount}
                        value={actionForm.paidAmount}
                        onChange={(e) =>
                          setActionForm({ ...actionForm, paidAmount: e.target.value })
                        }
                        className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-2 text-xs font-extrabold"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Driver */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Repartidor que registra
              </label>
              <select
                value={actionForm.driverName}
                onChange={(e) => setActionForm({ ...actionForm, driverName: e.target.value })}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-medium"
              >
                {driverNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>

            {/* Freeform notes ("lo que sea necesario") */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Observaciones / Lo que sea necesario anotar
              </label>
              <textarea
                rows={3}
                value={actionForm.deliveryNotes}
                onChange={(e) => setActionForm({ ...actionForm, deliveryNotes: e.target.value })}
                placeholder="Ej: Dejó con la vecina del 2A, paga por transferencia a la tarde, quedó debiendo $1.000 de vuelto..."
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveOrder(null)}
                className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-600 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 text-sm font-extrabold shadow-xs cursor-pointer"
              >
                Guardar registro
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
