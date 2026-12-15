(() => {
const home = document.getElementById("home");
const button = document.getElementById("home-art");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function create3D(canvas) {
  if(!window.THREE || !canvas) return;
  const T=THREE, V=(...v)=>new T.Vector3(...v), C=c=>new T.Color(c);
  const {sin,cos,PI,exp,sqrt}=Math, clamp=x=>Math.min(1,Math.max(0,x)), smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const win=(t,a,b,d)=>smooth((t-a)/d)*smooth((b-t)/d);
  let renderer;
  try { renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true}); } catch { return; }
  renderer.setSize(576,640,false);
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-2.08,2.08,4.47,-.152,.1,30);
  camera.position.z=10;
  function put(parent,obj,x=0,y=0,z=0){parent.add(obj);obj.position.set(x,y,z);return obj}
  const group=(p,...v)=>put(p,new T.Group(),...v);
  put(scene,new T.HemisphereLight(0xfffaff,0xffe4d5,2.02));
  put(scene,new T.DirectionalLight(0xfff2df,1.86),-4,7,5);
  put(scene,new T.DirectionalLight(0xffedff,2.2),4,4,-4);
  const fur=new T.MeshLambertMaterial({vertexColors:true});
  // Stable fine pile in bind space, with a soft rim where the fibres catch light.
  fur.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 pile;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npile=position;');
    s.fragmentShader='varying vec3 pile;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 f = fract(pile * vec3(4.321,5.12,4.75));
      f+=dot(f,f.yzx+33.33);
      float grain=fract((f.x+f.y)*f.z);
      outgoingLight*=0.88+0.24*grain;
      outgoingLight+=vec3(.22,.16,.18)*pow(1.-abs(normal.z),2.);
      #include <opaque_fragment>`);
  };
  const plush=0xc79db4, cream=0xffe4c8, moss=0xb8ae70;
  const unit=new T.SphereGeometry(1,36,24);
  function ball(p,color,x,y,z,w,h,d,shine=false){
    const mat=shine?new T.MeshPhongMaterial({color,shininess:42}):new T.MeshLambertMaterial({color});
    const m=put(p,new T.Mesh(unit,mat),x,y,z);m.scale.set(w,h,d);return m;
  }
  function sculpt(p,x,y,z,fn,n=48){
    const geo=new T.SphereGeometry(1,n,n*2/3|0), a=geo.attributes.position, colors=[];
    for(let i=0;i<a.count;i++){
      const v=V().fromBufferAttribute(a,i), c=fn(v);
      a.setXYZ(i,v.x,v.y,v.z);colors.push(c.r,c.g,c.b);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    return put(p,new T.Mesh(geo,fur),x,y,z);
  }
  function soft(p,c,x,y,z,w,h,d){
    return sculpt(p,x,y,z,v=>{v.multiply(V(w,h,d));return C(c)},30);
  }
  function line(p,c,points,r){
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>V(...a))),20,r,8);
    return put(p,new T.Mesh(g,new T.MeshLambertMaterial({color:c})));
  }

  // A connected chain in bind pose. Each ring blends two joints.
  function limb(parent,count,profile){
    const joints=[], pos=[], idx=[], weights=[], colors=[], faces=[], rows=count*6, cols=32;
    for(let i=0;i<=count;i++){
      const joint=new T.Bone(); joints.push(joint);
      if(i)put(joints[i-1],joint,0,1/count,0);
    }
    for(let j=0;j<=rows;j++){
      const t=j/rows,k=Math.min(count-1,Math.floor(t*count)),w=t*count-k;
      for(let i=0;i<=cols;i++){
        const angle=i*2*PI/cols,[radius,depth,c]=profile(t,sin(angle));
        pos.push(radius*cos(angle),t,depth*sin(angle));colors.push(c.r,c.g,c.b);
        idx.push(k,k+1,0,0);weights.push(1-w,w,0,0);
        const a=j*(cols+1)+i,b=a+cols+1;
        if(i<cols&&j<rows)faces.push(a,b,a+1,b,b+1,a+1);
      }
    }
    const g=new T.BufferGeometry();g.setIndex(faces);
    for(const [name,data,size] of [['position',pos,3],['color',colors,3],['skinWeight',weights,4]])g.setAttribute(name,new T.Float32BufferAttribute(data,size));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4));g.computeVertexNormals();
    const m=new T.SkinnedMesh(g,fur);m.add(joints[0]);m.updateMatrixWorld();m.bind(new T.Skeleton(joints));
    m.frustumCulled=false; parent.add(m);
    return (points,isEar=false)=>{
      const path=new T.CatmullRomCurve3(points);
      let prev=V(),inv=new T.Quaternion();
      joints.forEach((b,i)=>{
        const t=i/count,v=path.getPoint(t),y=path.getTangent(t);
        const x=isEar?V(y.y,-y.x,0).normalize():V(1,0,0).addScaledVector(y,-y.x).normalize();
        const z=V().crossVectors(x,y),q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
        b.position.copy(v).sub(prev).applyQuaternion(inv);
        b.quaternion.copy(inv).multiply(q);
        prev=v;inv=q.invert();
      });
    };
  }

  const root=group(scene),spine=put(root,new T.Bone(),0,.44,0),head=put(spine,new T.Bone(),0,1.185,.075);
  sculpt(spine,0,.6,0,v=>{
    const {x,y,z}=v;
    v.set(.81*x*(1-.18*y),.92*y,.657*z);
    return C(plush).lerp(C(cream),smooth((.58-x*x-(y+.09)**2)*14)*smooth(z*5)).multiplyScalar(1-.31*smooth((y-.18)*2.1));
  });
  const arms=[],ears=[],eyes=[],feet=[];
  for(const s of [-1,1]){
    const foot=group(root,s*.397,.22,0);feet.push(foot);
    soft(foot,plush,0,0,.135,.34,.214,.43);
    for(const i of [-1,0,1])soft(foot,plush,i*.142,-.028,.383,.135,.152,.164);
    soft(spine,0xba88a1,s*.497,.15,-.095,.403,.441,.506);
    arms.push(limb(spine,8,t=>{
      const r=.23*Math.pow(sin(t*PI),.37)*(1+.39*t);return [r,r,C(plush).lerp(C(0xe7b6c7),smooth((t-.57)*3))];
    }));
    ears.push(limb(head,26,(t,f)=>{
      const r=(s<0?.334:.315)*Math.pow(sin(PI*t),.38);
      return [r,r*.67,C(plush).lerp(C(0xf9c5a7),smooth((f-.67)*9)*win(t,.11,.91,.11))];
    }));
  }
  soft(spine,moss,0,1.09,0,.899,.275,.702);
  const knot=group(spine,.694,1.06,.446);
  soft(spine,0xa69d60,0,1.02,.074,.863,.173,.673);
  soft(knot,moss,.207,.02,-.119,.3,.22,.172).rotation.z=.28;
  soft(knot,moss,.204,-.375,-.132,.155,.405,.098).rotation.z=.47;
  soft(knot,0xa39b5c,.045,-.341,-.17,.16,.315,.11).rotation.z=-.24;
  soft(knot,0xaba365,0,0,.019,.151,.171,.147);

  const face=group(head,0,.74,0);face.scale.set(1.113,1.102,1.078);
  sculpt(face,0,0,0,v=>{
    const {x,y,z}=v, u=Math.abs(x),front=smooth(z*3);
    const cheek=exp(-((u-.58)**2*15+(y+.31)**2*17))*front;
    const snout=exp(-(x*x*6+(y+.31)**2*9))*front;
    const socket=exp(-((u-.43)**2*33+(y-.015)**2*26))*front;
    v.set(1.02*x*(1-.147*y+.047*exp(-((y+.42)**2)*14)),y*.838,z*.841+.113*cheek+.176*snout-.055*socket);
    const bib=smooth((.093-y-.31*smooth(u*2.6)-.53*smooth((u-.63)*3))*13)*front;
    return C(plush).lerp(C(cream),bib).lerp(C(0xff9f97),.77*cheek**2).multiplyScalar(1-.26*socket);
  },114);
  for(const s of [-1,1]){
    const orbit=group(face,s*.421,.01,.705);orbit.rotation.y=s*.32;
    const eye=group(orbit);eyes.push(eye);
    // Spherical iris with a curved opening. Slide latitude limits over the
    // cornea rather than scaling the eye or changing sprites at blink time.
    const iris=new T.SphereGeometry(1,40,24);
    const irisMat=new T.ShaderMaterial({
      uniforms:{closed:{value:0}},
      vertexShader:`varying vec3 local;
        void main(){local=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 local;uniform float closed;
        void main(){
          vec2 p=local.xy;
          float amber=smoothstep(.47,.78,length(p-vec2(0.,.34)))*(1.-smoothstep(.74,.98,length(p)));
          vec3 col=mix(vec3(.047,.009,.003),vec3(.83,.29,.028),amber*(1.-smoothstep(-.32,.38,p.y)));
          col+=.032*smoothstep(.16,.82,p.y);
          col=mix(col,vec3(1.,.96,.85),1.-smoothstep(.168,.205,length(p-vec2(.24,.39))));
          col+=.32*(1.-smoothstep(.045,.094,length(p+vec2(.28,.58))));
          gl_FragColor=vec4(mix(col,vec3(.065,.015,.006),smoothstep(.45,.88,closed)),1.);
          #include <colorspace_fragment>
        }`
    });
    const cornea=put(eye,new T.Mesh(iris,irisMat),0,0,.022);
    cornea.scale.set(.187,.212,.108);
    const lid=iris.attributes.position;
    let previous=-1;
    eye.userData.close=amount=>{
      if(amount===previous)return;
      previous=amount;irisMat.uniforms.closed.value=amount;
      for(let j=0;j<=24;j++)for(let k=0;k<=40;k++){
        const a=(k/40-.5)*PI,x=sin(a),arc=.34-.59*x*x;
        const phi=(.5-j/24)*PI*(1-.926*amount)+amount*arc;
        lid.setXYZ(j*41+k,x,cos(a)*sin(phi),cos(a)*cos(phi));
      }
      lid.needsUpdate=true;
    };
    irisMat.side=T.DoubleSide;
    const brow=soft(face,0xaf8196,s*.55,.33,.602,.111,.023,.025);brow.rotation.z=-s*.35;brow.rotation.y=s*.6;
    line(face,0x713720,[[0,-.195,.993],[s*.037,-.251,1],[s*.114,-.273,.982],[s*.173,-.241,.967]],.011);
  }
  const nose=sculpt(face,0,-.14,.993,v=>{v.multiply(V(.079*(1+.4*v.y),.048,.051));return C(0xeb947f)},30);
  line(face,0x713720,[[0,-.14,1],[0,-.177,1.001],[0,-.199,.993]],.01);
  const mouth=group(face,0,-.251,.979);
  ball(mouth,0x67222d,0,-.054,0,.083,.076,.021);
  ball(mouth,0xff9a9a,0,-.081,.015,.057,.039,.009);
  for(const i of [-1,0,1])soft(face,0xd8a8be,i*.132-.057,.724+.022*Math.abs(i),.418,.104,.219,.111).rotation.z=.75-i*.35;

  function vegetable(parent){
    const g=group(parent);
    sculpt(g,0,0,0,v=>{const r=.143*(1-.66*v.y);v.multiply(V(r,.399,r));return C(0xff821b)});
    for(const s of [-1,0,1])soft(g,0x81ad49,s*.1,-.469,0,.071,.187,.056).rotation.z=s*.63;
    for(const y of [-.23,-.06,.1])soft(g,0xd55a0d,y===-.06?-.051:.04,y,.142-y*.2,.045,.009,.012);
    return g;
  }
  const snack=vegetable(spine),thought=group(root,-1.17,3.659,.97);
  for(const [x,y,r] of [[0,0,.389],[-.238,-.026,.24],[.215,-.056,.232],[.36,-.36,.083],[.45,-.486,.042]])
    ball(thought,0xfffdf5,x,y,0,r,r,.126);
  const wish=vegetable(thought);wish.position.z=.19;wish.scale.setScalar(.65);
  const shadow=group(scene,0,.047,-1);
  const shade=new T.MeshBasicMaterial({color:0x7f5260,transparent:true,opacity:.038,depthWrite:false});
  for(let i=0;i<10;i++)put(shadow,new T.Mesh(unit,shade)).scale.set(.47+i*.066,.02+i*.009,.03);

  let tap=-10;

  function pose(t){
    const u=t%22.5,phase=u*2*PI/22.5,breath=sin(phase*10),sway=sin(phase*5);
    const touch=win(t-tap,0,2.12,.45),groom=win(u,3.4,7.19,.68)*(1-touch);
    const hungry=win(u,8.1,12.53,.69)*(1-touch),eat=win(u,12.38,15.93,.58)*(1-touch);
    const wave=Math.max(win(u,.55,2.76,.58),touch),grin=Math.max(win(u,16.28,18.47,.54),touch);
    const scrub=sin(t*8.3)*groom,bite=sin(t*12)*eat,nod=sin(t*3.8)*grin;
    const blink=Math.max(...[.29,2.98,5.2,7.69,9.51,11.84,13.79,16.1,19.2,19.61,21.83].map(a=>win(u,a,a+.207,.09)),grin,groom*.99);
    spine.rotation.z=.035*sway+.073*wave+.051*hungry;
    spine.position.y=.44+.024*breath+.045*nod+.018*bite;
    spine.scale.y=1+.014*breath;
    head.rotation.set(.038*sin(phase*11-.6)+.105*groom-.138*hungry+.115*eat+.04*bite,
      .12*sin(phase*5-.55)-.24*hungry+.09*scrub+.1*wave,
      .064*sin(phase*6)+.126*groom+.061*scrub+.118*hungry-.134*wave+.09*nod);
    nose.position.y=-.14+.006*sin(phase*29)+.009*bite;
    mouth.scale.y=.07+.87*Math.max(wave,grin,hungry*.75,eat*(.53+.47*sin(t*12)));
    knot.rotation.z=.05*sin(phase*10-.7)+nod*.12;
    const follow=.073*sin(phase*9-1)+.072*nod+.066*scrub
      +.075*(win(u,3.54,7.33,.68)-groom)-.078*(win(u,.69,2.9,.58)-wave);
    ears[0]([V(-.47,1.317,-.18),V(-.951,1.241,-.168),V(-1.29,.72,-.109),V(-1.425+follow*.47,.052,-.021),V(-1.422+follow,-.308,.075),V(-1.38+follow,-.535,.171)],true);
    ears[1]([V(.39,1.275,-.21),V(.848,1.755,-.196),V(1.28,1.792+follow*.47,-.114),V(1.514,1.472+follow*.66,.02),V(1.446,1.212+follow,.115),V(1.245,1.213+follow,.251),V(1.262,1.422+follow,.327)],true);
    thought.visible=hungry>.001;thought.scale.setScalar(hungry);
    thought.position.y=3.667+.054*sin(4*t);wish.rotation.z=2.31+.14*sin(t*4);
    const lip=V(0,.46,1.1).applyEuler(head.rotation).add(head.position);
    snack.visible=eat>.001;snack.scale.set(eat,eat*(1-.53*smooth((u-13)/2.35)),eat);
    snack.rotation.x=-.683+.071*bite;
    snack.position.copy(lip).add(V(0,-.297*snack.scale.y-.52*(1-eat),.258*snack.scale.y));
    eyes.forEach((eye,i)=>{
      const s=i*2-1;
      eye.userData.close(blink);
      eye.position.y=.021*hungry-.018*eat;
      const base=V(s*.52,.851,.33),paw=V(s*(.357+.05*sway),.706+.053*sin(phase*12+i),.711);
      paw.lerp(V(s*.48,.92+.12*nod,.72),grin);
      const rub=V(s*(.52+.076*scrub),.53+.12*sin(t*8.3+i),.96).applyEuler(head.rotation).add(head.position);
      paw.lerp(rub,groom);
      paw.lerp(V(s*.237,.96+.046*sin(t*5),.769),hungry);
      paw.lerp(snack.position.clone().add(V(s*.21,-.084,.025)),eat);
      if(i===1)paw.lerp(V(1.09+.15*sin((t)*10),1.44+.061*cos(t*10),.768),wave);
      const elbow=base.clone().lerp(paw,.46).add(V(s*.127,-.206,.066));
      arms[i]([base,base.clone().lerp(elbow,.56).add(V(s*.041,-.016,0)),elbow,paw.clone().lerp(elbow,.24),paw.clone().add(paw.clone().sub(elbow).normalize().multiplyScalar(.176))]);
      feet[i].rotation.y=s*(.18+.059*sin(phase*7+i));
    });
    renderer.render(scene,camera);
  }

  const model = {
    canvas, ready:true, draw:pose,
    greet(time) { if(time-tap>2.12)tap=time; }
  };
  for(const event of ['webglcontextlost','webglcontextrestored']){
    canvas.addEventListener(event,()=>{
      model.ready=!renderer.getContext().isContextLost();
      if(active===model)sync();
    });
  }
  return model;
}

