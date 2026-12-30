const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
let W=0,H=0,DPR=1;
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(DPR,0,0,DPR,0,0)}addEventListener('resize',resize);resize();

const i18n={ru:{brand:'НЕОН РИТМ',attempt:n=>`ПОПЫТКА ${n}`,hint:'ПРОБЕЛ / КЛИК — ПРЫЖОК',overEyebrow:'ПОПЫТКА НЕ УДАЛАСЬ',overTitle:'Крушение',overText:'Попробуй снова и держи ритм',retry:'СНОВА'},en:{brand:'NEON RHYTHM',attempt:n=>`ATTEMPT ${n}`,hint:'SPACE / TAP — JUMP',overEyebrow:'ATTEMPT FAILED',overTitle:'Crash',overText:'Try again and keep the rhythm',retry:'RETRY'},es:{brand:'RITMO NEÓN',attempt:n=>`INTENTO ${n}`,hint:'ESPACIO / TOQUE — SALTA',overEyebrow:'INTENTO FALLIDO',overTitle:'Choque',overText:'Inténtalo otra vez y sigue el ritmo',retry:'REPETIR'}};
let lang='ru';
const langOverlay=document.getElementById('languageOverlay'),gameOver=document.getElementById('gameOver');
document.querySelectorAll('.pick').forEach(b=>b.onclick=()=>{lang=b.dataset.lang;document.documentElement.lang=lang;const t=i18n[lang];document.getElementById('brand').textContent=t.brand;document.getElementById('hint').textContent=t.hint;document.getElementById('retry').textContent=t.retry;document.getElementById('overEyebrow').textContent=t.overEyebrow;document.getElementById('overTitle').textContent=t.overTitle;document.getElementById('overText').textContent=t.overText;document.getElementById('attempt').textContent=t.attempt(attempt);langOverlay.classList.add('hidden');start()});

const groundY=()=>H*.78,levelLength=5200;
let attempt=1,player,obstacles=[],running=false,dead=false,cameraX=0,progress=0,last=0;
function reset(){attempt++;player={x:180,y:groundY()-42,vy:0,size:42,onGround:true,rot:0};obstacles=[];for(let x=900;x<levelLength;x+=600){obstacles.push({x,y:groundY()-54,w:48,h:54,type:'spike'});if(x>1400)obstacles.push({x:x+150,y:groundY()-32,w:90,h:32,type:'block'})}cameraX=0;progress=0;dead=false;running=true;document.getElementById('attempt').textContent=i18n[lang].attempt(attempt);document.getElementById('gameOver').classList.add('hidden')}
function start(){attempt=1;reset();attempt=1;document.getElementById('attempt').textContent=i18n[lang].attempt(attempt)}
function jump(){if(!running)return;if(player.onGround){player.vy=-760;player.onGround=false}}
addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='ArrowUp'){e.preventDefault();jump()}});canvas.addEventListener('pointerdown',e=>{e.preventDefault();jump()});document.getElementById('retry').onclick=reset;
document.getElementById('levelMenu').onclick=()=>{gameOver.classList.add('hidden');document.getElementById('levelMenuOverlay').classList.remove('hidden')};
document.getElementById('backToGame').onclick=()=>{document.getElementById('levelMenuOverlay').classList.add('hidden');reset()};

function rects(a,b){return a.x+a.w>a.bx&&a.x<a.bx+b.w&&a.y+a.h>a.by&&a.y<a.by+b.h}
function update(dt){if(!running)return;player.vy+=1900*dt;player.y+=player.vy*dt;if(player.y+player.size>=groundY()){player.y=groundY()-player.size;player.vy=0;player.onGround=true;player.rot=Math.round(player.rot/(Math.PI/2))*(Math.PI/2)}else player.rot+=5*dt;cameraX+=260*dt;player.x=cameraX+180;progress=Math.min(100,(cameraX/(levelLength-900))*100);document.getElementById('percent').textContent=Math.floor(progress)+'%';document.getElementById('bar').style.width=progress+'%';for(const o of obstacles){
  const bx=o.x-cameraX;
  const by=o.y;
  const px=player.x-cameraX;
  const pad=o.type==='spike'?10:3;
  if(o.type==='spike'){
    if(px+player.size-pad>bx+8 && px+pad<bx+o.w-8 && player.y+player.size-pad>by+12 && player.y+pad<by+o.h) crash();
  }else if(px+player.size-pad>bx && px+pad<bx+o.w && player.y+player.size-pad>by && player.y+pad<by+o.h) crash();
}if(cameraX>=levelLength){victory()}}
function crash(){if(dead)return;dead=true;running=false;document.getElementById('overTitle').textContent='Ты сдох';document.getElementById('overScore').textContent=Math.floor(progress)+'%';gameOver.classList.remove('hidden')}
function victory(){running=false;document.getElementById('overEyebrow').textContent='УРОВЕНЬ ПРОЙДЕН';document.getElementById('overTitle').textContent='Победа!';document.getElementById('overScore').textContent='100%';gameOver.classList.remove('hidden')}

function poly(points,fill,stroke){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}}
function draw(){ctx.clearRect(0,0,W,H);const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#07172a');sky.addColorStop(.65,'#12324b');sky.addColorStop(1,'#07111f');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);ctx.save();ctx.globalAlpha=.18;ctx.strokeStyle='#75d8ff';ctx.lineWidth=1;const horizon=groundY()-160;for(let i=-5;i<18;i++){let x=((i*170-cameraX*.18)%3060+3060)%3060-900;ctx.beginPath();ctx.moveTo(W/2,horizon);ctx.lineTo(x,H);ctx.stroke()}for(let y=0;y<8;y++){let py=horizon+(groundY()-horizon)*(y*y/49);ctx.beginPath();ctx.moveTo(0,py);ctx.lineTo(W,py);ctx.stroke()}ctx.restore();ctx.fillStyle='#091724';ctx.fillRect(0,groundY(),W,H-groundY());ctx.strokeStyle='#22d3ee';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,groundY()+1);ctx.lineTo(W,groundY()+1);ctx.stroke();ctx.strokeStyle='rgba(34,211,238,.12)';ctx.lineWidth=1;for(let x=-(cameraX%90);x<W;x+=90){ctx.beginPath();ctx.moveTo(x,groundY());ctx.lineTo(x,H);ctx.stroke()}for(const o of obstacles){let x=o.x-cameraX;if(x<-100||x>W+100)continue;if(o.type==='spike')poly([[x,groundY()],[x+o.w/2,groundY()-o.h],[x+o.w,groundY()]],'#ff5fa2','#ffc1e0');else{ctx.fillStyle='#8b5cf6';ctx.fillRect(x,o.y,o.w,o.h);ctx.strokeStyle='#c4b5fd';ctx.strokeRect(x,o.y,o.w,o.h)}}ctx.save();ctx.translate(player.x-cameraX+player.size/2,player.y+player.size/2);ctx.rotate(player.rot);ctx.fillStyle='#a3e635';ctx.fillRect(-player.size/2,-player.size/2,player.size,player.size);ctx.strokeStyle='#ecfccb';ctx.lineWidth=3;ctx.strokeRect(-player.size/2,-player.size/2,player.size,player.size);ctx.fillStyle='#10200a';ctx.fillRect(3,-10,13,13);ctx.restore();}
function loop(t){let dt=Math.min((t-last)/1000||0,.032);last=t;update(dt);draw();requestAnimationFrame(loop)}reset();running=false;requestAnimationFrame(loop);
