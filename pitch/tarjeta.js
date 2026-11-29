// La tarjeta SafeWait de la slide 03 Acceso: flota junto a la caseta, se acerca al lector NFC (el panel oscuro a la izquierda
// de la puerta), hace "tap" con sus ondas y la puerta abre; luego regresa flotando a su lugar. Es HTML encima de la maqueta
// (no va dentro de la escena 3D): así el logo y el texto se leen nítidos. El lector se proyecta en cada cuadro con la cámara
// de la maqueta (pitch.proj), de modo que la tarjeta lo sigue mientras la cámara viaja al entrar a la slide.
// Los tiempos copian la pose acceso de escena.js: la puerta empieza a abrir a los ABRE segundos y se repite cada CICLO.
const ABRE = 1.6, CICLO = 6.6;
const LECTOR = [-19.2, 28.4, -11.3];   // centro del lector NFC en cm de la maqueta, apenas afuera del muro frontal
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = t => t * t * (3 - 2 * t);
const sm = (t, a, b) => smooth(clamp((t - a) / (b - a)));
const hold = (t, a, b, c, d) => sm(t, a, b) * (1 - sm(t, c, d));
const mezcla = (a, b, k) => a + (b - a) * k;

const CHIP = `<svg class="tsw-chip" viewBox="0 0 40 30"><rect x=".6" y=".6" width="38.8" height="28.8" rx="5.5"/><path d="M.6 10.5H13M.6 19.5H13M27 10.5h12.4M27 19.5h12.4M13 .6v28.8M27 .6v28.8M13 15h14"/></svg>`;
const SIN_CONTACTO = `<svg class="tsw-nfc" viewBox="0 0 24 24"><path d="M8.2 8.6a5 5 0 0 1 0 6.8M11.6 6.3a9 9 0 0 1 0 11.4M15 4a13 13 0 0 1 0 16"/></svg>`;
const PALOMITA = `<svg viewBox="0 0 24 24"><path d="M6.5 12.5l3.6 3.6 7.4-8"/></svg>`;

// slides: { idDeSlide: tamaño } las slides donde sale la tarjeta y qué tan grande flota en su lugar (1 = 240 x 151 en --u)
export function tarjeta(deck, slides) {
  const el = document.createElement('div');
  el.className = 'tsw'; el.setAttribute('aria-hidden', 'true');
  // las ondas salen del lector y van detrás de la tarjeta: se ven como un halo que crece alrededor de ella durante el tap
  el.innerHTML = `<i class="tsw-luz"></i><span class="tsw-ondas"><i></i><i></i><i></i></span>
    <div class="tsw-carta"><div class="tsw-cara">
      <img class="tsw-marca" src="/safewait-logo.svg" alt="">
      <p class="tsw-top"><img src="/safewait-logo.svg" alt=""><b>SafeWait</b>${SIN_CONTACTO}</p>
      ${CHIP}
      <p class="tsw-pie"><span>Tarjeta de acceso</span><span>NFC</span></p>
    </div><b class="tsw-ok">${PALOMITA}</b></div>`;
  deck.querySelector('.velo').after(el);
  const carta = el.querySelector('.tsw-carta'), luz = el.querySelector('.tsw-luz'), ondas = [...el.querySelectorAll('.tsw-ondas i')];
  const ok = el.querySelector('.tsw-ok');
  let on = false;

  return {
    // id: slide actual, u: segundos desde que entró, api: la escena que se está viendo (window.pitch del iframe), fijo: cuadro del PDF
    draw(id, u, api, fijo) {
      const z = slides[id], si = z != null && !!api;
      if (si !== on) { on = si; el.classList.toggle('on', si); }
      if (!si) return;
      const [[fx, fy]] = api.proj([LECTOR]);
      if (!isFinite(fx) || !isFinite(fy)) return;
      const W = deck.clientWidth, H = deck.clientHeight, k = W / 1920, rx = fx * W, ry = fy * H;

      // e: segundos desde la última vez que abrió la puerta; d: los que faltan para la siguiente; s: respecto a la más cercana
      if (fijo) u = ABRE + .14;   // en el PDF: justo en el tap, con la puerta ya abriendo
      const f = u - ABRE, p = ((f % CICLO) + CICLO) % CICLO;
      const e = f < 0 ? Infinity : p, d = f < 0 ? -f : CICLO - p, s = e < CICLO / 2 ? e : -d;
      // w: 0 flotando en su lugar, 1 pegada al lector. Llega 0.35 s antes de abrir, se queda el tap y regresa mientras abre
      const w = smooth(Math.max(sm(1.5 - d, 0, 1.15), 1 - sm(e, .35, 1.65)));
      const toque = Math.sin(Math.PI * clamp((s + .32) / .58));   // el empujoncito contra el lector
      const ve = fijo ? 1 : sm(u, .05, .5);

      // en su lugar: arriba a la izquierda del lector, entre el título y la caseta, con un vaivén suave
      const t = fijo ? 0 : u;
      const ix = rx - 250 * k + 6 * k * Math.sin(t * .8), iy = ry - 125 * k + 9 * k * Math.sin(t * 1.25);
      const ax = rx - 4 * k, ay = ry + 2 * k;
      const x = mezcla(ix, ax, w), y = mezcla(iy, ay, w) - 46 * k * Math.sin(Math.PI * w) + (1 - ve) * 26 * k;
      const esc = mezcla(z, .7, w) * (1 - .05 * toque) * mezcla(.94, 1, ve);
      const gx = mezcla(8 + 3 * Math.sin(t * .9), 4, w), gy = mezcla(-15 + 5 * Math.sin(t * .7), -10, w), gz = mezcla(-4 + 2.5 * Math.cos(t * .6), -2, w);
      carta.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotateX(${gx.toFixed(2)}deg) rotateY(${gy.toFixed(2)}deg) rotateZ(${gz.toFixed(2)}deg) scale(${esc.toFixed(4)})`;
      carta.style.setProperty('--alto', (1 - w).toFixed(3));                   // qué tan lejos de la pared: sombra más grande y suave
      carta.style.setProperty('--brillo', (50 + gy * 2.2 + gx * 1.2).toFixed(1) + '%');   // el reflejo corre con el giro
      carta.style.opacity = ve.toFixed(3);

      // el tap: el lector se ilumina y salen tres ondas; la palomita confirma que la tarjeta está autorizada
      const pos = `translate(${rx.toFixed(1)}px, ${ry.toFixed(1)}px) translate(-50%, -50%)`;
      luz.style.transform = pos;
      luz.style.opacity = (fijo ? .9 : hold(s, -.25, 0, .7, 1.5)).toFixed(3);
      ondas.forEach((o, i) => {
        const a = fijo ? .28 + i * .3 : s + .2 - i * .26, vive = a >= 0 && a < 1.3;
        o.style.opacity = vive ? (Math.pow(1 - a / 1.3, 1.4) * Math.min(1, a / .08)).toFixed(3) : '0';
        if (vive) o.style.transform = `${pos} scale(${(1 + 2.4 * a).toFixed(3)})`;
      });
      const kOk = fijo ? 1 : hold(s, .02, .3, 1.9, 2.4);
      ok.style.opacity = kOk.toFixed(3);
      ok.style.transform = `scale(${(.4 + .6 * kOk + .12 * Math.sin(Math.PI * clamp((s - .02) / .4))).toFixed(3)})`;
    },
  };
}
