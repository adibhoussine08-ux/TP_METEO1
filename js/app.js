

const API_KEY  = '79d219523128a729d85335984a19e88c';
const BASE_URL = 'https://api.openweathermap.org/data/2.5';
const GEO_URL  = 'https://api.openweathermap.org/geo/1.0/direct';

// ============================================================
//  ÉTAT GLOBAL
// ============================================================
let currentCity        = 'Casablanca';
let currentWeatherData = null;
let isNightMode        = false;

// Charger les favoris depuis localStorage
let favorites = [];
try {
  favorites = JSON.parse(localStorage.getItem('meteo_favorites')) || [];
} catch(e) {
  favorites = [];
}
function formatTime(unixTs, tzOffset) {
  const d = new Date((unixTs + tzOffset) * 1000);
  const h = String(d.getUTCHours()).padStart(2,'0');
  const m = String(d.getUTCMinutes()).padStart(2,'0');
  return h + ':' + m;
}

function formatDate(unixTs) {
  return new Date(unixTs * 1000).toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long'
  });
}

function getDayName(unixTs) {
  const days = ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];
  return days[new Date(unixTs * 1000).getDay()];
}

function iconUrl(icon) {
  return 'https://openweathermap.org/img/wn/' + icon + '@2x.png';
}

function isNightTime(dt, sunrise, sunset) {
  return dt < sunrise || dt > sunset;
}

// ============================================================
//  MODE JOUR / NUIT
// ============================================================
function setTheme(night) {
  isNightMode = night;
  const app = document.getElementById('app');
  const btn = document.getElementById('theme-toggle-btn');
  if (night) {
    app.classList.remove('day-mode');
    app.classList.add('night-mode');
    btn.textContent = '☀️';
  } else {
    app.classList.remove('night-mode');
    app.classList.add('day-mode');
    btn.textContent = '🌙';
  }
}

// Bouton toggle manuel
document.getElementById('theme-toggle-btn').addEventListener('click', function() {
  setTheme(!isNightMode);
});
function updateClock() {
  const el = document.getElementById('time-display');
  if (el) {
    el.textContent = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit', minute: '2-digit'
    });
  }
}
setInterval(updateClock, 1000);
updateClock();

function showLoader() {
  document.getElementById('loader').classList.add('active');
  document.getElementById('weather-data').classList.remove('active');
  document.getElementById('error-msg').classList.remove('active');
}
function hideLoader() {
  document.getElementById('loader').classList.remove('active');
}
function showError(msg) {
  hideLoader();
  const el = document.getElementById('error-msg');
  el.textContent = '❌ ' + msg;
  el.classList.add('active');
}
function showWeatherData() {
  document.getElementById('weather-data').classList.add('active');
  document.getElementById('error-msg').classList.remove('active');
}

