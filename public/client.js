'use strict';
const $ = id => document.getElementById(id);
const socket = io();
const keys = new Set(), snapshots = [], trails = [];
const pointer = { x: 0, y: 0, active: false, down: false };
const camera = { x: DIVE.WIDTH / 2, y: DIVE.HEIGHT / 2, initialized: false };
const canvas = $('world'), ctx = canvas.getContext('2d');
const map = $('map').getContext('2d');
const motionReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let room = null, phase = 'lobby', targetId = null, pickedColor = DIVE.COLORS[0];
let muted = false, touchBoost = false, viewWidth = 1, viewHeight = 1, zoom = 1;
let lastWarning = -10, lastTrail = 0, lastFrame = 0, toastTimer, frameId;
let lastInput = '', lastHud = 0, ownId = null;
const gameKeys = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space']);
const timeText = t => { const seconds=Math.floor(t+1e-7); return Math.floor(seconds/60).toString().padStart(2,'0') + ':' + (seconds%60).toString().padStart(2,'0'); };
const lastState = () => snapshots.at(-1)?.state;
function remember(key, value) { try { localStorage.setItem('deep-dive.'+key,value); } catch {} }
function recall(key) { try { return localStorage.getItem('deep-dive.'+key); } catch { return null; } }
function say(message) {
  const el = $('toast'); el.textContent = message; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.hidden = true, 2700);
}
function soundUI() {
  const label = muted ? '효과음 켜기' : '효과음 끄기';
  $('sound').setAttribute('aria-label',label); $('sound').title = label;
  $('sound').querySelector('use').setAttribute('href', muted ? '#i-mute' : '#i-sound');
}
function setColor(value) {
  pickedColor = value; remember('color',value);
  [...$('colors').children].forEach((b,i) => b.setAttribute('aria-checked',String(DIVE.COLORS[i] === value)));
  Art.portrait(value);
}
$('colors').setAttribute('role','radiogroup'); $('colors').setAttribute('aria-label','슈트 색상');
DIVE.COLORS.forEach((color,i) => {
  const button = document.createElement('button');
  button.className = 'swatch'; button.style.setProperty('--swatch',color); button.type = 'button';
  button.title = DIVE.COLOR_NAMES[i]; button.setAttribute('aria-label',DIVE.COLOR_NAMES[i]); button.setAttribute('role','radio');
  button.onclick = () => setColor(color); $('colors').append(button);
  button.onkeydown = event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    const next = (i + (event.key === 'ArrowRight' ? 1 : -1) + DIVE.COLORS.length) % DIVE.COLORS.length;
    event.preventDefault(); setColor(DIVE.COLORS[next]); $('colors').children[next].focus();
  };
});
setColor(DIVE.COLORS.includes(recall('color')) ? recall('color') : pickedColor);
$('nickname').value = recall('nickname') || ''; $('nickname').oninput = () => remember('nickname',$('nickname').value);
muted = recall('mute') === 'true'; if (muted) DiveAudio.enable(false); soundUI();
$('sound').onclick = () => { muted = !muted; DiveAudio.enable(!muted); remember('mute',String(muted)); soundUI(); if(!muted) DiveAudio.bubble(); };
document.addEventListener('pointerdown',DiveAudio.unlock,{once:true});
document.addEventListener('keydown',DiveAudio.unlock,{once:true});
Art.title(); Art.lobbyIcons(); new ResizeObserver(Art.banner).observe($('ocean-art').parentElement); Art.banner();