const rig = document.getElementById('mascot-rig');
const canvas = document.getElementById('companion');
let spatial, active, frame, last, cycles;
function tick(now){
  if(last)active.time+=Math.min(.067,(now-last)/1000);
  last=now;
  active.draw(active.time);
  button.classList.add('animated');
  if(!reduced.matches)frame=requestAnimationFrame(tick);
}
function sync(){
  cancelAnimationFrame(frame);
  last=0;
  if(!active?.ready){
    button.classList.remove('animated');
    cycles=0;
    button.dataset.motion=reduced.matches?'idle':'enter';
    return;
  }
  delete button.dataset.motion;
  if(!home.hidden&&!document.hidden)frame=requestAnimationFrame(tick);
}
window.selectHomeBunny = enable => {
  if(enable && !spatial){
    try { spatial=create3D(canvas); }
    catch { /* Keep the classic bunny on unsupported devices. */ }
  }
  active=enable ? spatial : null;
  if(active)active.time ??= 0;
  sync();
  return !!active;
};
button.addEventListener('click',()=>{
  if(reduced.matches)return;
  if(active?.ready)active.greet(active.time);
  else if(button.dataset.motion==='idle')button.dataset.motion=Math.random()<.5?'wave':'smile';
});
rig.addEventListener('animationend',event=>{
  const pose=button.dataset.motion;
  if(active?.ready || event.target!==rig || event.animationName!=='mascot-'+pose)return;
  button.dataset.motion=pose==='idle'?(cycles++%2===0?'wave':'smile'):'idle';
});
new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['hidden']});
reduced.addEventListener('change',sync);
document.addEventListener('visibilitychange',sync);
})();
