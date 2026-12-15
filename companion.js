(() => {
const home = document.getElementById("home");
const button = document.getElementById("home-art");
function restoreLabel(){
  button.setAttribute('aria-label',document.documentElement.lang==='en'?'Say hello to the bunny':'和团团兔打招呼');
}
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

// Original plush illustration in a 712 x 800 bind pose. All distances below
// are in artwork pixels. The camera looks along Z and Y grows down the page.
function createPlush(surface, rest, blink, wave) {
  const T=window.THREE, scene=new T.Scene();
  if(location.protocol==="file:" && !rest.src.startsWith("data:"))throw Error("Use the bundled HTML for offline rendering");
  const renderer=new T.WebGLRenderer({canvas:surface,alpha:true,antialias:true});
  renderer.debug.onShaderError=()=>{throw Error("Plush rendering unsupported")};
  renderer.setSize(854,960,false);
  const camera=new T.OrthographicCamera(-71,783,-80,880,.1,2500);
  camera.position.z=1200;
  const {sin,cos,PI,exp}=Math, rad=PI/180;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const ramp=(x,a,b)=>smooth((x-a)/(b-a));
  const pulse=(x,a,b,d)=>ramp(x,a,a+d)*ramp(x,b,b-d);
  function curve(t,keys) {
    for(let i=2;i<keys.length;i+=2){
      if(t<=keys[i])return keys[i-1]+(keys[i+1]-keys[i-1])*ramp(t,keys[i-2],keys[i]);
    }
    return keys.at(-1);
  }
  const texture=image=>{
    const tex=new T.Texture(image);
    tex.colorSpace=T.SRGBColorSpace;
    tex.needsUpdate=true;
    return tex;
  };
  const eyes={value:0}, release={value:0}, closed=texture(blink), raised=texture(wave);
  const material=new T.MeshBasicMaterial({map:texture(rest),transparent:true,side:T.DoubleSide,depthWrite:false});
  material.forceSinglePass=true;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{eyes,release,closed:{value:closed},raised:{value:raised}});
    shader.fragmentShader=`uniform sampler2D closed, raised; uniform float eyes, release;
      float armCoverage(vec2 q){
        float rim=1.-smoothstep(43.,46.,length((q-vec2(581.,352.))*vec2(.98,1.)));
        float edge=535.-.37*(q.y-346.)-.65*max(0.,q.y-368.);
        float sleeve=smoothstep(max(489.,edge)-2.,max(489.,edge)+2.,q.x);
        return mix(rim,sleeve,smoothstep(345.,354.,q.y))*
          (1.-smoothstep(421.,430.,q.y-.63*(q.x-487.)));
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=vec2(vMapUv.x,1.-vMapUv.y)*vec2(712.,800.);
      vec4 base=texture2D(map,vMapUv);
      // Keep the same coat and face through all poses. Only expose the
      // alternate right sleeve and paw as the grip releases.
      float sleeve=smoothstep(403.,432.,p.x)*smoothstep(362.,397.,p.y)
        * (1.-smoothstep(596.,641.,p.y));
      float arm=smoothstep(502.,539.,p.x)*smoothstep(264.,296.,p.y)
        * (1.-smoothstep(449.,502.,p.y));
      float travel=smoothstep(.08,.95,release);
      float lift=smoothstep(.02,.14,release);
      float mixArm=lift*sleeve;
      vec4 next=texture2D(raised,vMapUv);
      // Sweep a single paw around the shoulder. Keep the fingers opaque
      // as they roll from the back of the paw to the embroidered palm.
      vec2 hinge=vec2(489.,432.);
      float a=(1.-travel)*2.49;
      float c=cos(a),s=sin(a);
      vec2 local=mat2(c,-s,s,c)*(p-hinge);
      vec2 hand=hinge+local+(1.-travel)*vec2(43.,-41.);
      vec4 palm=texture2D(raised,vec2(hand.x/712.,1.-hand.y/800.));
      float mask=armCoverage(hand);
      vec4 back=texture2D(map,vec2((473.+local.x-44.)/712.,1.-(494.+local.y+34.)/800.));
      palm.rgb=mix(back.rgb,palm.rgb,smoothstep(.0,.25,release));
      vec4 color=base;
      if(release>0.){
        float cut=armCoverage(p);
        vec4 bare=next;
        bare.a*=1.-cut;
        color=mix(color,bare,max(mixArm,lift*arm)*smoothstep(350.,371.,p.y));
        float pad=palm.a*mask*smoothstep(.0,.073,release);
        color.rgb=mix(color.rgb,palm.rgb,pad);
        color.a=max(color.a,pad);
        color=mix(color,next,arm*smoothstep(.94,1.,release));
      }
      vec2 eye=vec2(p.x<365.?279.:461.,p.x<365.?271.:264.);
      vec2 delta=p-eye;
      float eyeMask=1.-smoothstep(.78,1.,length(delta/vec2(65.,62.)));
      // Close the lids towards the lash line, retaining the original embroidery.
      vec2 uv=vMapUv;
      uv.y-=delta.y/800.*eyes*2.;
      vec4 lid=texture2D(closed,vMapUv);
      float shut=smoothstep(.24,.99,eyes);
      float edge=smoothstep(36.-eyes*38.,41.-eyes*38.,abs(delta.y));
      vec4 iris=texture2D(map,uv);
      color=mix(color,mix(iris,lid,max(shut,edge)),eyeMask*smoothstep(0.,.18,eyes));
      diffuseColor*=color;`);
  };

  const bones=[];
  function joint(name,parent,x,y,z){
    const b=new T.Bone();
    b.name=name;b.userData.bind=new T.Vector3(x,y,z);b.position.copy(b.userData.bind);
    if(parent){parent.add(b);b.position.sub(parent.userData.bind)}
    b.userData.origin=b.position.clone();bones.push(b);return b;
  }
  const root=joint('feet',null,355,777,0);
  const torso=joint('spine',root,355,678,0);
  const head=joint('neck',torso,371,387,38);
  const ear=joint('floppy',head,244,155,0);
  const tip=joint('floppy-tip',ear,113,335,0);
  const curl=joint('curl',head,453,130,0);
  const loop=joint('curl-tip',curl,613,89,0);
  const fringe=joint('fringe',head,366,106,85);
  const bow=joint('bow',torso,489,421,20);
  const grip=joint('card',torso,372,519,99);
  const elbow=joint('elbow',torso,476,452,48);
  const paw=joint('paw',elbow,552,391,84);
  const mouth=new T.Object3D();head.add(mouth);mouth.position.set(4,-76,81);
  const geo=new T.PlaneGeometry(712,800,108,124);
  const pos=geo.attributes.position,indices=[],weights=[];
  for(let i=0;i<pos.count;i++){
    const x=356+pos.getX(i),y=400-pos.getY(i);
    const skull=1-ramp(y,354,434);
    const cheek=exp(-(((x-371)/203)**2+((y-273)/171)**2));
    const long=(1-ramp(x,141,216))*ramp(y,99,193)*(1-ramp(y+.87*x,648,684));
    const short=ramp(x,438,539)*(1-ramp(y,215,262));
    const bangs=pulse(x,261,451,51)*pulse(y,43,192,46);
    const scarf=ramp(x,475,531)*pulse(y,367,609,58);
    const card=pulse(x,155,572,98)*pulse(y,352,634,55);
    const feet=ramp(y,658,738);
    const z=skull*cheek*112+card*101+28*pulse(y,355,759,170);
    pos.setXYZ(i,x,y,z);
    const w=[];
    let remaining=1;
    function add(b,a){if(a>0&&remaining>0){w.push([bones.indexOf(b),a*remaining]);remaining*=1-a}}
    add(root,feet);
    add(tip,long*ramp(y,227,487));add(ear,long);
    add(loop,short*ramp(x,514,661));add(curl,short);
    add(fringe,bangs);add(bow,scarf);add(grip,card);
    add(head,skull);add(torso,1);
    w.sort((a,b)=>b[1]-a[1]);const sum=w.slice(0,4).reduce((v,k)=>v+k[1],0);
    for(let j=0;j<4;j++){indices.push(w[j]?.[0]??0);weights.push((w[j]?.[1]??0)/sum)}
  }
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const mesh=new T.SkinnedMesh(geo,material);mesh.add(root);mesh.bind(new T.Skeleton(bones));mesh.frustumCulled=false;scene.add(mesh);
  // Blend from the grip to the bent elbow only inside the right arm.
  const skin=geo.attributes.skinIndex,weight=geo.attributes.skinWeight,region=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i);
    const a=ramp(x,520,581)*pulse(y,252,476,55);
    if(a>0)region.push([i,a,ramp(x-y*.35,376,489),skin.getX(i),skin.getY(i),weight.getX(i),weight.getY(i)]);
  }
  let previous=0;
  function bend(a){
    if(a===previous)return;
    previous=a;
    for(const [i,k,w,f,g,fw,gw] of region){
      const u=a*k;
      skin.setXYZW(i,f,g,bones.indexOf(elbow),bones.indexOf(paw));
      weight.setXYZW(i,(1-u)*fw/(fw+gw),(1-u)*gw/(fw+gw),u*(1-w),u*w);
    }
    skin.needsUpdate=weight.needsUpdate=true;
  }


  const food=document.getElementById('plush-food');
  const durations={enter:3.667,idle:5,hungry:4.533,touch:1.9,smile:2.2,eat:3.333,clean:3.767};
  let clip='enter',start=0,clock=0,foodAt=0,idles=0,previousSpecial='clean',first=true;
  const pick=name=>{
    clip=name;start=clock;button.dataset.motion=name;
    if(name==='hungry')button.setAttribute('aria-label',document.documentElement.lang==='en'?'Feed the bunny':'喂团团兔吃胡萝卜');
    else restoreLabel();
  };
  function next(){
    if(clip!=='idle'){pick('idle');return}
    const roll=Math.random();
    if(first || roll>=.6 || idles>=2){
      const selected=first?'hungry':(roll>=.8?'clean':'hungry');
      previousSpecial=previousSpecial===selected?(selected==='clean'?'hungry':'clean'):selected;
      first=false;idles=0;pick(previousSpecial);
    }else{idles++;pick('idle')}
  }
  const screen=new T.Vector3();
  function draw(t){
    clock=t;
    if(t-start>=durations[clip])next();
    const u=t-start,end=durations[clip],phase=t*PI*.8;
    const guard=pulse(u,0,end,.31);
    const enter=clip==='enter', hungry=clip==='hungry',wash=clip==='clean',feed=clip==='eat';
    const pop=clip==='touch',smile=clip==='smile';
    const lift=enter?curve(u,[0,0,.17,-13,.49,43,.67,0,.79,-7,1,0]):
      pop?curve(u,[0,0,.12,-14,.32,49,.55,0,.69,-9,.91,0]):0;
    const hop=smile?curve(u,[0,0,.17,19,.4,0,.55,12,.81,0]):0;
    const raise=enter?pulse(u,.82,3.15,.39):wash?pulse(u,.32,3.24,.41):0;
    const anticipation=hungry?pulse(u,.07,4.45,.59):0;
    const brush=wash?sin(8.1*u)*raise:0;
    const chomp=feed?pulse(u,.27,3.16,.41):0;
    const chew=chomp*sin(13.8*u), giggle=smile?guard*sin(u*13):0;
    const wag=enter?sin((u-1.33)*9.1)*raise:0;
    const tilt=enter?curve(u,[0,0,.17,-2,.53,0,1.2,0,1.43,4.8,2.67,4.8,3.13,0]):
      wash?curve(u,[0,0,.5,0,.83,5.3,1.1,5.6,1.6,1.4,1.77,3,2.4,3.6,2.93,0])+brush*1.6:
      feed?curve(u,[0,0,.93,-5.2,1.73,3.6,2.53,-5.2,3.33,0]):
      smile?curve(u,[0,0,.17,0,.53,-5,.97,-4.8,1.6,0])+giggle*1.3:
      pop?guard*3.6:anticipation*-5;
    const sway=sin(phase*.5),breath=sin(phase);
    root.position.y=777-Math.max(0,lift)-hop;
    root.scale.set(1-lift*.0008,1+Math.min(0,lift)*.0036,1);
    torso.rotation.z=rad*(sway*.85+tilt*.34);
    torso.scale.y=1+.011*breath+.008*giggle+.008*chew;
    head.rotation.set(rad*(1.4*sin(phase-.54)+anticipation*5-3.4*chomp+chew*1.7-2.3*raise),
      rad*(3.1*sin(phase*.5-.9)-anticipation*6+brush*2),rad*(1.45*sin(phase*.5-.45)+tilt*.7));
    head.position.y=head.userData.origin.y-2.7*sin(phase-.38)+3*chew-4*giggle;
    head.scale.setScalar(1+.025*anticipation+(pop ? .038*guard : 0));
    const lag=sin(phase-1)+.9*wag+.84*brush+.6*chew+giggle+lift*.046;
    ear.rotation.z=rad*(lag*1.7+.23*tilt);
    tip.rotation.z=rad*(sin(phase-1.65)*2.8+lag*1.38);
    curl.rotation.z=rad*(-lag*2.65-.34*tilt);
    loop.rotation.z=rad*(sin(phase-.62)*3.5+2*lag);
    fringe.rotation.z=rad*(lag*2.35);
    bow.rotation.z=rad*(sin(phase-.77)*2.15+wag*2+lift*.08);
    grip.position.y=grip.userData.origin.y-4.1*sin(phase-.47)+raise*5-anticipation*6+chew*2;
    grip.rotation.z=rad*(sway*.9+raise*2.3);
    elbow.rotation.z=rad*(wag*4.6+raise*1.2-6*brush);
    paw.rotation.z=rad*(wag*6-5*brush);
    paw.position.x=paw.userData.origin.x+(wash?-17*raise:3*wag);
    paw.position.y=paw.userData.origin.y+(wash?-18*raise-11*brush:0);
    release.value=raise;bend(ramp(raise,.76,1));
    eyes.value=Math.max(pulse(u,1.96,2.19,.083),clip==='idle'?pulse(u,3.72,3.94,.081):0,
      wash?pulse(u,.78,2.92,.16):0,smile?pulse(u,.39,1.61,.13):0,
      feed?pulse(u,.34,.86,.12):0,enter?pulse(u,.63,.83,.07):0);
    renderer.render(scene,camera);

    const drop=feed?clamp((t-foodAt)/.25):0;
    const show=hungry?pulse(u,.15,4.53,.33):feed?1-ramp(drop,.8,1):0;
    food.hidden=show<=0;
    if(!food.hidden){
      mouth.getWorldPosition(screen);
      const f=drop*drop*(1.58-.58*drop);
      const x=172+(screen.x-172)*f,y=102+(screen.y-102)*f+sin(phase*1.8)*7*(1-f);
      food.style.left=((x+71)/854*100)+'%';
      food.style.top=((y+80)/960*100)+'%';
      food.style.transform='translate(-50%,-50%) scale('+show*(1-.55*f)+')';
      food.classList.toggle('falling',feed);
    }
  }
  function greet(){
    if(clip==='hungry'){foodAt=clock;pick('eat')}
    else if(clip==='idle')pick(Math.random()<.5?'touch':'smile');
  }
  return {draw,greet,reset(){clock=start=0;first=true;previousSpecial='clean';idles=0;pick('enter')}};
}


