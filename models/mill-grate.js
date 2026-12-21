import * as THREE from 'three';

// 1# MQCG2736-04. The developed view shows one 740 mm end plate and
// five 560 mm plates in each 18° strip. Share the hole pattern with the shell.
export function steelPanelLayout(halfBody = 1.8) {
  const panels = [];
  for (let row = 0; row < 20; row++) {
    const angle = (row + .5) * Math.PI / 10;
    const reversed = row % 2 === 1;
    let start = -halfBody + .005;
    for (let bay = 0; bay < 6; bay++) {
      const long = bay === (reversed ? 5 : 0);
      const length = long ? .74 : .56;
      const pitch = long ? .4 : .3;
      const first = reversed ? start + length - .145 - pitch : start + .145;
      const hatch = (row === 4 && bay === 4) || (row === 14 && bay === 1);
      panels.push({ row, bay, angle, x: start + length / 2, length, bolts: [first, first + pitch], hatch });
      start += length + .01;
    }
  }
  return panels;
}

// A closed casting swept over a series of profiles. Duplicate the edges
// between faces to retain the sharp machined seams between adjacent plates.
function casting(rows, capTriangles) {
  const positions = [], indices = [];
  const columns = rows[0].length;
  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d);
  }
  for (let k = 0; k < columns; k++) {
    const next = (k + 1) % columns;
    for (let j = 0; j < rows.length; j++) {
      const a = positions.length / 3;
      positions.push(...rows[j][k], ...rows[j][next]);
      if (j) quad(a - 2, a - 1, a + 1, a);
    }
  }
  for (const end of [0, rows.length - 1]) {
    const row = rows[end];
    const offset = positions.length / 3;
    for (const p of row) positions.push(...p);
    const fan = capTriangles ?? Array.from({length: columns - 2}, (_, i) => [columns - 1, i, i + 1]);
    for (const [a, b, c] of fan) {
      if (end) indices.push(offset + a, offset + b, offset + c);
      else indices.push(offset + a, offset + c, offset + b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function point(x, radius, angle) {
  return [x, Math.sin(angle) * radius, Math.cos(angle) * radius];
}

// MQCG2736-04-3 and -10, revised sections. The centre of the 105 mm
// crown is scalloped at 60 mm pitch, falling away to 51 mm edges.
function barrelPlate(length) {
  const pitch = Math.PI / 10;
  const rows = [];
  const steps = Math.round((length - .08) / .06);
  const profile = [[-length / 2, 0]];
  for (let groove = 0; groove <= steps; groove++) {
    const centre = -length / 2 + .04 + groove * .06;
    for (const d of [-.03, -.015, 0, .015]) {
      const relief = Math.sqrt(.035 ** 2 - d * d) - Math.sqrt(.035 ** 2 - .03 ** 2);
      profile.push([centre + d, relief]);
    }
  }
  profile.push([length / 2 - .01, 0], [length / 2, 0]);
  for (let i = 0; i <= 12; i++) {
    const angle = (i / 12 - .5) * (pitch - .008);
    const crown = Math.pow(Math.cos((i / 12 - .5) * Math.PI), 3);
    const row = profile.map(([x, relief]) => point(x, 1.345 - .051 - (.054 - relief) * crown, angle));
    row.push(point(length / 2, 1.345, angle), point(-length / 2, 1.345, angle));
    rows.push(row);
  }
  return casting(rows.reverse());
}

// One slot is an actual opening through the grate. The two end radii on
// KH2251.04 and .07 are R10. The casting draft is omitted at this scale.
function slot(a, b) {
  const direction = Math.atan2(b.y - a.y, b.x - a.x);
  const path = new THREE.Path();
  const normal = direction + Math.PI / 2;
  path.absarc(b.x, b.y, .010, normal, normal - Math.PI, true);
  path.absarc(a.x, a.y, .010, normal - Math.PI, normal - 2 * Math.PI, true);
  path.closePath();
  return path;
}

function gratePlate(outer) {
  const lo = outer ? .875 : .505;
  const hi = outer ? 1.342 : .865;
  const half = Math.PI / 8 - .003;
  const face = new THREE.Shape();
  face.absarc(0, 0, hi, Math.PI / 2 - half, Math.PI / 2 + half, false);
  face.absarc(0, 0, lo, Math.PI / 2 + half, Math.PI / 2 - half, true);
  face.closePath();

  // Locate the ends of the diagonal slot runs inside the two cast webs.
  // KH2251.07 has an extra centre web, .04 has a single slotted field.
  const centre = outer ? 1.052 : .68;
  const top = outer ? 1.19 : .814;
  const bottom = outer ? .925 : .552;
  const slope = outer ? .78 : 1;
  const pitch = .045 * Math.hypot(1, slope);
  for (let i = -10; i <= 10; i++) {
    let first, last;
    function finish() {
      if (first && last.distanceTo(first) > .032) face.holes.push(slot(first, last));
      first = undefined;
    }
    for (let radial = bottom; radial <= top; radial += .003) {
      const u = (radial - centre) * slope + i * pitch;
      const crossesWeb = Math.abs(u) > radial * Math.tan(half) - .110
        || Math.hypot(u, radial) > top
        || (outer && Math.abs(u) < .036)
        || Math.abs(radial - centre + (outer ? Math.abs(u) - .19 : u)) < .030;
      if (crossesWeb) {
        finish();
        continue;
      }
      last = new THREE.Vector2(u, radial);
      if (!first) first = last;
    }
    finish();
  }
  const geo = new THREE.ExtrudeGeometry(face, { depth: .09, bevelEnabled: false, curveSegments: 4 });
  // Tangent, radius, extrusion depth -> mill Y, Z, X.
  geo.applyMatrix4(new THREE.Matrix4().set(0,0,1,0, 1,0,0,0, 0,1,0,0, 0,0,0,1));
  return geo;
}

// The inlet sectors have a continuous conical back and a thicker heel
// towards the throat. The feed hole stays clear in both solid and section.
function feedPlate() {
  const profile = [[-.209,.407],[-.169,.46],[-.136,.68],[-.066,.95],[.01,1.20],
    [.003,1.324],[-.018,1.324],[-.322,.407]];
  const rows = [];
  for (let j = 0; j <= 8; j++) {
    const a = (j / 8 - .5) * (Math.PI / 8 - .009);
    rows.push(profile.map(([x, radius]) => point(x, radius, a)));
  }
  return casting(rows.reverse());
}

// KH2251.06 and the revised inner lifter drawing. A sloping back joins
// the raised side walls and leaves an open channel leading towards the hub.
// The back is clipped to the available envelope of the model end cover.
function scoopPlate(outer) {
  const rows = [];
  const lo = outer ? .846 : .420;
  const hi = outer ? 1.28 : .84;
  for (let i = 0; i <= 8; i++) {
    const f = i / 8;
    const r = lo + f * (hi - lo);
    const width = outer ? .542 + .299 * f : .222 + .312 * f;
    const half = Math.asin(width / (2 * r));
    const lip = half - .025 / r;
    const depth = outer ? .227 - .065 * f : .292 - .064 * f;
    const back = Math.min(depth, (1.35 - r) * .38);
    const floor = Math.max(.003, back - .025);
    rows.push([point(0, r, -half), point(0, r, -lip), point(floor, r, -lip),
      point(floor, r, lip), point(0, r, lip), point(0, r, half),
      point(back, r, half), point(back, r, -half)]);
  }
  return casting(rows.reverse(), [[0,1,2],[0,2,7],[2,3,6],[2,6,7],[3,4,5],[3,5,6]]);
}

export function buildSteelLining({part, mesh, cyl, sector, M, CY, halfBody, liner}) {
  const grate = part('grate', '双圈格子板与中心衬板',
    '内外两圈扇形格子板围绕中心衬板拼合。矿浆从斜向长孔进入后方提升室，钢球留在筒内。孔口宽 20 mm，槽端圆角 R10。孔列排布按图简化。',
    [halfBody, CY + .68, -.63], [.20, .79, 3.15]);
  const scoops = part('scoops', '内外圈簸箕板',
    '格子板后方是随筒体回转的提升室。外圈接住矿浆，转至高处后沿内圈导向排矿中空轴。内圈按改型图分为 8 件，每件设 3 个紧固点。背面深度配合端盖示意。',
    [halfBody + .24, CY + .82, -.35], [1.25, .79, 3.15]);
  const cast = new THREE.MeshStandardMaterial({name:'铸造高锰钢 ZGMn13',color:0x747f81,metalness:.68,roughness:.46});
  const worn = cast.clone();
  worn.name = '高锰钢磨耗面';
  worn.color.setHex(0x89918e);
  const steel = new THREE.MeshStandardMaterial({name:'簸箕板铸钢',color:0x72675c,metalness:.62,roughness:.48});
  const split = 3 * Math.PI / 10;
  const cutThreshold = Math.cos(split);
  const alongY = new THREE.Vector3(0, 1, 0);
  const panels = new Map([[.56, barrelPlate(.56)], [.74, barrelPlate(.74)]]);
  for (const {row, bay, angle, x, length, bolts, hatch} of steelPanelLayout(halfBody)) {
    const sin = Math.sin(angle), cos = Math.cos(angle), cut = cos > cutThreshold;
    const m = mesh(liner, panels.get(length), (row + bay) % 4 === 0 ? worn : cast, x, CY, 0, cut);
    m.rotation.x = -angle;
    m.name = length === .74 ? '长筒衬 740 mm' : '筒衬 560 mm';
    m.userData.linerRole = 'steel-wave-panel';
    const outward = new THREE.Vector3(0, sin, cos);
    for (const boltX of bolts) {
      const seat = cyl(liner,.037,.022,M.dark,boltX,CY+1.247*sin,1.247*cos,'y',12,cut);
      seat.quaternion.setFromUnitVectors(alongY, outward);
      const pin = cyl(liner,.024,.018,hatch ? M.steelBright : M.steel,boltX,CY+1.235*sin,1.235*cos,'y',6,cut);
      pin.quaternion.copy(seat.quaternion);
    }
  }

  function place(root, geometry, material, x, angle, cut, role) {
    const o = mesh(root, geometry, material, x, CY, 0, cut);
    o.rotation.x = -angle;
    o.userData.linerRole = role;
    return o;
  }
  function axialBolt(root, x, r, angle, cut, direction) {
    const y = CY + Math.sin(angle) * r, z = Math.cos(angle) * r;
    cyl(root,.039,.01,M.dark,x,y,z,'x',12,cut);
    cyl(root,.025,.018,M.steelBright,x+direction*.011,y,z,'x',6,cut);
  }
  const inlet = feedPlate();
  for (let i = 0; i < 16; i++) {
    const angle = (i + .5) * Math.PI / 8;
    const cut = Math.cos(angle) > cutThreshold;
    place(liner, inlet, cast, -halfBody, angle, cut, 'feed-end-plate');
    axialBolt(liner, -halfBody - .139, .65, angle, cut, 1);
    axialBolt(liner, -halfBody + .013, 1.2, angle, cut, 1);
  }
  const grates = [gratePlate(false), gratePlate(true)];
  const lifts = [scoopPlate(false), scoopPlate(true)];
  // Fasteners sit on the trough floor, at the actual bolt-circle radii.
  // The paired positions subtend 17° on both inner and outer drawings.
  const splay = 8.5 * Math.PI / 180;
  const liftMounts = [[.60,0,.236],[.78,-splay,.182],[.78,splay,.182],
    [.945,-splay,.116],[.945,splay,.116],[1.125,0,.039]];
  for (let i = 0; i < 8; i++) {
    const angle = (i + .5) * Math.PI / 4;
    const cut = Math.cos(angle) > cutThreshold;
    place(grate, grates[0], worn, halfBody, angle, cut, 'inner-grate');
    place(grate, grates[1], cast, halfBody, angle, cut, 'outer-grate');
    place(scoops, lifts[0], steel, halfBody + .09, angle, cut, 'inner-lifter');
    place(scoops, lifts[1], steel, halfBody + .09, angle, cut, 'outer-lifter');
    const edge = angle - Math.PI / 8 + .059;
    for (const r of [.587, .767, .955, 1.135]) axialBolt(grate, halfBody - .002, r, edge, cut, -1);
    for (const [r, a, depth] of liftMounts) {
      const x = halfBody + .09 + depth;
      cyl(scoops,.05,.056,steel,x+.01,CY+r*Math.sin(angle+a),r*Math.cos(angle+a),'x',16,cut);
      axialBolt(scoops, x - .018, r, angle + a, cut, -1);
    }
    axialBolt(grate, halfBody - .005, .475, angle, cut, -1);
  }
  // KH2251.02 has two half covers, split on a diameter. Section the
  // near portions independently so the centre of the scoop room is visible.
  for (const [a,b,cut] of [[0,split,true],[split,Math.PI,false],[Math.PI,2*Math.PI-split,false],[2*Math.PI-split,2*Math.PI,true]]) {
    sector(grate,.025,.498,.04,a+.003,b-.003,worn,halfBody+.02,cut);
    sector(grate,.415,.498,.05,a+.003,b-.003,cast,halfBody+.065,cut);
    sector(liner,.36,.408,.083,a,b,cast,-halfBody-.251,cut);
  }
  return {grate, scoops};
}
