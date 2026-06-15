export function getAssetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/'
  const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base
  const cleanPath = path.startsWith('/') ? path : '/' + path
  const origin =
    typeof config !== 'undefined' && config.assetPublicUrl
      ? String(config.assetPublicUrl).replace(/\/$/, '')
      : window.location.origin
  return `${origin}${cleanBase}${cleanPath}`
}

export function getAssetUrlFromSegments(pathSegments: string[]): string {
  const cleanPath = pathSegments.map((segment) => encodeURIComponent(segment)).join('/')
  return getAssetUrl(cleanPath)
}
