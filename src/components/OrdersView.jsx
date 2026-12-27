import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Phone,
  MapPin,
  Flame,
  Snowflake,
  Edit3,
  Trash2,
  History,
  MessageCircle,
  Bike,
  Store,
  CheckCircle2,
  Clock,
  Minus,
} from 'lucide-react';
import { FLAVOR_SUGGESTIONS, PAYMENT_METHODS } from '../data/initialData';
import {
  formatCurrency,
  formatDateTime,
  calculateItemUnits,
  formatDozens,
  formatItemLabel,
  getUnitPrice,
  generateId,
  cleanPhoneForWhatsApp,
  buildGoogleMapsSearchUrl,
} from '../utils/formatters';
import { Modal } from './Modal';

const DELIVERY_STATUS_META = {
  pendiente: { label: 'Pendiente', className: 'bg-stone-100 text-stone-700' },
  en_camino: { label: 'En camino', className: 'bg-sky-100 text-sky-800' },
  entregado: { label: 'Entregado', className: 'bg-emerald-100 text-emerald-800' },
  no_estaba: { label: 'No estaba', className: 'bg-rose-100 text-rose-800' },
  cancelado: { label: 'Cancelado', className: 'bg-stone-200 text-stone-500 line-through' },
};

const PAYMENT_STATUS_META = {
  pendiente: { label: 'Sin cobrar', className: 'bg-amber-100 text-amber-900' },
  parcial: { label: 'Pago parcial', className: 'bg-orange-100 text-orange-900' },
  cobrado: { label: 'Cobrado', className: 'bg-emerald-100 text-emerald-800' },
};

