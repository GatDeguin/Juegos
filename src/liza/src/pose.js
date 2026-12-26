/* Los contactos y la repetición comparten el mismo eje de pelvis a esternón.
   Las manos y los codos ya están resueltos por la vista en primera persona. */
class Apoyos {
  constructor() {
    this.pies = [-1, 1].map(side => ({ side, p: V(), from: V(), to: V(), phase: 1, yaw: 0, init: false }))
    this.goal = V()
    this.pole = V()
    const j = Pack.bin.gente.h.var.avatar.j
    const span = (a,b) => 1.03 * V(...j[a]).distanceTo(V(...j[b]))
    this.thigh = span('iL','kL')
    this.shin = span('kL','fL')
    this.ankle = j.fL[1] * 1.03
  }
  eje(pl) {
    const hip = pl.pa[0], chest = pl.pa[1], e = pl.eye
    hip.set(pl.x, Math.max(.14, e.y - .705), pl.zz).addScaledVector(pl.right,pl.body.movilidad.carga*.033)
    chest.copy(e); chest.y -= .26; chest.addScaledVector(pl.fwd,.045*pl.body.movilidad.tronco)
    return this
  }
  avanzar(pl, dt) {
    this.eje(pl)
    const p = pl.pa, v = Math.hypot(pl.vx || 0, pl.vz || 0)
    const duration = clamp(.265 - .04 * v, .155, .265)
    for (let i = 0; i < 2; i++) {
      const f = this.pies[i], s = f.side,m=pl.body.movilidad
      const dolor=i?m.piernaD:m.piernaI,apoyo=i?m.piernaI:m.piernaD
      const g = this.goal.set(pl.x, this.ankle, pl.zz).addScaledVector(pl.right, s * .17).addScaledVector(pl.fwd, -s * .155)
      if (!f.init) { f.p.copy(g); f.init = true; f.yaw = pl.yaw }
      if (f.phase >= 1 && this.pies[1-i].phase >= .84 && (g.distanceTo(f.p) > .17-.049*dolor || Math.abs(pl.yaw - f.yaw) > .6)) {
        f.from.copy(f.p); f.phase = 0; f.a = f.yaw
      }
      if (f.phase < 1) {
        const paso=.085-.063*dolor
        f.to.set(g.x + (pl.vx || 0) * paso, g.y, g.z + (pl.vz || 0) * paso)
        f.phase = Math.min(1, f.phase + dt / (duration*(1+.36*dolor-.21*apoyo)))
        f.p.lerpVectors(f.from, f.to, smooth(f.phase))
        f.p.y += Math.sin(Math.PI * f.phase) * (.045 + .026 * v)*(1-.8*dolor)
        f.yaw = lerp(f.a, pl.yaw, smooth(f.phase))
      }
      const k = 10 + 3 * i
      p[k].copy(p[0]).addScaledVector(pl.right, s * .113); p[k].y -= .03+.052*dolor
      p[k+2].copy(f.p)
      // La rodilla cede al bajar la cadera. El pie de apoyo no persigue al torso.
      elbow(p[k], this.goal.copy(f.p), this.thigh, this.shin, this.pole.copy(pl.fwd).addScaledVector(pl.right, s * .32), p[k+1])
    }
  }
}

// La posición se resuelve en el subpaso, antes de grabar. No se desplaza una espada
// en la repetición. La parte flexible de la ropa puede ceder, el torso no.
const ajusteContacto = { velocidad: 7 }
function limitarHoja(blade, hip, chest, radius, dt) {
  const hit = closest(blade.h, blade.t, hip, chest)
  if (hit.d >= radius || hit.s < .025) return
  const s = hit.s, inv = blade.inv(s), n = hit.n
  const depth = Math.min(radius - hit.d, dt * ajusteContacto.velocidad)
  const dh = depth * (1 - s) / (blade.mh * inv), dtp = depth * s / (blade.mt * inv)
  blade.h.addScaledVector(n, dh); blade.t.addScaledVector(n, dtp)
  const v = blade.vel(s, _f).dot(n)
  if (v < 0) blade.impulse(s, _f.copy(n).multiplyScalar(-v / inv))
}
