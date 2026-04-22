export const GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';
export const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';

export async function geocodeCity(city) {
  const url = `${GEO_URL}?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
  const res  = await fetch(url);

  if (!res.ok) {
    throw new Error(`Geocoding service error: HTTP ${res.status}`);
  }

  const data = await res.json();

  if (!data.results || data.results.length === 0) {
    throw Object.assign(new Error('City not found'), { code: 'NOT_FOUND' });
  }

  return data.results[0]; 
}

export async function fetchWeather(lat, lon, timezone) {
  const params = new URLSearchParams({
    latitude        : lat,
    longitude       : lon,
    current         : [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'precipitation',
      'weather_code',
      'surface_pressure',
      'wind_speed_10m',
      'visibility',
    ].join(','),
    daily           : [
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset',
      'weather_code',
    ].join(','),
    wind_speed_unit : 'kmh',
    timezone        : timezone ?? 'auto',
    forecast_days   : 1,
  });

  const url = `${WEATHER_URL}?${params}`;
  const res  = await fetch(url);

  if (!res.ok) {
    throw new Error(`Weather service error: HTTP ${res.status}`);
  }

  return res.json();
}
