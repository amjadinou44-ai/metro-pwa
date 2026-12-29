import {
  METRO_MODE,
  buildGeocodeUrl,
  buildStoptimesUrl,
  normalizeStation,
  normalizeDeparture,
  formatStationTime,
  formatDelay
} from './transit.js';

const STORAGE_KEY = 'metro-pwa:favorites';
const elements = {
  searchForm: document.querySelector('#search-form'),
  searchInput: document.querySelector('#station-search'),
  metroOnly: document.querySelector('#metro-only'),
  searchStatus: document.querySelector('#search-status'),
  stationResults: document.querySelector('#station-results'),
  favoritesList: document.querySelector('#favorites-list'),
  departuresSection: document.querySelector('#departures-section'),
  stationName: document.querySelector('#station-name'),
  stationMeta: document.querySelector('#station-meta'),
  favoriteToggle: document.querySelector('#favorite-toggle'),
  refreshButton: document.querySelector('#refresh-button'),
  showAllButton: document.querySelector('#show-all-button'),
  departureStatus: document.querySelector('#departure-status'),
  departureList: document.querySelector('#departure-list'),
  installButton: document.querySelector('#install-button'),
  connectionStatus: document.querySelector('#connection-status')
};

const state = {
  favorites: loadFavorites(),
  selected: null,
  searchController: null,
  departuresController: null,
  deferredPrompt: null
};

let searchTimer;

function loadFavorites() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value.filter((station) => station.id && station.name) : [];
  } catch {
    return [];
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.favorites));
  } catch {
    return;
  }
}

async function apiFetch(url, signal) {
  const response = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' }
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function setConnectionStatus() {
  elements.connectionStatus.textContent = navigator.onLine ? 'En ligne' : 'Hors ligne';
}

function renderStations(stations) {
  elements.stationResults.replaceChildren();
  for (const station of stations) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'station-button';
    const name = document.createElement('strong');
    name.textContent = station.name;
    const details = document.createElement('small');
    details.textContent = [station.city, station.country].filter(Boolean).join(' · ') || 'Station de transport';
    button.append(name, details);
    button.addEventListener('click', () => selectStation(station));
    item.append(button);
    elements.stationResults.append(item);
  }
}

async function searchStations() {
  const query = elements.searchInput.value.trim();
  if (query.length < 2) {
    elements.stationResults.replaceChildren();
    elements.searchStatus.textContent = 'Saisis au moins deux caractères.';
    return;
  }

  state.searchController?.abort();
  const controller = new AbortController();
  state.searchController = controller;
  elements.searchStatus.textContent = 'Recherche en cours…';
  elements.stationResults.replaceChildren();

  try {
    const data = await apiFetch(buildGeocodeUrl(query, {
      mode: elements.metroOnly.checked ? METRO_MODE : ''
    }), controller.signal);
    if (controller.signal.aborted) return;
    const stations = (Array.isArray(data) ? data : []).map(normalizeStation).filter((station) => station.id);
    renderStations(stations);
    elements.searchStatus.textContent = stations.length
      ? `${stations.length} station(s) trouvée(s).`
      : 'Aucune station trouvée. Essaie une autre ville ou désactive « Métro uniquement ».';
  } catch (error) {
    if (error.name === 'AbortError') return;
    elements.searchStatus.textContent = 'Recherche indisponible. Vérifie ta connexion puis réessaie.';
  }
}

