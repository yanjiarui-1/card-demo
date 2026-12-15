// The bunny's joints are in a 720 x 800 stage. The feet stay planted while
// the shoulders, head and ears follow the breathing and gesture tracks.
(function () {
  "use strict";
  const home = document.getElementById("home");
  const button = document.getElementById("home-art");
  const canvas = document.getElementById("companion");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const sheet = document.getElementById("bunny-parts");
  const carrot = new Image();
  carrot.src = document.querySelector("#carrot-art").content.firstElementChild.getAttribute("src");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const {sin, cos, PI, max, min} = Math;
  const tau = 2*PI;
  const rad = PI/180;
  const smooth = x => (x = max(0,min(x,1)), x*x*(3-2*x));
  const gate = (t,start,end,rise,fall=rise) => smooth((t-start)/rise)*smooth((end-t)/fall);
  const mix = (a,b,v) => a+(b-a)*v;
  const pulse = (t,c,w) => gate(t,c-w,c+w,w);
  function at(x,y,angle,paint) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    paint();
    ctx.restore();
  }
  function piece(id,x,y,w,h) {
    ctx.drawImage(sheet,(id%3)*512,Math.floor(id/3)*512,512,512,x,y,w,h);
  }
  function oval(x,y,w,h,color) {
    ctx.beginPath();
    ctx.ellipse(x,y,w,h,0,0,tau);
    ctx.fillStyle=color;
    ctx.fill();
  }
  function curve(x,y,cx,cy,ex,ey,width,color) {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.lineCap="round";
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.quadraticCurveTo(cx,cy,ex,ey);
    ctx.stroke();
  }
  function eye(side,open,gaze,lift) {
    at(side*79,3,side*.18,()=>{
      const ink="#542e26";
      if (open<.15) {
        curve(-22,4,0,-10,22,4,5,ink);
        return;
      }
      ctx.scale(1,open);
      oval(0,0,29,34,"#8b505345");
      oval(0,1,26,31,"#fff0db");
      const iris=ctx.createLinearGradient(0,-27,0,31);
      iris.addColorStop(0,"#391d20");
      iris.addColorStop(.55,"#793715");
      iris.addColorStop(1,"#ffad35");
      const x=-side*2+gaze*4;
      oval(x,lift,23,30,iris);
      oval(x,-6+lift,18,21,"#3e1c19a8");
      curve(-25,0,-20,-55,19,-19,3.5,ink);
      oval(x+8,lift-15,6.7,6.9,"#fff9e9");
      oval(x-8,lift+12,3,3,"#ffcd88a8");
    });
  }
  function face(blink,look,up,grin,chew,sniff) {
    at(look*14,-up*8,0,()=>{
      for(const side of [-1,1])eye(side,1-blink,look,-up*2);
      at(look*4,18-2*sniff,0,()=>{
        const mouth=grin*14+chew*11;
        if(mouth>1){
          oval(0,20,8+grin*6,mouth,"#6c3032");
          oval(0,20+mouth*.46,6+grin*3,mouth*.47,"#f08b87");
        }
        for(const s of [-1,1])curve(0,14,15*s,30-grin*4,28*s,13-grin*4,3.7,"#773c29");
        curve(0,0,0,8,0,14,3,"#773c29");
        const pink=ctx.createLinearGradient(0,-9,0,8);
        pink.addColorStop(0,"#ffb3a1");pink.addColorStop(1,"#bc6158");
        ctx.beginPath();ctx.moveTo(0,7);
        ctx.bezierCurveTo(-5,7,-22,-9,0,-9);
        ctx.bezierCurveTo(22,-9,5,7,0,7);
        ctx.fillStyle=pink;ctx.fill();
        oval(-4,-5,3.5,1.6,"#ffdeca");
      });
    });
  }
  // Project the upper arm between shoulder and paw. A short projection
  // means the forearm points towards the camera, so keep a round paw.
  function arm(side,rootX,rootY,x,y) {
    const length=Math.hypot(x-rootX,y-rootY);
    const angle=Math.atan2(rootX-x,y-rootY);
    at(rootX,rootY,angle,()=>{
      ctx.scale(-side,1);
      ctx.shadowColor="#622d433d";ctx.shadowBlur=6;ctx.shadowOffsetY=4;
      piece(4,-49,-31,98,length+74);
    });
  }
  function thought(x,y,k,time) {
    if(k<=0)return;
    at(x,y+sin(time*4)*5,.1*sin(time*3),()=>{
      ctx.scale(k,k);
      ctx.shadowColor="#7a4e4930";ctx.shadowBlur=7;ctx.shadowOffsetY=5;
      oval(65,91,8,8,"#fffefa");
      oval(48,68,14,14,"#fffefa");
      oval(0,0,75,65,"#fffefa");
      ctx.shadowColor="transparent";
      ctx.drawImage(carrot,-54,-54,108,108);
    });
  }
  let tap=-20, greeting=0;
  function draw(time) {
    const still=reduced.matches;
    const t=still?2:time;
    const p=t%23.8;
    const touch=t-tap;
    const reaction=still?0:gate(touch,0,2.2,.28,.48);
    const auto=1-reaction;
    const clean=gate(p,3.45,7.217,.68,.62)*auto;
    const hungry=gate(p,8.1,12.633,.55,.64)*auto;
    const eat=gate(p,12.06,15.393,.66,.55)*auto;
    const grin=max(gate(p,16.45,18.65,.28,.65)*auto,greeting===2?reaction:0);
    const scheduledWave = max(gate(p,.62,2.82,.48,.51),gate(p,20,22.2,.48,.51))*auto;
    const tapWave = greeting===1?reaction:0;
    const wave = still?0:scheduledWave+tapWave;
    const waveClock=p>19?p-20:p-.62;
    const wag = still?0:scheduledWave*sin(waveClock*10)+tapWave*sin(touch*10);
    const rub=clean*(.5-.5*cos((p-3.45)*tau/1.23));
    const nibble=eat*(.5-.5*cos((p-12.65)*tau/.39));
    const breathe=sin(t*tau/2.5);
    const sway=sin(t*tau/5);
    const hop=still?0:pulse(t,.48,.31)*47 + pulse(touch,.33,.25)*24;
    const land=still?0:pulse(t,.8,.19)*14 + pulse(touch,.61,.15)*9;
    const shift=9*sway-12*wave+8*clean+sin((p-12.06)*tau/1.6)*eat*12;
    const rise=-6*breathe+land-hop;
    const tiltAt=dt=>rad*(3.5*sin((t-dt)*tau/5)+
      12*gate(p-dt,3.5,7.21,1.1,.65)*auto-5*rub+
      12.96*gate(p-dt,8.1,12.633,.6,.66)*auto-2.45*pulse(p-dt,9,.26)*auto-
      wave*8+grin*8-3*eat);
    const tilt=tiltAt(0);
    const hx=shift*1.48+clean*12;
    const hy=-119+rise+11*clean+9*nibble-8*grin+4*sin(t*3.1);
    const look=-gate(p,7.88,12.52,.32,.53)*auto+.34*sin(t*2.1);
    const blink=max(...[1.07,2.93,7.9,10.6,11.07,15.93,19.5,22.9].map(c=>pulse(p,c,.117)),
      gate(p,3.8,6.98,.16,.17)*auto,gate(p,12.85,14.96,.22,.2)*auto,grin);
    const sniff=sin(t*15)*(.3+.7*hungry);
    ctx.setTransform(canvas.width/720,0,0,canvas.height/800,0,0);
    ctx.clearRect(0,0,720,800);
    ctx.translate(360,404);
    oval(0,337,155-hop*.5,15,"#86547515");
    for(const s of [-1,1]){
      at(s*71,302-hop,-s*.045,()=>piece(5,-61,-40,122,80));
    }
    at(shift,158+rise*.68,-shift*.003,()=>{
      piece(3,-166,-188,338,324+4*breathe-land*.36);
    });
    at(hx,hy,tilt,()=>{
      const lag=tiltAt(.18)-tilt;
      const bounce=rad*(sin(t*3.7)*3+6*pulse(t,.84,.22)+8*wag);
      at(-95,-96,lag+bounce*.46,()=>piece(1,-191,-19,206,355));
      at(90,-103,lag-bounce*.67,()=>piece(2,-20,-95,215,177));
      ctx.shadowColor="#6c354331";ctx.shadowBlur=9;ctx.shadowOffsetY=5;
      piece(0,-180,-157,360,292);
      ctx.shadowColor="transparent";
      face(blink,look,hungry-eat,grin+.32*wave,nibble,sniff);
    });
    const mouthX=hx-sin(tilt)*39;
    const mouthY=hy+39;
    // Anchor the carrot tip to the mouth, then derive the paw contacts along
    // its axis as the three bites shorten it. Leaves hang below the hands.
    const bite = 1-.12*(smooth((p-12.72)/.23)+smooth((p-13.49)/.23)+smooth((p-14.26)/.23));
    const angle = 2.69+.055*sin(t*4);
    const grip = angle-PI/4;
    const gripX=mouthX+cos(grip)*100*bite, gripY=mouthY+sin(grip)*100*bite;
    if(eat>.001){

      at(mix(shift, mouthX,eat),mix(111,mouthY-3,eat),angle,()=>{
        ctx.scale(eat*bite,eat*bite);
        ctx.drawImage(carrot,-62,-216,257,257);
      });
    }
    for (const s of [-1,1]) {
      const shoulderX=shift+s*109, shoulderY=rise+70;
      let x=shift+s*(71+4*breathe),y=rise+156+5*sin(t*2.51+s*.6);
      if(s===1){
        x=mix(x,shift+200,wave)+29*wag+43*sin(PI*wave);
        y=mix(y,rise-49,wave)+10*wag;
      }
      x=mix(x,hx+s*(69+35*rub),clean);
      y=mix(y,hy+103-108*rub+s*12*sin(t*5),clean);
      x=mix(x,shift+s*45,hungry);
      y=mix(y,rise+68+5*sniff,hungry);
      x=mix(x,gripX+s*(41+17*bite),eat);
      y=mix(y,gripY+8*s+3*nibble,eat);
      x=mix(x,hx+s*128,grin);
      y=mix(y,hy+100,grin);
      arm(s,shoulderX,shoulderY,x,y);
    }
    thought(-127,-314,hungry,t);
  }
  let frame=0, elapsed=0, previous=0;
  function tick(now) {
    if(previous)elapsed+=min(.05,(now-previous)/1000);
    previous=now;
    draw(elapsed);
    if(!reduced.matches)frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous=0;
    if(document.hidden||home.hidden)return;
    frame=requestAnimationFrame(tick);
  }
  Promise.all([sheet.decode(),carrot.decode()]).then(()=>{
    canvas.width=720;
    canvas.height=800;
    draw(0);
    button.classList.add("animated");
    button.addEventListener("click",()=>{
      if(reduced.matches||elapsed-tap<2.2)return;
      tap=elapsed;
      greeting=greeting===1?2:1;
    });
    new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:["hidden"]});
    document.addEventListener("visibilitychange",sync);
    reduced.addEventListener("change",sync);
    sync();
  }).catch(()=>{ /* Leave the original cover art visible if textures cannot load. */ });
})();
