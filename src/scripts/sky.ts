const RAD = Math.PI / 180
/** Local sidereal time in degrees for a moment and an east longitude. */
export const sidereal = (when: Date, lon: number) => {
  const d = when.getTime() / 86400000 + 2440587.5 - 2451545
  return (((280.46061837 + 360.98564736629 * d + lon) % 360) + 360) % 360
}
/** Altitude and azimuth (from north through east), in degrees. */
export const altaz = (ra: number, dec: number, lat: number, lst: number) => {
  const H = (lst - ra) * RAD, d = dec * RAD, f = lat * RAD
  const alt = Math.asin(Math.sin(d) * Math.sin(f) + Math.cos(d) * Math.cos(f) * Math.cos(H))
  const az = Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.sin(f) * Math.cos(H))
  return { alt: alt / RAD, az: ((az / RAD) + 360) % 360 }
}
