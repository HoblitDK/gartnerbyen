// Small corrections to the surroundings after they are loaded, measured on the aerial photo: the park path is pale beige, and the box beside it is small and light.
export function tidy(meshes) {
  let n = 0; for (const m of meshes) { const G = m.geometry, B = G?.boundingBox, P = G?.attributes.position, C = G?.attributes.c0; if (!P || !C || !B || B.min.x > -235 || B.max.x < -300 || B.min.z > 20 || B.max.z < -130) continue; let hit = false;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); if (x > -228 || x < -330 || z > 30 || z < -140) continue; const r = Math.round(C.getX(i)*255), g = Math.round(C.getY(i)*255), b = Math.round(C.getZ(i)*255);
      if (r === 93 && g === 90 && b === 83) { C.setXYZ(i, 158/255, 141/255, 112/255); hit = true; n++; }
      else if (x > -255 && x < -247 && z > 2 && z < 9 && (r === 102 && g === 59 || r === 78 && g === 81)) { P.setXYZ(i, -251.2+(x+251.2)*.87, P.getY(i) > 1.5 ? P.getY(i)-.35 : P.getY(i), 5.45+(z-5.45)*.58); const v = r === 78 ? 205 : 172; C.setXYZ(i, v/255, v/255, (v-6)/255); hit = true; n++; } }
    if (hit) C.needsUpdate = P.needsUpdate = true; }
  return n; }
