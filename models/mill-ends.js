import * as THREE from 'three';

// All axial stations are measured from the barrel end flange, in metres.
// The profile follows the bore first, then returns along the outside surface.
export function buildMillEnds({ part, mesh, box, cyl, sector, cachedGeometry, CY, M, halfBody, rubberLined, shell, arcs }) {
  const tau = Math.PI * 2;
  function bolts(root,x,radius,count,size,material) {
    for(let i=0;i<count;i++){
      const a=tau*i/count;
      const cut=Math.cos(a)>Math.cos(arcs[0][1]);
      cyl(root,size,.055,material,x,CY+radius*Math.sin(a),radius*Math.cos(a),'x',6,cut);
    }
  }
  const inlet = part('trunnions', rubberLined ? '鼓式给料器与进料中空轴' : '联合给料器与进料中空轴',
    rubberLined ? '给料鼓和进料端盖一起转动。物料从左侧进入，沿逐渐扩大的内孔进入磨筒。'
      : '两只对置的取料斗随给料鼓回转。物料经锥形进料口导入磨筒，进料口按 KH221.01 的 1 290 mm 轴向长度绘制。',
    [-halfBody-1.58,CY+.48,.32],[-1.64,.30,-.30]);
  const outlet = part('outlet',rubberLined ? '溢流口与内螺旋' : '排矿中空轴与出口',
    rubberLined ? '矿浆到达中空轴的溢流高度后排出。螺旋筋沿出料管内壁延伸，外端呈弧形扩口。剖视移开朝向观察者的半侧管壁。'
      : '矿浆穿过格子板后，由随筒体转动的簸箕板提起，沿中空轴排出。外端设有与管口连接的环形法兰。',
    [halfBody+1.52,CY+.37,.32],[1.66,.54,-.65]);
  // Revolve a closed axial outline in two pieces, with a flat, solid face
  // at each cut. Independent strips preserve machined steps and rolled lips.
  function turned(parent, name, side, outline, mat) {
    const polygon = outline.map(([u,r]) => new THREE.Vector2((u+halfBody)*side,r));
    if (THREE.ShapeUtils.isClockWise(polygon)) polygon.reverse();
    const face = THREE.ShapeUtils.triangulateShape(polygon, []);
    for (const [a,b,cut] of arcs) {
      const geo = new THREE.BufferGeometry();
      const pos = [], idx = [];
      const n = Math.ceil((b-a)*16);
      function point(p, angle) { pos.push(p.x,p.y*Math.sin(angle),p.y*Math.cos(angle)); }
      polygon.forEach((p,i) => {
        const q = polygon[(i+1)%polygon.length];
        for (let j=0;j<=n;j++) {
          const angle=a+(b-a)*j/n, k=pos.length/3;
          point(p,angle); point(q,angle);
          if (j<n) idx.push(k,k+2,k+1,k+1,k+2,k+3);
        }
      });
      for (const angle of [a,b]) {
        const k=pos.length/3;
        polygon.forEach(p=>point(p,angle));
        for(const [u,v,w] of face) idx.push(k+u,k+(angle===a?v:w),k+(angle===a?w:v));
      }
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      geo.setIndex(idx); geo.computeVertexNormals();
      mesh(parent,geo,mat,0,CY,0,cut).name=name;
    }
  }
  const journalEnd=1.2245;
  for(const side of [-1,1]) {
    const x=side*halfBody;
    const discharge=side===1;
    const offset = discharge && !rubberLined ? .09 : 0;
    const body=discharge?outlet:inlet;
    turned(shell,discharge?'出料端盖':'进料端盖',side,[
      [0,1.35],[offset+.012,1.35],[offset+.16,1.08],[offset+.315,.64],[offset+.338,.41],
      [offset+.50,.41],[offset+.50,.545],[offset+.387,.56],[offset+.346,.69],
      [offset+.186,1.25],[offset+.135,1.35],[offset+.135,1.51],[-.038,1.51],[-.038,1.375],[0,1.375]
    ],M.shell);
    // Outside the Ø1000 journal the fixed bearing and end seals remain visible.
    turned(body,'中空轴颈',side,[[offset+.394,.41],[journalEnd,.41],[journalEnd,.50],
      [.6715,.50],[.6715,.537],[offset+.394,.537]],M.shellEdge);
    for(const [a,b,cut] of arcs) {
      sector(body,.411,.515,.037,a,b,M.steel,side*(halfBody+1.215),cut);
      sector(shell,1.389,1.516,.036,a,b,M.shellEdge,x-side*.022,cut);
    }
    for (let i=0;i<48;i++) {
      const a=tau*(i+.5)/48, sin=Math.sin(a), cos=Math.cos(a);
      const cut=cos>Math.cos(arcs[0][1]);
      const axial=halfBody+.05+offset/2;
      const pin=cyl(shell,.022,.243+offset,M.steel,side*axial,CY+sin*1.465,cos*1.465,'x',10,cut);
      pin.name='法兰连接螺柱';
      for(const u of [-.061,.153+offset])cyl(shell,.037,.039,M.shellEdge,side*(halfBody+u),CY+sin*1.465,cos*1.465,'x',6,cut);
      // Triangular flange webs on the white barrel side.
      if(!discharge) {
        const g=cachedGeometry('mill-flange-gusset',()=>{
          const section=new THREE.Shape();
          section.moveTo(0,0);section.lineTo(.142,0);section.lineTo(0,.083);section.closePath();
          const geo=new THREE.ExtrudeGeometry(section,{depth:.014,bevelEnabled:false});
          return geo.translate(0,0,-.007);
        });
        const gusset=mesh(shell,g,M.shellEdge,x+.039,CY+1.373*sin,1.373*cos,cut);
        gusset.rotation.x=Math.PI/2-a;
      }
    }
    for(let i=0;i<16;i++) {
      const a=tau*i/16, cut=Math.cos(a)>Math.cos(arcs[0][1]);
      for(const [u,r] of [[.358,.65],[.196,1.2]]) {
        const y=CY+Math.sin(a)*r,z=Math.cos(a)*r;
        cyl(shell,.056,.084,M.shell,side*(halfBody+offset+u),y,z,'x',16,cut);
        cyl(shell,.029,.033,M.steelBright,side*(halfBody+offset+u+.05),y,z,'x',6,cut);
      }
    }
  }
  // A stepped KH221.01 inlet sleeve. The small mouth points upstream.
  turned(inlet,'进料锥套',-1,[[.236,.36],[1.526,.175],[1.526,.266],[1.506,.266],[1.506,.39],
    [1.461,.39],[1.461,.252],[1.265,.285],[1.265,.52],[1.22,.52],[1.22,.301],[.486,.405],[.236,.405]],M.steel);
  bolts(inlet,-halfBody-1.28,.475,12,.029,M.shellEdge);
  const feedRadius=rubberLined?.64:.72;
  turned(inlet,'回转给料鼓',-1,[[1.36,.24],[1.51,.20],[1.76,.20],[1.958,.254],[1.958,.34],
    [1.769,feedRadius],[1.423,feedRadius],[1.336,.42]],M.shell);
  for(const u of [1.442,1.77]) {
    for(const [a,b,cut] of arcs)sector(inlet,feedRadius-.026,feedRadius+.058,.042,a,b,M.shellEdge,-halfBody-u,cut);
    bolts(inlet,-halfBody-u-.026,feedRadius+.022,20,.020,M.steel);
  }
  if(!rubberLined) {
    for(const sign of [-1,1]) {
      const scoop=new THREE.Group();
      scoop.position.set(-halfBody-1.596,CY,0);
      scoop.rotation.x=sign===1?0:Math.PI;
      inlet.add(scoop);
      // Keep the two mouths open in the direction of rotation.
      for(const s of [-1,1])box(scoop,.028,.575,.404,M.shellEdge,s*.176,.945,0);
      box(scoop,.362,.57,.025,M.shell,0,.941,-.193);
      box(scoop,.39,.033,.45,M.steel,0,1.23,0);
      box(scoop,.395,.028,.39,M.shellEdge,0,.72,0);
      for(const s of [-1,1])box(scoop,.043,.062,.44,M.shell,s*.18,1.226,0);
    }
  }
  const bore=rubberLined?.36:.30;
  const throat=rubberLined?.2365:.436;
  turned(outlet,'排矿管与弧形扩口',1,[[throat,bore],[1.231,bore],[1.332,bore+.013],
    [1.437,bore+.05],[1.532,bore+.109],[1.6195,.521],[1.6195,.595],[1.5845,.595],
    [1.5845,.535],[1.491,.47],[1.399,.429],[1.307,.406],[1.2595,.406],[1.2595,.552],
    [1.2245,.552],[1.2245,.405],[throat,.405]], M.shellEdge);
  bolts(outlet,halfBody+1.277,.50,12,.027,M.steelBright);
  bolts(outlet,halfBody+1.638,.5675,12,.020,M.steel);
  if(rubberLined) {
    // The helix is trimmed at the same angular boundaries as the sleeve.
    for(const [a,b,cut] of arcs) {
      const geo=new THREE.BufferGeometry(),positions=[],indices=[];
      const length=1.0,first=.237;
      for(let turn=0;turn<=5;turn++) {
        const start=Math.max(0,turn+a/tau),end=Math.min(5,turn+b/tau);
        if(end<=start)continue;
        for(let j=0;j<=56;j++){
          const t=start+(end-start)*j/56, angle=t*tau, k=positions.length/3;
          const x=halfBody+first+length*t/5;
          for(const [dx,r] of [[-.017,.363],[-.012,.326],[.012,.326],[.017,.363]])
            positions.push(x+dx,Math.sin(angle)*r,Math.cos(angle)*r);
          if(j<56)for(let q=0;q<3;q++)indices.push(k+q,k+q+1,k+q+4,k+q+4,k+q+1,k+q+5);
        }
      }
      geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
      const metal=M.steel.clone();metal.side=THREE.DoubleSide;
      mesh(outlet,geo,metal,0,CY,0,cut).name='出料口内螺旋筋';
    }
  }
  return {inlet,outlet};
}
