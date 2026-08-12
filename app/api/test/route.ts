// Kept as an explicit tombstone so rolling deployments and stale Next.js route
// manifests do not retain the former public connectivity probe.
export function GET() { return new Response('Not found', { status: 404 }); }
