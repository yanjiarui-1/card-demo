(() => {
const home = document.getElementById("home");
const button = document.getElementById("home-art");
function restoreLabel(){
  button.setAttribute('aria-label',document.documentElement.lang==='en'?'Say hello to the bunny':'和团团兔打招呼');
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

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
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=vec2(vMapUv.x,1.-vMapUv.y)*vec2(712.,800.);
      vec4 base=texture2D(map,vMapUv);
      vec4 color=base;
      if(release>0.){
        // Uncover the card without cutting holes in the cheek or scarf.
        vec4 next=texture2D(raised,vMapUv);
        float grip=smoothstep(403.,425.,p.x)*(1.-smoothstep(522.,542.,p.x))
          *smoothstep(413.,445.,p.y)*(1.-smoothstep(557.,596.,p.y));
        float bow=smoothstep(479.,494.,p.x)*(1.-smoothstep(446.,451.,p.y-.29*(p.x-490.)));
        float reveal=smoothstep(0.,.12,release)*grip*next.a*(1.-bow);
        color.rgb=mix(base.rgb,next.rgb,reveal);
        color.a=max(base.a,reveal);

        // Unfold outwards from the card, keeping the elbow behind the scarf knot.
        float t=smoothstep(.10,.98,release);
        vec2 elbow=mix(vec2(482.,462.),vec2(502.,432.),smoothstep(0.,.55,t));
        vec2 center=mix(mix(vec2(473.,494.),vec2(630.,482.),t),
                        mix(vec2(630.,482.),vec2(581.,352.),t),t);
        vec2 axis=center-elbow;
        float len=length(axis);
        vec2 dir=axis/len;
        vec2 side=vec2(-dir.y,dir.x);
        vec2 d=p-elbow;
        float along=dot(d,dir), across=dot(d,side);
        float reach=clamp(along/len,0.,1.);
        float dist=length(d-axis*reach);
        float width=mix(33.,46.,smoothstep(.12,.94,reach));
        float shape=1.-smoothstep(width-2.,width+1.,dist);
        float knot=length((p-vec2(469.,446.))*vec2(.94,1.1));
        float sleeve=smoothstep(27.,31.,knot)*smoothstep(475.,486.,p.x)
          *smoothstep(385.,401.,p.y+.68*(p.x-501.));
        float pawDist=length(p-center);
        float fingers=1.-smoothstep(40.,47.,pawDist);
        float mask=max(shape*sleeve*smoothstep(.0,.10,t),1.-smoothstep(43.,46.,pawDist));
        // Sample the coat along the forearm, without rotating scarf pixels into it.
        vec2 fur=vec2(520.,415.)+vec2(.37,-.39)*along
          +vec2(.72,.69)*across*.65;
        vec3 wool=texture2D(raised,vec2(fur.x/712.,1.-fur.y/800.)).rgb;
        wool*=1.-.16*smoothstep(.65,1.,dist/width);
        float a=(1.-t)*1.42;
        vec2 hand=vec2(581.,352.)+mat2(cos(a),-sin(a),sin(a),cos(a))*(p-center);
        vec4 palm=texture2D(raised,vec2(hand.x/712.,1.-hand.y/800.));
        vec2 back=vec2(473.,494.)+(p-center)*.93;
        vec3 plush=texture2D(map,vec2(back.x/712.,1.-back.y/800.)).rgb;
        vec3 paw=mix(plush,palm.rgb,smoothstep(.12,.48,t));
        vec3 arm=mix(wool,paw,fingers*mix(1.,palm.a,smoothstep(.12,.48,t)));
        float pad=mask*smoothstep(0.,.1,release);
        float alpha=pad+color.a*(1.-pad);
        color.rgb=mix(color.rgb,arm,pad/max(alpha,.00001));
        color.a=alpha;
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
let frame, last, cycles;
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
function sync(){
  cancelAnimationFrame(frame);
  last=0;
  restoreLabel();
  plushStage.hidden=true;
  button.classList.remove('plush');
  if(ready && !failed && !reduced.matches && !home.hidden && !document.hidden && window.THREE){
    try {
      plush ??= createPlush(surface,...sheets);
      if(!plushTime)plush.reset();
      button.classList.add('plush');
      plushStage.hidden=false;
      plush.draw(plushTime);
      frame=requestAnimationFrame(plushTick);
      return;
    } catch { failed=true; plushStage.hidden=true;button.classList.remove('plush'); }
  }
  if(home.hidden)plushTime=0;
  cycles=0;
  button.dataset.motion=reduced.matches?'idle':'enter';
}
sync();
button.addEventListener('click',()=>{
  if(reduced.matches)return;
  if(!plushStage.hidden)plush.greet();
  else if(button.dataset.motion==='idle')button.dataset.motion=Math.random()<.5?'wave':'smile';
});
rig.addEventListener('animationend',event=>{
  const pose=button.dataset.motion;
  if(!plushStage.hidden || event.target!==rig || event.animationName!=='mascot-'+pose)return;
  button.dataset.motion=pose==='idle'?(cycles++%2===0?'wave':'smile'):'idle';
});
new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['hidden']});
reduced.addEventListener('change',sync);
document.addEventListener('visibilitychange',sync);
})();
