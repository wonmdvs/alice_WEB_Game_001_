'use strict';
const Art = (() => {
  function poly(c, color, pts) {
    c.fillStyle = color; c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath(); c.fill();
  }
  function rect(c, color, x, y, w, h) { c.fillStyle = color; c.fillRect(x, y, w, h); }
  function rng(seed) {
    return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  }
  const glyphs = {
    D: ['11110','11111','11011','11011','11011','11111','11110'],
    E: ['11111','11111','11000','11110','11000','11111','11111'],
    P: ['11110','11111','11011','11111','11110','11000','11000'],
    I: ['1111','1111','0110','0110','0110','1111','1111'],
    V: ['11011','11011','11011','11011','11011','01110','00100']
  };
  function title() {
    const c = document.querySelector('#title-art').getContext('2d');
    const pixels = [];
    let offset = 0;
    for (const [n, char] of [...'DEEP DIVE'].entries()) {
      if (char === ' ') { offset += 12; continue; }
      const g = glyphs[char];
      g.forEach((row, y) => [...row].forEach((bit, x) => {
        if (bit === '1') pixels.push({ x: offset + x * 7 + Math.floor((6 - y) * .8), y: 2 + y * 6, second: n > 3 });
      }));
      offset += g[0].length * 7 + 7;
    }
    for (const p of pixels) rect(c, p.second ? '#156477' : '#416677', p.x + 1, p.y + 5, 7, 6);
    for (const p of pixels) rect(c, p.second ? (p.y < 20 ? '#81fae9' : '#59e3d9') : (p.y < 20 ? '#f3fcf7' : '#d8eae6'), p.x, p.y, 7, 6);
  }

  // Side-view reef shark, drawn facing left. All facets share the same silhouette in the lobby and the world.
  function shark(c, x, y, scale, rotation, tail = 0, variant = 'patrol') {
    c.save(); c.translate(Math.round(x),Math.round(y)); c.rotate(rotation); c.scale(scale,scale);
    const back = variant === 'dash' ? '#68738a' : variant === 'hunter' ? '#505c85' : '#44728e';
    const lit = variant === 'hunter' ? '#7983aa' : '#7599aa';
    const fin = '#2b506b', shade = '#294b64';
    c.save(); c.translate(63,0); c.scale(1 + .035 * tail,1); c.rotate(.045 * tail);
    poly(c,fin,[-2,-3,9,-5,15,-14,26,-29,34,-36,32,-22,24,-5,18,1,24,9,31,23,21,18,10,9,-3,5]);
    poly(c,lit,[9,-5,19,-20,34,-36,31,-27,21,-11,16,-2]);
    poly(c,'#97b9c6',[21,-20,27,-30,34,-36,31,-30]);
    poly(c,'#769aa9',[15,5,22,11,31,23,23,18]); c.restore();
    poly(c,fin,[1,7,23,17,46,31,36,31,12,23,-2,16]);
    poly(c,back,[-19,-11,-9,-23,-4,-40,0,-43,7,-36,13,-23,23,-11]);
    poly(c,'#88a9b9',[-19,-11,-10,-24,-4,-40,0,-43,-2,-34,-8,-19]);
    poly(c,'#52768b',[0,-43,7,-36,13,-23,18,-17,4,-23]);
    poly(c,back,[34,-7,43,-17,45,-10,50,-6]);
    poly(c,shade,[35,7,46,17,44,9]);
    poly(c,back,[-88,5,-85,1,-75,-5,-65,-11,-49,-16,-28,-18,-5,-18,17,-15,34,-10,51,-5,67,-4,76,-6,73,1,69,5,53,6,34,11,13,17,-9,21,-29,23,-45,22,-58,20,-67,16,-77,15,-84,12]);
    poly(c,lit,[-88,5,-75,-5,-64,-11,-50,-16,-30,-18,-9,-18,12,-15,25,-12,5,-12,-12,-13,-28,-11,-50,-11,-68,-6]);
    poly(c,'#9abac6',[-76,-4,-63,-12,-49,-16,-30,-18,-19,-18,-30,-15,-51,-13,-62,-9]);
    poly(c,'#648b9e',[-84,3,-68,-6,-47,-10,-31,-10,-40,-7,-53,-6,-64,-1]);
    poly(c,'#547f97',[-55,-2,-40,-8,-17,-12,-4,-10,-25,-7,-38,1]);
    poly(c,'#3b6882',[-8,-11,11,-13,35,-9,53,-4,68,-3,59,0,40,-1,25,-5,7,-4]);
    poly(c,'#305a75',[-5,5,17,0,30,0,53,2,68,0,64,4,44,6,23,12,0,15]);
    poly(c,'#a6c2c7',[-87,6,-79,6,-71,4,-63,4,-58,7,-47,9,-42,6,-35,7,-30,5,-22,8,-12,7,-3,9,7,8,20,6,38,5,56,3,69,2,67,5,47,7,30,12,11,18,-10,21,-29,23,-46,22,-58,20,-70,15,-79,14,-85,11]);
    poly(c,'#c3d7d4',[-85,7,-75,8,-60,10,-48,12,-42,10,-33,12,-16,11,-7,12,6,11,-9,18,-32,20,-50,18,-68,14,-80,12]);
    // Tapered jaw, pale teeth and dark gill slits.
    poly(c,'#213747',[-78,11,-72,12,-64,12,-57,11,-50,9,-44,7,-48,14,-55,17,-64,17,-71,15]);
    poly(c,'#785963',[-68,15,-60,15,-50,12,-55,16,-64,17]);
    for (let i=0;i<7;i++) {
      const tx=-72+i*3.4, ty=i<3?12:12-(i-2)*.78;
      poly(c,'#e3eee7',[tx,ty,tx+2.8,ty-.3,tx+1.7,ty+2.5]);
    }
    for(let i=0;i<4;i++) {
      const gx=-31+i*3.6;
      poly(c,'#345971',[gx,0-i*.5,gx+2,2,gx+1,7,gx-1,9,gx,4]);
    }
    poly(c,'#182f41',[-68,0,-65,-2,-61,-2,-60,1,-62,3,-66,3]);
    rect(c,'#f7d39b',-66,0,3,2);rect(c,'#142839',-64,0,1,2);
    rect(c,'#355771',-81,4,2,1);
    poly(c,shade,[-12,8,-5,8,7,19,20,31,29,37,28,40,17,37,4,31,-11,21,-18,13]);
    poly(c,'#7699a9',[-17,10,-10,10,0,20,17,33,29,38,28,40,17,37,3,30,-9,23]);
    poly(c,'#4e748a',[-12,8,-4,8,8,19,21,33,29,37,20,34,4,24]);
    c.restore();
  }

  function reef(c, w, h, random, color, baseline, amp) {
    const pts=[0,h,0,baseline]; let height=baseline;
    for(let x=0;x<w+12;x+=8){
      height=baseline + Math.sin(x*.023+.7)*amp + Math.cos(x*.043)*amp*.36 + (random()-.5)*amp*.5;
      pts.push(x,Math.round(height),x+4,Math.round(height));
    }
    pts.push(w,h);poly(c,color,pts);
  }
  function coral(c,x,y,length,color,seed,lean=0) {
    const rand=rng(seed);
    function branch(px,py,len,angle,depth){
      if(len<2)return;
      const n=Math.ceil(len/3);let ax=px,ay=py;
      for(let i=0;i<n;i++){
        angle+=(rand()-.49)*.42;
        ax+=Math.cos(angle)*2.1;ay+=Math.sin(angle)*2.7;
        const size=depth===0?3:depth===1?2:1.5;
        rect(c,color,Math.round(ax),Math.round(ay),size,size+1);
        if(depth<3 && i>1 && (i+depth)%3===0)branch(ax,ay,len*(.38+rand()*.22),angle+(i%2?1:-1)*(.56+rand()*.44),depth+1);
      }
    }
    branch(x,y,length,-Math.PI/2+lean,0);
  }
  function fish(c,x,y,s,col) {
    poly(c,col,[x-4*s,y,x-2*s,y-1.5*s,x+1*s,y-1.5*s,x+3*s,y,x+s,y+s,x-s,y+1.5*s]);
    poly(c,col,[x+2*s,y,x+5*s,y-2*s,x+5*s,y+2*s]);
  }
  function banner() {
    const el=document.querySelector('#ocean-art'), bounds=el.getBoundingClientRect();
    if(!bounds.width)return;
    const w=Math.round(bounds.width/2),h=Math.round(bounds.height/2);
    el.width=w;el.height=h;
    const c=el.getContext('2d'),rand=rng(7301);
    const g=c.createLinearGradient(0,0,w*.4,h*1.2);g.addColorStop(0,'#0b2d46');g.addColorStop(.48,'#155267');g.addColorStop(1,'#103850');c.fillStyle=g;c.fillRect(0,0,w,h);
    const glow=c.createRadialGradient(w*.74,-h*.20,0,w*.74,-h*.2,w*.58);
    glow.addColorStop(0,'#62d3c9af');glow.addColorStop(.48,'#238e9469');glow.addColorStop(1,'#0c304600');c.fillStyle=glow;c.fillRect(0,0,w,h);
    for(let i=0;i<21;i++){
      const x=rand()*w,b=3+rand()*24,end=h*(.3+rand()*.7);
      const glow=c.createLinearGradient(x,0,x-45,end);glow.addColorStop(0,'#a7fff125');glow.addColorStop(1,'#8cfff000');
      poly(c,glow,[x,0,x+b,0,x+b-end*.53,end,x-end*.57,end]);
    }
    for(let i=0;i<62;i++){
      const x=rand()*w,y=rand()*h*.11;
      rect(c,'#a2f3dc18',x|0,y|0,3+rand()*22,1);
    }
    reef(c,w,h,rand,'#154957',h*.79,h*.12);
    for(let i=0;i<48;i++)coral(c,rand()*w,h*.91,9+rand()*25,'#174a57',i*314+3);
    reef(c,w,h,rand,'#123b4b',h*.89,h*.12);
    for(let i=0;i<45;i++){
      const bx=w*(.38+rand()*.63), by=h*(.10+rand()*.38);
      if ((bx>w*.60 && bx<w*.85) || rand()<.27) continue;
      fish(c,bx,by,.45+rand()*.55,'#174f5dac');
    }
    for(let i=0;i<170;i++){
      const x=rand()*w,y=rand()*h;
      rect(c,rand()<.25?'#a4e5de7d':'#82d1cb44',Math.round(x),Math.round(y),rand()<.13?2:1,1);
    }
    const mobile=bounds.width<500, narrow=bounds.width<660;
    const scale=Math.min(h/(mobile?146:narrow?94:93),w/(mobile?248:narrow?280:390));
    shark(c,w*(mobile?.59:narrow?.79:.728),h*(mobile?.648:narrow?.55:.49),scale,-.105,.7);
    const bases=[.008,.037,.074,.10,.37,.43,.49,.69,.76,.865,.92,.95,.98];
    bases.forEach((v,i)=>{
      const len=(i<4||i>8?19:8)+rand()*18;
      coral(c,w*v,h-1,len,['#2a6268','#32676c','#596281','#57627b'][i%4],i*816+11,(rand()-.5)*.6);
    });
    reef(c,w,h,rand,'#0a2938',h*.97,h*.055);
    for(let i=0;i<28;i++){
      const x=w*(.65+rand()*.36), y=h*(.88+rand()*.15);
      poly(c,['#244353','#304d5d','#233c4e'][i%3],[x-6,y+3,x-3,y-2,x+2,y-3,x+6,y,x+7,y+3]);
    }
    for(const [x,len,col,seed,angle] of [[.0,44,'#236068',21,.22],[.03,27,'#39656d',4,-.42],[.99,56,'#316876',18,-.17],[.96,28,'#766482',19,-.4],[.87,19,'#676180',10,.2],[.91,26,'#477a7b',40,-.19]]){
      coral(c,w*x,h+2,len,col,seed,angle);
    }
    for(let i=0;i<17;i++){
      const x=Math.floor(w*(.44+rand()*.55)),y=Math.floor(rand()*h),s=rand()<.5?2:3;
      c.strokeStyle='#a4e5e04d';c.lineWidth=.7;c.beginPath();c.arc(x,y,s,0,Math.PI*2);c.stroke();rect(c,'#d3f8ee99',x-1,y-s,2,1);
    }
  }

  // Palette-indexed pixel sprites keep the portrait and equipment crisp at all screen sizes.
  function sprite(c, rows, palette, x, y, size=1) {
    rows.forEach((row,iy)=>[...row].forEach((p,ix)=>{if(palette[p])rect(c,palette[p],x+ix*size,y+iy*size,size,size);}));
  }
  const portraitRows=[
    '        ddddd       ','      ddhhhhhd      ','     dhhhccchcd     ','    dhhccccccchd  d ',
    '    dhcdddddddcd dk ','   dhddtttttttdd dk ','   dhdwwwwbbbtbd dk ','   dcdwwbbbbbtbd dk ',
    '   dcdwbbbbbbtbd dk ','    dcddtttttdddhdk ','    dccdddddddcdkdk ','     dccckkcccdkkd  ',
    '     ddkksskkddkd   ','   ddcckksskkccdd   ','  dchckkcckckccchd  ','  dccdkbcckckdcccd  ',
    '  dckdkbcckckdkckd  ','  dkkdkbddddkdkkkd  ','  dssdkbkkkbkdsssd  ','   dd dccccc ddd    ',
    '      dkcdckd       ','      dkcdckd       ','      dkkdkkd       ','      dssddssd      ',
    '     dcccd dccd     ','   ddccccd dcccdd   ','   dkkkdd  dkkkdd   '
  ];
  function portrait(color) {
    const el=document.querySelector('#diver-portrait'),c=el.getContext('2d');
    c.clearRect(0,0,el.width,el.height);
    const shade = tone(color,.58),light=tone(color,1.32);
    rect(c,'#08192599',28,96,59,3);rect(c,'#1e3a4d',34,94,48,3);
    sprite(c,portraitRows,{d:'#102130',k:'#304859',h:light,c:color,s:'#91a8ad',t:'#58828c',w:'#d7ffec',b:'#70d9e0'},24,9,3.1);
    rect(c,shade,47,17,6,2);rect(c,'#f3f5de',49,13,10,2);
    [[82,31,3],[88,21,2],[84,10,1.4]].forEach(([x,y,r])=>{c.strokeStyle='#78c6ceaa';c.lineWidth=1;c.beginPath();c.arc(x,y,r,0,7);c.stroke();rect(c,'#c0e7e4',x-1,y-r,1.5,1);});
  }
  function tone(hex,k){return 'rgb('+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(hex.slice(i,i+2),16)*k))).join(',')+')';}
  function diver(c,p,t) {
    c.save();c.translate(p.x,p.y);c.rotate(p.angle);
    const wig=Math.sin(t*8+p.x*.02)*(p.boosting?5:2.2);
    poly(c,'#182f44',[-7,-6,-19,-9+wig,-25,-8+wig,-24,-4+wig,-12,-1]);
    poly(c,p.color,[-16,-8+wig,-23,-11+wig,-28,-10+wig,-27,-6+wig,-19,-4+wig]);
    poly(c,'#24394b',[-6,5,-18,10-wig,-24,9-wig,-23,4-wig,-11,1]);
    poly(c,p.color,[-16,8-wig,-23,11-wig,-28,10-wig,-27,6-wig,-19,4-wig]);
    poly(c,tone(p.color,.72),[-11,-7,-5,-10,3,-9,8,-5,8,5,3,9,-7,9,-12,5]);
    rect(c,'#b1ced0',-12,-4,13,8);rect(c,'#476b7b',-8,-4,3,8);
    poly(c,p.color,[0,-8,4,-11,11,-10,16,-6,17,4,12,9,4,10,0,6]);
    poly(c,'#192e40',[9,-8,14,-6,17,-3,17,5,12,8,10,6]);
    poly(c,'#8cebe8',[11,-6,14,-4,15,0,14,5,12,5]);
    rect(c,'#eefdef',11,-6,2,4);c.restore();
  }

  function swimmingShark(c,s,t) {
    const palettes={patrol:['#789eae','#426982','#b8d2ce'],dash:['#ac8d8d','#725967','#dec8b4'],hunter:['#8f87aa','#565473','#c2bcd1']};
    const [skin,dark,light]=palettes[s.type],beat=Math.sin(t*(s.phase==='dash'?14:6)+s.id),swing=beat*5;
    c.save();c.translate(s.x,s.y);c.rotate(s.angle);if(s.type==='hunter')c.scale(1.12,1.12);
    c.save();c.translate(2,4);
    poly(c,'#071e342e',[-42,0,-21,-6,0,-11,23,-9,37,-3,39,1,29,7,4,12,-12,9,-28,5]);c.restore();
    // The tail flexes at the narrow peduncle and each pectoral fin banks slightly.
    poly(c,dark,[-29,-3,-42+swing*.1,-3+swing,-55,-16+swing,-53,-6+swing,-48,1+swing,-55,14+swing,-48,11+swing,-40,5+swing,-29,4]);
    poly(c,skin,[-43,0+swing,-53,-13+swing,-55,-16+swing,-52,-6+swing,-47,2+swing,-52,10+swing,-45,5+swing]);
    for(const sign of [-1,1]){
      c.save();c.scale(1,sign);
      poly(c,dark,[10,6,5,16,-13,29+beat,-17,29+beat,-9,16,-10,8]);
      poly(c,skin,[10,7,5,15,-12,27+beat,-8,18,-3,11]);
      poly(c,dark,[-20,4,-30,11,-30,8,-25,2]);c.restore();
    }
    poly(c,skin,[-43,swing-2,-26,-4,-12,-8,1,-12,16,-12,27,-9,34,-5,38,-1,38,2,31,7,17,11,2,12,-10,10,-25,5,-43,swing+2]);
    poly(c,light,[-24,-4,-12,-8,1,-12,16,-12,27,-9,35,-4,30,-5,16,-9,2,-9,-10,-6]);
    poly(c,dark,[-39,swing+1,-19,1,-2,4,20,5,34,2,29,6,17,10,2,11,-12,8,-27,4]);
    poly(c,'#aec2c288',[-11,0,1,-3,15,-3,22,-1,7,-1]);
    poly(c,dark,[6,-1,-3,-3,-20,-5,-15,0,-5,2]);poly(c,light,[6,-1,-3,-3,-20,-5,-16,-3,-3,-1]);
    for(let i=0;i<3;i++){const x=9+i*3;poly(c,dark,[x,-8,x+1,-8,x+2,-4,x+1,-5]);}
    rect(c,'#132d40',27,-6,3,2);rect(c,'#f7d1a0',28,-6,1,1);rect(c,'#1a3346',27,5,3,1.5);
    c.restore();
  }

  function lobbyIcons() {
    const logo=document.querySelector('#brand-mark').getContext('2d');
    sprite(logo,['           aa    ','          aaa    ','        aaaaa    ','       aaaaaa    ','     aaaaaaaa    ','    aaaaaaaab    ','  aaaaaaaabbb    ',' aaaaaaabbbba    ','aaabbbbbbbaaa aa ',' bbbaaaaaaaa aab ','   aaaaa       b '],{a:'#6aeee0',b:'#269baf'},0,3,2);
    document.querySelectorAll('[data-icon]').forEach(el=>{
      const c=el.getContext('2d'),type=el.dataset.icon;
      if(type==='boost'){
        poly(c,'#ab583f',[18,3,27,3,21,13,28,13,11,31,14,20,7,20]);poly(c,'#ff9c64',[17,1,26,1,20,11,27,11,12,27,15,17,7,17]);poly(c,'#ffda9d',[17,1,21,1,13,13,9,15]);
      } else if(type==='move'){
        for(const [x,y,r] of [[17,7,0],[17,24,Math.PI],[7,16,-Math.PI/2],[27,16,Math.PI/2]]){
          c.save();c.translate(x,y);c.rotate(r);poly(c,'#77dad7',[-5,2,0,-4,5,2,2,2,2,5,-2,5,-2,2]);c.restore();
        }
      } else if(type==='air'){
        sprite(c,['   aa   ','  abba  ',' abwwba ',' abbcba ','  abba  ','   aa   '],{a:'#52abae',b:'#3a809a',w:'#c8f8e9',c:'#68d6db'},0,9,2);
        sprite(c,['  aa ',' abba',' awba','  aa '],{a:'#61b4bd',b:'#326884',w:'#caeee3'},18,2,2);
        rect(c,'#8dd3d4',23,19,3,3);
      } else {
        poly(c,'#665584',[2,16,3,12,7,12,9,10,14,14,20,12,24,10,29,12,31,17,27,23,20,27,12,27,6,23]);
        poly(c,'#ab88c9',[3,15,9,17,15,19,25,17,31,14,29,20,20,25,12,24,6,21]);
        poly(c,'#eac9e3',[10,16,10,11,13,7,19,7,23,11,23,16,19,19,14,19]);
        rect(c,'#fff4df',13,9,6,3);rect(c,'#e0aaca',15,17,6,2);
      }
    });
  }
  return { title, banner, portrait, lobbyIcons, swimmingShark, diver, coral, rng, poly };
})();
