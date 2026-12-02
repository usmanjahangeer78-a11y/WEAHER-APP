// Uses Open-Meteo (free, no API key needed)
const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";

const els = {
  input: document.getElementById("cityInput"),
  searchBtn: document.getElementById("searchBtn"),
  locBtn: document.getElementById("locBtn"),
  unitBtn: document.getElementById("unitBtn"),
  message: document.getElementById("message"),
  current: document.getElementById("current"),
  place: document.getElementById("place"),
  desc: document.getElementById("desc"),
  icon: document.getElementById("icon"),
  temp: document.getElementById("temp"),
  feels: document.getElementById("feels"),
  humidity: document.getElementById("humidity"),
  wind: document.getElementById("wind"),
  forecastWrap: document.getElementById("forecastWrap"),
  forecast: document.getElementById("forecast"),
};

let unit = "celsius"; // or "fahrenheit"
let lastPlace = null; // { name, lat, lon }

// Weather code -> [description, emoji]
const CODES = {
  0: ["Clear sky", "☀️"], 1: ["Mostly clear", "🌤️"], 2: ["Partly cloudy", "⛅"], 3: ["Overcast", "☁️"],
  45: ["Fog", "🌫️"], 48: ["Freezing fog", "🌫️"],
  51: ["Light drizzle", "🌦️"], 53: ["Drizzle", "🌦️"], 55: ["Heavy drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"], 57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"], 63: ["Rain", "🌧️"], 65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"], 67: ["Freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"], 73: ["Snow", "❄️"], 75: ["Heavy snow", "❄️"], 77: ["Snow grains", "❄️"],
  80: ["Rain showers", "🌦️"], 81: ["Rain showers", "🌧️"], 82: ["Violent showers", "⛈️"],
  85: ["Snow showers", "🌨️"], 86: ["Snow showers", "🌨️"],
  95: ["Thunderstorm", "⛈️"], 96: ["Thunderstorm with hail", "⛈️"], 99: ["Thunderstorm with hail", "⛈️"],
};

const lookup = (code) => CODES[code] || ["Unknown", "🌈"];

function showMessage(text, isError = false) {
  els.message.textContent = text;
  els.message.classList.toggle("error", isError);
}

function setLoading(isLoading) {
  els.searchBtn.disabled = isLoading;
  els.locBtn.disabled = isLoading;
  if (isLoading) showMessage("Loading weather…");
}

async function searchCity(name) {
  const res = await fetch(`${GEO_URL}?name=${encodeURIComponent(name)}&count=1&language=en`);
  if (!res.ok) throw new Error("Could not reach the location service.");
  const data = await res.json();
  if (!data.results || !data.results.length) {
    throw new Error(`No city found for "${name}". Check the spelling and try again.`);
  }
  const r = data.results[0];
  return { name: [r.name, r.admin1, r.country].filter(Boolean).join(", "), lat: r.latitude, lon: r.longitude };
}

async function fetchWeather(place) {
  const params = new URLSearchParams({
    latitude: place.lat,
    longitude: place.lon,
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    temperature_unit: unit,
    wind_speed_unit: unit === "celsius" ? "kmh" : "mph",
    timezone: "auto",
    forecast_days: 6,
  });
  const res = await fetch(`${WEATHER_URL}?${params}`);
  if (!res.ok) throw new Error("Could not load the weather. Try again in a moment.");
  return res.json();
}

