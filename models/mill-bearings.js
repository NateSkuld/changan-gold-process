import * as THREE from 'three';

// Dimensions in metres. The 2736 bearing drawing supplied with the 2# end
// cover is a reference for the overflow housings, not a 2740 as-built survey.
export function buildMillBearings({ part, mesh, box, cyl, ring, sector, cachedGeometry, M, CY, halfBody, rubberLined }) {
  const seatX = halfBody + .936;
  const pi = Math.PI;
  const tau = 2 * pi;
  const casting = M.shell;
  const rim = M.shellEdge;
  const concrete = new THREE.MeshStandardMaterial({ name: '主轴承混凝土基础', color: 0x747c7e, roughness: .92 });
  const support = part('bearings', rubberLined ? '两端主轴承座与双列滚子' : '两端主轴承座与 120° 轴瓦',
    rubberLined
      ? '给矿端和排矿端各有一座剖分式主轴承。沿中空轴向外依次可见两列滚子、压盖和密封。座体参照所附 2736 轴承部图，滚子数量与形状为示意。'
      : '中空轴落在下方的 120° 自位调心轴瓦上。启动前由高压油顶起轴颈，运转时由轴颈带动润滑油形成动压油膜。剖视中可见弧形瓦面和下部支承。',
    [-seatX, CY - .4, .64], [0, 0, 0]);
  const caps = part('bearing-caps', '主轴承上盖与密封',
    '两侧耳板用螺栓压紧上盖和下座。剖视打开近侧窗口，拆解时上盖和上半圈密封一起升起，轴承座留在基础上。',
    [seatX, CY + .74, .26], [0, 1.8, 0]);

  function assembly(parent, name, x) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, CY, 0);
    parent.add(g);
    return g;
  }

  function nut(parent, x, y, z, radius, cut = false) {
    cyl(parent, radius * 1.2, .009, M.steel, x, y + .0045, z, 'y', 16, cut);
    cyl(parent, radius, radius * .81, M.steelBright, x, y + .009 + radius * .405, z, 'y', 6, cut);
    cyl(parent, radius * .54, .019, M.dark, x, y + .018 + radius * .81, z, 'y', 10, cut);
  }

  function pedestal(base) {
    // Elevation is measured from the bottom of the soleplate. The plinth
    // below the plate is kept separate from the cast housing.
    const profile = cachedGeometry('main-bearing-pedestal', () => {
      const s = new THREE.Shape();
      s.moveTo(-1.14, 0);
      s.lineTo(1.14, 0);
      s.lineTo(1.07, CY - 1.05);
      s.lineTo(-1.07, CY - 1.05);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: .78, bevelEnabled: false });
      return geo.translate(0, 0, -.39).rotateY(Math.PI / 2);
    });
    mesh(base, profile, concrete, 0, -CY, 0).name = '混凝土支墩';
    box(base, .54, .118, 2.11, M.base, 0, -.991, 0);
    box(base, .54, .023, 2.11, M.steel, 0, -.9205, 0);
    box(base, .514, .051, 1.804, rim, 0, -.883, 0);

    for (const sign of [-1, 1]) {
      const z = sign * .776;
      box(base, .496, .12, .305, casting, 0, -.798, z);
      for (const x of [-.15, .15]) {
        nut(base, x, -.738, z, .049);
        box(base, .084, .17, .082, M.base, x, -.843, sign * .988);
        cyl(base, .024, .173, M.steel, x, -.822, sign * .973, 'z', 12);
        cyl(base, .039, .038, M.steelBright, x, -.822, sign * 1.051, 'z', 6);
      }
      // Tapered webs run between the half-joint and the mounting feet.
      const web = cachedGeometry('main-bearing-web:' + sign, () => {
        const shape = new THREE.Shape();
        shape.moveTo(sign * .635, -.76);
        shape.lineTo(sign * .884, -.76);
        shape.lineTo(sign * .938, -.050);
        shape.lineTo(sign * .793, -.050);
        shape.lineTo(sign * .635, -.43);
        shape.closePath();
        const g = new THREE.ExtrudeGeometry(shape, { depth: .048, bevelEnabled: false });
        return g.translate(0, 0, -.024).rotateY(-pi / 2);
      });
      mesh(base, web, casting, 0, 0, 0, sign > 0).name = '铸造加强筋';
    }
  }

  function splitHousing(base, cap) {
    // Split on the horizontal joint. The front sector is removed only in
    // section mode, exposing the rolling elements or the loaded lower pad.
    for (const [root, start, end, cut] of [
      [cap, .004, pi / 2, true], [cap, pi / 2, pi - .004, false],
      [base, pi + .004, pi * 1.5, false], [base, pi * 1.5, tau - .004, true],
    ]) {
      sector(root, .71, .82, .338, start, end, casting, 0, cut, 0);
      for (const side of [-1, 1]) {
        sector(root, .539, .803, .055, start, end, rim, side * .1965, cut, 0);
        sector(root, .503, .618, .0405, start, end, M.darkTeal, side * .24425, cut, 0);
        sector(root, .501, .545, .013, start, end, M.rubber, side * .266, cut, 0);
      }
    }
    for (let i = 0; i < 18; i++) {
      const angle = (i + .5) * tau / 18;
      const y = .747 * Math.sin(angle), z = .747 * Math.cos(angle);
      for (const side of [-1, 1])
        cyl(y > 0 ? cap : base, .022, .021, M.steelBright, side * .233, y, z, 'x', 6, z > .001);
    }
    for (const sign of [-1, 1]) {
      const near = sign > 0;
      box(base, .474, .067, .194, casting, 0, -.038, sign * .855, near);
      box(base, .477, .009, .195, M.dark, 0, 0, sign * .855, near);
      box(cap, .474, .067, .194, casting, 0, .038, sign * .855, near);
      for (const x of [-.138, .138]) nut(cap, x, .0715, sign * .879, .033, near);
      const z = sign * .45;
      box(cap, .123, .093, .096, casting, 0, .723, z, near);
      ring(cap, .041, .012, rim, 0, .806, z, near).name = '主轴承盖吊环';
    }
    if (rubberLined) {
      cyl(cap, .027, .049, M.steelBright, 0, .839, 0, 'y', 8);
      cyl(cap, .018, .021, M.brass, 0, .87, 0, 'y', 10);
    } else {
      box(cap, .32, .081, .51, rim, 0, .795, 0);
      box(cap, .345, .022, .536, M.darkTeal, 0, .842, 0);
      box(cap, .342, .04, .53, casting, 0, .871, 0);
      for (const x of [-.137, .137]) for (const z of [-.214, .214])
        cyl(cap, .019, .021, M.steel, x, .9, z, 'y', 6);
    }
  }

  function rollingBearing(base) {
    // The drawing gives the bearing width as 308 mm. Two mirrored rows
    // share one barrel-shaped roller mesh, including its flat end faces.
    sector(base, .50, .545, .308, 0, tau, M.steel, 0, false, 0).name = '主轴承内圈';
    sector(base, .664, .71, .308, pi / 2, pi * 1.5, M.steel, 0, false, 0);
    sector(base, .664, .71, .308, -pi / 2, pi / 2, M.steel, 0, true, 0);
    const roller = cachedGeometry('trunnion-barrel-roller', () => {
      const points = [[0, -.062], [.046, -.062], [.052, -.056], [.058, -.022],
        [.058, .022], [.052, .056], [.046, .062], [0, .062]];
      return new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), 14);
    });
    const tilt = .14;
    const unitY = new THREE.Vector3(0, 1, 0);
    for (const side of [-1, 1]) {
      sector(base, .572, .62, .012, 0, tau, M.brass, side * .147, false, 0);
      for (let i = 0; i < 27; i++) {
        const a = (i + side * .25) * tau / 27;
        const y = Math.sin(a), z = Math.cos(a);
        const axis = new THREE.Vector3(Math.cos(tilt), -side * y * Math.sin(tilt), -side * z * Math.sin(tilt));
        const o = mesh(base, roller, M.steelBright, side * .075, y * .6045, z * .6045);
        o.quaternion.setFromUnitVectors(unitY, axis);
        o.userData.bearingRole = 'barrel-roller';
      }
    }
  }

  function slidingBearing(base) {
    const from = 7 * pi / 6, to = 11 * pi / 6;
    const pad = sector(base, .503, .56, .397, from, to, M.brass, 0, false, 0);
    pad.name = '120° 自位调心轴瓦';
    pad.userData.bearingRole = 'sliding-pad';
    // The near side of the backing opens with the housing so the bronze
    // pad remains visible instead of being buried behind its seat.
    for (const [start, end, cut] of [[from, 1.5 * pi, false], [1.5 * pi, to, true]]) {
      sector(base, .56, .652, .335, start, end, M.brassDark, 0, cut, 0);
      sector(base, .652, .712, .256, start, end, M.darkTeal, 0, cut, 0);
    }
    for (const x of [-.153, .153])
      sector(base, .558, .573, .015, from, to, M.steelBright, x, false, 0);
    // Fixed oil fittings and external return pipe below the split line.
    for (const x of [-.115, .115]) {
      cyl(base, .023, .61, M.brass, x, -.664, .438, 'z', 12);
      cyl(base, .04, .072, M.steelBright, x, -.664, .757, 'z', 6);
      cyl(base, .021, .24, M.darkTeal, x, -.664, .911, 'z', 12);
      cyl(base, .021, .60, M.darkTeal, x, -.96, 1.03, 'y', 12);
      cyl(base, .04, .062, M.brass, x, -1.252, 1.03, 'y', 6);
    }
  }

  for (const side of [-1, 1]) {
    const end = side === 1 ? 'discharge' : 'feed';
    const base = assembly(support, 'trunnion-bearing-' + end, side * seatX);
    const cap = assembly(caps, 'trunnion-cap-' + end, side * seatX);
    pedestal(base);
    splitHousing(base, cap);
    if (rubberLined) rollingBearing(base);
    else slidingBearing(base);
  }
  return { support, caps };
}
