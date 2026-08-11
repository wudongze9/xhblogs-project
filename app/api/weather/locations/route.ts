type GeocodingResponse = {
  results?: Array<{
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    timezone?: string;
    country?: string;
    admin1?: string;
  }>;
};

export async function GET(request: Request) {
  const keyword = (new URL(request.url).searchParams.get('q') || '').trim();
  if (keyword.length < 2 || keyword.length > 60) {
    return Response.json({ error: '请输入至少两个字符的城市名称' }, { status: 400 });
  }
  const query = new URLSearchParams({ name: keyword, count: '6', language: 'zh', format: 'json' });
  try {
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${query}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 86400 },
    });
    if (!response.ok) throw new Error(`Geocoding responded ${response.status}`);
    const data = await response.json() as GeocodingResponse;
    const locations = (data.results || []).map((item) => ({
      id: item.id,
      name: item.name,
      latitude: item.latitude,
      longitude: item.longitude,
      timezone: item.timezone || 'auto',
      country: item.country || '',
      admin1: item.admin1 || '',
    }));
    return Response.json({ locations });
  } catch (error) {
    console.warn('City search failed:', error instanceof Error ? error.message : 'unknown');
    return Response.json({ error: '城市搜索服务暂时不可用' }, { status: 502 });
  }
}
