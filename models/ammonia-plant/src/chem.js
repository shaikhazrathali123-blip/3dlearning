// The chemistry of N2 + 3 H2 = 2 NH3: equilibrium, reaction rate, heat, and how much ammonia the cold gas still carries.
// Pressures are in atm and temperatures in K inside this file, as in the published equations. Gas is [N2, H2, NH3, CH4, Ar].
const { log10, exp, sqrt, pow, max, min } = Math;
export const SP = ['N2', 'H2', 'NH3', 'CH4', 'Ar'], MW = [28.0134, 2.01588, 17.03052, 16.04246, 39.948], RG = 8.314462, CAL = 1.987, ATM = 1.01325;
export const EA = 40765, K0 = 1.7698e15; // Dyson and Simon (1968). K0 already holds the factor 2 of the rate equation

/** Equilibrium constant of 1/2 N2 + 3/2 H2 = NH3, in 1/atm (Gillespie and Beattie, 1930). */
export const Ka = (T) => pow(10, -2.691122 * log10(T) - 5.519265e-5 * T + 1.848863e-7 * T * T + 2001.6 / T + 2.6899);
/** Fugacity coefficients: how far each gas is from ideal. */
export function phi(T, P) {
  return [0.93431737 + 0.3101804e-3 * T + 0.295896e-3 * P - 0.2707279e-6 * T * T + 0.4775207e-6 * P * P,
    exp(exp(-3.8402 * pow(T, 0.125) + 0.541) * P - exp(-0.1263 * sqrt(T) - 15.98) * P * P + 300 * exp(-0.011901 * T - 5.941) * (exp(-P / 300) - 1)),
    0.1438996 + 0.2028538e-2 * T - 0.4487672e-3 * P - 0.1142945e-5 * T * T + 0.2761216e-6 * P * P];
}
// Diffusion into 6 to 10 mm grains slows the reaction. Dyson and Simon's fit at 150, 225 and 300 atm.
const B = [[150, -17.539096, 0.07697849, 6.900548, -1.08279e-4, -26.424699, 4.927648e-8, 38.93727], [225, -8.2125534, 0.03774149, 6.190112, -5.354571e-5, -20.86963, 2.379142e-8, 27.88403], [300, -4.6757259, 0.02354872, 4.687353, -3.463308e-5, -11.28031, 1.540881e-8, 10.46627]];
export function effect(T, P, Z) {
  const f = (b) => b[1] + b[2] * T + b[3] * Z + b[4] * T * T + b[5] * Z * Z + b[6] * T ** 3 + b[7] * Z ** 3, p = min(300, max(150, P)), i = p < 225 ? 0 : 1, a = f(B[i]), c = f(B[i + 1]);
  return min(1, max(0.1, a + ((c - a) * (p - B[i][0])) / 75));
}
/** Net rate, kmol NH3 per m³ of catalyst per hour, without the diffusion factor. y: mole fractions. */
export function rate(T, P, y) {
  const g = phi(T, P), a = y[0] * g[0] * P, h = (y[1] * g[1] * P) ** 1.5, z = max(1e-6, y[2]) * g[2] * P;
  return K0 * exp(-EA / (CAL * T)) * (Ka(T) ** 2 * a * (h / z) - z / h);
}
/** Mole fractions after `x` mol of NH3 has formed from 1 mol of feed y0. */
export const mix = (y0, x) => { const n = 1 - x; return [(y0[0] - x / 2) / n, (y0[1] - 1.5 * x) / n, (y0[2] + x) / n, y0[3] / n, y0[4] / n]; };
export const fresh = (inert = 0, ratio = 3, z = 0) => { const r = 1 - inert - z; return [r / (1 + ratio), (r * ratio) / (1 + ratio), z, (inert * 2) / 3, inert / 3]; };
/** Ammonia fraction where the reaction stops. */
export function equilibrium(T, P, y0 = fresh()) {
  let a = -y0[2] * 0.999, b = min(2 * y0[0], y0[1] / 1.5) * 0.99999; const g = phi(T, P), k = Ka(T) * P;
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2, y = mix(y0, m); if (y[2] * g[2] < k * sqrt(y[0] * g[0]) * (y[1] * g[1]) ** 1.5) a = m; else b = m; }
  return mix(y0, a)[2];
}
// Heat capacity of each gas, J/mol·K (NIST Shomate equation, ideal gas)
const S = [(T) => (T < 500 ? [28.98641, 1.853978, -9.647459, 16.63537, 0.000117] : [19.50583, 19.88705, -8.598535, 1.369784, 0.527601]), () => [33.066178, -11.363417, 11.432816, -2.772874, -0.158558], () => [19.99563, 49.77119, -15.37599, 1.921168, 0.189174], () => [-0.703029, 108.4773, -42.52157, 5.862788, 0.678565], () => [20.786, 0, 0, 0, 0]];
export const cp1 = (i, T) => { const [a, b, c, d, e] = S[i](T), t = T / 1000; return a + b * t + c * t * t + d * t ** 3 + e / (t * t); };
export const cp = (y, T) => { let s = 0; for (let i = 0; i < 5; i++) s += y[i] * cp1(i, T); return s; };
/** Heat of reaction, J per mol NH3 formed. Negative: heat is given off. Gillespie and Beattie's fit with its pressure term. */
export const dH = (T, P) => 4.184 * (-(0.54526 + 840.609 / T + 4.59734e8 / T ** 3) * P - 5.34685 * T - 2.525e-4 * T * T + 1.69167e-6 * T ** 3 - 9157.09);
/** Ammonia left in the gas above cold liquid ammonia, mole fraction (fit to Larson and Black's measurements). */
export const saturated = (T, P) => min(0.95, pow(10, 4.1856 + 5.987879 / sqrt(P) - 1099.544 / T) / 100);
export const latent = (T) => 23350 * max(0.02, (1 - T / 405.5) / (1 - 239.8 / 405.5)) ** 0.38; // J/mol, Watson's rule from the boiling point
export const mass = (y) => y.reduce((s, v, i) => s + v * MW[i], 0);
/** Temperature where the rate is highest for a gas that has turned `x` of the feed into ammonia. */
export function bestT(P, y0, x) { let a = 550, b = 950; const f = (T) => rate(T, P, mix(y0, x)); for (let i = 0; i < 40; i++) { const u = a + (b - a) / 3, v = b - (b - a) / 3; if (f(u) < f(v)) a = u; else b = v; } return (a + b) / 2; }