// ============================================================
//  APPEL API
// ============================================================
async function getWeather(city) {
  if (!city || city.trim() === '') return;
  currentCity = city.trim();
  showLoader();

  try {
    // 1. Géocodage
    const geoRes = await fetch(
      GEO_URL + '?q=' + encodeURIComponent(currentCity) + '&limit=1&appid=' + API_KEY
    );
    if (!geoRes.ok) throw new Error('Erreur réseau lors du géocodage');
    const geoData = await geoRes.json();
    if (!geoData || geoData.length === 0) {
      throw new Error('Ville "' + currentCity + '" introuvable. Vérifiez l\'orthographe.');
    }
    const lat     = geoData[0].lat;
    const lon     = geoData[0].lon;
    const country = geoData[0].country;
    const name    = geoData[0].name;

    // 2. Météo actuelle
    const wRes = await fetch(
      BASE_URL + '/weather?lat=' + lat + '&lon=' + lon +
      '&appid=' + API_KEY + '&units=metric&lang=fr'
    );
    if (!wRes.ok) throw new Error('Impossible de charger la météo');
    const wData = await wRes.json();

    // 3. Prévisions
    const fRes = await fetch(
      BASE_URL + '/forecast?lat=' + lat + '&lon=' + lon +
      '&appid=' + API_KEY + '&units=metric&lang=fr'
    );
    if (!fRes.ok) throw new Error('Impossible de charger les prévisions');
    const fData = await fRes.json();

    currentWeatherData = { weatherData: wData, forecastData: fData, name: name, country: country };

    hideLoader();
    renderCurrentWeather(wData, name, country);
    renderHourlyForecast(fData);
    renderDailyForecast(fData);
    showWeatherData();
    updateFavButton();

  } catch (err) {
    showError(err.message || 'Une erreur est survenue.');
  }
}
function renderCurrentWeather(data, name, country) {
  // Thème auto selon heure locale de la ville
  const night = isNightTime(data.dt, data.sys.sunrise, data.sys.sunset);
  setTheme(night);

  document.getElementById('city-display').textContent    = name;
  document.getElementById('country-display').textContent = country + ' · ' + data.sys.country;
  document.getElementById('temp-display').innerHTML      = Math.round(data.main.temp) + '<sup>°C</sup>';
  document.getElementById('desc-display').textContent    = data.weather[0].description;
  document.getElementById('feels-display').textContent   = Math.round(data.main.feels_like);
  document.getElementById('humidity-display').textContent = data.main.humidity + '%';
  document.getElementById('wind-display').textContent    = Math.round(data.wind.speed * 3.6);
  document.getElementById('vis-display').textContent     = (data.visibility / 1000).toFixed(1) + ' km';
  document.getElementById('temp-min-display').textContent = Math.round(data.main.temp_min) + '°C';
  document.getElementById('temp-max-display').textContent = Math.round(data.main.temp_max) + '°C';
  document.getElementById('sunrise-display').textContent = formatTime(data.sys.sunrise, data.timezone);
  document.getElementById('sunset-display').textContent  = formatTime(data.sys.sunset,  data.timezone);
  document.getElementById('date-display').textContent    = formatDate(data.dt);
  document.getElementById('weather-icon').src            = iconUrl(data.weather[0].icon);
  document.getElementById('weather-icon').alt            = data.weather[0].description;
}
function renderHourlyForecast(data) {
  const container = document.getElementById('hourly-forecast');
  container.innerHTML = '';
  data.list.slice(0, 8).forEach(function(item, i) {
    const d    = new Date(item.dt * 1000);
    const hour = String(d.getHours()).padStart(2,'0') + 'h';
    const card = document.createElement('div');
    card.className = 'forecast-card' + (i === 0 ? ' active' : '');
    card.innerHTML =
      '<div class="fc-time">' + (i === 0 ? 'Maint.' : hour) + '</div>' +
      '<img class="fc-icon" src="' + iconUrl(item.weather[0].icon) + '" alt="' + item.weather[0].description + '" />' +
      '<div class="fc-temp">' + Math.round(item.main.temp) + '°</div>';
    container.appendChild(card);
  });
}

//  RENDU PRÉVISIONS 5 JOURS
function renderDailyForecast(data) {
  const container = document.getElementById('daily-forecast');
  container.innerHTML = '';
  const days = {};
  data.list.forEach(function(item) {
    const d   = new Date(item.dt * 1000);
    const key = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
    if (!days[key]) days[key] = [];
    days[key].push(item);
  });
  const today    = new Date();
  const todayKey = today.getFullYear() + '-' + today.getMonth() + '-' + today.getDate();
  const entries  = Object.entries(days).filter(function(e) { return e[0] !== todayKey; }).slice(0, 5);
  entries.forEach(function(entry) {
    const items   = entry[1];
    const temps   = items.map(function(i) { return i.main.temp; });
    const minTemp = Math.round(Math.min.apply(null, temps));
    const maxTemp = Math.round(Math.max.apply(null, temps));
    const mid     = items[Math.floor(items.length / 2)];
    const row     = document.createElement('div');
    row.className = 'daily-row';
    row.innerHTML =
      '<div class="daily-day">' + getDayName(mid.dt) + '</div>' +
      '<img class="daily-icon" src="' + iconUrl(mid.weather[0].icon) + '" alt="' + mid.weather[0].description + '" />' +
      '<div class="daily-desc">' + mid.weather[0].description + '</div>' +
      '<div class="daily-temps">' + maxTemp + '° <span class="low">/ ' + minTemp + '°</span></div>';
    container.appendChild(row);
  });
}

//  FAVORIS
function saveFavorites() {
  localStorage.setItem('meteo_favorites', JSON.stringify(favorites));
}

function isFavorite(cityName) {
  return favorites.some(function(f) {
    return f.name.toLowerCase() === cityName.toLowerCase();
  });
}

function toggleFavorite() {
  if (!currentWeatherData) return;
  const name    = currentWeatherData.name;
  const country = currentWeatherData.country;

  if (isFavorite(name)) {
    // Retirer
    favorites = favorites.filter(function(f) {
      return f.name.toLowerCase() !== name.toLowerCase();
    });
  } else {
    // Ajouter
    favorites.push({ name: name, country: country });
  }
  saveFavorites();
  updateFavButton();
}

function updateFavButton() {
  const btn = document.getElementById('fav-toggle-btn');
  if (!currentWeatherData) return;
  btn.textContent = isFavorite(currentWeatherData.name) ? '❤️' : '🤍';
}

//  PANEL FAVORIS

