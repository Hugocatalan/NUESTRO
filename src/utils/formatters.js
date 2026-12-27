export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function cleanPhoneForWhatsApp(phone) {
  if (!phone) return '';
  return String(phone).replace(/[^\d+]/g, '').replace(/^\+/, '');
}

export function buildGoogleMapsSearchUrl(address, cityContext = '') {
  const full = cityContext?.trim() ? `${address}, ${cityContext.trim()}` : address;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(full)}`;
}

export function buildGoogleMapsDirectionsUrl(address, cityContext = '') {
  const full = cityContext?.trim() ? `${address}, ${cityContext.trim()}` : address;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(full)}`;
}

export function buildGoogleMapsMultiStopUrl(addresses, cityContext = '', origin = '') {
  const valid = addresses.filter((a) => a && a.trim());
  if (valid.length === 0) return '';
  const withCity = valid.map((a) =>
    cityContext?.trim() ? `${a.trim()}, ${cityContext.trim()}` : a.trim()
  );
  const originParam = origin?.trim() ? `&origin=${encodeURIComponent(origin.trim())}` : '';
  if (withCity.length === 1) {
    return `https://www.google.com/maps/dir/?api=1${originParam}&destination=${encodeURIComponent(withCity[0])}`;
  }
  // Google Maps supports up to ~9 waypoints nicely on mobile
  const capped = withCity.slice(0, 10);
  const destination = capped[capped.length - 1];
  const waypoints = capped.slice(0, -1).join('|');
  return `https://www.google.com/maps/dir/?api=1${originParam}&destination=${encodeURIComponent(destination)}&waypoints=${encodeURIComponent(waypoints)}`;
}

export function getUnitPrice(presentation, state, prices) {
  if (presentation === 'docena' && state === 'cocidas') return Number(prices.docenaCocida) || 0;
  if (presentation === 'media_docena' && state === 'cocidas') return Number(prices.mediaDocenaCocida) || 0;
  if (presentation === 'docena' && state === 'crudas') return Number(prices.docenaCruda) || 0;
  if (presentation === 'media_docena' && state === 'crudas') return Number(prices.mediaDocenaCruda) || 0;
  return 0;
}

export function calculateItemUnits(item) {
  const perUnit = item.presentation === 'docena' ? 12 : 6;
  return (Number(item.quantity) || 0) * perUnit;
}

export function formatDozens(totalUnits) {
  const dozens = totalUnits / 12;
  if (Number.isInteger(dozens)) return `${dozens}`;
  if (totalUnits % 6 === 0) {
    const whole = Math.floor(dozens);
    return whole === 0 ? '½' : `${whole}½`;
  }
  return dozens.toFixed(1);
}

export function formatItemLabel(item) {
  const qty = Number(item.quantity) || 0;
  const pres =
    item.presentation === 'docena'
      ? qty === 1
        ? 'Docena'
        : 'Docenas'
      : qty === 1
        ? 'Media docena'
        : 'Medias docenas';
  const state = item.state === 'cocidas' ? 'Cocidas' : 'Crudas';
  const flavor = item.flavor?.trim() ? ` (${item.flavor.trim()})` : '';
  return `${qty} ${pres} ${state}${flavor}`;
}

export function generateId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
