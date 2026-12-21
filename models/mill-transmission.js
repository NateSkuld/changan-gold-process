import * as THREE from 'three';
import { buildMillMotor } from './mill-motor.js';

// The module and the pinion are dimensioned on the drawing. The wheel tooth
// count is a kinematic estimate from motor speed and working drum speed.
const moduleMetres = .020, pinionTeeth = 21, gearTeeth = Math.round(pinionTeeth * 187.5 / 20.94);
const pitch = moduleMetres * gearTeeth / 2;
const separation = pitch + moduleMetres * pinionTeeth / 2;
const tau = Math.PI * 2;

export function buildMillTransmission(tools) {
  const {part, mesh, box, cyl, sector, ring, bolts, M, CY, halfBody, cachedGeometry, group} = tools;
  const gearX=halfBody+.055, pinY=CY-.35, pinZ=Math.sqrt(separation**2-.35**2);
  const motorX=gearX+3.075;
  const {rotor}=buildMillMotor({...tools,motorX,pinY,pinZ});
  function mount(root,name,x,y,z) {
    const child=new THREE.Group();
    child.name=name;
    child.position.set(x,y,z);
    root.add(child);
    return child;
  }
  const iron=new THREE.MeshStandardMaterial({name:'传动座深灰铸件',color:0x474d46,roughness:.58,metalness:.32});
  const black=new THREE.MeshStandardMaterial({name:'密封与结合面',color:0x1c201f,roughness:.54,metalness:.28});
  const red=new THREE.MeshStandardMaterial({name:'气动离合器红漆',color:0xac271e,roughness:.46,metalness:.19});
  const edge=new THREE.MeshStandardMaterial({name:'磨耗钢面',color:0x939389,roughness:.39,metalness:.58});
  function nut(root,x,y,z,r) {
    cyl(root,r*1.22,.012,M.steel,x,y,z,'y',14);
    cyl(root,r,.032,edge,x,y+.021,z,'y',6);
    cyl(root,r*.55,.02,M.dark,x,y+.043,z,'y',10);
  }
  function teeth(parent,count,width,phase) {
    const r=count*moduleMetres/2;
    const geometry=cachedGeometry('mill-tooth-'+count,()=>{
      const outline=new THREE.Shape();
      outline.moveTo(-.022,r-.026);
      outline.lineTo(-.015,r+.002);
      outline.lineTo(-.008,r+.019);
      outline.lineTo(.008,r+.019);
      outline.lineTo(.015,r+.002);
      outline.lineTo(.022,r-.026);
      outline.closePath();
      const g=new THREE.ExtrudeGeometry(outline,{depth:width,bevelEnabled:false});
      g.translate(0,0,-width/2);g.rotateY(Math.PI/2);
      return g;
    });
    for(let i=0;i<count;i++)mesh(parent,geometry,M.tooth).rotation.x=Math.PI/2-phase-tau*i/count;
    parent.userData.teeth=count;
  }
  const wheel=part('gear','大齿圈与连接法兰',
    '大齿圈固定在出料端。黑色外齿与小齿轮啮合，红色内环通过法兰螺栓带动磨筒回转。大齿圈齿数按标牌转速比估算。',
    [gearX,3.2,1.47],[2.64,3.10,-1.37]);
  const gearRotor=mount(wheel,'ball-mill-girth-rotor',gearX,CY,0);
  const lineAngle=Math.atan2(pinY-CY,pinZ);
  teeth(gearRotor,gearTeeth,.342,lineAngle);
  sector(gearRotor,1.766,pitch-.023,.338,0,tau,M.tooth,0,false,0);
  // Machined windows leave an open web between the rim and the mounting flange.
  const web=new THREE.Shape();
  web.absarc(0,0,1.775,0,tau,false);
  function hole(x,y,r) {
    const circle=new THREE.Path();circle.absarc(x,y,r,0,tau,true);web.holes.push(circle);
  }
  hole(0,0,1.464);
  for(let i=0;i<16;i++) {
    const a=(i+.5)*tau/16;
    hole(1.634*Math.cos(a),1.634*Math.sin(a),.104);
  }
  const webGeo=new THREE.ExtrudeGeometry(web,{depth:.092,curveSegments:28,bevelEnabled:false});
  webGeo.translate(0,0,-.046);webGeo.rotateY(Math.PI/2);
  mesh(gearRotor,webGeo,M.tooth).name='开孔齿圈腹板';
  sector(gearRotor,1.413,1.522,.18,0,tau,M.flangeRed,0,false,0);
  for(const s of [-1,1]) {
    sector(gearRotor,1.41,1.522,.036,0,tau,M.flangeRed,s*.103,false,0);
    ring(gearRotor,1.49,.012,M.flangeRed,s*.129,0,0);
    bolts(gearRotor,s*.142,1.465,48,.026,M.flangeRed,false,0);
  }

  const guard=part('gear-guard','分段式黄色齿轮罩',
    '弧形护罩固定在底座上。上段带有接合边、螺栓和红色拉手，下面的箱体包住啮合区。拆解时可对照罩板、齿圈与小齿轮的位置。',
    [gearX,CY+1.60,1.19],[-.66,3.0,1.87]);
  const lifted=mount(guard,'ball-mill-guard-segment',gearX,CY,0);
  const casing=mount(group,'ball-mill-fixed-gear-housing',gearX,CY,0);
  casing.userData.partId='gear-guard';
  function cap(root,start,end,cut){
    sector(root,1.985,2.03,.514,start,end,M.guardYellow,0,cut,0);
    sector(root,1.962,1.985,.510,start,end,M.guardInside,0,cut,0);
    for(const s of [-1,1]){
      sector(root,1.855,2.044,.034,start,end,M.guardYellow,s*.262,cut,0);
      sector(root,2.013,2.051,.020,start,end,M.guardEdge,s*.285,cut,0);
      sector(root,1.849,1.87,.043,start,end,M.guardEdge,s*.266,cut,0);
    }
    for(const a of [start,end]){
      const y=Math.sin(a),z=Math.cos(a);
      for(const s of [-1,1]){
        box(root,.073,.045,.226,M.guardEdge,s*.263,1.955*y,1.955*z,cut).rotation.x=-a;
        for(const r of [1.89,2.018])cyl(root,.020,.076,M.dark,s*.262,r*y,r*z,'y',6,cut).rotation.x=-a;
      }
      box(root,.612,.043,.045,M.guardEdge,0,2.039*y,2.039*z,cut).rotation.x=-a;
    }
  }
  cap(lifted,.016,Math.PI*.548,true);
  cap(casing,Math.PI*.548+.015,Math.PI-.012,false);
  // Lower return casing surrounds the wheel. At the drive side the case
  // widens around the pinion instead of crossing the gear mesh.
  cap(casing,Math.PI,Math.PI*1.82,false);
  cap(casing,Math.PI*1.82,tau-.32,true);
  for(const s of [-1,1]) {
    box(casing,.74,.054,.38,M.dark,0,-CY+.027,s*.46);
    box(casing,.53,.22,.19,M.guardYellow,0,-CY+.146,s*.46);
    for(const x of [-.315,.315]) nut(casing,x,-CY+.054,s*.46,.032);
  }
  const hood=mount(casing,'小齿轮检视箱',0,-.35,pinZ);
  const cover=mount(hood,'检视门与红色拉手',0,0,0);
  cover.userData.cutaway=true;
  for(const side of [-1,1]) {
    // Thin panels leave an open passage for the drive shaft.
    sector(cover,.141,.308,.025,0,tau,M.guardYellow,side*.262,false,0);
    sector(cover,.137,.177,.034,0,tau,M.darkTeal,side*.275,false,0);
    bolts(cover,side*.291,.154,8,.013,M.steelBright,false,0);
    box(cover,.04,.82,.106,M.guardEdge,side*.266,-.031,.257);
  }
  box(cover,.506,.047,.40,M.guardYellow,0,.317,.105);
  box(cover,.516,.78,.045,M.guardYellow,0,-.05,.316);
  box(cover,.58,.055,.56,M.guardEdge,0,.368,.092);
  box(cover,.442,.42,.024,M.guardEdge,0,.064,.346);
  box(cover,.401,.39,.022,M.guardYellow,0,.064,.364);
  for(const x of [-.17,.17])for(const y of [-.089,.21])cyl(cover,.017,.018,M.dark,x,y,.384,'z',6);
  for(const y of [.0,.135])cyl(cover,.011,.09,red,0,y,.418,'z',10);
  cyl(cover,.012,.135,red,0,.0675,.46,'y',10);
  const handle=mount(lifted,'分段罩提手',0,.778,1.93);
  handle.rotation.x=-.384;
  handle.userData.cutaway=true;
  for(const y of [-.135,.135])cyl(handle,.013,.098,red,0,y,-.016,'z',10);
  cyl(handle,.014,.292,red,0,0,.036,'y',12);

  const train=part('clutch','气动离合器与小齿轮',
    '低速同步电机经气动摩擦离合器带动小齿轮，再由小齿轮带动出料端大齿圈。剖视移开固定网罩，露出红漆鼓壳、连接螺栓和传动轴。',
    [gearX+1.42,pinY+.28,pinZ+.26],[1.68,1.40,3.60]);
  const pinion=mount(train,'pinion-shaft-and-coupling',gearX,pinY,pinZ);
  teeth(pinion,pinionTeeth,.37,lineAngle+Math.PI+Math.PI/pinionTeeth);
  cyl(pinion,.188,.37,M.tooth,0,0,0);
  cyl(pinion,.105,2.37,M.steel,.55,0,0);
  for(const s of [-1,1])cyl(pinion,.141,.042,edge,s*.19,0,0);
  const clutchX=1.41;
  cyl(pinion,.312,.57,red,clutchX,0,0);
  for(const x of [1.117,1.22,1.61,1.71]){
    cyl(pinion,.37,.044,red,x,0,0);
    bolts(pinion,x+.024,.336,20,.019,edge,false,0);
  }
  for(let i=0;i<10;i++){
    const a=i*tau/10;
    box(pinion,.369,.038,.04,red,1.411,.313*Math.sin(a),.313*Math.cos(a)).rotation.x=-a;
  }
  cyl(pinion,.148,.22,red,1.02,0,0);
  const cage=mount(train,'stationary-coupling-screen',gearX+clutchX,pinY,pinZ);
  cage.userData.cutaway=true;
  for(let i=-8;i<=8;i++)sector(cage,.417,.426,i%8===0?.023:.006,-.1,Math.PI+.1,edge,i*.048,false,0);
  for(let i=0;i<=31;i++) {
    const a=-.1+i*(Math.PI+.2)/31;
    cyl(cage,.004,.77,edge,0,.422*Math.sin(a),.422*Math.cos(a),'x',6);
  }
  for(const s of [-1,1]) {
    for(const x of [-.384,.384])box(cage,.024,.55,.026,M.guardYellow,x,-.312,s*.42);
    box(cage,.776,.030,.025,M.guardYellow,0,-.59,s*.42);
    for(let n=-7;n<=7;n++)box(cage,.005,.53,.005,edge,n*.048,-.31,s*.42);
    for(let n=0;n<=10;n++)box(cage,.77,.005,.005,edge,0,-.05-n*.05,s*.42);
  }
  const support=part('pinion-bearings','小齿轮轴承座',
    '传动轴的两座剖分式轴承座分列小齿轮两边。中分面、压紧螺栓和两侧轴封清晰可见，底脚接在同一座传动基础上。',
    [gearX+.46,pinY+.20,pinZ+.18],[1.45,.25,3.64]);
  for(const [name,dx] of [['outboard',-.46],['inboard',.46]]) {
    const h=mount(support,'pinion-bearing-'+name,gearX+dx,pinY,pinZ);
    box(h,.408,.064,.694,M.dark,0,-.323,0);
    box(h,.35,.061,.636,iron,0,-.261,0);
    box(h,.295,.145,.48,iron,0,-.163,0);
    sector(h,.115,.225,.296,Math.PI+.004,tau-.004,iron,0,false,0);
    sector(h,.115,.23,.296,0,Math.PI,iron,0,false,0);
    for(const s of [-1,1]){
      const z=s*.221;
      box(h,.306,.061,.12,iron,0,-.039,z);
      box(h,.309,.012,.118,black,0,0,z);
      box(h,.306,.075,.12,M.darkTeal,0,.043,z);
      for(const x of [-.084,.084])nut(h,x,.084,z,.036);
      sector(h,.106,.159,.043,0,tau,black,s*.156,false,0);
      sector(h,.106,.133,.013,0,tau,M.steel,s*.182,false,0);
      for(const x of [-.13,.13])nut(h,x,-.229,s*.271,.030);
    }
    const eye=ring(h,.031,.009,edge,0,.259,0);
    eye.name='小齿轮轴承座吊环';
  }
  // Split support cheeks leave the bottom of the wheel casing clear.
  const base=mount(group,'传动基础',gearX,pinY,pinZ);
  base.userData.partId='pinion-bearings';
  for(const s of [-1,1]) {
    box(base,.45,pinY-.36,.966,M.base,s*.528,-(pinY+.36)/2,0);
    box(base,.451,.046,.974,iron,s*.528,-.373,0);
  }
  box(base,1.50,pinY-.365,.104,M.base,0,-(pinY+.365)/2,.535);
  // Carry the coupling screen on two rails between the bearing foundations.
  for(const s of [-1,1]){
    box(base,1.415,.09,.07,M.darkTeal,1.452,-.651,s*.42);
    box(base,1.415,.017,.102,edge,1.452,-.608,s*.42);
  }
  box(base,1.50,.15,.044,black,0,-.447,.61);
  for(let i=-5;i<=5;i++)box(base,.055,.129,.013,M.guardYellow,i*.116,-.447,.638).rotation.z=-.61;
  return {pinion,gearRotor,rotor,ratio:gearTeeth/pinionTeeth,casing,base};
}
