/** 36.9830° N, 110.1000° W */
export function formatCoord([lng, lat]: [number, number]): string {
  const ns = lat >= 0 ? 'N' : 'S'
  const ew = lng >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(4)}° ${ns}, ${Math.abs(lng).toFixed(4)}° ${ew}`
}

export const pad2 = (n: number) => String(n).padStart(2, '0')