function showDialog(id) {
  const dialog = $(id); if (!dialog.open) dialog.showModal();
  clearInput();
}
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
$('open-guide').onclick = () => showDialog('guide-dialog');
$('open-code').onclick = () => { $('code-input').value = ''; $('code-error').textContent = ''; showDialog('code-dialog'); $('code-input').focus(); };
$('code-input').oninput = e => { e.target.value=e.target.value.replace(/\D/g,''); $('code-error').textContent=''; };
function enter(event, code) {
  if (!socket.connected) return say('서버에 연결하는 중입니다.');
  DiveAudio.unlock();
  socket.emit(event,{ name:$('nickname').value, color:pickedColor, code });
}
$('quick').onclick = () => enter('quick_join'); $('create').onclick = () => enter('create_room');
$('join-form').onsubmit = e => { e.preventDefault(); enter('join_room',$('code-input').value); };
$('bots').onchange = e => socket.emit('set_bots',e.target.checked);
$('start').onclick = () => socket.emit('start_game'); $('restart').onclick = () => socket.emit('restart_game');
document.querySelectorAll('[data-leave]').forEach(b => b.onclick = () => socket.emit('leave_room'));
$('copy').onclick = async () => {
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(room.code);
    else {
      const input=document.createElement('textarea');input.value=room.code;document.body.append(input);input.select();
      const copied=document.execCommand('copy');input.remove();if(!copied)throw Error();
    }
    say('방 코드 '+room.code+' 복사 완료');
  } catch { say('방 코드 '+room.code); }
};
function setPhase(next) {
  phase = next;
  $('base').hidden = !['lobby','waiting'].includes(phase);
  $('lobby').hidden = phase !== 'lobby'; $('waiting').hidden = phase !== 'waiting';
  $('play').hidden = !['playing','result'].includes(phase);
  $('leave-game').hidden = phase !== 'playing';
  if (next !== 'result' && $('result').open) $('result').close();
  if (next !== 'playing') { cancelAnimationFrame(frameId); clearInput(); }
}
function connected(isOnline) {
  $('connection').textContent = isOnline ? '서버 온라인' : '연결 중';
  $('connection').parentElement.classList.toggle('online',isOnline);
  ['quick','create','open-code'].forEach(id=>$(id).disabled=!isOnline);
}
connected(socket.connected);
socket.on('connect',() => { ownId=socket.id;connected(true); });
socket.on('disconnect',() => {
  connected(false);room=null;snapshots.length=0;setPhase('lobby');
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  say('연결이 끊어져 로비로 돌아왔습니다.');
});
socket.on('game_error',message => {
  if ($('code-dialog').open) $('code-error').textContent=message; else say(message);
  if (room) $('bots').checked=room.bots;
});
socket.on('room_left',() => { room=null;snapshots.length=0;setPhase('lobby'); });
socket.on('room_updated',updated => {
  room=updated;
  if ($('code-dialog').open) $('code-dialog').close();
  const host=room.host===ownId;
  $('restart').hidden=!host; $('start').hidden=!host;
  $('waiting-note').hidden=host; $('bots').checked=room.bots; $('bots').disabled=!host;
  if(room.phase!=='waiting')return;
  setPhase('waiting'); $('room-code').textContent=room.code;
  $('member-count').textContent='참가 다이버 '+room.members.length+' / '+DIVE.CAPACITY;
  const list=$('members');list.replaceChildren();
  room.members.forEach(p=>{
    const entry=document.createElement('span'), dot=document.createElement('i'), flag=document.createElement('small');
    entry.className='member';dot.style.background=p.color;
    flag.textContent=p.bot?'AI':p.id===room.host?'방장':'';
    entry.append(dot,document.createTextNode(p.name+(p.id===ownId?' (나)':'')),flag);list.append(entry);
  });
});
function addSnapshot(state) { snapshots.push({state,at:performance.now()}); if(snapshots.length>8)snapshots.shift(); }
socket.on('game_started',state=>{
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  snapshots.length=0;trails.length=0;camera.initialized=false;targetId=ownId;lastWarning=-10;lastTrail=0;lastFrame=0;lastHud=0;
  clearInput(); lastInput='';addSnapshot(state);setPhase('playing');sizeWorld();DiveAudio.bubble();
  cancelAnimationFrame(frameId);frameId=requestAnimationFrame(render);
});
socket.on('game_snapshot',state=>{if(phase==='playing')addSnapshot(state);});
socket.on('pickup',event=>{ if(event.id===ownId)(event.type==='air'?DiveAudio.bubble:DiveAudio.pearl)(); });
socket.on('player_eliminated',event=>{
  if(event.id===ownId){ DiveAudio.lost();clearInput();say(event.reason==='oxygen'?'산소가 소진되었습니다.':'상어와 충돌했습니다.'); }
});
socket.on('game_over',rows=>{
  setPhase('result'); const own=rows.findIndex(p=>p.id===ownId);
  const mine = rows[own];
  if (mine) {
    let outcome = '탈락';
    if (mine.alive) outcome = mine.survived >= DIVE.SECONDS - 1e-7 ? '제한 시간 생존' : '최후의 생존자';
    $('result-summary').textContent = [outcome, (own + 1) + '위', timeText(mine.survived) + ' 생존', mine.score + '점'].join(' · ');
  } else {
    $('result-summary').textContent = '라운드 종료';
  }
  const body=$('ranking');body.replaceChildren();
  rows.forEach((p,i)=>{
    const tr=body.insertRow();if(p.id===ownId)tr.className='mine';
    tr.insertCell().textContent=String(i+1);
    const name=tr.insertCell();name.className='rank-name';
    const dot=document.createElement('i');dot.style.background=p.color;name.append(dot,document.createTextNode(p.name+(p.bot?' · AI':'')));
    tr.insertCell().textContent=timeText(p.survived);tr.insertCell().textContent=p.score;
  });
  if($('guide-dialog').open)$('guide-dialog').close();showDialog('result');
});
$('result').addEventListener('cancel',e=>e.preventDefault());
function clearInput() {
  keys.clear();pointer.active=false;pointer.down=false;touchBoost=false;
  if(phase==='playing')sendInput();
}
function switchView(step=1) {
  const s=lastState();if(!s || s.players.find(p=>p.id===ownId)?.alive)return;
  const alive=s.players.filter(p=>p.alive);if(!alive.length)return;
  const i=alive.findIndex(p=>p.id===targetId);
  targetId=alive[(Math.max(0,i)+step+alive.length)%alive.length].id;
  camera.initialized=false;
}
function sendInput() {
  if(phase!=='playing'||!socket.connected)return;
  let x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  let y=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
  const me=lastState()?.players.find(p=>p.id===ownId);
  if(!me?.alive)return;
  if(!x&&!y&&pointer.active){
    x=(pointer.x-viewWidth/2)/zoom+camera.x-me.x;
    y=(pointer.y-viewHeight/2)/zoom+camera.y-me.y;
    const mag=Math.hypot(x,y);
    if(mag<9){x=0;y=0;}else{x=Math.round(100*x/mag)/100;y=Math.round(100*y/mag)/100;}
  }
  const boost=keys.has('Space')||pointer.down||touchBoost;
  const serial=[x,y,boost].join(',');
  if(serial!==lastInput){socket.emit('player_input',{x,y,boost});lastInput=serial;}
}
document.addEventListener('keydown',e=>{
  if(phase!=='playing'||document.querySelector('dialog[open]')||!gameKeys.has(e.code))return;
  e.preventDefault();
  if(!lastState()?.players.find(p=>p.id===ownId)?.alive){
    if(!e.repeat && e.code.startsWith('Arrow'))switchView(['ArrowLeft','ArrowUp'].includes(e.code)?-1:1);
    return;
  }
  if(e.code!=='Space')pointer.active=false;
  keys.add(e.code);sendInput();
});
document.addEventListener('keyup',e=>{if(keys.delete(e.code))sendInput();});
function aim(e) {
  const box=canvas.getBoundingClientRect();pointer.x=e.clientX-box.left;pointer.y=e.clientY-box.top;pointer.active=true;
}
canvas.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'||e.buttons)aim(e);});
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  if(!lastState()?.players.find(p=>p.id===ownId)?.alive){switchView();return;}
  canvas.setPointerCapture(e.pointerId);aim(e);pointer.down=e.pointerType!=='touch';sendInput();
});
function release(e){pointer.down=false;if(e.pointerType==='touch')pointer.active=false;sendInput();}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
canvas.addEventListener('pointerleave',()=>{if(!pointer.down){pointer.active=false;sendInput();}});
$('touch-boost').addEventListener('pointerdown',e=>{e.target.setPointerCapture(e.pointerId);touchBoost=true;sendInput();});
['pointerup','pointercancel'].forEach(event=>$('touch-boost').addEventListener(event,()=>{touchBoost=false;sendInput();}));
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
setInterval(sendInput,1000/DIVE.HZ);