function selectStation(station) {
  state.selected = station;
  elements.departuresSection.hidden = false;
  elements.stationName.textContent = station.name;
  elements.stationMeta.textContent = [station.city, station.country, station.tz].filter(Boolean).join(' · ');
  updateFavoriteButton();
  loadDepartures();
  elements.departuresSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function loadDepartures() {
  if (!state.selected) return;
  state.departuresController?.abort();
  const controller = new AbortController();
  state.departuresController = controller;
  elements.departureStatus.textContent = 'Chargement des passages…';
  elements.departureList.replaceChildren();
  elements.showAllButton.hidden = true;

  try {
    const data = await apiFetch(buildStoptimesUrl(state.selected.id, {
      mode: elements.metroOnly.checked ? METRO_MODE : ''
    }), controller.signal);
    if (controller.signal.aborted) return;
    const departures = (Array.isArray(data.stopTimes) ? data.stopTimes : []).map(normalizeDeparture);
    renderDepartures(departures, data.place);
  } catch (error) {
    if (error.name === 'AbortError') return;
    elements.departureStatus.textContent = 'Passages indisponibles. Vérifie ta connexion puis actualise.';
  }
}

function createDepartureItem(departure, timeZone) {
  const item = document.createElement('li');
  item.className = 'departure-item';

  const badge = document.createElement('span');
  badge.className = 'line-badge';
  badge.textContent = departure.line;
  badge.style.backgroundColor = departure.lineColor || '#164e63';
  badge.style.color = departure.textColor;

  const content = document.createElement('div');
  const time = document.createElement('div');
  time.className = 'departure-time';
  time.textContent = formatStationTime(departure.time, timeZone);

  const destination = document.createElement('p');
  destination.className = 'departure-destination';
  destination.textContent = departure.destination || 'Destination non indiquée';

  const status = document.createElement('span');
  status.className = 'departure-status';
  if (departure.cancelled) status.classList.add('cancelled');
  else if (departure.delayMinutes !== 0) status.classList.add('delayed');
  else if (departure.realTime) status.classList.add('realtime');
  status.textContent = formatDelay(departure);

  const meta = document.createElement('div');
  meta.className = 'departure-meta';
  meta.textContent = [departure.track ? `Voie ${departure.track}` : '', departure.agency].filter(Boolean).join(' · ');

  content.append(time, destination, status);
  if (meta.textContent) content.append(meta);

  for (const alert of departure.alerts) {
    const alertElement = document.createElement('div');
    alertElement.className = 'departure-alert';
    alertElement.textContent = `Perturbation : ${alert}`;
    content.append(alertElement);
  }

  item.append(badge, content);
  return item;
}

function renderDepartures(departures, place) {
  const timeZone = place?.tz || state.selected?.tz || '';
  elements.departureList.replaceChildren();
  for (const departure of departures) {
    elements.departureList.append(createDepartureItem(departure, timeZone));
  }
  elements.departureStatus.textContent = departures.length
    ? `${departures.length} passages · heure locale de la station`
    : 'Aucun passage trouvé pour cette station.';
  elements.showAllButton.hidden = !(departures.length === 0 && elements.metroOnly.checked);
}

function isFavorite(station) {
  return state.favorites.some((favorite) => favorite.id === station.id);
}

function updateFavoriteButton() {
  if (!state.selected) return;
  const favorite = isFavorite(state.selected);
  elements.favoriteToggle.textContent = favorite ? '★ Retirer des favoris' : '☆ Ajouter aux favoris';
  elements.favoriteToggle.setAttribute('aria-pressed', String(favorite));
}

function renderFavorites() {
  elements.favoritesList.replaceChildren();
  if (!state.favorites.length) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'Aucune station favorite pour le moment.';
    elements.favoritesList.append(empty);
    return;
  }

  for (const station of state.favorites) {
    const item = document.createElement('div');
    item.className = 'favorite-item';
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'favorite-open';
    const name = document.createElement('strong');
    name.textContent = station.name;
    const details = document.createElement('small');
    details.textContent = [station.city, station.country].filter(Boolean).join(' · ');
    open.append(name, details);
    open.addEventListener('click', () => selectStation(station));

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'button secondary favorite-remove';
    remove.textContent = 'Retirer';
    remove.setAttribute('aria-label', `Retirer ${station.name} des favoris`);
    remove.addEventListener('click', () => {
      state.favorites = state.favorites.filter((favorite) => favorite.id !== station.id);
      saveFavorites();
      renderFavorites();
      updateFavoriteButton();
    });

    item.append(open, remove);
    elements.favoritesList.append(item);
  }
}

function toggleFavorite() {
  if (!state.selected) return;
  if (isFavorite(state.selected)) {
    state.favorites = state.favorites.filter((favorite) => favorite.id !== state.selected.id);
  } else {
    state.favorites.push(state.selected);
  }
  saveFavorites();
  renderFavorites();
  updateFavoriteButton();
}

elements.searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  clearTimeout(searchTimer);
  searchStations();
});

elements.searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(searchStations, 350);
});

elements.metroOnly.addEventListener('change', () => {
  if (elements.searchInput.value.trim().length >= 2) searchStations();
  if (state.selected) loadDepartures();
});

elements.refreshButton.addEventListener('click', loadDepartures);
elements.favoriteToggle.addEventListener('click', toggleFavorite);
elements.showAllButton.addEventListener('click', () => {
  elements.metroOnly.checked = false;
  loadDepartures();
});

window.addEventListener('online', setConnectionStatus);
window.addEventListener('offline', setConnectionStatus);

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  state.deferredPrompt = event;
  elements.installButton.hidden = false;
});

elements.installButton.addEventListener('click', async () => {
  if (!state.deferredPrompt) return;
  elements.installButton.disabled = true;
  state.deferredPrompt.prompt();
  await state.deferredPrompt.userChoice;
  state.deferredPrompt = null;
  elements.installButton.hidden = true;
  elements.installButton.disabled = false;
});

window.addEventListener('appinstalled', () => {
  state.deferredPrompt = null;
  elements.installButton.hidden = true;
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

setConnectionStatus();
renderFavorites();
