"use client";

import { useState, useEffect } from 'react';
import { geocodeCity, fetchWeather } from '../utils/weatherapi';

const WMO_MAP = {
  0:  { description: 'Clear Sky',              emoji: '☀️'  },
  1:  { description: 'Mainly Clear',           emoji: '🌤️' },
  2:  { description: 'Partly Cloudy',          emoji: '⛅'  },
  3:  { description: 'Overcast',               emoji: '☁️'  },
  45: { description: 'Foggy',                  emoji: '🌫️' },
  48: { description: 'Rime Fog',               emoji: '🌫️' },
  51: { description: 'Light Drizzle',          emoji: '🌦️' },
  53: { description: 'Moderate Drizzle',       emoji: '🌦️' },
  55: { description: 'Dense Drizzle',          emoji: '🌧️' },
  56: { description: 'Freezing Drizzle',       emoji: '🌨️' },
  57: { description: 'Heavy Freezing Drizzle', emoji: '🌨️' },
  61: { description: 'Slight Rain',            emoji: '🌧️' },
  63: { description: 'Moderate Rain',          emoji: '🌧️' },
  65: { description: 'Heavy Rain',             emoji: '🌧️' },
  66: { description: 'Freezing Rain',          emoji: '🌨️' },
  67: { description: 'Heavy Freezing Rain',    emoji: '🌨️' },
  71: { description: 'Slight Snowfall',        emoji: '❄️'  },
  73: { description: 'Moderate Snowfall',      emoji: '❄️'  },
  75: { description: 'Heavy Snowfall',         emoji: '❄️'  },
  77: { description: 'Snow Grains',            emoji: '🌨️' },
  80: { description: 'Slight Rain Showers',    emoji: '🌦️' },
  81: { description: 'Moderate Rain Showers',  emoji: '🌧️' },
  82: { description: 'Violent Rain Showers',   emoji: '🌧️' },
  85: { description: 'Slight Snow Showers',    emoji: '🌨️' },
  86: { description: 'Heavy Snow Showers',     emoji: '❄️'  },
  95: { description: 'Thunderstorm',           emoji: '⛈️'  },
  96: { description: 'Thunderstorm w/ Hail',   emoji: '⛈️'  },
  99: { description: 'Thunderstorm w/ Hail',   emoji: '⛈️'  },
};

function resolveWMO(code) {
  return WMO_MAP[code] ?? { description: 'Unknown', emoji: '🌤️' };
}

