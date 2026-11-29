// El camino de los datos (slide "Cómo viajan los datos"), como es en el sistema real: cada NodeMCU manda sus datos por WiFi a la
// API Flask, que corre en una laptop, y la API los guarda en la base de datos MySQL, que está en la nube.
// Aquí están la laptop (en su pantalla van saliendo las líneas POST), la nube con el ícono de base de datos MySQL (y su delfín, que de vez en cuando se asoma), las ondas de
// cada placa y los paquetes que viajan.
import * as THREE from 'three';

const std = o => new THREE.MeshStandardMaterial(o);
const DB = new THREE.Vector3(2.6, 3.6, 9.4);  // dónde queda la base de datos dentro de la nube (vista desde la cámara cae al centro)
const TRAMOS = 24;                            // segmentos del trazo de cada envío
const T_SUBE = 2.7, T_NUBE = 1.5;             // segundos de la placa a la laptop y de la laptop a la nube (misma velocidad: el tramo es más corto)
const PUNTO = .78;                            // radio de cada paquete: todos iguales
const ESCALA = 1.2, LAP = 1.12;              // tamaño de la nube y de la laptop
const RUTAS = ['/iluminacion', '/sos', '/acceso', '/ruta', '/barrotes'];   // una ruta de la API por nodo

function texto(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// n: cuántas placas mandan datos
export function nube(n) {
  const g = new THREE.Group(), lap = new THREE.Group(), aire = new THREE.Group();
  g.visible = lap.visible = aire.visible = false;

  /* ---------- la nube: una base redondeada y sus copos ---------- */
  // no usa las luces de la escena (ahí el blanco sale gris): su volumen va pintado en cada vértice, blanco donde le da la luz
  // y azul cielo por abajo y del lado contrario, para que se distinga del fondo claro
  const blanco = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), esf = new THREE.SphereGeometry(1, 48, 32), copos = [];
  { const o = new THREE.Mesh(new THREE.CapsuleGeometry(5.4, 23, 16, 40), blanco); o.rotation.z = Math.PI / 2; o.position.y = 5.4; g.add(o); copos.push(o); }
  for (const [x, y, z, r] of [[-9.5, 10, -.4, 6.6], [-.5, 14.2, -.8, 9.8], [9.5, 11, -.4, 7.4], [-5.2, 7.4, 3, 5.7], [5.4, 7.8, 3.2, 6]]) { const o = new THREE.Mesh(esf, blanco); o.position.set(x, y, z); o.scale.setScalar(r); g.add(o); copos.push(o); }
  { const sombra = new THREE.Color(0x86b9f4), luz = new THREE.Color(0xffffff), col = new THREE.Color(), v = new THREE.Vector3(), nrm = new THREE.Vector3(), L = new THREE.Vector3(-.45, .8, .4).normalize(), giro = new THREE.Matrix3();
    for (const o of copos) {
      o.updateMatrix(); giro.getNormalMatrix(o.matrix); o.geometry = o.geometry.clone();
      const pos = o.geometry.attributes.position, nor = o.geometry.attributes.normal, rgb = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const alto = Math.min(1, Math.max(0, (v.fromBufferAttribute(pos, i).applyMatrix4(o.matrix).y - 1) / 18));
        const k = Math.min(1, Math.max(0, .12 + .5 * (.5 + .5 * nrm.fromBufferAttribute(nor, i).applyMatrix3(giro).normalize().dot(L)) + .5 * alto));
        col.copy(sombra).lerp(luz, k * k * (3 - 2 * k)).toArray(rgb, i * 3);
      }
      o.geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    } }
  // un halo azul cielo detrás de la nube, como una sombra suave: sin él el blanco se pierde en el fondo claro.
  // Es la silueta de la nube (la base y los copos vistos de frente) desenfocada, un poco corrida hacia abajo
  { const X = 26, Y0 = -9, Y1 = 31, S = 16, t = texto(2 * X * S, (Y1 - Y0) * S, x => {
      const u = q => q * S, v = q => (Y1 - q) * S;
      x.filter = `blur(${u(1.6)}px)`; x.fillStyle = '#5c9ee8';
      x.beginPath(); x.roundRect(u(X - 16.9), v(5.4 + 5.4), u(33.8), u(10.8), u(5.4)); x.fill();
      for (const [cx, cy, r] of [[-9.5, 10, 6.6], [-.5, 14.2, 9.8], [9.5, 11, 7.4], [-5.2, 7.4, 5.7], [5.4, 7.8, 6]]) { x.beginPath(); x.arc(u(X + cx), v(cy), u(r), 0, 7); x.fill(); }
    });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2 * X, Y1 - Y0), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .34, depthWrite: false, toneMapped: false }));
    o.position.set(0, (Y0 + Y1) / 2 - 1.1, -1.5); o.scale.setScalar(1.07); g.add(o); }

  // la base de datos: tres discos apilados, con "MySQL" al frente (curvado sobre el disco de en medio)
  const azul = std({ color: 0x267dc0, roughness: .36 }), cielo = std({ color: 0x9fcbff, roughness: .36 }), cil = new THREE.CylinderGeometry(1, 1, 1, 48);
  const db = new THREE.Group(); db.position.copy(DB); g.add(db);
  for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(cil, [azul, cielo, azul]); o.scale.set(4.5, 2.4, 4.5); o.position.y = (i - 1) * 3.1; db.add(o); }
  { const t = texto(512, 128, x => { x.fillStyle = '#fff'; x.font = '700 116px "Inter Tight Variable", "Inter Tight", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MySQL', 256, 68); });
    const L = 1.62, o = new THREE.Mesh(new THREE.CylinderGeometry(4.53, 4.53, 1.85, 32, 1, true, .3 - L / 2, L), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    db.add(o); }

  /* ---------- el delfín (guiño a MySQL): de vez en cuando asoma la cabeza por la nube o da un saltito y se vuelve a meter ---------- */
  // silueta propia de perfil (hocico a la derecha), extruida con bisel para que tenga volumen; mide 1 de largo y se escala
  const delfin = new THREE.Group(); delfin.visible = false; g.add(delfin);
  { const f = new THREE.Shape();
    f.moveTo(.5, -.005);
    f.bezierCurveTo(.47, .03, .42, .035, .37, .05);        // hocico
    f.bezierCurveTo(.33, .13, .2, .145, .08, .135);        // frente y lomo
    f.bezierCurveTo(.03, .19, -.03, .25, -.1, .27);        // aleta dorsal, hacia atrás
    f.bezierCurveTo(-.08, .2, -.08, .15, -.1, .115);
    f.bezierCurveTo(-.2, .09, -.3, .06, -.37, .035);       // lomo hasta la cola
    f.bezierCurveTo(-.42, .07, -.47, .12, -.53, .14);      // aleta de la cola, arriba
    f.bezierCurveTo(-.5, .07, -.47, .03, -.46, .005);
    f.bezierCurveTo(-.48, -.03, -.51, -.08, -.54, -.11);   // y abajo
    f.bezierCurveTo(-.47, -.08, -.42, -.04, -.37, -.015);
    f.bezierCurveTo(-.25, -.05, -.12, -.085, 0, -.09);     // panza
    f.bezierCurveTo(.03, -.13, .07, -.17, .1, -.19);       // aleta del pecho
    f.bezierCurveTo(.11, -.15, .11, -.11, .13, -.085);
    f.bezierCurveTo(.25, -.07, .36, -.04, .42, -.025);     // barbilla
    f.bezierCurveTo(.46, -.02, .49, -.02, .5, -.005);
    const geo = new THREE.ExtrudeGeometry(f, { depth: .05, bevelEnabled: true, bevelThickness: .035, bevelSize: .022, bevelSegments: 4, curveSegments: 14 });
    geo.translate(0, 0, -.025);
    delfin.add(new THREE.Mesh(geo, std({ color: 0x2b7fc4, roughness: .38 })));
    const ojo = new THREE.Mesh(new THREE.CircleGeometry(.018, 16), new THREE.MeshBasicMaterial({ color: 0x1b2560 }));
    ojo.position.set(.33, .055, .062); delfin.add(ojo); }
  const LARGO = 6, PERIODO = 8;
  // dónde sale: un punto del borde de un copo y la dirección hacia afuera (en grados); cada vuelta toca uno distinto
  const copo = (cx, cy, r, gr, adentro) => { const a = gr * Math.PI / 180; return { x: cx + Math.cos(a) * (r - adentro), y: cy + Math.sin(a) * (r - adentro), a }; };
  const lisa = q => q * q * (3 - 2 * q), cl = q => Math.min(1, Math.max(0, q));
  function nada(t) {
    const ciclo = Math.floor(t / PERIODO), u = t / PERIODO - ciclo, T = u * PERIODO - 4.2;   // en el segundo 4.2 de cada vuelta
    const tipo = ciclo % 3, dura = tipo === 1 ? 1.5 : 2.2;
    delfin.visible = T > 0 && T < dura;
    if (!delfin.visible) return;
    const p = T / dura;
    if (tipo === 1) {
      // saltito: un arco corto sobre el copo derecho, entra y sale por su borde
      const s = copo(9.5, 11, 7.4, 96, 3.4), e = copo(9.5, 11, 7.4, 30, 3.4), q = p, h = 6.6;
      const x = s.x + (e.x - s.x) * q, y = s.y + (e.y - s.y) * q + h * 4 * q * (1 - q);
      const dx = e.x - s.x, dy = e.y - s.y + h * 4 * (1 - 2 * q);
      delfin.position.set(x, y, -.4); delfin.rotation.set(0, 0, Math.atan2(dy, dx)); delfin.scale.set(LARGO, LARGO, LARGO);
    } else {
      // se asoma: sube la cabeza por el borde de un copo, mira tantito a los lados y se vuelve a meter
      const der = tipo === 0, c = der ? copo(9.5, 11, 7.4, 64, 0) : copo(-9.5, 10, 6.6, 118, 0);
      const fuera = p < .28 ? lisa(p / .28) : p > .74 ? lisa((1 - p) / .26) : 1;
      const d = -LARGO * .5 - 1.4 + fuera * 5.3, mece = .16 * Math.sin(cl((p - .22) / .56) * Math.PI * 2) * fuera;
      const a = c.a + (der ? .25 : -.25) + (der ? mece : -mece);
      delfin.position.set(c.x + Math.cos(c.a) * d, c.y + Math.sin(c.a) * d, -.4);
      delfin.rotation.set(0, 0, der ? a : a - Math.PI); delfin.scale.set(der ? LARGO : -LARGO, LARGO, LARGO);
    }
  }

  /* ---------- la laptop donde corre la API ---------- */
  const caja = new THREE.BoxGeometry(1, 1, 1), alu = std({ color: 0xdde2ea, roughness: .42, metalness: .35 }), oscuro = std({ color: 0x1a1e29, roughness: .6 });
  const pon = (padre, mat, w, h, d, x, y, z) => { const o = new THREE.Mesh(caja, mat); o.scale.set(w, h, d); o.position.set(x, y, z); padre.add(o); return o; };
  pon(lap, alu, 23, .9, 15.5, 0, .45, 0); pon(lap, oscuro, 19.5, .08, 7, 0, .92, -2.2); pon(lap, std({ color: 0xc6ccd6, roughness: .5, metalness: .3 }), 7.2, .06, 4.2, 0, .91, 4.6);
  const tapa = new THREE.Group(); tapa.position.set(0, .9, -7.6); tapa.rotation.x = -.3; lap.add(tapa);
  pon(tapa, alu, 23, 15, .6, 0, 7.5, -.3);
  // la pantalla: el registro de la API, donde va saliendo una línea POST por cada dato que llega (la ruta del nodo y su 200)
  const pc = document.createElement('canvas'); pc.width = 824; pc.height = 536;
  const px = pc.getContext('2d'), pant = new THREE.CanvasTexture(pc); pant.colorSpace = THREE.SRGBColorSpace; pant.anisotropy = 8;
  const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace', log = [1, 2, 3, 4].map(i => RUTAS[i % RUTAS.length]);
  function pinta() {
    px.fillStyle = '#0b1433'; px.fillRect(0, 0, 824, 536);
    px.fillStyle = '#15224f'; px.fillRect(0, 0, 824, 124);
    for (const [i, c] of ['#ff6b5e', '#f2c94c', '#4fcf8a'].entries()) { px.fillStyle = c; px.beginPath(); px.arc(46 + i * 40, 62, 12, 0, 7); px.fill(); }
    px.textBaseline = 'middle'; px.textAlign = 'left';
    px.fillStyle = '#fff'; px.font = '700 72px "Inter Tight Variable", "Inter Tight", system-ui, sans-serif'; px.fillText('API Flask', 190, 66);
    log.forEach((ruta, i) => {
      const y = 186 + i * 94, ult = i === log.length - 1;
      px.globalAlpha = ult ? 1 : .6; px.font = `600 56px ${MONO}`;
      px.fillStyle = '#8fc4ff'; px.fillText('POST', 34, y); px.fillStyle = '#fff'; px.fillText(ruta, 196, y);
      px.fillStyle = '#4fcf8a'; px.textAlign = 'right'; px.fillText('200', 792, y); px.textAlign = 'left';
    });
    px.globalAlpha = 1; pant.needsUpdate = true;
  }
  pinta();
  { const o = new THREE.Mesh(new THREE.PlaneGeometry(21.4, 13.9), new THREE.MeshBasicMaterial({ map: pant })); o.position.set(0, 7.5, .02); tapa.add(o); }
  const antes = [];   // dónde iba el primer paquete de cada placa en el cuadro anterior: cuando vuelve a empezar es que llegó

  /* ---------- lo que viaja: de cada placa salen dos ondas (aros que miran a la cámara) y tres paquetes que suben derecho y
     se curvan hacia la laptop, por debajo de ella (los cinco caminos forman una cúpula sobre la maqueta, sin cruzarla);
     de la laptop sube un solo flujo, recto, a la base de datos. Todos los paquetes miden y corren igual ---------- */
  const aro = new THREE.RingGeometry(.88, 1, 56), punto = new THREE.SphereGeometry(1, 14, 10);
  const dato = () => { const o = new THREE.Mesh(punto, new THREE.MeshBasicMaterial({ color: 0x162660 })); aire.add(o); return o; };
  const via = () => { const o = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAMOS * 3 + 3), 3)), new THREE.LineBasicMaterial({ color: 0x267dc0, transparent: true, opacity: 0, depthWrite: false })); o.frustumCulled = false; aire.add(o); return o; };
  const envios = Array.from({ length: n }, () => ({
    ondas: [0, 1].map(() => { const o = new THREE.Mesh(aro, new THREE.MeshBasicMaterial({ color: 0x267dc0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); aire.add(o); return o; }),
    datos: [0, 1, 2].map(dato), via: via(),
  }));
  const sube = { datos: [0, 1].map(dato), via: via() };
  const tam = (p, e) => PUNTO * e * Math.min(1, p * 16, (1 - p) * 16);   // aparece y se va rápido: en el camino siempre mide lo mismo
  const a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Vector3(), c = new THREE.Vector3(), api = new THREE.Vector3(), sale = new THREE.Vector3(), base = new THREE.Vector3();
  const curva = (p, o) => { const q = 1 - p; return o.set(q * q * a.x + 2 * q * p * m.x + p * p * b.x, q * q * a.y + 2 * q * p * m.y + p * p * b.y, q * q * a.z + 2 * q * p * m.z + p * p * b.z); };
  const traza = (v, e) => { const xyz = v.geometry.attributes.position; for (let s = 0; s <= TRAMOS; s++) { curva(.05 + .9 * s / TRAMOS, c); xyz.setXYZ(s, c.x, c.y, c.z); } xyz.needsUpdate = true; v.material.opacity = .3 * e; };

  // t: reloj; k: cuánto ha entrado todo (0 a 1); en, enLap: la altura de la nube y dónde va la laptop; placas: los NodeMCU; cam: la cámara
  function update(t, k, en, enLap, placas, cam) {
    g.visible = lap.visible = aire.visible = k > .01;
    if (!g.visible) return;
    const e = k * k * (3 - 2 * k);
    lap.position.set(enLap.x, enLap.y + .9 * Math.sin(t * .9 + 2) - 12 * (1 - e), enLap.z); lap.scale.setScalar(.001 + LAP * e);
    lap.updateMatrixWorld(true);
    nada(t);
    api.set(0, -1.2, 1).applyMatrix4(lap.matrix); sale.set(0, 16.2, -12.6).applyMatrix4(lap.matrix);   // llegan por debajo de la laptop y salen de arriba de su pantalla
    // la nube se acomoda para que su base de datos quede justo arriba de ese punto: así el tramo que las une sube derecho
    g.scale.setScalar(.001 + ESCALA * e);
    g.position.set(sale.x - DB.x * ESCALA * e, en.y + 1.1 * Math.sin(t * .8) + 16 * (1 - e), sale.z - DB.z * ESCALA * e);
    base.copy(DB).setY(DB.y - 4.9).multiplyScalar(ESCALA * e).add(g.position);                         // entran por debajo de la base de datos
    // de cada placa a la laptop
    envios.forEach((v, i) => {
      a.copy(placas[i].position); b.copy(api); m.set(a.x, a.y + (b.y - a.y) * .82, a.z);
      traza(v.via, e);
      v.ondas.forEach((o, j) => {
        const p = (t / 1.7 + j * .5 + i * .23) % 1;
        o.position.copy(a); o.quaternion.copy(cam.quaternion); o.scale.setScalar(3 + 6 * p); o.material.opacity = .5 * e * (1 - p) * Math.min(1, p * 8);
      });
      v.datos.forEach((o, j) => {
        const p = (t / T_SUBE + j / 3 + i * .2) % 1;
        curva(p, o.position); o.scale.setScalar(tam(p, e));
        if (!j) { if (p < antes[i]) { log.push(RUTAS[i % RUTAS.length]); log.shift(); pinta(); } antes[i] = p; }   // llegó: sale su línea en la pantalla
      });
    });
    // de la laptop a la base de datos
    a.copy(sale); b.copy(base); m.copy(a).lerp(b, .5);
    traza(sube.via, e * 1.6);
    sube.datos.forEach((o, j) => { const p = (t / T_NUBE + j / 2) % 1; curva(p, o.position); o.scale.setScalar(tam(p, e)); });
  }
  return { g, lap, aire, update };
}