function render(place, data) {
  const sym = unit === "celsius" ? "°C" : "°F";
  const windUnit = unit === "celsius" ? "km/h" : "mph";
  const c = data.current;
  const [desc, emoji] = lookup(c.weather_code);

  els.place.textContent = place.name;
  els.desc.textContent = desc;
  els.icon.textContent = emoji;
  els.temp.textContent = `${Math.round(c.temperature_2m)}°`;
  els.feels.textContent = `${Math.round(c.apparent_temperature)}${sym}`;
  els.humidity.textContent = `${c.relative_humidity_2m}%`;
  els.wind.textContent = `${Math.round(c.wind_speed_10m)} ${windUnit}`;

  // Skip today (index 0), show the next 5 days
  els.forecast.innerHTML = "";
  for (let i = 1; i < data.daily.time.length; i++) {
    const date = new Date(data.daily.time[i] + "T00:00:00");
    const dayName = date.toLocaleDateString("en-US", { weekday: "short" });
    const [dDesc, dEmoji] = lookup(data.daily.weather_code[i]);

    const card = document.createElement("div");
    card.className = "day";
    card.innerHTML = `
      <span>${dayName}</span>
      <span class="emoji" title="${dDesc}">${dEmoji}</span>
      <span class="hi">${Math.round(data.daily.temperature_2m_max[i])}°</span>
      <span>${Math.round(data.daily.temperature_2m_min[i])}°</span>
    `;
    els.forecast.appendChild(card);
  }

  els.current.classList.remove("hidden");
  els.forecastWrap.classList.remove("hidden");
  showMessage("");
}

async function loadPlace(place) {
  try {
    setLoading(true);
    lastPlace = place;
    const data = await fetchWeather(place);
    render(place, data);
  } catch (err) {
    showMessage(err.message || "Something went wrong.", true);
  } finally {
    els.searchBtn.disabled = false;
    els.locBtn.disabled = false;
  }
}

async function handleSearch() {
  const name = els.input.value.trim();
  if (!name) {
    showMessage("Type a city name first.", true);
    return;
  }
  try {
    setLoading(true);
    const place = await searchCity(name);
    await loadPlace(place);
  } catch (err) {
    showMessage(err.message, true);
    els.searchBtn.disabled = false;
    els.locBtn.disabled = false;
  }
}

function handleLocation() {
  if (!navigator.geolocation) {
    showMessage("Your browser does not support location. Search for a city instead.", true);
    return;
  }
  showMessage("Finding your location…");
  navigator.geolocation.getCurrentPosition(
    (pos) => loadPlace({ name: "Your location", lat: pos.coords.latitude, lon: pos.coords.longitude }),
    () => showMessage("Location access was blocked. Allow it in your browser or search for a city.", true)
  );
}

function toggleUnit() {
  unit = unit === "celsius" ? "fahrenheit" : "celsius";
  els.unitBtn.textContent = unit === "celsius" ? "°C" : "°F";
  if (lastPlace) loadPlace(lastPlace);
}

els.searchBtn.addEventListener("click", handleSearch);
els.locBtn.addEventListener("click", handleLocation);
els.unitBtn.addEventListener("click", toggleUnit);
els.input.addEventListener("keydown", (e) => { if (e.key === "Enter") handleSearch(); });

// Load a default city on start
loadPlace({ name: "Bahawalpur, Punjab, Pakistan", lat: 29.3956, lon: 71.6836 });
// Turn coordinates into a readable place name (free, no API key)
async function getPlaceName(lat, lon) {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Reverse geocoding failed");
    const d = await res.json();
    const parts = [d.locality || d.city, d.principalSubdivision, d.countryName].filter(Boolean);
    return parts.length ? parts.join(", ") : "Your location";
  } catch {
    return "Your location";
  }
}

function handleLocation() {
  if (!navigator.geolocation) {
    showMessage("Your browser does not support location. Search for a city instead.", true);
    return;
  }

  showMessage("Finding your location…");
  els.locBtn.disabled = true;

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      const name = await getPlaceName(latitude, longitude);

      await loadPlace({ name: `📍 ${name}`, lat: latitude, lon: longitude });

      console.log(
        `You are at ${name} (${latitude.toFixed(4)}, ${longitude.toFixed(4)}), accurate to about ${Math.round(accuracy)} m`
      );
    },
    (err) => {
      els.locBtn.disabled = false;
      const messages = {
        1: "Location access was blocked. Allow it in your browser settings or search for a city.",
        2: "Your location could not be determined. Check your connection or GPS and try again.",
        3: "Finding your location took too long. Try again.",
      };
      showMessage(messages[err.code] || "Could not get your location.", true);
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
}