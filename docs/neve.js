// Decorative only. The calendar in the page also handles tabs open at midnight.
(()=>{
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const random=(min,max)=>min+Math.random()*(max-min);
 let stop;

 // Paint a small transparent snowbank once per size. The upper contour is
 // made of overlapping drifts, with a cool shaded rim and tiny ice crystals.
 function paintCap(canvas){
   const w=canvas.offsetWidth,h=canvas.offsetHeight;
   if(!w||!h)return;
   canvas.width=w*2; canvas.height=h*2;
   const c=canvas.getContext('2d');
   c.scale(2,2);
   const ice=c.createLinearGradient(0,0,0,h);
   ice.addColorStop(0,'#fff');
   ice.addColorStop(.55,'#f2fcff');
   ice.addColorStop(.83,'#c1e1f1');
   ice.addColorStop(1,'#7ca7c6');
   c.fillStyle=ice;
   const a=random(0,7),b=random(0,7);
   function edge(x){
     const taper=Math.min(1,x/Math.min(h,w*.32),(w-x)/Math.min(h,w*.32));
     return h*(.82-taper*(.49+.17*Math.sin(x/h*.94+a)+.105*Math.sin(x/h*2.4+b)+.05*Math.sin(x/h*5)));
   }
   c.beginPath();
   for(let x=0;x<=w;x++) c.lineTo(x,edge(x)+random(-.34,.34));
   for(let x=w;x>=0;x--) c.lineTo(x,h*(.84+.04*Math.sin(x*.5)+.035*Math.cos(x*.24)));
   c.closePath(); c.fill();
   for(let x=3;x<w-2;x+=random(6,18)){
     c.beginPath();c.ellipse(x,h*.76,random(1,3),random(.08,.23)*h,0,0,Math.PI*2);c.fill();
   }
   c.fillStyle='#fff';
   for(let x=2;x<w-1;x+=random(1,5)){
     c.beginPath();c.arc(x,edge(x),random(.25,.9),0,Math.PI*2);c.fill();
   }
 }
 function start(){
   const controller=new AbortController();
   const options={signal:controller.signal,passive:true};
   const layer=document.createElement('canvas');
   layer.className='snowfall';
   layer.setAttribute('aria-hidden','true');
   document.body.append(layer);
   const ctx=layer.getContext('2d');
   let w,h,frame,last=0;
   const flakes=[],pieces=[],caps=[];
   function flake(initial){
     const depth=Math.random()**1.6;
     return {x:random(-12,w+12),y:initial?random(0,h):-6,
       speed:18+depth*46,r:.65+depth*2,alpha:.32+depth*.54,
       phase:random(0,Math.PI*2),drift:random(.55,1.4)};
   }
   function resize(){
     w=innerWidth;h=innerHeight;
     const scale=Math.min(devicePixelRatio,1.5);
     layer.width=Math.round(w*scale);layer.height=Math.round(h*scale);
     ctx.setTransform(scale,0,0,scale,0,0);
     const count=Math.min(190,Math.max(46,Math.round(w*h/10200)));
     flakes.length=Math.min(count,flakes.length);
     for(const f of flakes)if(f.x>w||f.y>h)Object.assign(f,flake(true));
     while(flakes.length<count)flakes.push(flake(true));
   }
   function tick(now){
     frame=requestAnimationFrame(tick);
     if(now-last<30)return;
     const dt=Math.min(.065,(now-last)/1000);
     last=now;
     ctx.clearRect(0,0,w,h);
     const wind=7*Math.sin(now*.00038)+3;
     ctx.fillStyle='#f2fcff';
     for(const f of flakes){
       f.x+=dt*(wind+12*Math.sin(now*.001*f.drift+f.phase));
       f.y+=dt*f.speed;
       if(f.x>w+6)f.x=-5;
       if(f.x< -6)f.x=w+5;
       if(f.y>h+6)Object.assign(f,flake(false));
       ctx.globalAlpha=f.alpha;
       ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fill();
     }
     for(let i=pieces.length-1;i>=0;i--){
       const p=pieces[i];
       p.age+=dt;
       if(p.age>=p.life||p.y>h+8){pieces.splice(i,1);continue}
       p.vy+=650*dt;p.y+=p.vy*dt;p.x+=p.vx*dt;
       ctx.globalAlpha=Math.min(1,2*(1-p.age/p.life));
       ctx.beginPath();ctx.ellipse(p.x,p.y,p.r*1.45,p.r,p.spin*p.age,0,Math.PI*2);ctx.fill();
     }
   }
   function resume(){
     cancelAnimationFrame(frame);
     if(!document.hidden&&!motion.matches){
       last=performance.now();frame=requestAnimationFrame(tick);
     }
   }
   const observer=new ResizeObserver(entries=>entries.forEach(e=>paintCap(e.target)));
   function decorate(el,left=0,width=100){
     const cap=document.createElement('canvas');
     cap.className='snow-cap';cap.setAttribute('aria-hidden','true');
     if(el.classList.contains('snow-letter')){
       cap.style.left=left/100+'em';cap.style.width=width/100+'em';
     }else if(left||width!==100){
       cap.style.left=left+'%';
       cap.style.width=width+'%';
     }
     el.append(cap);caps.push(cap);observer.observe(cap);
     const target=el.closest('.navbar a,.explore-card')||el;
     let growth;
     function grow(from){
       growth?.cancel();
       cap.style.visibility='visible';
       if(!motion.matches)growth=cap.animate([
         {transform:'scaleY('+from+')'},{transform:'scaleY(1)'}
       ],{duration:random(13000,23500),easing:'ease-out'});
     }
     function shed(){
       if(cap.style.visibility==='hidden')return;
       const rect=cap.getBoundingClientRect();
       growth?.cancel();cap.style.visibility='hidden';
       if(motion.matches||rect.height<1)return;
       const n=Math.min(84,Math.ceil(rect.width/4));
       for(let i=0;i<n&&pieces.length<420;i++){
         pieces.push({x:rect.left+(i+Math.random())*rect.width/n,y:rect.bottom-random(0,rect.height*.65),
           vx:random(-45,45),vy:random(-52,26),age:0,life:random(.42,.92),
           r:random(.7,Math.max(1.2,rect.height*.32)),spin:random(-8,8)});
       }
     }
     target.addEventListener('pointerenter',shed,options);
     target.addEventListener('pointerleave',()=>grow(0),options);
     target.addEventListener('pointercancel',()=>grow(0),options);
     grow(random(.42,.68));
   }
   document.querySelectorAll('.navbar .nav-label,.category-grid a,.video-frame,.watch-button').forEach(el=>{
     if(!el.closest('dialog,[popover],.hero-shine'))decorate(el);
   });
   // Exposed top strokes in the bundled GellixHero font (2048 units/em).
   // Keep the original text nodes and kerning, including the animated shine.
   const ledges={
     T:[[45,1190]],H:[[95,433],[995,1335]],E:[[97,995]],
     A:[[545,885]],X:[[54,455],[960,1348]],U:[[96,436],[902,1240]],
     L:[[96,438]],É:[[98,414],[720,990]],I:[[94,438]],
     W:[[25,378],[902,1180],[1703,2050]],R:[[96,820]],D:[[96,785]],S:[[306,868]]
   };
   const title=document.querySelector('.hero-lockup h1');
   const letters=[];
   for(const node of [...title.childNodes]){
     if(node.nodeType!==Node.TEXT_NODE)continue;
     [...node.data.toUpperCase()].forEach((char,i)=>{
       if(!ledges[char])return;
       const range=document.createRange();
       range.setStart(node,i);range.setEnd(node,i+1);
       const holder=document.createElement('span');
       holder.className='snow-letter';holder.setAttribute('aria-hidden','true');
       title.append(holder);
       letters.push({range,holder,char});
       for(const [a,b] of ledges[char])decorate(holder,a/20.48,(b-a)/20.48);
     });
   }
   // Measure on layout changes only. Never read layout in the snowfall loop.
   function alignLetters(){
     const box=title.getBoundingClientRect();
     if(!box.width||controller.signal.aborted)return;
     const style=getComputedStyle(title);
     const scale=box.width/parseFloat(style.width);
     const em=parseFloat(style.fontSize);
     const pen=document.createElement('canvas').getContext('2d');
     pen.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
     const metrics=pen.measureText('H');
     const offset=(metrics.fontBoundingBoxAscent??em*1.05)-metrics.actualBoundingBoxAscent;
     const positions=letters.map(({range})=>range.getBoundingClientRect());
     letters.forEach(({holder},i)=>{
       const r=positions[i];
       holder.style.cssText='left:'+((r.left-box.left)/scale)+'px;top:'+((r.top-box.top)/scale+offset)+'px;width:'+(r.width/scale)+'px;height:.69em';
     });
   }
   const titleObserver=new ResizeObserver(alignLetters);
   titleObserver.observe(title);
   document.fonts.ready.then(alignLetters);
   const symbol=document.querySelector('.hero-lockup > .hero-symbol-box');
   decorate(symbol,43.3,7);decorate(symbol,50.5,7);
   resize();resume();
   window.addEventListener('resize',resize,options);
   document.addEventListener('visibilitychange',resume,options);
   return ()=>{
     controller.abort();titleObserver.disconnect();letters.forEach(l=>l.holder.remove());observer.disconnect();cancelAnimationFrame(frame);
     layer.remove();caps.forEach(c=>c.remove());
   };
 }
 function update(){
   stop?.();stop=undefined;
   if(document.documentElement.classList.contains('natal'))stop=start();
 }
 window.addEventListener('taa-season',update);
 motion.addEventListener('change',update);
 update();
})();