function openFavorites() {
  renderFavoritesList();
  document.getElementById('fav-panel').classList.add('open');
}

function closeFavorites() {
  document.getElementById('fav-panel').classList.remove('open');
}

function renderFavoritesList() {
  const container = document.getElementById('fav-list');
  container.innerHTML = '';

  if (favorites.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'fav-empty';
    empty.innerHTML = '<span class="fav-empty-icon">⭐</span>Aucune ville en favori.<br>Appuyez sur 🤍 pour en ajouter une.';
    container.appendChild(empty);
    return;
  }

  favorites.forEach(function(fav) {
    const safeId = fav.name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g,'');
    const item   = document.createElement('div');
    item.className = 'fav-item';

    // Partie gauche : nom ville + pays
    const infoDiv = document.createElement('div');
    infoDiv.className = 'fav-item-info';
    const nameEl = document.createElement('div');
    nameEl.className = 'fav-city-name';
    nameEl.textContent = fav.name;
    const countryEl = document.createElement('div');
    countryEl.className = 'fav-city-country';
    countryEl.textContent = fav.country || '';
    infoDiv.appendChild(nameEl);
    infoDiv.appendChild(countryEl);

    // Partie droite : temp + supprimer
    const rightDiv = document.createElement('div');
    rightDiv.className = 'fav-item-right';

    const tempEl = document.createElement('span');
    tempEl.className = 'fav-temp';
    tempEl.id = 'fav-temp-' + safeId;
    tempEl.textContent = '…';

    const removeBtn = document.createElement('button');
    removeBtn.className = 'fav-remove';
    removeBtn.textContent = '✕';
    removeBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      removeFavorite(fav.name);
    });

    rightDiv.appendChild(tempEl);
    rightDiv.appendChild(removeBtn);

    item.appendChild(infoDiv);
    item.appendChild(rightDiv);

    // Clic sur la ligne → charger la ville
    item.addEventListener('click', function(e) {
      if (e.target === removeBtn) return;
      closeFavorites();
      updateActiveChip(fav.name);
      getWeather(fav.name);
    });

    container.appendChild(item);

    // Charger la température preview
    loadFavPreviewTemp(fav.name, safeId);
  });
}

async function loadFavPreviewTemp(city, safeId) {
  try {
    const res = await fetch(
      BASE_URL + '/weather?q=' + encodeURIComponent(city) +
      '&appid=' + API_KEY + '&units=metric'
    );
    if (!res.ok) return;
    const data = await res.json();
    const el   = document.getElementById('fav-temp-' + safeId);
    if (el) el.textContent = Math.round(data.main.temp) + '°C';
  } catch(e) {
    // silencieux
  }
}

function removeFavorite(cityName) {
  favorites = favorites.filter(function(f) {
    return f.name.toLowerCase() !== cityName.toLowerCase();
  });
  saveFavorites();
  updateFavButton();
  renderFavoritesList();
}


//  CHIPS VILLES RAPIDES

function updateActiveChip(city) {
  document.querySelectorAll('.city-chip').forEach(function(chip) {
    chip.classList.toggle(
      'active',
      chip.dataset.city.toLowerCase() === city.toLowerCase()
    );
  });
}

document.querySelectorAll('.city-chip').forEach(function(chip) {
  chip.addEventListener('click', function() {
    updateActiveChip(chip.dataset.city);
    getWeather(chip.dataset.city);
  });
});


//  RECHERCHE

function doSearch() {
  const val = document.getElementById('search-input').value.trim();
  if (!val) return;
  updateActiveChip('__none__');
  getWeather(val);
  document.getElementById('search-input').value = '';
}

document.getElementById('search-input').addEventListener('keydown', function(e) {
  if (e.key === 'Enter') doSearch();
});
document.getElementById('search-icon-btn').addEventListener('click', doSearch);

//  BOUTONS PRINCIPAUX

document.getElementById('refresh-btn').addEventListener('click', function() {
  getWeather(currentCity);
});

document.getElementById('fav-toggle-btn').addEventListener('click', toggleFavorite);
document.getElementById('fav-open-btn').addEventListener('click', openFavorites);
document.getElementById('fav-close-btn').addEventListener('click', closeFavorites);

// Fermer panel en cliquant en dehors
document.getElementById('fav-panel').addEventListener('click', function(e) {
  if (e.target === document.getElementById('fav-panel')) closeFavorites();
});

// Bottom nav
document.getElementById('nav-fav').addEventListener('click', openFavorites);
document.getElementById('nav-search').addEventListener('click', function() {
  document.getElementById('search-input').focus();
  document.getElementById('search-input').scrollIntoView({ behavior: 'smooth' });
});

getWeather('Casablanca');