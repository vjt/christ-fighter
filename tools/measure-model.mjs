// How far, in units of the game, hands and feet of the 3D model are from where the game puts them, at worst over every move both ways
// ([units, move, side, facing, tick]); and the time of a tick. [GLB=file] node tools/measure-model.mjs
const R = new URL('..', import.meta.url).pathname.replace(/\/$/, ''), imp = (p) => import(R + p);
const { loadBare } = await imp('/test/helpers/model.js'); const { createPuppet, guardOf } = await imp('/src/render/figures/solid/puppet.js'); const { createSprings } = await imp('/src/render/figures/solid/springs.js'); const { Vector3 } = await imp('/src/vendor/three.js');
const { newFight, place, run } = await imp('/test/helpers/sim.js'); const { createMotion } = await imp('/src/render/motion.js'); const { bonesOf } = await imp('/src/render/body.js'); const { getChar } = await imp('/src/data/roster.js');
const { modelOf, MODELS } = await imp('/src/render/figures/solid/models/index.js'), file=process.env.GLB||R+'/trial/mannequin.glb', who=modelOf(file), c=getChar(who), sc=c.stats.h/200, pup=createPuppet(await loadBare(file), MODELS[who]), spr=createSprings(pup); pup.root.scale.setScalar(sc/100/pup.size);
const worst={hand:[0],foot:[0]}; let t0=performance.now(), n=0; const off=[];
for (const facing of [1,-1]) for (const id of Object.keys(c.moves)) { const s=place(newFight({chars:[who,who]}), facing>0?300:800, facing>0?800:300), [f]=s.fighters, mo=createMotion(); run(s,1); mo.pose(s,f,c); const m=c.moves[id]; Object.assign(f,{action:'attack',moveId:id,actionTick:0,y:m.air?90:0});
  for (let i=0;i<60;i++) { run(s,1); const p=mo.pose(s,f,c), eff=p.flip?-f.facing:f.facing, b=bonesOf(c,p,1,f.y/sc); pup.root.position.set(f.x/100,f.y/100,0); pup.pose(b,p,eff,{cut:f.action!=='idle',held:guardOf(f.action)}); spr.tick(); n++;
    if (f.action==='idle'||f.actionTick<3) continue; // from the guard to the blow
   
    const by=Object.fromEntries(b.map(q=>[q.id,q])); for (const S of ['F','B']) for (const [kind,seg,bone] of [['hand',`arm${S}_l`,'hand'],['foot',`leg${S}_l`,'foot']]) { const his=eff>0?S:(S==='F'?'B':'F'), w=new Vector3().setFromMatrixPosition(pup.bones[bone+his].matrixWorld), dx=(w.x*100-f.x)*eff-by[seg].x2*sc, dy=w.y*100-f.y-by[seg].y2*sc, d=Math.hypot(dx,dy); if (d>worst[kind][0]) worst[kind]=[+d.toFixed(1),id,S,facing,f.actionTick]; if (kind==='hand') off.push(d); } } }
off.sort((a,b)=>a-b); console.log(worst,'hands: median',off[off.length>>1].toFixed(2),'p95',off[Math.floor(off.length*.95)].toFixed(1),'ms a tick',((performance.now()-t0)/n).toFixed(3));
