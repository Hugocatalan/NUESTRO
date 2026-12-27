import { useState, useEffect, useCallback, useRef } from 'react';
import { createInitialData } from '../data/initialData';
import { generateId, formatCurrency } from '../utils/formatters';

const STORAGE_KEY = 'venta_beneficio_state_v3';

export function useBeneficioStore() {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore localStorage errors
    }
    return createInitialData();
  });

  const [syncStatus, setSyncStatus] = useState('local'); // 'local' | 'synced' | 'saving'
  const hydratedFromServer = useRef(false);
  const serverApiAvailable = useRef(false);

  // Hydrate from Vite local JSON DB if available (dev server only; static hosting uses localStorage)
  useEffect(() => {
    let active = true;
    fetch('/api/state')
      .then((res) => {
        if (res.status === 200) {
          serverApiAvailable.current = true;
          return res.json();
        }
        if (res.status === 204) {
          serverApiAvailable.current = true;
          return null;
        }
        serverApiAvailable.current = false;
        return null;
      })
      .then((serverData) => {
        if (!active) return;
        hydratedFromServer.current = true;
        if (serverData && serverData.campaign) {
          setState(serverData);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(serverData));
          } catch {
            // ignore
          }
          setSyncStatus('synced');
        } else if (serverApiAvailable.current) {
          setSyncStatus('synced');
        }
      })
      .catch(() => {
        hydratedFromServer.current = true;
        serverApiAvailable.current = false;
        setSyncStatus('local');
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist to localStorage & Vite local JSON DB (when running locally)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }

    if (!hydratedFromServer.current || !serverApiAvailable.current) return;

    const timer = setTimeout(() => {
      setSyncStatus('saving');
      fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
      })
        .then((res) => {
          setSyncStatus(res.ok ? 'synced' : 'local');
        })
        .catch(() => setSyncStatus('local'));
    }, 350);

    return () => clearTimeout(timer);
  }, [state]);

  const appendActivity = (log, entry) => {
    return [
      {
        id: generateId('act'),
        date: new Date().toISOString(),
        ...entry,
      },
      ...log,
    ].slice(0, 150);
  };

  // --- Campaign Settings ---
  const updateCampaign = useCallback((updates) => {
    setState((prev) => ({
      ...prev,
      campaign: {
        ...prev.campaign,
        ...updates,
        prices: updates.prices
          ? { ...prev.campaign.prices, ...updates.prices }
          : prev.campaign.prices,
      },
      activityLog: appendActivity(prev.activityLog, {
        type: 'config',
        title: 'Configuración actualizada',
        detail: `Se actualizaron los datos o precios de "${updates.name || prev.campaign.name}"`,
        by: 'Organización',
      }),
    }));
  }, []);

  // --- Organizers ---
  const addOrganizer = useCallback((organizer) => {
    const newOrg = {
      id: generateId('org'),
      name: organizer.name.trim(),
      role: organizer.role?.trim() || 'Organizador',
      phone: organizer.phone?.trim() || '',
    };
    setState((prev) => ({
      ...prev,
      organizers: [...prev.organizers, newOrg],
      activityLog: appendActivity(prev.activityLog, {
        type: 'config',
        title: `Organizador agregado: ${newOrg.name}`,
        detail: newOrg.role,
        by: 'Organización',
      }),
    }));
    return newOrg;
  }, []);

  const removeOrganizer = useCallback((organizerId) => {
    setState((prev) => ({
      ...prev,
      organizers: prev.organizers.filter((o) => o.id !== organizerId),
    }));
  }, []);

  // --- Materials / Purchases ---
  const addMaterial = useCallback((materialInput) => {
    const now = new Date().toISOString();
    const isBought = materialInput.status === 'comprado';
    const newMat = {
      id: generateId('mat'),
      name: materialInput.name.trim(),
      category: materialInput.category || 'Ingredientes',
      quantityText: materialInput.quantityText?.trim() || '',
      status: isBought ? 'comprado' : 'por_comprar',
      estimatedCost: Number(materialInput.estimatedCost) || 0,
      actualCost: isBought ? Number(materialInput.actualCost) || 0 : 0,
      boughtById: isBought ? materialInput.boughtById || '' : '',
      boughtByName: isBought ? materialInput.boughtByName || '' : '',
      boughtAt: isBought ? now : null,
      paymentMethod: isBought ? materialInput.paymentMethod || 'Efectivo' : '',
      notes: materialInput.notes?.trim() || '',
      history: [
        {
          id: generateId('mh'),
          date: now,
          action: isBought ? 'comprado' : 'creado',
          detail: isBought
            ? `Agregado ya comprado por ${formatCurrency(materialInput.actualCost)} (${materialInput.paymentMethod || 'Efectivo'})`
            : `Agregado como Por comprar${materialInput.quantityText ? ` (${materialInput.quantityText})` : ''}`,
          by: materialInput.boughtByName || 'Organización',
          amount: isBought ? Number(materialInput.actualCost) || 0 : undefined,
        },
      ],
    };

    setState((prev) => ({
      ...prev,
      materials: [newMat, ...prev.materials],
      activityLog: appendActivity(prev.activityLog, {
        type: 'compra',
        title: isBought
          ? `Compra registrada: ${newMat.name}`
          : `Nuevo insumo por comprar: ${newMat.name}`,
        detail: isBought
          ? `${formatCurrency(newMat.actualCost)} (${newMat.paymentMethod}) — Compró ${newMat.boughtByName}`
          : `${newMat.quantityText || 'Sin cantidad especificada'} (${newMat.category})`,
        by: newMat.boughtByName || 'Organización',
      }),
    }));
  }, []);

  const markMaterialBought = useCallback((materialId, purchaseDetails) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.materials.find((m) => m.id === materialId);
      if (!target) return prev;

      const amount = Number(purchaseDetails.actualCost) || 0;
      const buyerName = purchaseDetails.boughtByName || 'Sin especificar';
      const method = purchaseDetails.paymentMethod || 'Efectivo';
      const notes = purchaseDetails.notes?.trim() || target.notes || '';

      const historyEntry = {
        id: generateId('mh'),
        date: now,
        action: 'comprado',
        detail: `Cambio de estado: Por comprar → Comprado. Gasto: ${formatCurrency(amount)} (${method})${purchaseDetails.notes?.trim() ? ` — ${purchaseDetails.notes.trim()}` : ''}`,
        by: buyerName,
        amount,
      };

      return {
        ...prev,
        materials: prev.materials.map((m) =>
          m.id === materialId
            ? {
                ...m,
                status: 'comprado',
                actualCost: amount,
                boughtById: purchaseDetails.boughtById || '',
                boughtByName: buyerName,
                boughtAt: now,
                paymentMethod: method,
                notes,
                history: [...(m.history || []), historyEntry],
              }
            : m
        ),
        activityLog: appendActivity(prev.activityLog, {
          type: 'compra',
          title: `Compra registrada: ${target.name}`,
          detail: `${formatCurrency(amount)} (${method}) — Compró ${buyerName}`,
          by: buyerName,
        }),
      };
    });
  }, []);

  const revertMaterialToPending = useCallback((materialId, reason = '') => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.materials.find((m) => m.id === materialId);
      if (!target) return prev;

      const historyEntry = {
        id: generateId('mh'),
        date: now,
        action: 'revertido',
        detail: `Devuelto a Por comprar (gasto anterior: ${formatCurrency(target.actualCost)} por ${target.boughtByName || '—'})${reason ? ` — Motivo: ${reason}` : ''}`,
        by: 'Organización',
      };

      return {
        ...prev,
        materials: prev.materials.map((m) =>
          m.id === materialId
            ? {
                ...m,
                status: 'por_comprar',
                actualCost: 0,
                boughtById: '',
                boughtByName: '',
                boughtAt: null,
                paymentMethod: '',
                history: [...(m.history || []), historyEntry],
              }
            : m
        ),
        activityLog: appendActivity(prev.activityLog, {
          type: 'compra',
          title: `Insumo vuelto a "Por comprar": ${target.name}`,
          detail: reason || 'Se revirtió el registro de compra',
          by: 'Organización',
        }),
      };
    });
  }, []);

  const updateMaterial = useCallback((materialId, updates) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.materials.find((m) => m.id === materialId);
      if (!target) return prev;

      const historyEntry = {
        id: generateId('mh'),
        date: now,
        action: 'editado',
        detail: `Datos actualizados${updates.actualCost !== undefined && updates.actualCost !== target.actualCost ? ` (Gasto: ${formatCurrency(updates.actualCost)})` : ''}`,
        by: updates.boughtByName || target.boughtByName || 'Organización',
      };

      return {
        ...prev,
        materials: prev.materials.map((m) =>
          m.id === materialId
            ? {
                ...m,
                ...updates,
                history: [...(m.history || []), historyEntry],
              }
            : m
        ),
      };
    });
  }, []);

  const deleteMaterial = useCallback((materialId) => {
    setState((prev) => {
      const target = prev.materials.find((m) => m.id === materialId);
      if (!target) return prev;
      return {
        ...prev,
        materials: prev.materials.filter((m) => m.id !== materialId),
        activityLog: appendActivity(prev.activityLog, {
          type: 'compra',
          title: `Insumo eliminado: ${target.name}`,
          detail: target.status === 'comprado' ? `Tenía gasto registrado de ${formatCurrency(target.actualCost)}` : 'Estaba por comprar',
          by: 'Organización',
        }),
      };
    });
  }, []);

  // --- Orders / Clients ---
  const addOrder = useCallback((orderInput) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const maxNum = prev.orders.reduce((max, o) => Math.max(max, o.orderNumber || 100), 100);
      const nextNum = maxNum + 1;
      const totalAmount = Number(orderInput.totalAmount) || 0;
      const paidAmount =
        orderInput.paymentStatus === 'cobrado'
          ? totalAmount
          : orderInput.paymentStatus === 'parcial'
            ? Number(orderInput.paidAmount) || 0
            : 0;

      const newOrder = {
        id: generateId('ord'),
        orderNumber: nextNum,
        customerName: orderInput.customerName.trim(),
        phone: orderInput.phone?.trim() || '',
        address: orderInput.address?.trim() || '',
        addressNotes: orderInput.addressNotes?.trim() || '',
        items: orderInput.items,
        totalAmount,
        deliveryType: orderInput.deliveryType || 'reparto',
        deliveryStatus: orderInput.deliveryStatus || 'pendiente',
        paymentStatus: orderInput.paymentStatus || 'pendiente',
        paidAmount,
        paymentMethod: paidAmount > 0 ? orderInput.paymentMethod || 'Efectivo' : '',
        sellerName: orderInput.sellerName || '',
        assignedDriver: orderInput.assignedDriver || '',
        orderNotes: orderInput.orderNotes?.trim() || '',
        deliveryNotes: orderInput.deliveryNotes?.trim() || '',
        createdAt: now,
        deliveredAt: orderInput.deliveryStatus === 'entregado' ? now : null,
        paidAt: paidAmount > 0 ? now : null,
        history: [
          {
            id: generateId('oh'),
            date: now,
            action: 'creado',
            detail: `Pedido #${nextNum} creado por ${formatCurrency(totalAmount)}${paidAmount > 0 ? ` (Pagado ${formatCurrency(paidAmount)} - ${orderInput.paymentMethod || 'Efectivo'})` : ''}`,
            by: orderInput.sellerName || 'Organización',
          },
        ],
      };

      return {
        ...prev,
        orders: [newOrder, ...prev.orders],
        activityLog: appendActivity(prev.activityLog, {
          type: 'pedido',
          title: `Nuevo pedido #${nextNum}: ${newOrder.customerName}`,
          detail: `${formatCurrency(totalAmount)} — ${newOrder.deliveryType === 'reparto' ? newOrder.address : 'Retira en lugar'}`,
          by: newOrder.sellerName || 'Organización',
        }),
      };
    });
  }, []);

  const updateOrder = useCallback((orderId, updates, actor = 'Organización', customDetail = '') => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;

      const merged = { ...target, ...updates };
      if (merged.paymentStatus === 'cobrado' && (!updates.paidAmount || updates.paidAmount < merged.totalAmount)) {
        merged.paidAmount = merged.totalAmount;
      }
      if (merged.paymentStatus === 'pendiente') {
        merged.paidAmount = 0;
      }
      if (updates.deliveryStatus === 'entregado' && !target.deliveredAt) {
        merged.deliveredAt = now;
      }
      if ((updates.paymentStatus === 'cobrado' || updates.paymentStatus === 'parcial') && !target.paidAt) {
        merged.paidAt = now;
      }

      const detailParts = [];
      if (customDetail) {
        detailParts.push(customDetail);
      } else {
        if (updates.deliveryStatus && updates.deliveryStatus !== target.deliveryStatus) {
          detailParts.push(`Entrega: ${updates.deliveryStatus.replace('_', ' ')}`);
        }
        if (updates.paymentStatus && updates.paymentStatus !== target.paymentStatus) {
          detailParts.push(
            `Pago: ${updates.paymentStatus} (${formatCurrency(merged.paidAmount)}${merged.paymentMethod ? ` - ${merged.paymentMethod}` : ''})`
          );
        }
        if (updates.deliveryNotes !== undefined && updates.deliveryNotes !== target.deliveryNotes && updates.deliveryNotes.trim()) {
          detailParts.push(`Nota: "${updates.deliveryNotes.trim()}"`);
        }
        if (detailParts.length === 0) {
          detailParts.push('Datos del pedido actualizados');
        }
      }

      const detail = detailParts.join(' · ');
      const historyEntry = {
        id: generateId('oh'),
        date: now,
        action: updates.deliveryStatus || updates.paymentStatus ? 'entrega' : 'editado',
        detail,
        by: actor,
      };

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...merged,
                history: [...(o.history || []), historyEntry],
              }
            : o
        ),
        activityLog: appendActivity(prev.activityLog, {
          type: updates.deliveryStatus || updates.paymentStatus ? 'entrega' : 'pedido',
          title: `Pedido #${target.orderNumber} (${target.customerName})`,
          detail,
          by: actor,
        }),
      };
    });
  }, []);

  const deleteOrder = useCallback((orderId) => {
    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      return {
        ...prev,
        orders: prev.orders.filter((o) => o.id !== orderId),
        activityLog: appendActivity(prev.activityLog, {
          type: 'pedido',
          title: `Pedido #${target.orderNumber} eliminado (${target.customerName})`,
          detail: `Monto del pedido: ${formatCurrency(target.totalAmount)}`,
          by: 'Organización',
        }),
      };
    });
  }, []);

  // --- Backup / Reset ---
  const resetToDemoData = useCallback(() => {
    setState(createInitialData());
  }, []);

  const clearForNewCampaign = useCallback((name, subtitle = '') => {
    setState((prev) => ({
      ...prev,
      campaign: {
        ...prev.campaign,
        name: name?.trim() || 'Nueva Venta a Beneficio',
        subtitle: subtitle?.trim() || 'Venta nueva — lista para cargar compras y pedidos',
        eventDate: new Date().toISOString().slice(0, 10),
      },
      materials: [],
      orders: [],
      activityLog: [
        {
          id: generateId('act'),
          date: new Date().toISOString(),
          type: 'config',
          title: 'Nueva venta iniciada desde cero',
          detail: name?.trim() || 'Nueva Venta a Beneficio',
          by: 'Organización',
        },
      ],
    }));
  }, []);

  const importState = useCallback((jsonData) => {
    if (jsonData && jsonData.campaign && Array.isArray(jsonData.materials) && Array.isArray(jsonData.orders)) {
      setState(jsonData);
      return true;
    }
    return false;
  }, []);

  return {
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
  };
}
