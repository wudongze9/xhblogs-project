import { getRuntimeSiteConfig } from '@/lib/site-config-store';

type OpenMeteoResponse = {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
  };
};

export async function GET(request: Request) {
  const defaultLocation = getRuntimeSiteConfig().weatherLocation;
  const params = new URL(request.url).searchParams;
  const latitude = Number(params.get('latitude'));
  const longitude = Number(params.get('longitude'));
  const hasOverride = params.has('latitude') || params.has('longitude');
  let weatherLocation = defaultLocation;
  if (hasOverride) {
    const name = (params.get('name') || '所选城市').trim().slice(0, 100);
    const timezone = (params.get('timezone') || 'auto').trim().slice(0, 80);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return Response.json({ code: '400', message: '城市坐标不正确' }, { status: 400 });
    }
    try {
      if (timezone !== 'auto') new Intl.DateTimeFormat('zh-CN', { timeZone: timezone }).format(new Date());
    } catch {
      return Response.json({ code: '400', message: '城市时区不正确' }, { status: 400 });
    }
    weatherLocation = { name, latitude, longitude, timezone };
  }
  const query = new URLSearchParams({
    latitude: String(weatherLocation.latitude),
    longitude: String(weatherLocation.longitude),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: weatherLocation.timezone || 'auto',
    forecast_days: '4',
  });

  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 600 },
    });
    if (!response.ok) throw new Error(`Open-Meteo responded ${response.status}`);
    const data = await response.json() as OpenMeteoResponse;
    if (!data.current || !data.daily?.time) throw new Error('Weather response is incomplete');
    const daily = data.daily.time.map((date, index) => ({
      date,
      weatherCode: data.daily?.weather_code?.[index] ?? 0,
      max: data.daily?.temperature_2m_max?.[index] ?? null,
      min: data.daily?.temperature_2m_min?.[index] ?? null,
      precipitationProbability: data.daily?.precipitation_probability_max?.[index] ?? null,
    }));
    return Response.json({
      code: '200',
      provider: 'Open-Meteo',
      location: weatherLocation,
      current: {
        temperature: data.current.temperature_2m ?? null,
        apparentTemperature: data.current.apparent_temperature ?? null,
        humidity: data.current.relative_humidity_2m ?? null,
        weatherCode: data.current.weather_code ?? 0,
        windSpeed: data.current.wind_speed_10m ?? null,
      },
      daily,
    });
  } catch (error) {
    console.warn('Weather request failed:', error instanceof Error ? error.message : 'unknown');
    return Response.json({ code: '503', unavailable: true, location: weatherLocation, message: '天气服务暂时不可用' }, { status: 502 });
  }
}
