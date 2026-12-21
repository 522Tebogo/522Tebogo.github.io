(() => {
const canvas=document.querySelector('#coast');
if(!canvas)return;
const screen=canvas.getContext('2d');
let ctx;
function layer(){
 const surface=canvas.cloneNode(false);
 ctx=surface.getContext('2d');
 return surface;
}
const day=layer();
let seed=37;
const rand=n=>(seed=seed*16807%2147483647)%n;
function box(x,y,w,h,color){
 ctx.fillStyle=color;ctx.fillRect(Math.floor(x),Math.floor(y),w,h)
}
const ink='#173452',red='#ee553d',white='#fffcef';
const sky=ctx.createLinearGradient(0,0,0,96);
sky.addColorStop(0,'#7acefa');sky.addColorStop(1,'#e4f6fc');
box(0,0,480,128,sky);
const clouds=layer();
// Cumuli, shaded along the lower edge
function cloud(x,y,s){
 for(let i=0;i<20;i++){
  const a=rand(60),r=rand(9)+3+Math.floor((30-Math.abs(a-30))/4);
  for(let j=0;j<r;j++){
   let w=Math.round(Math.sqrt(r*r-j*j));
   box(x+(a-w)*s,y-j*s,2*w*s,s,j<3?'#dfedff':white)
  }
 }
 for(let i=0;i<14;i++)box(x+rand(94)*s-20*s,y+rand(5)*s,rand(15)*s+2,s,white)
}
cloud(-36,68,2);cloud(185,56,1);cloud(411,60,3);cloud(290,78,2);cloud(86,87,1);
for(let i=0;i<40;i++)box(rand(480),69+rand(16),rand(24),1,white)
const horizon=layer();
for(let x=0;x<480;x++){
 let h=5+4*Math.sin(x/14)+2*Math.sin(x/5)+rand(2);
 box(x,92-h,1,14,'#88bfde')
}
const water=layer();
box(0,92,480,36,'#369cdc')
for(let i=0;i<1300;i++) box(rand(480),92+rand(36),2+rand(13),1,['#67d2ed','#2380ca','#47bbeb',white][rand(10)%4])
const boat=layer();
// A small sloop
for(let i=0;i<15;i++){
 box(226-i*.62,87+i,Math.ceil(i*.62),1,white)
 box(227,87+i,Math.ceil(i*.43),1,'#fff1be')
}
box(215,103,21,2,ink);box(217,105,17,1,ink);box(225,85,5,2,red)
const land=layer();
function pine(x,y,h){
 box(x,y-h,2,h,ink);
 for(let i=0;i<h-3;i++){
 let w=Math.floor(i*.21*(.7+i%6/12));
 box(x-w,y-h+i,w*2+1,1,'#174359');box(x-w,y-h+i,w,1,'#24816f')
 }
}
for(let i=0;i<14;i++)pine(407+rand(73),80+rand(16),20+rand(34))
for(let i=0;i<7;i++)pine(319+rand(23),94,12+rand(19))
// Keeper's cottage
box(377,68,30,17,ink);box(379,69,26,14,white)
for(let i=0;i<12;i++){
 box(374+i,69-i,36-i,1,ink);box(377+i,68-i,31-i,1,red)
}
for(let i=0;i<3;i++)box(383+i*8,73,4,6,ink)
// Striped tower
for(let i=0;i<50;i++){
 let w=9+Math.floor(i/8),stripe=Math.floor((i+6)/13)%2
 box(361-w,37+i,w*2,1,ink);box(363-w,37+i,w*2-4,1,stripe?red:white)
 box(361+w-8,37+i,6,1,stripe?'#b73537':'#aac6da')
}
for(let y of [44,57,70])box(358,y,3,5,ink)
box(351,23,20,13,ink);box(353,25,16,9,'#ffbe43');box(355,25,6,9,white)
for(let x of [356,363])box(x,24,1,11,ink)
box(360,9,2,9,ink);
for(let i=0;i<9;i++){
 box(359-i,15+i,4+i*2,1,ink);if(i>1)box(361-i,15+i,i*2-1,1,red)
}
box(348,22,26,2,ink);box(346,35,30,4,ink);box(346,30,30,1,ink)
for(let i=0;i<8;i++)box(346+i*4,30,1,6,ink)
// Broken basalt and grassy headland
for(let x=262;x<480;x+=3){
 let y=Math.floor(85+Math.max(0,345-x)*.48+6*Math.sin(x/25)+rand(4));
 box(x,y,5,60,ink)
 box(x,y,3,rand(34),['#405378','#516485','#253855'][rand(3)])
 box(x,y-4,5,6+rand(6),'#1f7461')
 box(x,y-6,5,4+rand(4),'#78b941')
 box(x,y-7,5,2,'#c0de53')
}
for(let i=0;i<25;i++)pine(421+rand(64),116+rand(15),25+rand(48))
for(let i=0;i<1000;i++){
 let x=rand(480),y=128-rand(25)+Math.floor(Math.min(x,480-x)*.22)
 box(x,y,4,26,['#15465a','#217964','#309966'][rand(3)])
 if(!rand(5))box(x,y,2,2,rand(2)?'#ffbe3e':white)
}

// Draw only the moving parts each frame. The terrain and sea texture stay cached.
const stars=Array.from({length:82},()=>[rand(480),rand(77),rand(60)/10]);
const glints=Array.from({length:90},()=>[rand(320),93+rand(34),rand(60)/10]);
const dusk=screen.createLinearGradient(0,0,0,98);
dusk.addColorStop(0,'#091e48');
dusk.addColorStop(.64,'#425a92');
dusk.addColorStop(1,'#ffad91');
const glow=screen.createRadialGradient(361,29,2,361,29,27);
glow.addColorStop(0,'#fffbc1');
glow.addColorStop(.32,'#ffd57588');
glow.addColorStop(1,'#ffbb5100');
ctx=screen;
ctx.imageSmoothingEnabled=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const root=document.documentElement;
const pause=document.createElement('button');
pause.className='sea-control';
pause.type='button';
canvas.parentElement.append(pause);
let paused=false;
pause.onclick=()=>{paused=!paused;refresh()};
const isNight=()=>root.dataset.userColorScheme==='dark';
const {sin,cos,round}=Math;
let night=Number(isNight()), elapsed=0, visible=true, last=0, frame;
function draw(t){
 ctx.drawImage(day,0,0);
 if(night){
  ctx.globalAlpha=night;
  box(0,0,480,128,dusk);
  for(const [x,y,p] of stars){
   ctx.globalAlpha=night*(.6+.38*sin(t*1.4+p));
   box(x,y,1,1,white);
  }
  ctx.globalAlpha=night;
  for(let y=-10;y<=10;y++){
   const r=round(Math.sqrt(105-y*y));
   box(297-r,15+y,2*r,1,'#fff2cd');
  }
 }
 ctx.globalAlpha=1-night*.88;
 const drift=round(21*sin(t*.075));
 ctx.drawImage(clouds,drift,0);

 ctx.globalAlpha=1;
 ctx.drawImage(horizon,0,0);
 for(let y=92;y<128;y++){
  const dx=round(4*sin(y*2+t*.85)+2*sin(t*1.2+y*.6));
  ctx.drawImage(water,0,y,480,1,dx,y,480,1);
  if(dx>0)ctx.drawImage(water,480-dx,y,dx,1,0,y,dx,1);
 }
 for(const [x,y,p] of glints){
  const shine=Math.max(0,sin(p+t*2+y));
  ctx.globalAlpha=shine*.85;
  box(x+4*sin(t+p),y,1+round(shine*5),1,white);
 }
 ctx.globalAlpha=1;
 for(const [x,y,p] of [[257,31,0],[277,23,1],[291,39,2],[63,22,4]]){
  const a=x+16*sin(t*.21+p*.3), b=y+4*sin(t*.6+p);
  const lift=2.1+1.1*sin(t*3.5+p);
  for(let i=-2;i<=2;i++) box(a+i*2,b-Math.abs(i)*lift/2,2,1,night>.5?white:ink);
 }
 const bx=round(31*sin(t*.11)),by=round(1.2*sin(t*1.7));
 ctx.drawImage(boat,bx,by);
 for(let i=0;i<5;i++)box(220+bx+sin(t*2+i)*3,108+i*2,12-i*2,1,'#fff5cc88');
 ctx.drawImage(land,0,0);
 for(let i=0;i<10;i++)box(362+i,10+sin(t*4-i*.55)*i*.18,1,4,red);
 if(night){
  ctx.globalAlpha=night;
  box(0,0,480,128,'#07154340');
  box(0,92,480,36,'#091c4955');
  for(let i=0;i<3;i++)box(383+i*8,73,4,6,'#ffce70');
  for(let y of [44,57,70])box(358,y,3,5,'#ffdf8b');
  ctx.save();
  ctx.translate(361,29);
  ctx.rotate(-.19+.17*sin(t*.55));
  const beam=ctx.createLinearGradient(-192,0,0,0);
  beam.addColorStop(0,'#ffeba000');
  beam.addColorStop(1,'#fff4b8aa');
  ctx.fillStyle=beam;
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-192,-17);ctx.lineTo(-192,17);ctx.fill();
  ctx.restore();
 }
 ctx.globalAlpha=(.28+.72*night)*(.82+.18*cos(t*2));
 box(334,2,54,54,glow);
 ctx.globalAlpha=1;
}
function tick(now){
 if(now-last>=1000/25){
  const delta=Math.min((now-last)/1000,.1);
  last=now;
  elapsed+=delta;
  night+=Math.sign(Number(isNight())-night)*Math.min(delta*1.55,Math.abs(Number(isNight())-night));
  draw(elapsed);
 }
 frame=requestAnimationFrame(tick);
}
function refresh(){
 cancelAnimationFrame(frame);
 pause.hidden=reduced.matches;
 pause.setAttribute('aria-label',paused?'播放海岸动画':'暂停海岸动画');
 pause.classList.toggle('paused',paused);
 if(reduced.matches || paused)night=Number(isNight());
 draw(elapsed);
 if(!root.classList.contains("in-film") && !paused && visible && !document.hidden && !reduced.matches)frame=requestAnimationFrame(tick);
}
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()}).observe(canvas);
new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['data-user-color-scheme']});
document.addEventListener('visibilitychange',refresh);
document.addEventListener('prologuechange',refresh);
reduced.addEventListener('change',refresh);
refresh();
})();


// Follow the pointer with a soft reflection on the curved navigation surface.
(() => {
 const nav = document.getElementById('navbar');
 if (!nav || !matchMedia('(hover:hover)').matches) return;
 const motion = matchMedia('(prefers-reduced-motion: no-preference)');
 nav.addEventListener('pointermove', event => {
  if (motion.matches) nav.style.setProperty('--shine', (event.clientX - nav.getBoundingClientRect().left) + 'px');
 });
})();