export function OrdersView({
  orders,
  organizers,
  campaign,
  onAddOrder,
  onUpdateOrder,
  onDeleteOrder,
}) {
  const [search, setSearch] = useState('');
  const [filterPayment, setFilterPayment] = useState('todos');
  const [filterDelivery, setFilterDelivery] = useState('todos');
  const [filterStateType, setFilterStateType] = useState('todos'); // 'todos' | 'cocidas' | 'crudas'

  const [showOrderModal, setShowOrderModal] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [historyOrder, setHistoryOrder] = useState(null);

  const createEmptyItem = (presentation = 'docena', state = 'cocidas') => ({
    id: generateId('it'),
    presentation,
    state,
    quantity: 1,
    flavor: 'Carne suave',
    unitPrice: getUnitPrice(presentation, state, campaign.prices),
  });

  const buildEmptyForm = () => ({
    customerName: '',
    phone: '',
    address: '',
    addressNotes: '',
    deliveryType: 'reparto',
    sellerName: organizers[0]?.name || '',
    assignedDriver: organizers.find((o) => o.role.toLowerCase().includes('repart'))?.name || '',
    items: [createEmptyItem('docena', 'cocidas')],
    paymentStatus: 'pendiente',
    paidAmount: '',
    paymentMethod: 'Efectivo',
    orderNotes: '',
  });

  const [form, setForm] = useState(buildEmptyForm);

  // Kitchen / production stats
  const production = useMemo(() => {
    const active = orders.filter((o) => o.deliveryStatus !== 'cancelado');
    let cocidas = 0;
    let crudas = 0;
    let reparto = 0;
    let retiro = 0;
    let totalAmount = 0;
    let totalCollected = 0;

    active.forEach((o) => {
      totalAmount += Number(o.totalAmount) || 0;
      totalCollected += Number(o.paidAmount) || 0;
      if (o.deliveryType === 'reparto') reparto += 1;
      else retiro += 1;
      (o.items || []).forEach((it) => {
        const u = calculateItemUnits(it);
        if (it.state === 'cocidas') cocidas += u;
        else crudas += u;
      });
    });

    return {
      count: active.length,
      cocidas,
      crudas,
      totalUnits: cocidas + crudas,
      reparto,
      retiro,
      totalAmount,
      totalCollected,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filterPayment !== 'todos' && o.paymentStatus !== filterPayment) return false;
      if (filterDelivery !== 'todos' && o.deliveryStatus !== filterDelivery) return false;
      if (filterStateType !== 'todos') {
        const hasType = (o.items || []).some((it) => it.state === filterStateType);
        if (!hasType) return false;
      }
      if (!q) return true;
      return (
        o.customerName.toLowerCase().includes(q) ||
        (o.phone || '').toLowerCase().includes(q) ||
        (o.address || '').toLowerCase().includes(q) ||
        String(o.orderNumber).includes(q)
      );
    });
  }, [orders, search, filterPayment, filterDelivery, filterStateType]);

  const formTotal = useMemo(() => {
    return form.items.reduce(
      (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0),
      0
    );
  }, [form.items]);

  const openNewOrder = () => {
    setEditingOrder(null);
    setForm(buildEmptyForm());
    setShowOrderModal(true);
  };

  const openEditOrder = (order) => {
    setEditingOrder(order);
    setForm({
      customerName: order.customerName,
      phone: order.phone || '',
      address: order.address || '',
      addressNotes: order.addressNotes || '',
      deliveryType: order.deliveryType || 'reparto',
      sellerName: order.sellerName || organizers[0]?.name || '',
      assignedDriver: order.assignedDriver || '',
      items: (order.items || []).map((it) => ({ ...it })),
      paymentStatus: order.paymentStatus || 'pendiente',
      paidAmount: order.paidAmount ? String(order.paidAmount) : '',
      paymentMethod: order.paymentMethod || 'Efectivo',
      orderNotes: order.orderNotes || '',
    });
    setShowOrderModal(true);
  };

  const updateItem = (itemId, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it) => {
        if (it.id !== itemId) return it;
        const next = { ...it, [field]: value };
        if (field === 'presentation' || field === 'state') {
          next.unitPrice = getUnitPrice(next.presentation, next.state, campaign.prices);
        }
        return next;
      }),
    }));
  };

  const addItemLine = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, createEmptyItem('media_docena', 'crudas')],
    }));
  };

  const removeItemLine = (itemId) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((it) => it.id !== itemId) : prev.items,
    }));
  };

  const handleSubmitOrder = (e) => {
    e.preventDefault();
    if (!form.customerName.trim()) return;
    if (form.deliveryType === 'reparto' && !form.address.trim()) return;

    const payload = {
      customerName: form.customerName.trim(),
      phone: form.phone.trim(),
      address: form.deliveryType === 'reparto' ? form.address.trim() : 'Retira en sede del evento',
      addressNotes: form.addressNotes.trim(),
      deliveryType: form.deliveryType,
      sellerName: form.sellerName || '',
      assignedDriver: form.deliveryType === 'reparto' ? form.assignedDriver : '',
      items: form.items.map((it) => ({
        ...it,
        quantity: Math.max(1, Number(it.quantity) || 1),
        unitPrice: Number(it.unitPrice) || 0,
      })),
      totalAmount: formTotal,
      paymentStatus: form.paymentStatus,
      paidAmount:
        form.paymentStatus === 'cobrado'
          ? formTotal
          : form.paymentStatus === 'parcial'
            ? Number(form.paidAmount) || 0
            : 0,
      paymentMethod: form.paymentStatus !== 'pendiente' ? form.paymentMethod : '',
      orderNotes: form.orderNotes.trim(),
    };

    if (editingOrder) {
      onUpdateOrder(editingOrder.id, payload, 'Organización', 'Pedido editado');
    } else {
      onAddOrder(payload);
    }
    setShowOrderModal(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-stone-900">Clientes y Pedidos</h2>
          <p className="text-xs text-stone-500">
            Cargá cada cliente con teléfono, dirección, docenas o medias docenas, crudas o cocidas
          </p>
        </div>
        <button
          type="button"
          onClick={openNewOrder}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm px-4 py-2.5 shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Nuevo pedido
        </button>
      </div>

      {/* Production Counter Banner */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-stone-200/90 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
            Total a elaborar
          </p>
          <p className="text-xl font-extrabold text-stone-900 mt-1">
            {formatDozens(production.totalUnits)} doc.
          </p>
          <p className="text-xs text-stone-500">
            {production.totalUnits} empanadas · {production.count} pedidos
          </p>
        </div>

        <div className="rounded-2xl bg-amber-50/80 border border-amber-200/90 p-3.5">
          <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-800">
            <Flame className="w-3.5 h-3.5" /> Cocidas
          </p>
          <p className="text-xl font-extrabold text-amber-950 mt-1">
            {formatDozens(production.cocidas)} doc.
          </p>
          <p className="text-xs text-amber-800/80">{production.cocidas} unidades</p>
        </div>

        <div className="rounded-2xl bg-sky-50/80 border border-sky-200/90 p-3.5">
          <p className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-sky-800">
            <Snowflake className="w-3.5 h-3.5" /> Crudas
          </p>
          <p className="text-xl font-extrabold text-sky-950 mt-1">
            {formatDozens(production.crudas)} doc.
          </p>
          <p className="text-xs text-sky-800/80">{production.crudas} unidades</p>
        </div>

        <div className="rounded-2xl bg-white border border-stone-200/90 p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
            Cobrado / Total
          </p>
          <p className="text-xl font-extrabold text-emerald-700 mt-1">
            {formatCurrency(production.totalCollected)}
          </p>
          <p className="text-xs text-stone-500">
            De {formatCurrency(production.totalAmount)} ({production.reparto} envíos · {production.retiro} retiros)
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row gap-2.5 bg-white p-3 rounded-2xl border border-stone-200/90">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, teléfono, dirección o #pedido..."
            className="w-full rounded-xl border border-stone-200 pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/30"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={filterStateType}
            onChange={(e) => setFilterStateType(e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700"
          >
            <option value="todos">Crudas y Cocidas</option>
            <option value="cocidas">Solo con Cocidas</option>
            <option value="crudas">Solo con Crudas</option>
          </select>

          <select
            value={filterDelivery}
            onChange={(e) => setFilterDelivery(e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700"
          >
            <option value="todos">Todas las entregas</option>
            <option value="pendiente">Pendientes</option>
            <option value="en_camino">En camino</option>
            <option value="entregado">Entregados</option>
            <option value="no_estaba">No estaba</option>
          </select>

          <select
            value={filterPayment}
            onChange={(e) => setFilterPayment(e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700"
          >
            <option value="todos">Todos los pagos</option>
            <option value="pendiente">Sin cobrar</option>
            <option value="parcial">Pago parcial</option>
            <option value="cobrado">Cobrados</option>
          </select>
        </div>
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-stone-300 p-10 text-center">
          <p className="text-sm font-semibold text-stone-700">No se encontraron pedidos</p>
          <p className="text-xs text-stone-500 mt-1">
            Probá limpiando los filtros o cargá un nuevo pedido.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredOrders.map((order) => {
            const dMeta = DELIVERY_STATUS_META[order.deliveryStatus] || DELIVERY_STATUS_META.pendiente;
            const pMeta = PAYMENT_STATUS_META[order.paymentStatus] || PAYMENT_STATUS_META.pendiente;
            const balanceDue = Math.max(0, (Number(order.totalAmount) || 0) - (Number(order.paidAmount) || 0));
            const waPhone = cleanPhoneForWhatsApp(order.phone);

            return (
              <div
                key={order.id}
                className="rounded-2xl bg-white border border-stone-200/90 p-4 shadow-2xs flex flex-col justify-between gap-3 hover:border-amber-300/80 transition-colors"
              >
                <div className="space-y-2.5">
                  {/* Top row */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-amber-700 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-lg">
                          #{order.orderNumber}
                        </span>
                        <h3 className="text-base font-bold text-stone-900">{order.customerName}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${dMeta.className}`}>
                          {dMeta.label}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${pMeta.className}`}>
                          {pMeta.label}
                          {order.paymentMethod ? ` · ${order.paymentMethod}` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-stone-100 text-stone-600">
                          {order.deliveryType === 'reparto' ? (
                            <>
                              <Bike className="w-3 h-3" /> Reparto
                            </>
                          ) : (
                            <>
                              <Store className="w-3 h-3" /> Retira
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-lg font-extrabold text-stone-900">
                        {formatCurrency(order.totalAmount)}
                      </p>
                      {balanceDue > 0 ? (
                        <p className="text-[11px] font-bold text-amber-700">
                          Resta {formatCurrency(balanceDue)}
                        </p>
                      ) : (
                        <p className="text-[11px] font-semibold text-emerald-700 flex items-center justify-end gap-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Saldado
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Items pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {(order.items || []).map((it) => (
                      <span
                        key={it.id}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold border ${
                          it.state === 'cocidas'
                            ? 'bg-amber-50 border-amber-200 text-amber-950'
                            : 'bg-sky-50 border-sky-200 text-sky-950'
                        }`}
                      >
                        {it.state === 'cocidas' ? (
                          <Flame className="w-3.5 h-3.5 text-amber-600" />
                        ) : (
                          <Snowflake className="w-3.5 h-3.5 text-sky-600" />
                        )}
                        {formatItemLabel(it)}
                      </span>
                    ))}
                  </div>

                  {/* Contact & Address */}
                  <div className="space-y-1 text-xs text-stone-600 bg-stone-50 rounded-xl p-2.5 border border-stone-100">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-1.5 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-stone-400 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-semibold text-stone-800">{order.address}</p>
                          {order.addressNotes && (
                            <p className="text-[11px] text-stone-500">{order.addressNotes}</p>
                          )}
                        </div>
                      </div>
                      {order.deliveryType === 'reparto' && order.address && (
                        <a
                          href={buildGoogleMapsSearchUrl(order.address, campaign.cityContext)}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 text-[11px] font-bold text-sky-700 hover:text-sky-800 underline"
                        >
                          Maps
                        </a>
                      )}
                    </div>

                    {order.phone && (
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-stone-200/60">
                        <span className="inline-flex items-center gap-1.5 text-stone-700 font-medium">
                          <Phone className="w-3.5 h-3.5 text-stone-400" />
                          {order.phone}
                        </span>
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${order.phone}`}
                            className="text-[11px] font-semibold text-stone-600 hover:text-stone-900"
                          >
                            Llamar
                          </a>
                          {waPhone && (
                            <a
                              href={`https://wa.me/${waPhone}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800"
                            >
                              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Notes */}
                  {(order.orderNotes || order.deliveryNotes) && (
                    <div className="space-y-1 text-xs">
                      {order.orderNotes && (
                        <p className="text-stone-600">
                          <span className="font-semibold text-stone-700">Nota pedido:</span>{' '}
                          {order.orderNotes}
                        </p>
                      )}
                      {order.deliveryNotes && (
                        <p className="text-sky-800 bg-sky-50/70 rounded-lg px-2.5 py-1.5 border border-sky-100">
                          <span className="font-bold">Repartidor:</span> {order.deliveryNotes}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer actions */}
                <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-stone-400 flex-wrap">
                    <Clock className="w-3 h-3" />
                    {order.sellerName && (
                      <span className="font-semibold text-stone-600">Vendió: {order.sellerName}</span>
                    )}
                    {order.assignedDriver && (
                      <span>· Reparte: {order.assignedDriver}</span>
                    )}
                    {!order.sellerName && !order.assignedDriver && formatDateTime(order.createdAt)}
                  </span>

                  <div className="flex items-center gap-1">
                    {order.paymentStatus !== 'cobrado' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateOrder(
                            order.id,
                            {
                              paymentStatus: 'cobrado',
                              paidAmount: order.totalAmount,
                              paymentMethod: order.paymentMethod || 'Efectivo',
                            },
                            'Organización',
                            `Cobro registrado (${formatCurrency(order.totalAmount)} - ${order.paymentMethod || 'Efectivo'})`
                          )
                        }
                        className="rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2.5 py-1.5 transition-colors cursor-pointer"
                      >
                        Marcar cobrado
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setHistoryOrder(order)}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
                      title="Historial del pedido"
                    >
                      <History className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditOrder(order)}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
                      title="Editar pedido"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteOrder(order.id)}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Eliminar pedido"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Add / Edit Order */}
      <Modal
        open={showOrderModal}
        onClose={() => setShowOrderModal(false)}
        title={editingOrder ? `Editar Pedido #${editingOrder.orderNumber}` : 'Nuevo Pedido de Empanadas'}
        subtitle="Podés combinar docenas y medias docenas, crudas y cocidas en el mismo pedido"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmitOrder} className="space-y-4">
          {/* Customer Info */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Nombre del cliente *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                placeholder="Ej: Laura González"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Teléfono / WhatsApp
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Ej: 3425123456"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Vendedor (quién tomó el pedido)
              </label>
              <select
                value={form.sellerName}
                onChange={(e) => setForm({ ...form, sellerName: e.target.value })}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-medium"
              >
                <option value="">Sin especificar</option>
                {organizers.map((org) => (
                  <option key={org.id} value={org.name}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Delivery Type */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setForm({ ...form, deliveryType: 'reparto' })}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl border py-2 text-xs font-bold transition-colors cursor-pointer ${
                form.deliveryType === 'reparto'
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
              }`}
            >
              <Bike className="w-4 h-4" /> Envío a domicilio (Reparto)
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, deliveryType: 'retiro' })}
              className={`flex-1 flex items-center justify-center gap-2 rounded-xl border py-2 text-xs font-bold transition-colors cursor-pointer ${
                form.deliveryType === 'retiro'
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
              }`}
            >
              <Store className="w-4 h-4" /> Retira en el lugar
            </button>
          </div>

          {form.deliveryType === 'reparto' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-sky-50/50 border border-sky-200/70 rounded-xl p-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Dirección para entrega / Google Maps *
                </label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Ej: Av. Colón 1450 (calle y altura)"
                  className="w-full rounded-xl border border-sky-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Referencias (timbre, portón, piso)
                </label>
                <input
                  type="text"
                  value={form.addressNotes}
                  onChange={(e) => setForm({ ...form, addressNotes: e.target.value })}
                  placeholder="Ej: Portón verde, timbre 2B"
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Repartidor asignado
                </label>
                <select
                  value={form.assignedDriver}
                  onChange={(e) => setForm({ ...form, assignedDriver: e.target.value })}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Sin asignar (cualquier repartidor)</option>
                  {organizers.map((org) => (
                    <option key={org.id} value={org.name}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Items Builder */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold uppercase tracking-wider text-stone-600">
                Detalle de Empanadas
              </label>
              <button
                type="button"
                onClick={addItemLine}
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Agregar otra variedad / estado
              </button>
            </div>

            {form.items.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-stone-400">Ítem #{idx + 1}</span>
                  {form.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItemLine(item.id)}
                      className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                    >
                      Quitar
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {/* Presentation */}
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                      Presentación
                    </label>
                    <select
                      value={item.presentation}
                      onChange={(e) => updateItem(item.id, 'presentation', e.target.value)}
                      className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                    >
                      <option value="docena">Docena (12)</option>
                      <option value="media_docena">Media docena (6)</option>
                    </select>
                  </div>

                  {/* State: Cocidas vs Crudas */}
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                      Preparación
                    </label>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => updateItem(item.id, 'state', 'cocidas')}
                        className={`rounded-lg py-1.5 text-[11px] font-bold border cursor-pointer ${
                          item.state === 'cocidas'
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white text-stone-600 border-stone-200'
                        }`}
                      >
                        Cocidas
                      </button>
                      <button
                        type="button"
                        onClick={() => updateItem(item.id, 'state', 'crudas')}
                        className={`rounded-lg py-1.5 text-[11px] font-bold border cursor-pointer ${
                          item.state === 'crudas'
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-white text-stone-600 border-stone-200'
                        }`}
                      >
                        Crudas
                      </button>
                    </div>
                  </div>

                  {/* Quantity */}
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                      Cantidad
                    </label>
                    <div className="flex items-center rounded-lg border border-stone-200 bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(item.id, 'quantity', Math.max(1, (Number(item.quantity) || 1) - 1))
                        }
                        className="px-2.5 py-1.5 text-stone-600 hover:bg-stone-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => updateItem(item.id, 'quantity', Math.max(1, Number(e.target.value) || 1))}
                        className="w-full text-center text-xs font-extrabold focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateItem(item.id, 'quantity', (Number(item.quantity) || 1) + 1)
                        }
                        className="px-2.5 py-1.5 text-stone-600 hover:bg-stone-100 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Unit Price */}
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-500 mb-1">
                      Precio unit. ($)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(item.id, 'unitPrice', Number(e.target.value) || 0)}
                      className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                    />
                  </div>
                </div>

                {/* Flavor */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    type="text"
                    list="flavor-options"
                    value={item.flavor}
                    onChange={(e) => updateItem(item.id, 'flavor', e.target.value)}
                    placeholder="Gusto / variedad (opcional, ej: Carne suave, Jamón y queso)"
                    className="flex-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <span className="text-xs font-bold text-stone-700 text-right shrink-0">
                    Subtotal: {formatCurrency((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0))}
                  </span>
                </div>
              </div>
            ))}
            <datalist id="flavor-options">
              {FLAVOR_SUGGESTIONS.map((f) => (
                <option key={f} value={f} />
              ))}
            </datalist>
          </div>

          {/* Payment & Total */}
          <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-amber-900">
                Total del Pedido
              </span>
              <span className="text-xl font-extrabold text-amber-950">
                {formatCurrency(formTotal)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Estado del pago
                </label>
                <select
                  value={form.paymentStatus}
                  onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}
                  className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                >
                  <option value="pendiente">Pendiente (cobra al entregar)</option>
                  <option value="cobrado">Ya pagó total</option>
                  <option value="parcial">Seña / Pago parcial</option>
                </select>
              </div>

              {form.paymentStatus !== 'pendiente' && (
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Medio de pago
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                    className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    {PAYMENT_METHODS.slice(0, 4).map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {form.paymentStatus === 'parcial' && (
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Monto abonado ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={formTotal}
                    value={form.paidAmount}
                    onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
                    placeholder="Ej: 10000"
                    className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                  />
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Notas del pedido (horario, aclaraciones)
            </label>
            <input
              type="text"
              value={form.orderNotes}
              onChange={(e) => setForm({ ...form, orderNotes: e.target.value })}
              placeholder="Ej: Sin aceitunas, entregar después de las 13hs, llevar cambio..."
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowOrderModal(false)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-600 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-5 py-2 text-sm font-bold shadow-xs cursor-pointer"
            >
              {editingOrder ? 'Guardar cambios' : 'Registrar pedido'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Order History */}
      <Modal
        open={Boolean(historyOrder)}
        onClose={() => setHistoryOrder(null)}
        title={historyOrder ? `Historial Pedido #${historyOrder.orderNumber}` : 'Historial'}
        subtitle={historyOrder?.customerName}
      >
        {historyOrder && (
          <ol className="relative border-l-2 border-stone-200 ml-2 space-y-4">
            {[...(historyOrder.history || [])].reverse().map((h) => (
              <li key={h.id} className="pl-4">
                <span className="absolute -left-[7px] mt-1 w-3 h-3 rounded-full bg-amber-500 border-2 border-white" />
                <p className="text-xs font-bold text-stone-800">{h.detail}</p>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  {formatDateTime(h.date)} · Por {h.by || 'Organización'}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Modal>
    </div>
  );
}