function formatISOTime(isoStr) {
  if (!isoStr) return '--:--';
  const d = new Date(isoStr);
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export default function Home() {
  const [cityInput, setCityInput] = useState('');
  const [currentCity, setCurrentCity] = useState(null);
  const [weatherData, setWeatherData] = useState(null);
  
  const [viewState, setViewState] = useState('empty'); // 'empty', 'loading', 'weather', 'error'
  const [errorInfo, setErrorInfo] = useState({ title: '', message: '' });
  
  const [now, setNow] = useState(null); // null originally to avoid hydration mismatch
  
  const [recentSearches, setRecentSearches] = useState([]);

  // Time-based theme logic + initial date load
  useEffect(() => {
    const updateTimeAndTheme = () => {
      const currentTime = new Date();
      setNow(currentTime);
      
      const hours = currentTime.getHours();
      const minutes = currentTime.getMinutes();
      const timeInMinutes = hours * 60 + minutes;
      
      const morningStart = 6 * 60 + 30; // 6:30 AM
      const sunsetStart = 17 * 60 + 30; // 5:30 PM
      const nightStart = 18 * 60 + 30; // 6:30 PM
      
      let newTheme = 'night-theme';
      if (timeInMinutes >= morningStart && timeInMinutes < sunsetStart) {
        newTheme = 'day-theme';
      } else if (timeInMinutes >= sunsetStart && timeInMinutes < nightStart) {
        newTheme = 'sunset-theme';
      }
      
      const themeClasses = ['night-theme', 'day-theme', 'sunset-theme'];
      themeClasses.forEach(c => document.body.classList.remove(c));
      document.body.classList.add(newTheme);
    };
    
    updateTimeAndTheme(); // Initial call
    const intervalId = setInterval(updateTimeAndTheme, 1000);
    return () => clearInterval(intervalId);
  }, []);

  // Load recent searches
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('wn_recent') || '[]');
      setRecentSearches(stored);
    } catch (e) {}
  }, []);

  const saveRecent = (list) => {
    setRecentSearches(list);
    localStorage.setItem('wn_recent', JSON.stringify(list));
  };
  
  const addToRecent = (city) => {
    let list = [...recentSearches];
    list = list.filter((c) => c.toLowerCase() !== city.toLowerCase());
    list.unshift(city);
    if (list.length > 5) list = list.slice(0, 5);
    saveRecent(list);
  };

  const handleSearch = async (searchCity) => {
    const query = searchCity?.trim();
    if (!query) return;

    setCityInput(query);
    setCurrentCity(query);
    setViewState('loading');

    try {
      const geo = await geocodeCity(query);
      const weather = await fetchWeather(geo.latitude, geo.longitude, geo.timezone);
      
      const data = { geo, weather };
      setWeatherData(data);
      addToRecent(data.geo.name);
      setViewState('weather');
    } catch (err) {
      console.error(err);
      setErrorInfo({
        title: 'Search Failed',
        message: err.code === 'NOT_FOUND' || err.message === 'City not found' 
          ? `We couldn't find a city named "${query}". Please check the spelling.` 
          : 'Unable to fetch weather data right now. Please try again.',
      });
      setViewState('error');
    }
  };

  const timeString = now ? now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }) : '--:--:-- --';
  const dateString = now ? now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : '--';

  // Compute values for UI if weather is available
  let weatherProps = null;
  if (weatherData && weatherData.weather && weatherData.geo) {
    const { geo, weather } = weatherData;
    const { current, daily } = weather;
    
    weatherProps = {
      geoName: geo.name,
      country: geo.country_code || geo.country || '--',
      localTime: new Date(current.time).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }),
      emoji: resolveWMO(current.weather_code).emoji,
      desc: resolveWMO(current.weather_code).description,
      temp: Math.round(current.temperature_2m),
      feels: Math.round(current.apparent_temperature),
      hi: Math.round(daily.temperature_2m_max[0]),
      lo: Math.round(daily.temperature_2m_min[0]),
      humidity: current.relative_humidity_2m,
      wind: Math.round(current.wind_speed_10m),
      vis: current.visibility != null ? (current.visibility / 1000).toFixed(1) : 'N/A',
      pressure: Math.round(current.surface_pressure),
      sunrise: formatISOTime(daily.sunrise[0]),
      sunset: formatISOTime(daily.sunset[0])
    };
  }

  return (
    <>
      <header className="site-header" id="site-header">
        <div className="header-inner">
          <div className="brand" id="brand-logo">
            <span className="brand-icon" aria-hidden="true">🌤️</span>
            <span className="brand-name">WeatherNow</span>
          </div>

          <div className="header-meta" id="header-meta">
            <span className="header-time" id="header-time">{timeString}</span>
            <span className="header-date" id="header-date">{dateString}</span>
          </div>
        </div>
      </header>

      <main className="main-content" id="main-content">
        <section className="hero-section" id="hero-section" aria-label="Weather search">
          <div className="hero-text">
            <h1 className="hero-title" id="hero-title">
              Real-Time Weather,<br />
              <span className="highlight">Anywhere on Earth</span>
            </h1>
            <p className="hero-subtitle" id="hero-subtitle">
              Search any city to get live temperature, conditions, humidity & wind data instantly.
            </p>
          </div>

          <div className="search-container" id="search-container">
            <div className="search-wrapper" role="search">
              <span className="search-icon" aria-hidden="true">🔍</span>
              <input
                type="text"
                id="city-input"
                className="search-input"
                placeholder="Enter city name… e.g. London"
                autoComplete="off"
                autoFocus
                aria-label="City name"
                maxLength="60"
                value={cityInput}
                onChange={(e) => {
                  setCityInput(e.target.value);
                  if (e.target.value === '' && viewState === 'weather') {
                    setViewState('empty');
                    setCurrentCity(null);
                  }
                }}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch(cityInput)}
              />
              <button
                id="search-btn"
                className="search-btn"
                aria-label="Search weather"
                onClick={() => handleSearch(cityInput)}
                disabled={viewState === 'loading'}
              >
                <span className="btn-text">Search</span>
                <span className="btn-arrow" aria-hidden="true">→</span>
              </button>
            </div>

            {recentSearches.length > 0 && (
              <div className="recent-searches" id="recent-searches" aria-label="Recent searches" style={{ display: 'flex' }}>
                <span className="recent-label">Recent:</span>
                <div className="recent-chips" id="recent-chips">
                  {recentSearches.map(city => (
                    <button key={city} className="recent-chip" onClick={() => handleSearch(city)}>{city}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {viewState === 'loading' && (
          <section className="loading-section" aria-live="polite" style={{ display: 'flex' }} aria-hidden="false">
            <div className="loader-ring">
              <div className="ring-segment"></div>
              <div className="ring-segment"></div>
              <div className="ring-segment"></div>
              <div className="ring-glow"></div>
            </div>
            <p className="loading-text">Fetching weather data…</p>
            <p className="loading-sub">Connecting to global weather servers</p>
          </section>
        )}

        {viewState === 'error' && (
          <section className="error-section" aria-live="assertive" style={{ display: 'block' }} aria-hidden="false">
            <div className="error-card">
              <div className="error-icon" aria-hidden="true">⚠️</div>
              <h2 className="error-title">{errorInfo.title}</h2>
              <p className="error-message">{errorInfo.message}</p>
              <button className="error-retry-btn" onClick={() => { setViewState('empty'); setCityInput(''); }}>
                Try Again
              </button>
            </div>
          </section>
        )}

        {viewState === 'weather' && weatherProps && (
          <section className="weather-section" aria-live="polite" style={{ display: 'block' }} aria-hidden="false">
            <div className="weather-card">
              <div className="card-header">
                <div className="card-location">
                  <div className="location-name-wrap">
                    <span className="location-pin" aria-hidden="true">📍</span>
                    <h2 className="city-name">{weatherProps.geoName}</h2>
                    <span className="country-badge">{weatherProps.country}</span>
                  </div>
                  <p className="location-time">{weatherProps.localTime}</p>
                </div>
                <div className="weather-icon-wrap">
                  <span className="weather-main-icon" aria-hidden="true">{weatherProps.emoji}</span>
                </div>
              </div>

              <div className="temp-display">
                <div className="temp-main">
                  <span className="temp-value">{weatherProps.temp}</span>
                  <span className="temp-unit">°C</span>
                </div>
                <div className="temp-feels">
                  Feels like <span>{weatherProps.feels}</span>°C
                </div>
                <div className="temp-range">
                  <span className="temp-high">↑ {weatherProps.hi}°</span>
                  <span className="temp-separator">|</span>
                  <span className="temp-low">↓ {weatherProps.lo}°</span>
                </div>
                <div className="condition-badge">
                  <span>{weatherProps.desc}</span>
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-icon" aria-hidden="true">💧</div>
                  <div className="stat-info">
                    <span className="stat-label">Humidity</span>
                    <span className="stat-value">{weatherProps.humidity}%</span>
                  </div>
                  <div className="stat-bar-wrap">
                    <div className="stat-bar" style={{ width: `${weatherProps.humidity}%` }}></div>
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-icon" aria-hidden="true">💨</div>
                  <div className="stat-info">
                    <span className="stat-label">Wind Speed</span>
                    <span className="stat-value">{weatherProps.wind} km/h</span>
                  </div>
                  <div className="stat-bar-wrap">
                    <div className="stat-bar" style={{ width: `${Math.min(weatherProps.wind, 120) / 120 * 100}%` }}></div>
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-icon" aria-hidden="true">👁️</div>
                  <div className="stat-info">
                    <span className="stat-label">Visibility</span>
                    <span className="stat-value">{weatherProps.vis} km</span>
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-icon" aria-hidden="true">🌡️</div>
                  <div className="stat-info">
                    <span className="stat-label">Pressure</span>
                    <span className="stat-value">{weatherProps.pressure} hPa</span>
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-icon" aria-hidden="true">🌅</div>
                  <div className="stat-info">
                    <span className="stat-label">Sunrise</span>
                    <span className="stat-value">{weatherProps.sunrise}</span>
                  </div>
                </div>

                <div className="stat-card">
                  <div className="stat-icon" aria-hidden="true">🌇</div>
                  <div className="stat-info">
                    <span className="stat-label">Sunset</span>
                    <span className="stat-value">{weatherProps.sunset}</span>
                  </div>
                </div>
              </div>

              <div className="card-footer">
                <span className="data-source">Powered by OpenWeatherMap API</span>
                <button className="refresh-btn" onClick={() => handleSearch(currentCity)} aria-label="Refresh weather data">
                  <span className="refresh-icon">↺</span> Refresh
                </button>
              </div>
            </div>
          </section>
        )}

        {viewState === 'empty' && (
          <section className="empty-section" style={{ display: 'flex' }} aria-hidden="false">
            <div className="globe-wrap" aria-hidden="true">
              <div className="globe">🌍</div>
              <div className="globe-ring"></div>
            </div>
            <p className="empty-text">Search for a city to see live weather conditions</p>
            <div className="popular-cities">
              <span className="popular-label">Popular:</span>
              {['New York', 'London', 'Tokyo', 'Dubai', 'Sydney', 'Paris'].map(city => (
                <button key={city} className="city-chip" onClick={() => handleSearch(city)}>{city}</button>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="site-footer">
        <p>&copy; 2026 WeatherNow &mdash; Built with ❤️ using <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="footer-link">Open-Meteo API</a></p>
      </footer>
    </>
  );
}
