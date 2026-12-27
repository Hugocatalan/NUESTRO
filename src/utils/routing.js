const GEOCODE_CACHE_KEY = 'venta_beneficio_geocode_cache_v1';

function loadCache() {
  try {
    const raw = localStorage.getItem(GEOCODE_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveCache(cache) {
  try {
    localStorage.setItem(GEOCODE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore quota errors
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function haversineKm(a, b) {
  if (!a || !b) return Infinity;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(km) {
  if (km == null || !Number.isFinite(km)) return '';
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1).replace('.', ',')} km`;
}

export function buildViewboxFromCoords(coords, delta = 0.22) {
  if (!coords) return null;
  const left = coords.lng - delta;
  const top = coords.lat + delta;
  const right = coords.lng + delta;
  const bottom = coords.lat - delta;
  return `${left},${top},${right},${bottom}`;
}

async function fetchNominatim(params) {
  const url = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (Array.isArray(data) && data.length > 0) {
    return {
      lat: Number(data[0].lat),
      lng: Number(data[0].lon),
      displayName: data[0].display_name || '',
    };
  }
  return null;
}

export async function geocodeCityCenter(cityContext) {
  const clean = (cityContext || '').trim();
  if (!clean) return null;

  const cache = loadCache();
  const cacheKey = `city::${clean.toLowerCase()}`;
  if (cache[cacheKey]) {
    return { coords: cache[cacheKey], fromCache: true };
  }

  // If user wrote "Santa Fe, Argentina", prefer "Santa Fe Capital, Argentina" to avoid province-wide box
  const normalized = /^santa fe\s*,?\s*argentina$/i.test(clean)
    ? 'Santa Fe Capital, Santa Fe, Argentina'
    : clean;

  const params = new URLSearchParams({
    format: 'json',
    limit: '1',
    q: normalized,
  });

  const found = await fetchNominatim(params);
  if (found) {
    cache[cacheKey] = found;
    saveCache(cache);
    return { coords: found, fromCache: false };
  }
  return { coords: null, fromCache: false };
}

export async function geocodeAddress(address, cityContext = '', viewbox = null) {
  const cleanAddr = (address || '').trim();
  if (!cleanAddr) return { coords: null, fromCache: true };

  const cleanCity = (cityContext || '').trim();
  const cache = loadCache();
  const cacheKey = `addr::${cleanAddr.toLowerCase()}::${cleanCity.toLowerCase()}::${viewbox ? 'vb' : 'novb'}`;

  if (cache[cacheKey]) {
    return { coords: cache[cacheKey], fromCache: true };
  }

  // First try bounded within the city/driver viewbox so street names don't jump to other cities
  if (viewbox) {
    const boundedParams = new URLSearchParams({
      format: 'json',
      limit: '1',
      viewbox,
      bounded: '1',
      q: cleanAddr,
    });
    const boundedHit = await fetchNominatim(boundedParams);
    if (boundedHit) {
      cache[cacheKey] = boundedHit;
      saveCache(cache);
      return { coords: boundedHit, fromCache: false };
    }
    await sleep(950);
  }

  // Fallback with full address + cityContext
  const fullQuery = cleanCity ? `${cleanAddr}, ${cleanCity}` : cleanAddr;
  const fallbackParams = new URLSearchParams({
    format: 'json',
    limit: '1',
    q: fullQuery,
  });
  const hit = await fetchNominatim(fallbackParams);
  if (hit) {
    cache[cacheKey] = hit;
    saveCache(cache);
    return { coords: hit, fromCache: false };
  }

  return { coords: null, fromCache: false };
}

function routeLength(sequence, startCoords) {
  let total = 0;
  let prev = startCoords || null;
  for (const item of sequence) {
    if (prev) {
      total += haversineKm(prev, item.coords);
    }
    prev = item.coords;
  }
  return total;
}

function twoOptOpenPath(sequence, startCoords) {
  if (sequence.length < 3) return sequence;
  let best = [...sequence];
  let bestDist = routeLength(best, startCoords);
  let improved = true;
  let guard = 0;

  while (improved && guard < 40) {
    improved = false;
    guard += 1;
    for (let i = 0; i < best.length - 1; i++) {
      for (let k = i + 1; k < best.length; k++) {
        const candidate = [
          ...best.slice(0, i),
          ...best.slice(i, k + 1).reverse(),
          ...best.slice(k + 1),
        ];
        const candDist = routeLength(candidate, startCoords);
        if (candDist + 0.001 < bestDist) {
          best = candidate;
          bestDist = candDist;
          improved = true;
        }
      }
    }
  }
  return best;
}

function nearestNeighborOrder(items, startCoords, fixedFirstIndex = null) {
  const remaining = [...items];
  const ordered = [];
  let currentCoords = startCoords;

  if (!currentCoords && fixedFirstIndex !== null) {
    const [first] = remaining.splice(fixedFirstIndex, 1);
    ordered.push(first);
    currentCoords = first.coords;
  }

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = haversineKm(currentCoords, remaining[i].coords);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const [picked] = remaining.splice(bestIdx, 1);
    ordered.push(picked);
    currentCoords = picked.coords;
  }

  return twoOptOpenPath(ordered, startCoords);
}

/**
 * Optimizes delivery stops by proximity from startCoords (if given) or minimum chain between stops.
 * Returns { orderedIds, distancesById, unlocatedIds, totalDistanceKm }.
 */
export function optimizeStopSequence(stopsWithCoords, startCoords = null) {
  const located = stopsWithCoords.filter((s) => s.coords && Number.isFinite(s.coords.lat));
  const unlocated = stopsWithCoords.filter((s) => !s.coords || !Number.isFinite(s.coords.lat));

  let bestSequence = [];

  if (located.length <= 1) {
    bestSequence = [...located];
  } else if (startCoords) {
    bestSequence = nearestNeighborOrder(located, startCoords);
  } else {
    // No starting point: try each stop as start and pick shortest overall path between stops
    let bestTotal = Infinity;
    for (let i = 0; i < located.length; i++) {
      const seq = nearestNeighborOrder(located, null, i);
      const dist = routeLength(seq, null);
      if (dist < bestTotal) {
        bestTotal = dist;
        bestSequence = seq;
      }
    }
  }

  const distancesById = {};
  let totalDistanceKm = 0;
  let prev = startCoords || null;

  bestSequence.forEach((item, index) => {
    if (prev) {
      const legKm = haversineKm(prev, item.coords);
      totalDistanceKm += legKm;
      distancesById[item.id] = {
        km: legKm,
        fromStart: index === 0 && Boolean(startCoords),
      };
    } else {
      distancesById[item.id] = { km: null, fromStart: false };
    }
    prev = item.coords;
  });

  return {
    orderedIds: [...bestSequence.map((s) => s.id), ...unlocated.map((s) => s.id)],
    distancesById,
    unlocatedIds: unlocated.map((s) => s.id),
    totalDistanceKm,
  };
}

export async function geocodeStopsBatch(orders, cityContext, startCoords, startAddress, onProgress) {
  // 1. Establish a viewbox around GPS or city center so street queries stay in-city
  let activeStartCoords = startCoords || null;
  let viewbox = activeStartCoords ? buildViewboxFromCoords(activeStartCoords) : null;

  if (!viewbox && cityContext?.trim()) {
    onProgress?.('Ubicando zona de reparto...');
    const cityRes = await geocodeCityCenter(cityContext);
    if (cityRes?.coords) {
      viewbox = buildViewboxFromCoords(cityRes.coords);
    }
    if (!cityRes?.fromCache) await sleep(950);
  }

  // 2. If user typed a starting address (and didn't use GPS), geocode it first
  if (!activeStartCoords && startAddress?.trim()) {
    onProgress?.('Ubicando punto de partida...');
    const startRes = await geocodeAddress(startAddress, cityContext, viewbox);
    if (startRes?.coords) {
      activeStartCoords = startRes.coords;
      viewbox = buildViewboxFromCoords(activeStartCoords);
    }
    if (!startRes?.fromCache) await sleep(950);
  }

  // 3. Geocode each stop address
  const results = [];
  for (let i = 0; i < orders.length; i++) {
    const order = orders[i];
    onProgress?.(`Ubicando direcciones (${i + 1}/${orders.length})...`);
    const res = await geocodeAddress(order.address, cityContext, viewbox);
    results.push({ id: order.id, coords: res.coords });
    if (!res.fromCache && i < orders.length - 1) {
      await sleep(950);
    }
  }

  return { startCoords: activeStartCoords, stopsWithCoords: results };
}
