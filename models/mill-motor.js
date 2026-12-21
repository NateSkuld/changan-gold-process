import * as THREE from 'three';

// TDMK400-32/2150 installation drawing. Local origin is the stator mid-plane
// on the shaft axis. The output extension points towards the clutch at −X.
export function buildMillMotor({part, mesh, box, cyl, ring, sector, cachedGeometry, M, motorX, pinY, pinZ}) {
  const motor = part('drive', '低速同步电机与独立轴承座',
    'TDMK400-32/2150 同步电机的两只独立轴承座支承转轴。转轴经气动离合器带动小齿轮。灰色机壳和防护网固定，圆形机壳下部伸入钢底架中间的开口。',
    [motorX, pinY + .96, pinZ + .83], [1.7, .15, 1.1]);
  const housing = new THREE.Group();
  housing.name = 'stationary-grey-motor';
  housing.position.set(motorX, pinY, pinZ);
  motor.add(housing);
  const rotor = new THREE.Group();
  rotor.name = 'motor-rotor-and-output-shaft';
  housing.add(rotor);

  const paint = new THREE.MeshStandardMaterial({name:'同步电机灰漆', color:0x858e99, roughness:.55, metalness:.22});
  const edge = new THREE.MeshStandardMaterial({name:'电机端盖与加强筋', color:0xa0a9b1, roughness:.5, metalness:.29});
  const wire = new THREE.MeshStandardMaterial({name:'电机端面钢丝网', color:0x737a7e, roughness:.62, metalness:.49, side:THREE.DoubleSide});
  const tau = Math.PI * 2;
  const baseY = -.63;
  const shaftCenters = [-.75, .90];
  const shaftRadius = .1;
  // Revolve a closed, chamfered profile. Full rings have no cut face at
  // angle zero, so a false dark seam cannot appear on the painted casing.
  function annulus(root, inner, outer, length, material, x) {
    const geometry = cachedGeometry('tdmk-ring:' + [inner,outer,length].join(':'), () => {
      const d = length / 2;
      const bevel = Math.min(.009, (outer-inner)*.18, d*.3);
      const profile = [
        [inner+bevel, -d], [outer-bevel, -d], [outer, -d+bevel],
        [outer, d-bevel], [outer-bevel, d], [inner+bevel, d],
        [inner, d-bevel], [inner, -d+bevel], [inner+bevel, -d],
      ].map(([r,y]) => new THREE.Vector2(r,y));
      const shape = new THREE.LatheGeometry(profile, outer > 1 ? 96 : 32);
      return shape.rotateZ(-Math.PI/2);
    });
    return mesh(root, geometry, material, x, 0, 0);
  }
  function stud(x, y, z) {
    cyl(housing, .041, .009, M.steel, x, y+.0045, z, 'y', 16);
    cyl(housing, .034, .03, M.steelBright, x, y+.024, z, 'y', 6);
    cyl(housing, .021, .012, M.dark, x, y+.045, z, 'y', 16);
  }

  // 2010 × 3040 × 350 mm welded frame, 1650 × 2750 anchor pattern.
  // The body extends below the top rail. The two concrete cheeks, beams and
  // end bearing stands all sit outside that opening.
  const pierHeight = pinY + baseY - .35;
  for (const x of shaftCenters) {
    const railX = x + Math.sign(x)*.015;
    box(housing, .33, pierHeight, 3.04, M.base, railX, -pinY + pierHeight/2, 0);
    box(housing, .026, .31, 3.04, M.darkTeal, x, baseY-.175, 0);
    for (const y of [baseY-.01, baseY-.34]) box(housing, .33, .02, 3.04, paint, railX, y, 0);
    for (const z of [-1.22,-.68,-.31,.31,.68,1.22]) box(housing, .275, .31, .016, paint, x, baseY-.175, z);
    for (const z of [-1.375,1.375]) stud(x, baseY, z);
  }
  const casingFoot = cachedGeometry('tdmk-end-gusset', () => {
    // A tangent web connects the stator rim to the two outboard rails.
    const profile = new THREE.Shape();
    profile.moveTo(1.29, -.584);
    profile.lineTo(1.5, -.584);
    profile.lineTo(1.265, .335);
    profile.absarc(0, 0, 1.3, .26, -.453, true);
    profile.closePath();
    const geometry = new THREE.ExtrudeGeometry(profile, {depth:.031, bevelEnabled:false});
    geometry.translate(0,0,-.0155);
    geometry.rotateY(-Math.PI/2);
    return geometry;
  });
  for (const sign of [-1,1]) {
    const z = sign * 1.395;
    box(housing, 1.35, .31, .024, M.darkTeal, .075, baseY-.175, z);
    for (const y of [baseY-.01,baseY-.34]) box(housing, 1.35, .02, .25, paint, .075, y, z);
    for (const x of [-.5,-.28,0,.28,.5]) box(housing, .016, .31, .222, paint, x, baseY-.175, z);
    box(housing, 1.06, .046, .245, edge, 0, baseY+.023, z);
    for (const x of [-.44,.44]) stud(x, baseY+.046, z);
    for (const x of [-.389, .389]) {
      const web = mesh(housing, casingFoot, paint, x);
      if (sign < 0) web.rotation.y = Math.PI;
    }
  }

  // Parallel bearing pedestals and the real stepped shaft, 2450 mm overall.
  // Keep both bearing bores clear of the rotating shaft in the section view.
  const stand = cachedGeometry('tdmk-cast-stand', () => {
    const profile = new THREE.Shape();
    profile.moveTo(-.261, -.572);
    profile.lineTo(-.195, -.038);
    profile.absarc(0, 0, .184, Math.PI, tau, false);
    profile.lineTo(.195, -.038);
    profile.lineTo(.261, -.572);
    profile.closePath();
    const geometry = new THREE.ExtrudeGeometry(profile, {depth:.182, bevelSegments:2, bevelThickness:.008, bevelSize:.007});
    geometry.translate(0,0,-.091);
    geometry.rotateY(Math.PI/2);
    return geometry;
  });
  for (const x of shaftCenters) {
    mesh(housing, stand, paint, x, 0, 0).name = x < 0 ? '电机轴伸端轴承座' : '电机非轴伸端轴承座';
    box(housing, .274, .056, .73, edge, x, baseY+.028, 0);
    for (const z of [-.315,.315]) stud(x, baseY+.056, z);
    sector(housing, .104, .203, .218, .016, Math.PI-.016, edge, x, false, 0, 0);
    sector(housing, .104, .206, .218, Math.PI, tau, paint, x, false, 0, 0);
    for (const side of [-1,1]) {
      annulus(housing, .101, .157, .022, M.steel, x+side*.120);
      annulus(housing, .101, .128, .009, M.dark, x+side*.1355);
      box(housing, .228, .036, .107, paint, x, -.019, side*.208);
      box(housing, .228, .036, .107, edge, x, .021, side*.208);
      stud(x, .039, side*.218);
      cyl(housing, .053, .021, M.darkTeal, x+side*.107, -.307, 0);
      cyl(housing, .042, .023, edge, x+side*.111, -.307, 0, 'x', 8);
    }
    cyl(housing, .029, .039, M.steel, x, .217, 0, 'y', 12);
    cyl(housing, .035, .014, edge, x, .239, 0, 'y', 12);
  }
  annulus(rotor, .03, shaftRadius, 2.435, M.steel, -.1225).name = '电机轴 Ø200 · 轴向通孔';
  annulus(rotor, .04, .071, .014, M.steel, 1.102);
  annulus(rotor, .071, shaftRadius, .015, M.steelBright, 1.1025);
  for (const x of [-.558,.558]) annulus(rotor, shaftRadius, .164, .072, M.darkTeal, x);
  for (let n=0; n<4; n++) {
    const a = Math.PI/4 + n * Math.PI/2;
    cyl(rotor, .004, .001, M.slot, 1.1095, .055*Math.sin(a), .055*Math.cos(a), 'x', 10);
  }

  // Annular end covers, a recessed rotor behind the mesh and two rolled bands.
  annulus(housing, 1.046, 1.305, 1.044, paint, 0);
  annulus(housing, 1.303, 1.333, .618, paint, 0);
  cyl(rotor, 1.025, .832, M.slot, 0, 0, 0, 'x', 96);
  for (const sign of [-1,1]) {
    annulus(housing, 1.295, 1.35, .029, edge, sign*.31);
    annulus(housing, 1.052, 1.298, .052, paint, sign*.546);
    ring(housing, 1.062, .015, edge, sign*.573, 0, 0);
    annulus(housing, .173, .2, .027, edge, sign*.558);
    annulus(rotor, .15, .424, .089, M.dark, sign*.458);
    for (let i=0; i<18; i++) {
      const a = tau*i/18;
      const fin = box(rotor, .079, .039, .538, M.tooth, sign*.457, .708*Math.sin(a), .708*Math.cos(a));
      fin.rotation.x = .13-a;
    }
    for (let i=0; i<3; i++) {
      const a = Math.PI/2 + tau*i/3;
      const rib = box(housing, .022, .035, .865, edge, sign*.581, .625*Math.sin(a), .625*Math.cos(a));
      rib.rotation.x = -a;
    }
    for (let i=0; i<18; i++) {
      const a = tau*i/18;
      cyl(housing, .017, .018, edge, sign*.58, 1.241*Math.sin(a), 1.241*Math.cos(a), 'x', 6);
    }
  }
  // Thin strips are batched into one lattice. The circular opening follows
  // the shaft collar so no wire passes through the shaft.
  const screen = cachedGeometry('tdmk-end-screen', () => {
    const points = [], indices = [];
    function strip(vertical, d, lo, hi) {
      const k = points.length/3;
      for (const w of [d-.003,d+.003]) for (const s of [lo,hi]) {
        if (vertical) points.push(.001, s, w);
        else points.push(-.001, w, s);
      }
      indices.push(k,k+1,k+2,k+2,k+1,k+3);
    }
    for (let i=-31; i<=31; i++) {
      const d = i*.0335, outer = Math.sqrt(1.054**2-d*d);
      const inner = Math.sqrt(Math.max(0,.185**2-d*d));
      for (const vertical of [false,true]) {
        if (inner) {
          strip(vertical, d, -outer, -inner);
          strip(vertical, d, inner, outer);
        } else strip(vertical, d, -outer, outer);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  });
  for (const sign of [-1,1]) {
    const cover = mesh(housing, screen, wire, sign*.558, 0, 0);
    cover.name = '圆形端面防护网';
    cover.castShadow = false;
  }

  // One perforation pattern follows the actual cylindrical shroud. Each
  // opening is a small tangent quad, with an unbroken painted web between.
  const vents = cachedGeometry('tdmk-vents', () => {
    const points = [], indices = [];
    const radius = 1.335;
    for (let panel=0; panel<16; panel++) {
      const a = (panel+.5)*tau/16;
      for (let col=-6; col<=6; col++) for (let row=-4; row<=4; row++) {
        const k = points.length/3;
        for (const offset of [-.009,.009]) {
          const angle = a + row*.024 + offset;
          for (const dx of [-.013,.013]) {
            points.push(col*.036 + dx, radius*Math.sin(angle), radius*Math.cos(angle));
          }
        }
        indices.push(k,k+1,k+2,k+2,k+1,k+3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  });
  const grille = mesh(housing, vents, M.slot);
  grille.name = '机座圆周散热孔列';
  grille.castShadow = false;
  return {motor, rotor};
}
