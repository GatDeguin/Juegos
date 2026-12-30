// Partitura original de la beta 0.1 (src/base/ve.js, Bc.bar).
// Conserva la intención y los adaptadores de timbre. El reloj y la mezcla
// pertenecen al nuevo motor. No depende de la lógica de Contravía.
const Ii = (i) => 440 * 2 ** ((i - 69) / 12);
  const wx = [[0, 7, 15, 26], [-4, 7, 12, 15], [-7, 0, 8, 15], [-5, 2, 11, 14]], Tx = [[[0, 19, 3], [3, 22, 1], [6, 26, 3], [10, 19, 2], [12, 15, 3]], [[2, 19, 2], [5, 24, 4], [10, 22, 2], [14, 15, 1]], [[0, 17, 3], [3, 19, 1], [6, 24, 3], [9, 27, 1], [11, 26, 3]], [[0, 23, 3], [4, 19, 2], [7, 14, 3], [13, 11, 2]]], Ex = [[[0, 12, 5], [6, 15, 2], [11, 19, 4]], [[3, 20, 3], [8, 19, 5]], [[0, 15, 4], [
  5, 17, 2], [10, 12, 4]], [[1, 11, 3], [7, 14, 4], [12, 19, 3]]], Ax = [40, 38, 41, 36, 42, 39, 38, 43, 37, 40, 38], Cx = [112, 117, 120, 116, 130, 135, 114, 126, 132, 138, 88];

export const bpm=Cx
export function scoreBar(e, t, n, s) {
      let r = Ax[e], a = e === 10, o = this.danger > 0.48, c = this.step % 16, l = Math.floor(this.step / 16), h = l % 4, d = l >> 2, u = wx[h], f = r + u[0], [g, y] = this.parts;
      if (c === 0) {
        this.air(g, n, e < 2 ? 2600 : 420, e < 2 ? 5200 : 120, s * 17, e < 2 ? 0.039 : 0.085, s * 4, h % 2 ? 0.4 : -0.4);
        for (let m = 1; m <= 3; m++) {
          let p = Ii(r + u[m]);
          this.tone(g, n, "celli", p, s * 17, m === 3 ? 0.029 : 0.044, p * (m === 2 ? 1.004 : 0.997), s * (m + 0.65), m === 2 ? -0.42 : 0.36);
        }
        t && this.tone(y, n, "reed", Ii(f + 12), s * 6, 0.092, Ii(f + 12) * 0.99, 0.08, -0.3);
      }
      if (c === 0 || !a && (c === 6 || c === 10 || c === 12 || t && c === 15)) {
        let m = Ii(f + (c === 10 ? 12 : 0));
        this.tone(g, n, "sub", m * 1.02, s * (a ? 17 : c === 0 ? 6 : 3), 0.18, m, a ? 0.14 : 9e-3);
      }
      if (!a && (c % 4 === 2 || c === 5 || t && c % 2 === 1 || o && c === 11)) {
        let m = Ii(r + u[[1, 2, 1, 3][(c >> 2) % 4]]);
        this.tone(g, n, "celli", m, s * 1.84, 0.073 + 0.023 * this.danger, m, 0.014, c < 8 ? -0.34 : 0.34);
      }
      if (d !== 3 || a || t) {
        let m = d % 2 === 0 ? Tx[h] : Ex[h];
        for (let [p, E, P] of m) if (c === p) {
          let v = Ii(r + E + (a || d === 2 ? 12 : 0));
          this.tone(y, n, a ? "bell" : t ? "reed" : "triangle", v, s * (P + 1.15), a ? 0.094 : 0.125, v, 0.017, -0.13), a || this.tone(y, n + 0.012, "bell", v * 2.005, s * 2, 0.032);
        }
      }
      (c === 0 || !a && (c === 8 || c === 6 || t && c % 4 === 0 || o && c === 14)) && (this.tone(g, n, "sine", 157, 0.315, a ? 0.145 : 0.265, 43, 2e-3), this.air(g, n, 3100, 200, 0.048, 0.047)), a || ((c === 4 || c === 12) && (this.air(g, n, 3300, 870, 0.24, 0.124), this.tone(g, n, "triangle", 208, 0.17, 0.094, 128)), (c % 2 === 0 || o || t) && this.air(g, n, 8800, 5400, c % 4 === 2 ? 0.115 : 0.052,
      c % 2 ? 0.024 : 0.041, 2e-3, c % 4 ? 0.34 : -0.24), (e === 4 || e === 5) && (c === 3 || c === 7 || c === 10 || c === 15) && this.tone(y, n, "bell", c === 7 ? 807 : 1210, 0.099, 0.031, 754, 2e-3, c < 8 ? -0.56 : 0.56), h === 3 && c >= 13 && (t || o || d === 3) && this.tone(g, n, "sub", 162 - (c - 13) * 24, 0.224, 0.127, 68));
    }
