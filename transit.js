export const API_BASE = 'https://api.transitous.org/api';
export const METRO_MODE = 'SUBWAY';

export function buildGeocodeUrl(text, { language = 'fr', mode = METRO_MODE, limit = 8 } = {}) {
  const url = new URL(`${API_BASE}/v1/geocode`);
  url.searchParams.set('text', text);
  url.searchParams.set('type', 'STOP');
  url.searchParams.set('numResults', String(limit));
  url.searchParams.set('language', language);
  if (mode) url.searchParams.set('mode', mode);
  return url;
}

export function buildStoptimesUrl(stopId, { language = 'fr', mode = METRO_MODE, limit = 30 } = {}) {
  const url = new URL(`${API_BASE}/v6/stoptimes`);
  url.searchParams.set('stopId', stopId);
  url.searchParams.set('n', String(limit));
  url.searchParams.set('direction', 'LATER');
  url.searchParams.set('arriveBy', 'false');
  url.searchParams.set('language', language);
  url.searchParams.set('withAlerts', 'true');
  if (mode) url.searchParams.set('mode', mode);
  return url;
}

export function normalizeStation(match) {
  const areas = Array.isArray(match.areas) ? match.areas : [];
  const defaultArea = areas.find((area) => area.default && area.adminLevel >= 6);
  const cityArea = areas.find((area) => area.adminLevel === 6) || areas.find((area) => area.adminLevel === 4);
  const city = defaultArea?.name || cityArea?.name || '';
  const modes = Array.isArray(match.modes) ? match.modes : [];
  return {
    id: match.id,
    name: match.name || 'Station',
    city,
    country: match.country || '',
    lat: match.lat,
    lon: match.lon,
    tz: match.tz || '',
    modes,
    label: [match.name, city, match.country].filter(Boolean).join(' · ')
  };
}

function normalizeColor(value) {
  return typeof value === 'string' && /^[0-9a-f]{6}$/i.test(value) ? `#${value}` : '';
}

export function normalizeDeparture(item) {
  const place = item.place || {};
  const scheduled = place.scheduledDeparture || place.scheduledArrival || place.departure || place.arrival || '';
  const actual = place.departure || place.arrival || scheduled;
  const delayMs = scheduled && actual ? Date.parse(actual) - Date.parse(scheduled) : 0;
  const delayMinutes = Number.isFinite(delayMs) ? Math.round(delayMs / 60000) : 0;
  const alerts = Array.isArray(place.alerts) ? place.alerts : [];
  return {
    id: [item.tripId, place.stopId, actual].filter(Boolean).join('|'),
    line: item.displayName || item.routeShortName || item.routeLongName || 'Ligne',
    lineColor: normalizeColor(item.routeColor),
    textColor: normalizeColor(item.routeTextColor) || '#ffffff',
    destination: item.headsign || item.tripTo?.name || '',
    time: actual || scheduled,
    scheduledTime: scheduled,
    realTime: Boolean(item.realTime),
    delayMinutes,
    cancelled: Boolean(place.cancelled || item.cancelled || item.tripCancelled),
    mode: item.mode || '',
    agency: item.agencyName || '',
    track: item.tripTo?.track || item.tripTo?.scheduledTrack || '',
    alerts: alerts.map((alert) => alert.headerText).filter(Boolean)
  };
}

export function formatStationTime(value, timeZone) {
  if (!value) return '--:--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--:--';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timeZone || undefined
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(date);
  }
}

export function formatDelay(departure) {
  if (departure.cancelled) return 'Annulé';
  if (!departure.realTime) return 'Horaire théorique';
  if (!departure.delayMinutes) return 'Temps réel';
  return departure.delayMinutes > 0 ? `+${departure.delayMinutes} min` : `${departure.delayMinutes} min`;
}
