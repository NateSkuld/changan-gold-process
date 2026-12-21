import * as THREE from 'three';
import { rubberPanelGeometry } from './rubber-lining.js';
import { drumPaintFinish } from './mill-paint.js';
import { buildMillTransmission } from './mill-transmission.js';

import { steelPanelLayout, buildSteelLining } from './mill-grate.js';
import { buildMillEnds } from './mill-ends.js';
import { buildMillBearings } from './mill-bearings.js';
import { FIELD_EQUIPMENT } from '../field-specs.js';

/** Metre-scale assembly. Each card selects the as-labelled length and discharge type. */
export function createBallMill(options = {}) {
  const requested = Number(typeof options === 'object' ? options?.unit : options);
  const unit = requested === 2 || requested === 3 ? requested : 1;
  const card = Object.values(FIELD_EQUIPMENT).find(item=>item.unit===unit);
  const rubberLined = card.liner === 'rubber';
  const workingLength = card.length;
  const halfBody = workingLength / 2000;
  const lengthRatio = workingLength / 3600;
  const group = new THREE.Group();
  group.name = unit + '# 球磨机 · ' + (rubberLined ? '橡胶衬板' : '钢衬板');
  Object.assign(group.userData, {unit, unitsPerMetre:1, insideDiameterMM:2700, linerMaterial: rubberLined ? 'rubber' : 'steel', workingLengthMM:workingLength});
  const parts = [];
  const CY = 2.18;
  const M = {
    shell: new THREE.MeshStandardMaterial({ name: '灰白面漆', color: 0xd3d2c7, metalness: .16, roughness: .58 }),
    barrel: new THREE.MeshStandardMaterial({ name: '筒体象牙白漆', color: 0xd5d2c7, map:drumPaintFinish(), metalness:.12, roughness:.60 }),
    shellEdge: new THREE.MeshStandardMaterial({ name:'白漆法兰', color: 0xbec0b7, metalness: .23, roughness: .52 }),
    darkTeal: new THREE.MeshStandardMaterial({ name:'铸件灰漆', color: 0x555958, metalness: .28, roughness: .56 }),
    guardYellow: new THREE.MeshStandardMaterial({ name:'齿罩黄漆', color: 0xe4a210, metalness:.08, roughness:.55 }),
    guardEdge: new THREE.MeshStandardMaterial({ name:'护罩黄色卷边', color:0xf2bb2f, metalness:.12, roughness:.54 }),
    guardInside: new THREE.MeshStandardMaterial({ name:'齿罩内壁', color:0x393734, metalness:.30, roughness:.60 }),
    flangeRed: new THREE.MeshStandardMaterial({ name:'齿圈连接环红漆', color:0xb6332b, metalness:.13, roughness:.53 }),
    tooth: new THREE.MeshStandardMaterial({ name:'深色齿面', color:0x363533, metalness:.61, roughness:.38 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb7a16c, metalness: .88, roughness: .3 }),
    brassDark: new THREE.MeshStandardMaterial({ color: 0x80704d, metalness: .87, roughness: .38 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x717d7e, metalness: .88, roughness: .29 }),
    steelBright: new THREE.MeshStandardMaterial({ color: 0xa9b1ae, metalness: .94, roughness: .22 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x29383a, metalness: .75, roughness: .37 }),
    base: new THREE.MeshStandardMaterial({ color: 0x485150, metalness: .35, roughness: .7 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x172629, metalness: .2, roughness: .65 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xbd783b, metalness: .58, roughness: .42 }),
    ore: new THREE.MeshStandardMaterial({ color: 0x685d49, metalness: .22, roughness: .88 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x122124, metalness: .15, roughness: .8 }),
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // Share identical shapes so repeated fasteners, tiles and teeth can be
  // submitted as instances without changing their geometry or material.
  const geometryCache = new Map();
  function cachedGeometry(key, create) {
    if (!geometryCache.has(key)) geometryCache.set(key, create());
    return geometryCache.get(key);
  }
  function part(id, name, description, anchor, explode) {
    const root = new THREE.Group();
    root.name = name;
    root.userData.partId = id;
    group.add(root);
    const result = { id, name, description, root, anchor: V(...anchor), explode: V(...explode) };
    parts.push(result);
    return root;
  }
  function mesh(root, geo, mat, x = 0, y = 0, z = 0, cutaway = false) {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    if (cutaway) o.userData.cutaway = true;
    root.add(o);
    return o;
  }
  function box(root, w, h, d, mat, x, y, z, cutaway = false) {
    const geo = cachedGeometry(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
    return mesh(root, geo, mat, x, y, z, cutaway);
  }
  function cyl(root, radius, length, mat, x, y, z, axis = 'x', radialSegments = 48, cutaway = false, radius2 = radius) {
    const geo = cachedGeometry(`cyl:${radius2}:${radius}:${length}:${radialSegments}`, () => new THREE.CylinderGeometry(radius2, radius, length, radialSegments));
    const o = mesh(root, geo, mat, x, y, z, cutaway);
    if (axis === 'x') o.rotation.z = -Math.PI / 2;
    if (axis === 'z') o.rotation.x = Math.PI / 2;
    return o;
  }
  function ring(root, radius, thickness, mat, x, y, z, cutaway = false) {
    const geo = cachedGeometry(`ring:${radius}:${thickness}`, () => new THREE.TorusGeometry(radius, thickness, 8, 96));
    const o = mesh(root, geo, mat, x, y, z, cutaway);
    o.rotation.y = Math.PI / 2;
    return o;
  }
  // A closed annular sector, with real wall thickness and flat cut faces.
  function sector(root, inner, outer, length, start, end, mat, x = 0, cutaway = false, yc = CY, zc = 0) {
    const cacheKey = `sector:${inner}:${outer}:${length}:${start}:${end}`;
    if (geometryCache.has(cacheKey)) return mesh(root, geometryCache.get(cacheKey), mat, x, yc, zc, cutaway);
    const n = Math.max(3, Math.ceil((end - start) * 24));
    const positions = [], indices = [], uvs = [];
    for (let j = 0; j <= n; j++) {
      const a = start + (end - start) * j / n;
      for (const xx of [-length / 2, length / 2]) {
        for (const r of [inner, outer]) {
          positions.push(xx, Math.sin(a) * r, Math.cos(a) * r);
          if (mat === M.barrel) uvs.push((x + xx)/(2*halfBody) + .5, a/(2*Math.PI));
        }
      }
    }
    const q = (a, b, c, d) => indices.push(a, c, b, a, d, c);
    for (let j = 0; j < n; j++) {
      const k = j * 4, p = k + 4;
      q(k + 1, p + 1, p + 3, k + 3);
      q(k, k + 2, p + 2, p);
      q(k, p, p + 1, k + 1);
      q(k + 2, k + 3, p + 3, p + 2);
    }
    q(0, 1, 3, 2);
    q(n * 4, n * 4 + 2, n * 4 + 3, n * 4 + 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (uvs.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geometryCache.set(cacheKey, geo);
    return mesh(root, geo, mat, x, yc, zc, cutaway);
  }
  function bolts(root, x, radius, count, size, material = M.steelBright, cut = false, yc = CY, zc = 0) {
    const geo = cachedGeometry(`bolt:${size}`, () => new THREE.CylinderGeometry(size, size, .055, 6));
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2;
      const b = mesh(root, geo, material, x, yc + radius * Math.sin(a), zc + radius * Math.cos(a), cut);
      b.rotation.z = Math.PI / 2;
      b.rotation.y = a;
    }
  }
  // Barrel dimensions use the current machine cards. The steel plate layout
  // also drives the external stud positions, including the two staggered hatches.
  const opening = rubberLined ? Math.PI/3 : 3*Math.PI/10;
  const arcs = [[-opening,opening,true],[opening,2*Math.PI-opening,false]];
  const cutSector = angle => Math.cos(angle) > Math.cos(opening);
  const tools = {part,mesh,box,cyl,ring,sector,bolts,cachedGeometry,M,CY,halfBody,rubberLined,group,arcs};
  const explosionSteps = [
    { title:'分开护罩与传动', description:'提起黄色上罩，从电机轴沿气动离合器找到小齿轮。小齿轮两侧各有一座支承。',parts:['gear-guard','gear','drive','clutch','pinion-bearings'] },
    { title:'提起筒体', description:'白漆筒体连同端盖移开，露出内部衬板和钢球。沿筒体观察两处轴向错开的检修人孔。',parts:['shell'] },
    { title:'展开筒内',description:rubberLined?'单独移开近侧橡胶板，观察纵向提升条、放射状端衬与钢球。':'沿排矿方向分开钢衬板、格子板与簸箕板，观察斜槽和后方的提升室。',parts:rubberLined?['liners','liner-panel','charge']:['liners','grate','scoops','charge'] },
    { title:'对照支承',description:rubberLined?'升起主轴承上盖，分开进出料部，观察两列鼓形滚子与中空轴。':'升起轴承盖，移开进出料部，观察下方弧形轴瓦和润滑油管。',parts:['bearing-caps','bearings','trunnions','outlet'] },
  ];
  const shell = part('shell','白漆筒体与端盖',
    '筒体内径 2 700 mm，工作长度 '+workingLength+' mm。两端焊接法兰，出料一端连接大齿圈。'+
    (rubberLined?'筒体螺栓与人孔布置参考现场外观。':'钢衬板两端交错排布，外侧螺柱按展开图对应到每块衬板。'),[0,CY+1.31,.38],[-1.6,4.71,-.48]);
  for(const [a,b,cut] of arcs) {
    sector(shell,1.35,1.375,2*halfBody,a,b,M.barrel,0,cut).name='筒壁 · 内径 2700 mm';
    for(const side of [-1,1])sector(shell,1.375,1.385,.013,a,b,M.shellEdge,side*(halfBody-.083),cut);
  }
  const up=V(0,1,0);
  function stud(x,angle) {
    const y=Math.sin(angle),z=Math.cos(angle),axis=V(0,y,z),cut=cutSector(angle);
    for (const [r,h,d,n,material] of [[.042,.012,1.38,20,M.shellEdge],[.026,.026,1.399,6,M.shell],[.014,.028,1.424,12,M.steel]]) {
      cyl(shell,r,h,material,x,CY+d*y,d*z,'y',n,cut).quaternion.setFromUnitVectors(up,axis);
    }
  }
  function hatch(x,angle) {
    const door = new THREE.Group();
    door.position.set(x,CY,0);door.rotation.x=Math.PI/2-angle;
    door.name='检修人孔盖';shell.add(door);
    box(door,.676,.049,.448,M.shellEdge,0,1.373,0);
    box(door,.614,.031,.397,M.shell,0,1.412,0);
    for(const s of [-1,1]){
      box(door,.058,.026,.423,M.shellEdge,s*.195,1.431,0);
      for(const t of [-1,1]){
        cyl(door,.031,.034,M.steel,s*.195,1.462,t*.14,'y',6);
        cyl(door,.016,.032,M.darkTeal,s*.195,1.49,t*.14,'y',12);
      }
    }
  }
  if(rubberLined) {
    for(let i=0;i<18;i++) {
      const a=(i+.5)*Math.PI/9;
      const count=unit===2?14:12;
      for(let j=0;j<count;j++){
        const x=2*halfBody*((j+.5)/count-.5);
        if((i===4&&Math.abs(x-.88)<.34)||(i===13&&Math.abs(x+.88)<.34))continue;
        stud(x,a);
      }
    }
    hatch(.88,Math.PI/2);hatch(-.88,Math.PI*1.5);
  } else {
    for(const panel of steelPanelLayout(halfBody)){
      if(panel.hatch)hatch(panel.x,panel.angle);
      else for(const x of panel.bolts)stud(x,panel.angle);
    }
  }

  const liner = part('liners',rubberLined?'橡胶筒衬与扇形端衬':'波形钢衬板与进料端衬',
    rubberLined?'现场照片中黑色橡胶提升条沿筒壁纵向延伸，端衬呈放射状，中心留有通向中空轴的圆孔。橡胶断面与分块数量按照片示意。'
      :'1# 展开图中，筒衬沿圆周分成 20 列，各列的长短板交错排列。波形衬面带起钢球，衬板螺栓贯穿筒体。',[0,CY+.62,-1.04],[-2.04,1.23,3.37]);
  const rotating=[shell,liner];
  if (rubberLined) {
    const frontLiner=part('liner-panel','近侧橡胶板与提升条','近侧衬板随观察剖面打开。凸起部分的圆肩与宽板面形成连续的轴向提升条，沿筒长能看到板缝。',[0,CY+.29,1.15],[-6.31,.64,4.72]);
    rotating.push(frontLiner);
    const rubber=new THREE.MeshStandardMaterial({name:'模压橡胶',color:0x2c3031,metalness:.035,roughness:.51});
    const alt=rubber.clone();alt.color.setHex(0x2a2e30);alt.roughness=.55;
    const pitch=2*Math.PI/18,bays=unit===2?4:3,bayLength=(2*halfBody-.10)/bays;
    for(const [start,end,cut] of arcs)
      sector(cut?frontLiner:liner,1.341,1.349,2*halfBody-.10,start,end,alt,0,cut).name='橡胶筒衬背面';
    const panel=rubberPanelGeometry({pitch,length:bayLength-.009});
    for(let i=0;i<18;i++){
      const a=(i+.5)*pitch,cut=cutSector(a);
      for(let j=0;j<bays;j++){
        const obj=mesh(cut?frontLiner:liner,panel,(i+j)%4===0?alt:rubber,(j-(bays-1)/2)*bayLength,CY,0,cut);
        obj.rotation.x=-a;obj.userData.linerRole='axial-lifter';
      }
    }
    for(const side of [-1,1]){
      const end=rubberPanelGeometry({pitch:Math.PI/8,endSide:side,halfBody});
      for(let i=0;i<16;i++){
        const a=(i+.5)*Math.PI/8;
        const o=mesh(liner,end,i%4===0?alt:rubber,0,CY,0,cutSector(a));
        o.rotation.x=-a;o.userData.linerRole='radial-end-plate';
        const r=.485;
        cyl(liner,.021,.017,M.steel,side*(halfBody+.125),CY+Math.sin(a)*r,Math.cos(a)*r,'x',6,cutSector(a));
      }
      for(const [a,b,cut] of arcs){
        const collar=sector(liner,.36,.445,.098,a,b,alt,side*(halfBody+.205),cut);
        collar.userData.linerRole='throat-collar';
      }
    }
  } else {
    const {grate,scoops}=buildSteelLining({...tools,liner});
    rotating.push(grate,scoops);
  }


  const charge = part('charge', '钢球研磨介质', rubberLined ? '照片中筒底的圆球是钢制研磨介质，黑色筒壁是橡胶衬板。提升条带起球荷，钢球抛落或沿料层滚落，冲击和磨细矿粒。显示的球数、粒径与动画速度为示意。' : '1# 的钢球与钢衬板是两个独立部件。不同粒径的钢球通过冲击和摩擦使矿粒变细；显示的球数、粒径与动画速度为示意。', [-.25, 1.73, .6], [-.95, -.50, 5.61]);
  charge.userData.labelBounds=new THREE.Box3(V(-halfBody,CY-1.22,-1.22),V(halfBody,CY+.67,1.14));
  const DRUM_SPEED = .16;
  const INNER_RADIUS = rubberLined ? 1.13 : 1.21;
  const INNER_HALF_LENGTH = halfBody - (rubberLined ? .165 : .06);
  const ballGeo = new THREE.SphereGeometry(1, 9, 6);
  const movingBallCount=66;
  // Stagger the stationary bed on successive rows. Keep it separate from
  // the lifted material so the drum never carries the whole charge round.
  const bed = [];
  let seed = 17891;
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const radiusLimit=INNER_RADIUS-.054, reach=INNER_HALF_LENGTH-.053;
  // Fill the drum from a slightly sloped free surface down to its circular
  // invert. Leave out wholly buried rows and keep the two visible end faces.
  for(let layer=0;layer<=9;layer++) {
    for(let row=-12;row<=12;row++){
      const rowZ=(row+.5*(layer%2))*.085;
      let x=-reach+random()*.068;
      while(x<reach){
        const z=rowZ+.016*Math.sin(5*x+row)+.024*(random()-.5);
        const y=-.456-.08*z-.080*layer+.023*Math.sin(5*x+3*z)+(random()-.5)*(layer===0?.056:.016);
        const radial=Math.hypot(y,z);
        if(radial<radiusLimit&&(layer<2||Math.abs(x)>reach-.12||radial>radiusLimit-.115))
          bed.push({x,y:CY+y,z,depth:layer});
        x+=.087+random()*.014;
      }
    }
  }
  const ballCount = movingBallCount + bed.length;
  const media=M.steelBright.clone();
  media.name='磨耗钢球';media.roughness=.43;media.metalness=.84;
  const balls = new THREE.InstancedMesh(ballGeo, media, ballCount);
  balls.name = 'ball-mill-steel-charge';
  balls.userData.labelObstacle = false;
  balls.userData.motionRole = 'steel-charge';
  balls.userData.containment = { radius: INNER_RADIUS, halfLength: INNER_HALF_LENGTH, centerY: CY };
  balls.castShadow = true;
  balls.receiveShadow = true;
  balls.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  charge.add(balls);
  const dummy = new THREE.Object3D();
  const ballData = [];
  for (let i = 0; i < ballCount; i++) {
    const rest=bed[i-movingBallCount];
    const r = .038 + random() * .012;
    const x = rest?.x ?? (random()*2-1)*(INNER_HALF_LENGTH-.064);
    const z = rest?.z ?? (random()-.5)*1.25;
    const y = rest?.y ?? CY-.72;
    // These are explanatory paths, not a contact/DEM simulation. The lifted
    // subset follows the shell's angular speed; the bed never rotates rigidly.
    const mode = i < 32 ? 'cataract' : 'cascade';
    const sweep = mode === 'cataract' ? 2.12 : 1.24;
    const liftDuration = sweep / DRUM_SPEED;
    const dropDuration = mode === 'cataract' ? 2.5 : 3.4;
    const rollDuration = mode === 'cataract' ? 4 : 3;
    if(!rest)ballData.push({ x, y, z, r, phase: random(), mode, sweep, liftDuration, dropDuration, rollDuration,
      period: liftDuration + dropDuration + rollDuration });
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(r);
    dummy.updateMatrix();
    balls.setMatrixAt(i, dummy.matrix);
    balls.setColorAt(i, new THREE.Color().setHSL(.116,.11,.50+random()*.25-.023*(rest?.depth||0)));
  }
  // The low-contrast slurry stays inside the drum. A small number of bright
  // mineral tracers and arrowheads make axial transport visible through the
  // longitudinal section without adding floating labels.
  const flowLayer = new THREE.Group();
  flowLayer.name = 'ball-mill-operation-layer';
  flowLayer.userData.labelObstacle = false;
  charge.add(flowLayer);
  const noRaycast = () => {};
  const oreMaterial = new THREE.MeshStandardMaterial({ color: 0xd6af69, emissive: 0x805326, emissiveIntensity: .22, metalness: .38, roughness: .6 });
  const oreCount = 84;
  const ore = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), oreMaterial, oreCount);
  ore.name = 'ball-mill-ore-flow';
  ore.userData.labelObstacle = false;
  ore.userData.motionRole = 'axial-mineral-flow';
  ore.userData.containment = balls.userData.containment;
  ore.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  ore.raycast = noRaycast;
  flowLayer.add(ore);
  const oreData = Array.from({ length: oreCount }, (_, i) => ({
    phase: i / oreCount,
    speed: .055 + random() * .021,
    y: -.28 + random() * .17,
    z: .1 + random() * .55,
    wobble: random() * Math.PI * 2,
    radius: .038 + random() * .017,
  }));
  const slurryRadius = INNER_RADIUS - .014, slurryLevel = rubberLined ? -.32 : -.39;
  const slurryShape = new THREE.Shape();
  const rightAngle = Math.asin(slurryLevel / slurryRadius);
  const leftAngle = -Math.PI - rightAngle;
  for (let i = 0; i <= 56; i++) {
    const angle = leftAngle + (rightAngle - leftAngle) * i / 56;
    const z = slurryRadius * Math.cos(angle), y = slurryRadius * Math.sin(angle);
    if (!i) slurryShape.moveTo(z, y); else slurryShape.lineTo(z, y);
  }
  slurryShape.closePath();
  const slurryMaterial = new THREE.MeshStandardMaterial({ color: 0x439a94, emissive: 0x123d3c, emissiveIntensity: .15,
    metalness: .12, roughness: .28, transparent: true, opacity: .18, depthWrite: false, side: THREE.DoubleSide });
  const slurryLength = 2 * (INNER_HALF_LENGTH - .03);
  const slurry = new THREE.Mesh(new THREE.ExtrudeGeometry(slurryShape, { depth: slurryLength, bevelEnabled: false, steps: 1 }), slurryMaterial);
  slurry.name = 'ball-mill-slurry';
  slurry.position.set(-slurryLength / 2, CY, 0);
  slurry.rotation.y = Math.PI / 2;
  slurry.userData.labelObstacle = false;
  slurry.raycast = noRaycast;
  flowLayer.add(slurry);
  const arrowMaterial = new THREE.MeshStandardMaterial({ color: 0x79d2c5, emissive: 0x2c9b90, emissiveIntensity: .32,
    metalness: .25, roughness: .4, transparent: true, opacity: .84, depthWrite: false });
  const arrowShaftGeometry = new THREE.CylinderGeometry(.012, .012, .19, 6);
  const arrowHeadGeometry = new THREE.ConeGeometry(.047, .105, 10);
  for (const x of [-1.26, 0, 1.26]) {
    const arrow = new THREE.Group();
    arrow.name = 'ball-mill-flow-arrow';
    arrow.position.set(x * lengthRatio, CY + .025, .67);
    arrow.userData.labelObstacle = false;
    const shaft = new THREE.Mesh(arrowShaftGeometry, arrowMaterial);
    shaft.rotation.z = -Math.PI / 2;
    const head = new THREE.Mesh(arrowHeadGeometry, arrowMaterial);
    head.rotation.z = -Math.PI / 2;
    head.position.x = .14;
    for (const piece of [shaft, head]) {
      piece.userData.labelObstacle = false;
      piece.raycast = noRaycast;
      arrow.add(piece);
    }
    flowLayer.add(arrow);
  }
  const operationGuide = {
    title: '矿浆如何通过磨机',
    summary: '左端入料，筒内研磨，右端排料。银色钢球显示提升、抛落与泻落，金色矿粒随青绿色矿浆沿轴向前进。' + (rubberLined ? '矿浆从橡胶端衬中心的中空轴溢出。' : '矿浆穿过格子板，由簸箕板提升排出。'),
    steps: [
      { label: '入料', description: '矿石与水经左端中空轴进入筒体；青绿色箭头指向矿浆总体前进方向。', partId: 'trunnions', color: '#79d2c5' },
      { label: '研磨', description: '衬板随筒体提升钢球，一部分钢球抛落冲击矿粒，另一部分沿料层泻落产生研磨；下部球层承接落球。', partId: 'charge', color: '#c7d2cd' },
      { label: '排料', description: rubberLined ? '料浆达到排矿口高度后，从中空轴溢流排出，进入相应的旋流器分级回路。' : '矿浆经排矿端格子板的孔隙进入排矿通道，经簸箕板提升后送往双螺旋分级机。', partId: rubberLined ? 'outlet' : 'grate', color: '#d6af69' },
    ],
  };

  const {inlet,outlet}=buildMillEnds({...tools,shell});
  rotating.push(inlet,outlet);
  const {support,caps}=buildMillBearings(tools);
  const {gearRotor,pinion,rotor,ratio,casing,base}=buildMillTransmission(tools);

  // Instance only direct siblings sharing geometry, material and cutaway
  // behavior. Separate part roots and rotating subassemblies remain intact.
  function instanceRepeatedMeshes(root) {
    const batches = new Map();
    for (const child of [...root.children]) {
      if (child.isGroup) instanceRepeatedMeshes(child);
      if (!child.isMesh || child.isInstancedMesh) continue;
      const key = [child.geometry.uuid,child.material.uuid,!!child.userData.cutaway,child.userData.linerRole,child.userData.bearingRole].join(':');
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(child);
    }
    for (const repeated of batches.values()) {
      if (repeated.length < 2) continue;
      const first = repeated[0];
      const batch = new THREE.InstancedMesh(first.geometry, first.material, repeated.length);
      batch.name = first.name || first.userData.linerRole || first.userData.bearingRole || '重复件 · '+first.geometry.type;
      batch.castShadow = first.castShadow;
      batch.receiveShadow = first.receiveShadow;
      batch.userData = { ...first.userData };
      repeated.forEach((child, index) => {
        child.updateMatrix();
        batch.setMatrixAt(index, child.matrix);
        root.remove(child);
      });
      batch.computeBoundingBox();
      batch.computeBoundingSphere();
      root.add(batch);
    }
  }
  for (const p of parts) instanceRepeatedMeshes(p.root);
  instanceRepeatedMeshes(casing);
  instanceRepeatedMeshes(base);

  // The inlet, drum, liners and discharge are one rotating assembly.
  // Stationary bearing blocks and the guard have independent part roots.
  function drumPivot(root) {
    const pivot = new THREE.Group();
    pivot.position.y = CY;
    const children = [...root.children];
    for (const child of children) {
      pivot.add(child);
      child.position.y -= CY;
    }
    root.add(pivot);
    return pivot;
  }
  const pivots = rotating.map(drumPivot);
  let elapsed = 0;
  let viewMode = 'cutaway';
  // Split-off views change visibility and local offsets only. The original
  // part roots remain available for picking, export and the four-step pose.
  const dischargePair = parts.filter(p=>['grate','scoops'].includes(p.id));
  const inspectionIds = {
    bearings:['bearings','bearing-caps'],
    inside:['shell','liners','liner-panel','grate','scoops','outlet','charge'],
    liners:['liners','charge',...(rubberLined?[]:['grate','scoops'])],
    outlet:rubberLined?['outlet']:['grate','scoops'],
    transmission:['gear','pinion-bearings','clutch','drive'],
  };
  const lamp=new THREE.PointLight(0xffecd0,5.4,7);
  lamp.position.set(-halfBody+.59,CY+.34,.27);
  lamp.visible=false;
  group.add(lamp);
  let inspection=null;
  function settleCharge() {
    // In the axial viewing position a falling ball could pass through
    // the eye. Keep the moving subset beneath the bed surface instead.
    for(let i=0;i<movingBallCount;i++){
      const b=ballData[i];
      dummy.position.set(b.x,CY-.68,b.z*.77);
      dummy.scale.setScalar(b.r);
      dummy.updateMatrix();
      balls.setMatrixAt(i,dummy.matrix);
    }
    balls.instanceMatrix.needsUpdate=true;
  }
  function setInspection(kind) {
    inspection=kind;
    lamp.visible=kind==='inside';
    if (kind==='inside' || kind==='liners' || viewMode==='exploded')settleCharge();
    else if(!kind)update(0);
    if(kind==='inside')group.traverse(o=>{if(o.userData.cutaway)o.visible=true;});
    for(const p of parts)p.root.visible=!kind || inspectionIds[kind].includes(p.id);
    casing.visible=!kind;
    base.visible=!kind || kind==='transmission';
    flowLayer.visible=!kind && viewMode==='cutaway';
    // Isolate the feed-end support and remove its journal to expose the pad.
    for(const root of [support,caps])for(const obj of root.children)
      obj.visible=kind!=='bearings' || obj.position.x<0;
    for(const p of dischargePair){
      const pivot=p.root.children[0];
      const shift=kind==='outlet'?(p.id==='grate'?-1:1):0;
      pivot.position.set(shift*.47,CY,shift*1.39);
      pivot.traverse(o=>{if(o.userData.cutaway)o.visible=kind==='outlet'||kind==='inside'||viewMode!=='cutaway';});
    }
  }
  function setViewMode(view) {
    viewMode = view;
    setInspection(null);
    // An exploded assembly must retain its real shell and guard; only the
    // section view removes covers to open an inspection window.
    group.traverse(object => { if (object.userData.cutaway) object.visible = viewMode !== 'cutaway'; });
    // Fix the section plane in space whenever its opening is visible.
    const angle = viewMode === 'solid' ? elapsed * DRUM_SPEED : 0;
    for(const pivot of pivots) pivot.rotation.x = angle;
    flowLayer.visible = viewMode === 'cutaway';
  }
  function update(delta) {
    if (viewMode === 'exploded') return;
    elapsed += Math.max(0, Math.min(Number.isFinite(delta) ? delta : 0, .08));
    gearRotor.rotation.x = elapsed * DRUM_SPEED;
    pinion.rotation.x = -gearRotor.rotation.x * ratio;
    rotor.rotation.x = pinion.rotation.x;
    if (viewMode === 'solid') for(const pivot of pivots) pivot.rotation.x = gearRotor.rotation.x;
    if (inspection) return;
    for (let i = 0; i < movingBallCount; i++) {
      const b = ballData[i];
      let y,z;
      const t = (elapsed + b.phase * b.period) % b.period;
      const orbit = INNER_RADIUS - b.r - .035;
      const releaseAngle = -Math.PI / 2 - b.sweep;
      const releaseY = orbit * Math.sin(releaseAngle), releaseZ = orbit * Math.cos(releaseAngle);
      const impactY = -orbit * (b.mode === 'cataract' ? .66 : .78);
      const impactZ = orbit * (b.mode === 'cataract' ? .52 : .32);
      if (t < b.liftDuration) {
        const angle = -Math.PI / 2 - t * DRUM_SPEED;
        y = orbit * Math.sin(angle);
        z = orbit * Math.cos(angle);
      } else if (t < b.liftDuration + b.dropDuration) {
        const f = (t - b.liftDuration) / b.dropDuration;
        z = releaseZ + (impactZ - releaseZ) * f;
        // A parabolic airborne segment and a lower sliding segment explain
        // the two actions separately. Neither is a calibrated trajectory.
        y = b.mode === 'cataract'
          ? releaseY + .08 * f - (releaseY - impactY + .08) * f * f
          : releaseY + (impactY - releaseY) * f + .015 * Math.sin(Math.PI * f);
      } else {
        const f = (t - b.liftDuration - b.dropDuration) / b.rollDuration;
        y = impactY + (-orbit - impactY) * f;
        z = impactZ * (1 - f);
      }
      // Bound the complete ball, not just its centre, by the inner lining.
      const maxRadius = INNER_RADIUS - b.r - .008;
      const radial = Math.hypot(y, z);
      if (radial > maxRadius) { y *= maxRadius / radial; z *= maxRadius / radial; }
      dummy.position.set(b.x, CY + y, z);
      dummy.rotation.set(elapsed * .6 + b.phase, b.phase, elapsed * .25);
      dummy.scale.setScalar(b.r);
      dummy.updateMatrix();
      balls.setMatrixAt(i, dummy.matrix);
    }
    balls.instanceMatrix.clearUpdateRanges?.();
    balls.instanceMatrix.addUpdateRange?.(0,movingBallCount*16);
    balls.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < oreCount; i++) {
      const grain = oreData[i];
      const progress = (grain.phase + elapsed * grain.speed) % 1;
      // Reset occurs at the concealed end band, outside the observation window.
      // Smaller downstream tracers illustrate cumulative size reduction.
      const radius = grain.radius * (1 - .46 * progress);
      const tracerReach = INNER_HALF_LENGTH - .06;
      dummy.position.set((2 * progress - 1) * tracerReach,
        CY + grain.y + .034 * Math.sin(elapsed * 1.3 + grain.wobble),
        grain.z + .025 * Math.sin(elapsed + grain.wobble));
      dummy.rotation.set(elapsed * .8 + grain.wobble, grain.wobble, elapsed * .5);
      dummy.scale.setScalar(radius);
      dummy.updateMatrix();
      ore.setMatrixAt(i, dummy.matrix);
    }
    ore.instanceMatrix.needsUpdate = true;
    arrowMaterial.opacity = .68 + .16 * (.5 + .5 * Math.sin(elapsed * 2.2));
  }
  // Populate dynamic matrices immediately, including when opening paused.
  update(0);
  balls.boundingSphere = new THREE.Sphere(V(0, CY, 0), Math.hypot(INNER_HALF_LENGTH, INNER_RADIUS));
  ore.boundingSphere = balls.boundingSphere.clone();
  group.userData.partIds = parts.map(p => p.id);
  group.userData.description = unit + '# 球磨机 · ' + (rubberLined ? '现场实拍橡胶筒衬、提升条与放射状端衬' : '分块钢衬板') + ' · 结构与运动原理示意';
  return { group, parts, explosionSteps, explosionCamera:[-.41,.32,.86], operationGuide, update, setViewMode, setInspection };
}
