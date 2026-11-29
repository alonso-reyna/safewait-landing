// Césped de la maqueta de madera (look=madera): pasto sintético verde olivo, de grano fino como el flock de la maqueta física.
// Tiñe la franja delantera que ya trae el CAD (detalleGrama, clase 'grass') y agrega las dos franjas de la plataforma
// trasera (acera), a la izquierda y a la derecha de la caseta; la de la derecha rodea el módulo del teclado.
// Las franjas nuevas son parte de la pieza de la acera: se arman, se barren, se separan y se vuelven fantasma con ella.
import * as THREE from 'three';

const TILE = 30;        // cm por repetición de la textura (igual que boxUV del CAD: 1/300 por mm)
const GROSOR = 0.14;    // cm: lámina de pasto pegada sobre la acera
const ORILLA = 0.25;    // cm de MDF que queda a la vista en las orillas exteriores de la plataforma

// textura que se repite sin costuras: manchas grandes y suaves, grano fino y fibras sueltas
function texturas(aniso) {
  const N = 512;
  const color = document.createElement('canvas'), bump = document.createElement('canvas');
  color.width = color.height = bump.width = bump.height = N;
  const g = color.getContext('2d');
  g.fillStyle = '#76722e'; g.fillRect(0, 0, N, N);
  const blob = (x, y, r, rgba) => {   // cada mancha se dibuja también del otro lado de cada orilla
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
      const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      gr.addColorStop(0, rgba); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  };
  for (let i = 0; i < 70; i++) blob(Math.random() * N, Math.random() * N, 30 + Math.random() * 90, Math.random() < .5 ? 'rgba(72,78,28,.16)' : 'rgba(150,148,70,.12)');
  const img = g.getImageData(0, 0, N, N), d = img.data;
  const b = bump.getContext('2d'), bi = b.createImageData(N, N), bd = bi.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = Math.random();
    let n = (Math.random() - .5) * 34, warm = 0;
    if (r < .035) { n -= 38; }                 // huecos oscuros entre fibras
    else if (r > .975) { n += 42; warm = 14; } // fibras que agarran luz, un poco más amarillas
    d[i] += n + warm; d[i + 1] += n + warm * .7; d[i + 2] += n * .55;
    const h = 128 + n * 2.2; bd[i] = bd[i + 1] = bd[i + 2] = h; bd[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); b.putImageData(bi, 0, 0);
  const tex = c => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
  const map = tex(color); map.colorSpace = THREE.SRGBColorSpace;
  return { map, bump: tex(bump) };
}

// lámina plana con forma de polígono (x, z en cm del mundo), UV en cm / TILE como el resto del CAD
function lamina(pts, y) {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: GROSOR, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2); geo.translate(0, y, 0);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / TILE, p.getZ(i) / TILE);
  return geo;
}

export function cesped(stage) {
  const R = stage.M.real.grass, { map, bump } = texturas(stage.renderer.capabilities.getMaxAnisotropy());
  R.map = map; R.bumpMap = bump; R.bumpScale = 1.2; R.color.setHex(0xffffff); R.roughness = 1; R.metalness = 0; R.needsUpdate = true;
  // el precalentado ya pudo copiar el material viejo para el barrido del armado
  for (const m of stage.meshes) if (m.userData.cls === 'grass') delete m.userData.clipMats;

  const nom = m => m.name || (m.parent && m.parent.name) || '';
  const busca = re => stage.meshes.find(m => re.test(nom(m)));
  const acera = busca(/^acera/), piso = busca(/^PisoHut/), mod = busca(/^mod_front/);
  const pieza = acera && stage.pieces.find(p => p.obj === acera || p.meshes.includes(acera));
  if (!pieza) return;
  stage.root.updateMatrixWorld(true);
  const caja = m => new THREE.Box3().setFromObject(m);
  const box = caja(acera), hut = piso ? caja(piso) : null, kb = mod ? caja(mod) : null;
  // valores del CAD por si cambian los nombres: piso de la caseta x −24.45 a 10.21 con frente en z −10.81;
  // módulo del teclado x 15.23 a 23.23 con fondo en z −24.15
  const hx1 = hut ? hut.min.x : -24.45, hx2 = hut ? hut.max.x : 10.21, frente = hut ? hut.max.z : -10.81;
  const mx1 = kb ? kb.min.x : 15.23, mx2 = kb ? kb.max.x : 23.23, mFondo = -24.15;
  const x1 = box.min.x + ORILLA, x2 = box.max.x - ORILLA, z1 = box.min.z + ORILLA, y = box.max.y;

  // el borde del piso de la caseta (otra pieza, otra capa de la vista explotada) se queda en MDF: ahí una tira de pasto
  // flotaría suelta al separar la maqueta
  const formas = [
    [[x1, z1], [hx1, z1], [hx1, frente], [x1, frente]],                                                       // izquierda
    [[hx2, z1], [x2, z1], [x2, frente], [mx2, frente], [mx2, mFondo], [mx1, mFondo], [mx1, frente], [hx2, frente]], // derecha
  ];
  const inv = acera.matrixWorld.clone().invert(), depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });
  for (const f of formas) {
    const m = new THREE.Mesh(lamina(f, y).applyMatrix4(inv), R);
    m.castShadow = false; m.receiveShadow = true; m.name = 'cesped';
    m.userData.cls = 'grass'; m.userData.clip = acera.userData.clip;
    acera.add(m); stage.meshes.push(m); pieza.meshes.push(m);
    // copia que solo escribe profundidad, como las del pedestal: con la plataforma translúcida y separada se ordena igual que ella
    const gh = new THREE.Mesh(m.geometry, depthOnly);
    gh.renderOrder = 1; gh.visible = false; gh.raycast = () => {};
    m.add(gh); stage.ghosts.push(gh);
  }
}
