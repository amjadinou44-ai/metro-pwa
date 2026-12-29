import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGeocodeUrl,
  buildStoptimesUrl,
  normalizeStation,
  normalizeDeparture,
  formatStationTime,
  formatDelay
} from '../transit.js';

test('buildGeocodeUrl recherche uniquement des stations', () => {
  const url = buildGeocodeUrl('Châtelet');
  assert.equal(url.origin + url.pathname, 'https://api.transitous.org/api/v1/geocode');
  assert.equal(url.searchParams.get('text'), 'Châtelet');
  assert.equal(url.searchParams.get('type'), 'STOP');
  assert.equal(url.searchParams.get('mode'), 'SUBWAY');
});

test('buildStoptimesUrl peut inclure tous les modes', () => {
  const url = buildStoptimesUrl('station-1', { mode: '' });
  assert.equal(url.searchParams.get('stopId'), 'station-1');
  assert.equal(url.searchParams.has('mode'), false);
  assert.equal(url.searchParams.get('direction'), 'LATER');
});

test('normalizeStation utilise la ville par défaut', () => {
  const station = normalizeStation({
    id: 'station-1',
    name: 'Châtelet',
    country: 'FR',
    tz: 'Europe/Paris',
    modes: ['SUBWAY'],
    areas: [
      { name: 'France', adminLevel: 2 },
      { name: 'Paris', adminLevel: 6, default: true }
    ]
  });
  assert.equal(station.city, 'Paris');
  assert.equal(station.label, 'Châtelet · Paris · FR');
});

test('normalizeDeparture calcule le retard et la couleur', () => {
  const departure = normalizeDeparture({
    tripId: 'trip-1',
    displayName: 'U1',
    routeColor: 'c52b1e',
    routeTextColor: 'ffffff',
    headsign: 'La Défense',
    realTime: true,
    place: {
      stopId: 'station-1',
      scheduledDeparture: '2026-12-29T10:43:00Z',
      departure: '2026-12-29T10:46:00Z',
      alerts: [{ headerText: 'Travaux' }]
    }
  });
  assert.equal(departure.line, 'U1');
  assert.equal(departure.lineColor, '#c52b1e');
  assert.equal(departure.delayMinutes, 3);
  assert.equal(formatDelay(departure), '+3 min');
  assert.deepEqual(departure.alerts, ['Travaux']);
});

test('normalizeDeparture signale une annulation', () => {
  const departure = normalizeDeparture({
    place: {
      scheduledDeparture: '2026-12-29T10:43:00Z',
      departure: '2026-12-29T10:43:00Z',
      cancelled: true
    }
  });
  assert.equal(departure.cancelled, true);
  assert.equal(formatDelay(departure), 'Annulé');
});

test('formatStationTime utilise le fuseau de la station', () => {
  assert.equal(formatStationTime('2026-12-29T10:46:00Z', 'Europe/Paris'), '11:46');
  assert.equal(formatStationTime('invalide', 'Europe/Paris'), '--:--');
});