// A static low-resolution map keeps reef rendering independent of network and frame rate.
const reef=document.createElement('canvas');reef.width=DIVE.WIDTH/4;reef.height=DIVE.HEIGHT/4;
function buildReef() {
  const c=reef.getContext('2d'),w=reef.width,h=reef.height,r=Art.rng(926);
  const g=c.createLinearGradient(0,0,w*.3,h);
  g.addColorStop(0,'#176273');g.addColorStop(.55,'#10445e');g.addColorStop(1,'#0b2d48');c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<210;i++){
    const x=r()*w,y=r()*h,k=5+r()*30;
    Art.poly(c,'#78c1b906',[x,y,x+k,y-1,x+k+13,y+1,x+4,y+3]);
  }
  for(let i=0;i<1500;i++){c.fillStyle=i%5?'#6cb4c128':'#bbe2c944';c.fillRect(r()*w|0,r()*h|0,1,1);}
  for(let i=0;i<85;i++){
    const x=r()*w,y=r()*h,sz=.65+r()*1.75;
    c.save();c.translate(x,y);c.scale(sz,sz);
    Art.poly(c,'#173e53',[-3,0,-2,-2,1,-3,3,-1,4,1,0,2]);
    Art.poly(c,'#325766',[-3,0,-2,-2,1,-3,2,-2,-1,-1]);c.restore();
    if(i%4===0){
      const color=['#427775','#496985','#6e6783'][i%3];
      for(let j=0;j<3;j++)Art.coral(c,x+j*1.5,y,13+r()*12,color,i*75+j+7,(j-1)*.5);
    } else if(i%3===0){
      for(let j=0;j<5;j++){
        const ox=x+(j-2)*1.2,oy=y+r()*2,len=4+r()*8,lean=(j-2)*1.4;
        Art.poly(c,j%2?'#326c6d':'#36616e',[ox,oy,ox+lean-1,oy-len*.55,ox+lean,oy-len,ox+lean+1,oy-len*.6,ox+2,oy]);
      }
    }
  }
}
buildReef();
function sizeWorld(){
  if($('play').hidden)return;
  viewWidth=canvas.clientWidth;viewHeight=canvas.clientHeight;
  const dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(viewWidth*dpr);canvas.height=Math.round(viewHeight*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);zoom=Math.min(1.15,Math.max(.65,viewWidth/1160));
}
new ResizeObserver(sizeWorld).observe(canvas);
function mixEntity(a,b,t) {
  if(!a)return b;
  const diff=Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle));
  return {...b,x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,angle:a.angle+diff*t};
}
function interpolate(now){
  const renderAt=now-70;
  let a=snapshots[0],b=a;
  for(const f of snapshots){b=f;if(f.at>=renderAt)break;a=f;}
  if(a===b)return b.state;
  const t=Math.max(0,Math.min(1,(renderAt-a.at)/(b.at-a.at)));
  return {...b.state,players:b.state.players.map(p=>mixEntity(a.state.players.find(old=>old.id===p.id),p,t)),
    sharks:b.state.sharks.map((s,i)=>mixEntity(a.state.sharks[i],s,t))};
}
function drawItem(i,t) {
  const y=i.y+(motionReduced?0:Math.sin(t*2+i.id)*2);
  ctx.save();ctx.translate(i.x,y);
  if(i.type==='air'){
    const g=ctx.createRadialGradient(-4,-4,1,0,0,12);g.addColorStop(0,'#a8fff544');g.addColorStop(.65,'#51d8e326');g.addColorStop(1,'#93ffff88');
    ctx.fillStyle=g;ctx.strokeStyle='#8ae5e4';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#d7fff1';ctx.fillRect(-5,-7,4,2);ctx.fillRect(-7,-5,2,3);
    ctx.strokeStyle='#79d9d9aa';ctx.beginPath();ctx.arc(8,-11,2.5,0,7);ctx.stroke();
  }else{
    Art.poly(ctx,'#9a80b7',[-12,0,-9,-4,-3,-2,3,-1,9,-5,13,-1,10,5,4,8,-4,8,-10,5]);
    Art.poly(ctx,'#e5d1ee',[-6,0,-6,-5,-3,-8,3,-8,6,-5,6,0,3,3,-3,3]);
    ctx.fillStyle='#fffae7';ctx.fillRect(-3,-6,4,2);
  }
  ctx.restore();
}
function drawMap(s,focus) {
  const w=map.canvas.width,h=map.canvas.height;map.clearRect(0,0,w,h);
  map.fillStyle='#0b2638';map.fillRect(0,0,w,h);map.strokeStyle='#1c3a4c';map.lineWidth=.6;
  for(let i=1;i<5;i++){map.beginPath();map.moveTo(w*i/5,0);map.lineTo(w*i/5,h);map.moveTo(0,h*i/5);map.lineTo(w,h*i/5);map.stroke();}
  const dot=(o,color,r)=>{map.fillStyle=color;map.beginPath();map.arc(o.x/DIVE.WIDTH*w,o.y/DIVE.HEIGHT*h,r,0,Math.PI*2);map.fill();};
  s.items.filter(i=>i.type==='air').forEach(i=>dot(i,'#65d2d0',1.4));
  s.sharks.filter(i=>Math.hypot(i.x-focus.x,i.y-focus.y)<550).forEach(i=>dot(i,'#ff896e',2.3));
  s.players.filter(p=>p.alive).forEach(p=>dot(p,p.id===focus.id?'#fcf8cb':'#8ba9b5',p.id===focus.id?3:1.8));
}
function hud(s,me,focus){
  $('live-count').textContent=s.players.filter(p=>p.alive).length+' / '+s.players.length;
  $('elapsed').textContent=timeText(s.time);$('score').textContent=me.score;
  $('oxygen-value').textContent=Math.ceil(me.oxygen)+'%';$('oxygen-fill').style.width=me.oxygen+'%';
  $('boost-state').textContent=me.oxygen<=0?'탈락까지 '+Math.max(0,DIVE.GRACE-me.empty).toFixed(1)+'초 · 공기방울 필요':me.boosting?'부스트 사용 중':me.oxygen>=DIVE.BOOST_MIN?'부스트 가능':'부스트 산소 부족';
  $('play').classList.toggle('low',me.alive&&me.oxygen<=DIVE.LOW);
  $('oxygen-value').parentElement.parentElement.hidden=!me.alive;
  $('spectator').hidden=me.alive;$('watching').textContent=focus.name;$('touch-boost').hidden=!me.alive;
  if(me.alive&&me.oxygen<=DIVE.LOW&&s.time-lastWarning>3){DiveAudio.warning();lastWarning=s.time;}
  drawMap(s,focus);
}
function render(now) {
  if(phase!=='playing'||!snapshots.length)return;
  const s=interpolate(now),me=s.players.find(p=>p.id===ownId);if(!me)return;
  const focus=me.alive?me:s.players.find(p=>p.id===targetId&&p.alive)||s.players.find(p=>p.alive)||me;
  targetId=focus.id;
  const dt=Math.min(.1,(now-lastFrame)/1000);lastFrame=now;
  const blend=camera.initialized?1-Math.exp(-dt*8):1;camera.initialized=true;
  camera.x+=(focus.x-camera.x)*blend;camera.y+=(focus.y-camera.y)*blend;
  ctx.fillStyle='#061724';ctx.fillRect(0,0,viewWidth,viewHeight);
  ctx.save();ctx.translate(viewWidth/2,viewHeight/2);ctx.scale(zoom,zoom);ctx.translate(-camera.x,-camera.y);
  ctx.imageSmoothingEnabled=false;ctx.drawImage(reef,0,0,DIVE.WIDTH,DIVE.HEIGHT);
  ctx.strokeStyle='#e67e7d';ctx.lineWidth=3;ctx.setLineDash([12,11]);ctx.strokeRect(1,1,DIVE.WIDTH-2,DIVE.HEIGHT-2);ctx.setLineDash([]);
  const t=now/1000;
  for(let i=0;i<85;i++){
    const x=(i*191.3+t*(3+i%6))%DIVE.WIDTH,y=(i*239.1+DIVE.HEIGHT-t*(2+i%3)%DIVE.HEIGHT)%DIVE.HEIGHT;
    ctx.fillStyle='#b5ebde44';ctx.fillRect(x,y,2+i%2,1.5);
  }
  s.items.forEach(i=>drawItem(i,t));
  for(const a of s.sharks){
    if(a.phase==='charge'){
      ctx.save();ctx.translate(a.x,a.y);ctx.rotate(a.angle);ctx.strokeStyle='#ff796d';ctx.lineWidth=3;ctx.setLineDash([13,8]);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(DIVE.DASH.speed*DIVE.DASH.duration,0);ctx.stroke();ctx.restore();
    }
    Art.swimmingShark(ctx,a,t);
  }
  if(t-lastTrail>.055){
    s.players.filter(p=>p.alive&&p.boosting).forEach(p=>trails.push({x:p.x-Math.cos(p.angle)*21+(Math.random()-.5)*10,y:p.y-Math.sin(p.angle)*21+(Math.random()-.5)*10,born:t}));
    lastTrail=t;
  }
  while(trails.length && t-trails[0].born>.7)trails.shift();
  for(const b of trails){const age=t-b.born;ctx.strokeStyle='rgba(223,255,251,'+Math.max(0,.8-age)+')';ctx.beginPath();ctx.arc(b.x,b.y-age*13,2+age*6,0,7);ctx.stroke();}
  for(const p of s.players){
    if(!p.alive)continue;
    if(p.id===ownId){ctx.strokeStyle='#81ece787';ctx.lineWidth=1.2;ctx.beginPath();ctx.ellipse(p.x,p.y,29,26,0,0,7);ctx.stroke();}
    Art.diver(ctx,p,t);
    ctx.font='bold 13px "Malgun Gothic",sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#0c2334';ctx.fillStyle=p.id===ownId?'#aaffef':'#dfedf0';ctx.strokeText(p.name,p.x,p.y-33);ctx.fillText(p.name,p.x,p.y-33);
  }
  ctx.restore();
  if(now-lastHud>80){hud(s,me,focus);lastHud=now;}
  frameId=requestAnimationFrame(render);
}
