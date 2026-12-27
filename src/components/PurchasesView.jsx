import React, { useState, useMemo } from 'react';
import {
  Plus,
  CheckCircle2,
  Circle,
  Search,
  History,
  Undo2,
  Trash2,
  User,
  Receipt,
  CreditCard,
  Edit3,
  UserPlus,
} from 'lucide-react';
import { MATERIAL_CATEGORIES, PAYMENT_METHODS } from '../data/initialData';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import { Modal } from './Modal';

export function PurchasesView({
  materials,
  organizers,
  onAddMaterial,
  onMarkBought,
  onRevertToPending,
  onUpdateMaterial,
  onDeleteMaterial,
  onAddOrganizer,
}) {
  const [filterStatus, setFilterStatus] = useState('todos'); // 'todos' | 'por_comprar' | 'comprado'
  const [filterCategory, setFilterCategory] = useState('todas');
  const [search, setSearch] = useState('');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [buyingMaterial, setBuyingMaterial] = useState(null);
  const [historyMaterial, setHistoryMaterial] = useState(null);
  const [revertingMaterial, setRevertingMaterial] = useState(null);
  const [revertReason, setRevertReason] = useState('');

  // Quick organizer creation inside buying modal
  const [addingInlineOrg, setAddingInlineOrg] = useState(false);
  const [inlineOrgName, setInlineOrgName] = useState('');

  const defaultBuyer = useMemo(
    () =>
      organizers.find((o) => o.role?.toLowerCase().includes('compr')) ||
      organizers[0] || { id: '', name: '' },
    [organizers]
  );

  // Add / Edit form state
  const emptyForm = {
    name: '',
    category: 'Ingredientes',
    quantityText: '',
    estimatedCost: '',
    notes: '',
    status: 'por_comprar',
    actualCost: '',
    boughtByName: defaultBuyer.name,
    boughtById: defaultBuyer.id,
    paymentMethod: 'Efectivo',
  };
  const [form, setForm] = useState(emptyForm);

  // Mark as bought form state
  const [buyForm, setBuyForm] = useState({
    actualCost: '',
    boughtById: '',
    boughtByName: '',
    paymentMethod: 'Efectivo',
    notes: '',
  });

  const summary = useMemo(() => {
    const porComprar = materials.filter((m) => m.status === 'por_comprar');
    const comprados = materials.filter((m) => m.status === 'comprado');
    const totalSpent = comprados.reduce((sum, m) => sum + (Number(m.actualCost) || 0), 0);
    const totalEstimatedPending = porComprar.reduce(
      (sum, m) => sum + (Number(m.estimatedCost) || 0),
      0
    );

    const byOrg = {};
    comprados.forEach((m) => {
      const name = m.boughtByName || 'Sin asignar';
      byOrg[name] = (byOrg[name] || 0) + (Number(m.actualCost) || 0);
    });

    return {
      porComprarCount: porComprar.length,
      compradosCount: comprados.length,
      totalSpent,
      totalEstimatedPending,
      byOrg: Object.entries(byOrg).sort((a, b) => b[1] - a[1]),
    };
  }, [materials]);

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials
      .filter((m) => (filterStatus === 'todos' ? true : m.status === filterStatus))
      .filter((m) => (filterCategory === 'todas' ? true : m.category === filterCategory))
      .filter((m) => {
        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          (m.notes || '').toLowerCase().includes(q) ||
          (m.boughtByName || '').toLowerCase().includes(q) ||
          (m.quantityText || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Pending first so what needs to be bought is always on top
        if (a.status !== b.status) return a.status === 'por_comprar' ? -1 : 1;
        return 0;
      });
  }, [materials, filterStatus, filterCategory, search]);

  const openAddModal = () => {
    setEditingMaterial(null);
    setForm({
      ...emptyForm,
      boughtById: defaultBuyer.id,
      boughtByName: defaultBuyer.name,
    });
    setShowAddModal(true);
  };

  const openEditModal = (mat) => {
    setEditingMaterial(mat);
    setForm({
      name: mat.name,
      category: mat.category || 'Ingredientes',
      quantityText: mat.quantityText || '',
      estimatedCost: mat.estimatedCost || '',
      notes: mat.notes || '',
      status: mat.status,
      actualCost: mat.actualCost || '',
      boughtById: mat.boughtById || '',
      boughtByName: mat.boughtByName || '',
      paymentMethod: mat.paymentMethod || 'Efectivo',
    });
    setShowAddModal(true);
  };

  const openBuyModal = (mat) => {
    setBuyingMaterial(mat);
    setAddingInlineOrg(false);
    setInlineOrgName('');
    setBuyForm({
      actualCost: mat.estimatedCost ? String(mat.estimatedCost) : '',
      boughtById: defaultBuyer.id,
      boughtByName: defaultBuyer.name,
      paymentMethod: 'Efectivo',
      notes: mat.notes || '',
    });
  };

  const handleSubmitMaterial = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    if (editingMaterial) {
      onUpdateMaterial(editingMaterial.id, {
        name: form.name.trim(),
        category: form.category,
        quantityText: form.quantityText.trim(),
        estimatedCost: Number(form.estimatedCost) || 0,
        notes: form.notes.trim(),
        ...(editingMaterial.status === 'comprado'
          ? {
              actualCost: Number(form.actualCost) || 0,
              boughtById: form.boughtById,
              boughtByName: form.boughtByName,
              paymentMethod: form.paymentMethod,
            }
          : {}),
      });
    } else {
      onAddMaterial({
        ...form,
        estimatedCost: Number(form.estimatedCost) || 0,
        actualCost: Number(form.actualCost) || 0,
      });
    }
    setShowAddModal(false);
  };

  const handleConfirmPurchase = (e) => {
    e.preventDefault();
    if (!buyingMaterial) return;
    if (!buyForm.actualCost || Number(buyForm.actualCost) < 0) return;

    onMarkBought(buyingMaterial.id, {
      actualCost: Number(buyForm.actualCost),
      boughtById: buyForm.boughtById,
      boughtByName: buyForm.boughtByName || 'Sin especificar',
      paymentMethod: buyForm.paymentMethod,
      notes: buyForm.notes,
    });
    setBuyingMaterial(null);
  };

  const handleCreateInlineOrg = () => {
    if (!inlineOrgName.trim()) return;
    const created = onAddOrganizer({ name: inlineOrgName.trim(), role: 'Organizador' });
    setBuyForm((prev) => ({
      ...prev,
      boughtById: created.id,
      boughtByName: created.name,
    }));
    setInlineOrgName('');
    setAddingInlineOrg(false);
  };

  return (
    <div className="space-y-5">
      {/* Header & Summary cards */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-stone-900">Compras e Insumos</h2>
          <p className="text-xs text-stone-500">
            Anotá los materiales a comprar y registrá el gasto y quién lo compró al pasar a Comprado
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm px-4 py-2.5 shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Agregar material / producto
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white border border-stone-200/90 p-4">
          <p className="text-xs font-semibold text-stone-500">Por comprar</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-extrabold text-amber-700">
              {summary.porComprarCount}
            </span>
            <span className="text-xs text-stone-500">
              Est. {formatCurrency(summary.totalEstimatedPending)}
            </span>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-stone-200/90 p-4">
          <p className="text-xs font-semibold text-stone-500">Comprados (Total gastado)</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-extrabold text-emerald-700">
              {formatCurrency(summary.totalSpent)}
            </span>
            <span className="text-xs text-stone-500">{summary.compradosCount} ítems</span>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-stone-200/90 p-4">
          <p className="text-xs font-semibold text-stone-500 mb-1.5">Rendición por organizador</p>
          {summary.byOrg.length === 0 ? (
            <p className="text-xs text-stone-400">Aún sin gastos registrados</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {summary.byOrg.map(([name, amount]) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700"
                >
                  {name}: <strong className="text-stone-900">{formatCurrency(amount)}</strong>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between bg-white p-3 rounded-2xl border border-stone-200/90">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'todos', label: `Todos (${materials.length})` },
            { id: 'por_comprar', label: `Por comprar (${summary.porComprarCount})` },
            { id: 'comprado', label: `Comprados (${summary.compradosCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                filterStatus === tab.id
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
          >
            <option value="todas">Todas las categorías</option>
            {MATERIAL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar insumo o comprador..."
              className="w-full sm:w-56 rounded-xl border border-stone-200 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
          </div>
        </div>
      </div>

      {/* Materials List */}
      {filteredMaterials.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-stone-300 p-10 text-center">
          <p className="text-sm font-semibold text-stone-700">No hay materiales para mostrar</p>
          <p className="text-xs text-stone-500 mt-1">
            Agregá los ingredientes o productos necesarios para la elaboración.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredMaterials.map((mat) => {
            const isBought = mat.status === 'comprado';
            return (
              <div
                key={mat.id}
                className={`rounded-2xl border p-4 transition-all ${
                  isBought
                    ? 'bg-emerald-50/35 border-emerald-200/80'
                    : 'bg-white border-stone-200/90 hover:border-amber-300/80 shadow-2xs'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 shrink-0">
                      {isBought ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Circle className="w-5 h-5 text-amber-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`text-sm sm:text-base font-bold ${
                            isBought ? 'text-stone-800' : 'text-stone-900'
                          }`}
                        >
                          {mat.name}
                        </h3>
                        <span className="inline-flex items-center rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                          {mat.category}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            isBought
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isBought ? 'Comprado' : 'Por comprar'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600 mt-1">
                        {mat.quantityText && (
                          <span className="font-semibold text-stone-700">
                            Cant: {mat.quantityText}
                          </span>
                        )}
                        {!isBought && mat.estimatedCost > 0 && (
                          <span className="text-stone-500">
                            Estimado: {formatCurrency(mat.estimatedCost)}
                          </span>
                        )}
                        {isBought && (
                          <>
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
                              <Receipt className="w-3.5 h-3.5" />
                              {formatCurrency(mat.actualCost)}
                            </span>
                            <span className="inline-flex items-center gap-1 font-semibold text-stone-700">
                              <User className="w-3.5 h-3.5 text-stone-400" />
                              Compró: {mat.boughtByName || '—'}
                            </span>
                            {mat.paymentMethod && (
                              <span className="inline-flex items-center gap-1 text-stone-500">
                                <CreditCard className="w-3.5 h-3.5 text-stone-400" />
                                {mat.paymentMethod}
                              </span>
                            )}
                            {mat.boughtAt && (
                              <span className="text-stone-400">{formatDateTime(mat.boughtAt)}</span>
                            )}
                          </>
                        )}
                      </div>

                      {mat.notes && (
                        <p className="text-xs text-stone-500 mt-1 italic">“{mat.notes}”</p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 pt-1 sm:pt-0">
                    {!isBought ? (
                      <button
                        type="button"
                        onClick={() => openBuyModal(mat)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 shadow-2xs transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Marcar comprado
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setRevertingMaterial(mat);
                          setRevertReason('');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 text-xs font-semibold px-2.5 py-1.5 cursor-pointer"
                        title="Volver a Por comprar"
                      >
                        <Undo2 className="w-3.5 h-3.5" /> Revertir
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setHistoryMaterial(mat)}
                      className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 text-xs font-semibold px-2.5 py-1.5 cursor-pointer"
                      title="Ver historial de registro"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span className="hidden md:inline">Registro</span>
                      <span className="text-[10px] bg-stone-100 px-1.5 rounded-full">
                        {mat.history?.length || 1}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(mat)}
                      className="p-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-500 hover:text-stone-800 cursor-pointer"
                      title="Editar"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteMaterial(mat.id)}
                      className="p-2 rounded-xl border border-stone-200 bg-white hover:bg-rose-50 text-stone-400 hover:text-rose-600 cursor-pointer"
                      title="Eliminar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Mark as Bought (Registrar gasto y organizador) */}
      <Modal
        open={Boolean(buyingMaterial)}
        onClose={() => setBuyingMaterial(null)}
        title="Registrar Compra Realizada"
        subtitle={
          buyingMaterial
            ? `Cambiando "${buyingMaterial.name}" de Por comprar → Comprado`
            : ''
        }
      >
        <form onSubmit={handleConfirmPurchase} className="space-y-4">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 p-3 text-xs text-emerald-900">
            Al confirmar, quedará guardado el <strong>monto gastado</strong>, el{' '}
            <strong>organizador que compró</strong> y la fecha/hora exacta en el historial.
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Monto gastado ($) *
            </label>
            <input
              type="number"
              min="0"
              step="1"
              required
              autoFocus
              value={buyForm.actualCost}
              onChange={(e) => setBuyForm({ ...buyForm, actualCost: e.target.value })}
              placeholder="Ej: 15500"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-base font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-stone-700">
                ¿Quién de los organizadores lo compró? *
              </label>
              <button
                type="button"
                onClick={() => setAddingInlineOrg((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
              >
                <UserPlus className="w-3 h-3" /> Nuevo organizador
              </button>
            </div>

            {addingInlineOrg && (
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={inlineOrgName}
                  onChange={(e) => setInlineOrgName(e.target.value)}
                  placeholder="Nombre del organizador"
                  className="flex-1 rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-1.5 text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCreateInlineOrg}
                  className="rounded-xl bg-amber-600 text-white text-xs font-semibold px-3 py-1.5 cursor-pointer"
                >
                  Agregar
                </button>
              </div>
            )}

            <select
              required
              value={buyForm.boughtByName}
              onChange={(e) => {
                const selected = organizers.find((o) => o.name === e.target.value);
                setBuyForm({
                  ...buyForm,
                  boughtById: selected?.id || '',
                  boughtByName: e.target.value,
                });
              }}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="">Seleccionar organizador...</option>
              {organizers.map((org) => (
                <option key={org.id} value={org.name}>
                  {org.name} ({org.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Medio de pago</label>
            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_METHODS.map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setBuyForm({ ...buyForm, paymentMethod: pm })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    buyForm.paymentMethod === pm
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  {pm}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Comercio / Comprobante / Observación
            </label>
            <input
              type="text"
              value={buyForm.notes}
              onChange={(e) => setBuyForm({ ...buyForm, notes: e.target.value })}
              placeholder="Ej: Mayorista Central — Ticket #1042"
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBuyingMaterial(null)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-600 hover:bg-stone-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 text-sm font-bold shadow-xs cursor-pointer"
            >
              Confirmar compra
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Add / Edit Material */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={editingMaterial ? 'Editar Material / Producto' : 'Nuevo Material o Producto'}
        subtitle="Anotá insumos para la elaboración de las empanadas"
      >
        <form onSubmit={handleSubmitMaterial} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Nombre del producto / insumo *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ej: Tapas de empanada, Carne picada, Cajas..."
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Categoría</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
              >
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Cantidad necesaria
              </label>
              <input
                type="text"
                value={form.quantityText}
                onChange={(e) => setForm({ ...form, quantityText: e.target.value })}
                placeholder="Ej: 10 kg, 20 paquetes, 3 maples"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Gasto estimado ($) (opcional)
              </label>
              <input
                type="number"
                min="0"
                value={form.estimatedCost}
                onChange={(e) => setForm({ ...form, estimatedCost: e.target.value })}
                placeholder="Ej: 18000"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
              />
            </div>

            {!editingMaterial && (
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Estado inicial</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="por_comprar">Por comprar</option>
                  <option value="comprado">Ya comprado (registrar gasto)</option>
                </select>
              </div>
            )}
          </div>

          {(form.status === 'comprado' || editingMaterial?.status === 'comprado') && (
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-3">
              <p className="text-xs font-bold text-emerald-900">Registro de compra</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                    Monto gastado ($) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.actualCost}
                    onChange={(e) => setForm({ ...form, actualCost: e.target.value })}
                    className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                    Comprado por *
                  </label>
                  <select
                    required
                    value={form.boughtByName}
                    onChange={(e) => {
                      const sel = organizers.find((o) => o.name === e.target.value);
                      setForm({ ...form, boughtById: sel?.id || '', boughtByName: e.target.value });
                    }}
                    className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-sm"
                  >
                    {organizers.map((o) => (
                      <option key={o.id} value={o.name}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                  Medio de pago
                </label>
                <select
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                  className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-sm"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Notas / lugar de compra</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Ej: Comprar en mayorista o pedir factura"
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-600 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-5 py-2 text-sm font-bold cursor-pointer"
            >
              {editingMaterial ? 'Guardar cambios' : 'Agregar a la lista'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: History Audit Log */}
      <Modal
        open={Boolean(historyMaterial)}
        onClose={() => setHistoryMaterial(null)}
        title="Historial de Registro"
        subtitle={historyMaterial?.name}
      >
        {historyMaterial && (
          <div className="space-y-3">
            {(historyMaterial.history || []).length === 0 ? (
              <p className="text-sm text-stone-500">Sin registros previos.</p>
            ) : (
              <ol className="relative border-l-2 border-stone-200 ml-2 space-y-4">
                {[...(historyMaterial.history || [])].reverse().map((h) => (
                  <li key={h.id} className="pl-4">
                    <span
                      className={`absolute -left-[7px] mt-1 w-3 h-3 rounded-full border-2 border-white ${
                        h.action === 'comprado'
                          ? 'bg-emerald-500'
                          : h.action === 'revertido'
                            ? 'bg-rose-500'
                            : 'bg-amber-500'
                      }`}
                    />
                    <p className="text-xs font-bold text-stone-800">{h.detail}</p>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      {formatDateTime(h.date)} · Por {h.by || 'Organización'}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </Modal>

      {/* Modal: Revert Confirmation */}
      <Modal
        open={Boolean(revertingMaterial)}
        onClose={() => setRevertingMaterial(null)}
        title="Volver a Por comprar"
        subtitle={revertingMaterial?.name}
        maxWidth="max-w-md"
      >
        <div className="space-y-3">
          <p className="text-xs text-stone-600">
            El registro anterior quedará guardado en el historial del insumo, pero el gasto dejará de
            sumarse al total hasta que se vuelva a comprar.
          </p>
          <input
            type="text"
            value={revertReason}
            onChange={(e) => setRevertReason(e.target.value)}
            placeholder="Motivo opcional (ej: se cargó por error, devolución...)"
            className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRevertingMaterial(null)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                onRevertToPending(revertingMaterial.id, revertReason);
                setRevertingMaterial(null);
              }}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-bold cursor-pointer"
            >
              Confirmar reversión
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