const rig = document.getElementById('mascot-rig');
const canvas = document.getElementById('companion');
let spatial, active, frame, last, cycles;
const plushStage=document.getElementById('plush-stage');
const surface=document.getElementById('plush-bunny');
const sheets=[...rig.querySelectorAll('img')];
let plush, ready=false, failed=false, plushTime=0;
Promise.all(sheets.map(image=>image.decode())).then(()=>{ready=true;sync()}).catch(()=>{failed=true});
surface.addEventListener('webglcontextlost',()=>{failed=true;sync()});
surface.addEventListener('webglcontextrestored',()=>{failed=false;sync()});
function plushTick(now){
  if(last)plushTime+=Math.min(.1,(now-last)/1000);
  last=now;
  plush.draw(plushTime);
  frame=requestAnimationFrame(plushTick);
}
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
  restoreLabel();
  plushStage.hidden=true;
  button.classList.remove('plush');
  if(!active?.ready){
    if(ready && !failed && !reduced.matches && !home.hidden && !document.hidden && window.THREE){
      try {
        plush ??= createPlush(surface,...sheets);
        if(!plushTime)plush.reset();
        button.classList.remove('animated');
        button.classList.add('plush');
        plushStage.hidden=false;
        plush.draw(plushTime);
        frame=requestAnimationFrame(plushTick);
        return;
      } catch { failed=true; plushStage.hidden=true;button.classList.remove('plush'); }
    }
    if(home.hidden)plushTime=0;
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
  else if(!plushStage.hidden)plush.greet();
  else if(button.dataset.motion==='idle')button.dataset.motion=Math.random()<.5?'wave':'smile';
});
rig.addEventListener('animationend',event=>{
  const pose=button.dataset.motion;
  if(!plushStage.hidden || active?.ready || event.target!==rig || event.animationName!=='mascot-'+pose)return;
  button.dataset.motion=pose==='idle'?(cycles++%2===0?'wave':'smile'):'idle';
});
new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['hidden']});
reduced.addEventListener('change',sync);
document.addEventListener('visibilitychange',sync);
})();
