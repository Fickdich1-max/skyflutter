/* SkyFlutter: Bamboo Run - Clean Aero Edition */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: true });
const dpr = Math.max(1, window.devicePixelRatio || 1);
let W=0, H=0;
function resize(){ W = canvas.clientWidth * dpr; H = canvas.clientHeight * dpr; canvas.width = W; canvas.height = H; }
addEventListener('resize', resize); resize();

const state = { running:false, started:false, dead:false, t:0, score:0, coins:0, best:0 };
const ui = {
  score: document.getElementById('score'),
  coins: document.getElementById('coins'),
  menu: document.getElementById('menu'),
  gameover: document.getElementById('gameover'),
  play: document.getElementById('play'),
  retry: document.getElementById('retry'),
  finalScore: document.getElementById('finalScore'),
  spinWrap: document.getElementById('spin'),
  spinBtn: document.getElementById('spinBtn'),
  spinResult: document.getElementById('spinResult')
};

// Local storage
const LS = {
  load(){ try{ const d = JSON.parse(localStorage.getItem('sf_data')||'{}'); state.coins = d.coins||0; state.best=d.best||0; const lastSpin=d.lastSpin||0; this.lastSpin=lastSpin; }catch{} ui.coins.textContent = state.coins; },
  save(){ localStorage.setItem('sf_data', JSON.stringify({ coins: state.coins, best: state.best, lastSpin: this.lastSpin || 0 })); },
  lastSpin: 0
}; LS.load();

// Spin wheel (variable reward)
function canSpinToday(){
  const nowDay = Math.floor(Date.now()/(24*3600*1000));
  return LS.lastSpin !== nowDay;
}
function doSpin(){
  const reward = Math.floor(5 + Math.random()*46); // 5–50
  state.coins += reward;
  ui.coins.textContent = state.coins;
  ui.spinResult.textContent = `Glückwunsch! +${reward} 💎`;
  LS.lastSpin = Math.floor(Date.now()/(24*3600*1000));
  LS.save();
  ui.spinBtn.disabled = true;
}
if(!canSpinToday()) { ui.spinBtn.disabled = true; ui.spinResult.textContent = "Morgen wieder drehen!"; }
ui.spinBtn.addEventListener('click', doSpin);

// Input
let pressed = false;
canvas.addEventListener('pointerdown', e => { pressed = true; if(!state.started) startGame(); });
addEventListener('pointerup', ()=>pressed=false);
addEventListener('keydown', (e)=>{ if(e.code==='Space' || e.code==='ArrowUp'){ pressed=true; }});
ui.play.addEventListener('click', startGame);
ui.retry.addEventListener('click', () => { reset(); startGame(true); });

// Assets
// Bird frames for flap animation
const birdFrames = [new Image(), new Image(), new Image()];
birdFrames[0].src = 'assets/bird.png';
birdFrames[1].src = 'assets/bird_flap_up.png';
birdFrames[2].src = 'assets/bird_flap_down.png';

// Game entities
class Bird{
  constructor(){
    this.x=W*0.28; this.y=H*0.5; this.vy=0; this.r=18*dpr; this.alive=true;
    this.frame=0; this.animT=0;
  }
  flap(){
    // strong, responsive flap
    const FLAP = -560*dpr;
    // reset downward velocity for crisp feel
    this.vy = Math.min(this.vy, 0) + FLAP;
    this.animT = 0.16; // show wing up -> wing down -> idle
    this.frame = 1;
  }
  update(dt){
    const GRAV = 1200*dpr; // slightly higher gravity for snappy feel
    if(pressed){ this.flap(); pressed=false; }
    this.vy += GRAV*dt;
    this.y += this.vy*dt;
    // keep inside top/bottom
    if(this.y<0){ this.y=0; this.vy=0; }
    if(this.y>H){ this.alive=false; }
    // animate wings
    if(this.animT>0){
      this.animT -= dt;
      if(this.animT>0.08) this.frame = 1;
      else if(this.animT>0.02) this.frame = 2;
      else this.frame = 0;
    } else this.frame = 0;
  }
  draw(){
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.18)';
    ctx.shadowBlur = 12*dpr;
    // slight tilt by velocity
    const tilt = Math.max(-35, Math.min(35, this.vy*0.06));
    ctx.translate(this.x, this.y);
    ctx.rotate(tilt * Math.PI/180);
    const img = birdFrames[this.frame];
    const w = 64*dpr, h = 56*dpr;
    ctx.drawImage(img, -w/2, -h/2, w, h);
    ctx.restore();
  }
  bounds(){ return {x:this.x, y:this.y, r:this.r}; }
}
class Bamboo{
  constructor(x){
    this.x=x; this.w=80*dpr; this.gapH = rnd(160, 220)*dpr;
    this.gapY = rnd(H*0.25, H*0.75);
    this.scored=false;
    this.type = Math.random()<0.55 ? 'bamboo' : 'tree';
    // gem positioned in the gap
    this.gem = {x:0, y:this.gapY, collected:false};
  }
  update(dt, speed){ this.x -= speed*dt; this.gem.x = this.x + this.w*0.5; }
  off(){ return this.x + this.w < -40*dpr; }
  collide(b){
    const r=b.r;
    // Top rect: (this.x, 0, this.w, this.gapY - this.gapH/2)
    // Bottom rect: (this.x, this.gapY + this.gapH/2, this.w, H - ...)
    if(circleRect(b.x,b.y,r, this.x,0,this.w,this.gapY - this.gapH/2)) return true;
    if(circleRect(b.x,b.y,r, this.x,this.gapY + this.gapH/2,this.w, H-(this.gapY + this.gapH/2))) return true;
    return false;
  }
  draw(){
    const x=this.x, w=this.w, gy=this.gapY, gh=this.gapH;
    if(this.type==='bamboo'){
      drawBamboo(x, 0, w, gy - gh/2);
      drawBamboo(x, gy + gh/2, w, H-(gy+gh/2));
    }else{
      drawTree(x, 0, w, gy - gh/2);
      drawTree(x, gy + gh/2, w, H-(gy+gh/2));
    }
    // gem in gap (collectible)
    if(!this.gem.collected){
      const got = drawGem(this.gem.x, this.gem.y);
      if(got){ this.gem.collected = true; }
    }
  }
}

class Cloud{
  constructor(){
    this.x=W + rnd(0, W*0.5);
    this.y=rnd(H*0.1, H*0.7);
    this.vx = -rnd(20,60)*dpr;
    this.storm = Math.random()<0.25; // thundercloud ~25%
    this.t=0;
  }
  update(dt){ this.x += this.vx*dt; this.t+=dt; }
  off(){ return this.x < -200*dpr; }
  draw(){
    drawCloud(this.x, this.y, this.storm?1:0);
    if(this.storm && Math.sin(this.t*2)>0.95){
      // draw lightning bolt
      drawLightning(this.x-10*dpr, this.y+30*dpr, this.y+H*0.9);
      // collision if near bird x
      if(Math.abs(this.x - bird.x) < 30*dpr && bird.y > this.y+40*dpr) bird.alive=false;
    }
  }
}

const bird = new Bird();
let tubes = [];
let clouds = [];
let spawnT=0;

// Helpers
function circleRect(cx,cy,cr, rx,ry,rw,rh){
  // clamp point to rect
  const nx = Math.max(rx, Math.min(cx, rx+rw));
  const ny = Math.max(ry, Math.min(cy, ry+rh));
  const dx = cx-nx, dy=cy-ny;
  return dx*dx+dy*dy < cr*cr;
}

function drawCloud(x,y,storm=0){
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = storm? '#b8c6d6' : '#ffffff';
  ctx.shadowColor = 'rgba(100,150,200,.25)';
  ctx.shadowBlur = 20*dpr;
  const r=22*dpr;
  ctx.beginPath();
  for(let i=-2;i<=2;i++){
    ctx.arc(x+i*20*dpr, y + (i%2?0: -6*dpr), r + (i==0?6*dpr:0), 0, Math.PI*2);
  }
  ctx.fill();
  ctx.restore();
}

function drawLightning(x, y1, y2){
  ctx.save();
  ctx.strokeStyle = '#fffba1';
  ctx.lineWidth = 6*dpr;
  ctx.shadowColor = '#ffe66b';
  ctx.shadowBlur = 24*dpr;
  ctx.beginPath();
  let y=y1;
  ctx.moveTo(x,y);
  while(y<y2){
    x += (Math.random()<0.5?-1:1)*10*dpr;
    y += rnd(20,40)*dpr;
    ctx.lineTo(x,y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawBamboo(x,y,w,h){
  ctx.save();
  ctx.fillStyle = '#8fd255';
  ctx.shadowColor = 'rgba(40,120,40,.2)';
  ctx.shadowBlur = 20*dpr;
  ctx.fillRect(x,y,w,h);
  ctx.strokeStyle='#6ab23a'; ctx.lineWidth=4*dpr;
  for(let yy=y+20*dpr; yy<y+h; yy+=32*dpr){
    ctx.beginPath(); ctx.moveTo(x,yy); ctx.lineTo(x+w,yy); ctx.stroke();
  }
  ctx.restore();
}
function drawTree(x,y,w,h){
  ctx.save();
  // Trunk with gradient
  const g = ctx.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,'#c79a6b'); g.addColorStop(1,'#a87a4c');
  ctx.fillStyle = g;
  const trunkW = w*0.42;
  ctx.shadowColor = 'rgba(90,50,20,.25)';
  ctx.shadowBlur = 18*dpr;
  ctx.fillRect(x + (w-trunkW)/2, y, trunkW, h);

  // Canopy blobs left & right to look like real trees
  const leaf = (cx, cy, rx, ry, color)=>{
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI*2);
    ctx.fill();
  };
  for(let yy=y; yy<y+h; yy+=34*dpr){
    const colBase = '#69c66a', colLight = '#79d97a';
    leaf(x + w*0.15, yy+6*dpr, w*0.42, 18*dpr, colLight);
    leaf(x + w*0.85, yy+12*dpr, w*0.42, 18*dpr, colBase);
  }
  ctx.restore();
}

function drawGem(x,y){
  // draw
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(dpr,dpr);
  ctx.shadowColor='rgba(50,150,255,.35)'; ctx.shadowBlur=14;
  const c1 = '#5fd2ff', c2='#3bb7ff';
  // diamond
  ctx.beginPath();
  ctx.moveTo(0,-11); ctx.lineTo(11,0); ctx.lineTo(0,11); ctx.lineTo(-11,0); ctx.closePath();
  const grad = ctx.createLinearGradient(-11, -11, 11, 11);
  grad.addColorStop(0,c1); grad.addColorStop(1,c2);
  ctx.fillStyle = grad; ctx.fill();
  ctx.restore();
  // collision/collect
  const dx = bird.x - x, dy = bird.y - y;
  if(dx*dx + dy*dy < (bird.r*bird.r)){ state.coins+=1; ui.coins.textContent=state.coins; LS.save(); return true; }
  return false;
}

// Parallax background mountains
function drawBackground(t){
  ctx.save();
  // gradient sky overlay shimmer
  const grad = ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'rgba(255,255,255,.0)');
  grad.addColorStop(1,'rgba(255,255,255,.1)');
  ctx.fillStyle=grad;
  ctx.fillRect(0,0,W,H);
  // sun
  const sunX = W*0.8, sunY = H*0.18;
  ctx.beginPath();
  ctx.fillStyle='#ffecb3';
  ctx.shadowColor='#ffd36e'; ctx.shadowBlur=60*dpr;
  ctx.arc(sunX,sunY, 40*dpr, 0, Math.PI*2); ctx.fill();
  ctx.restore();
}

// Main loop
let last=0;
function loop(ts){
  if(!state.running) return;
  if(!last) last=ts;
  const dt = Math.min(0.033, (ts-last)/1000); last=ts;
  state.t += dt;
  // update
  bird.update(dt);
  const speed = 180*dpr;
  spawnT -= dt;
  if(spawnT<=0){
    tubes.push(new Bamboo(W + 20*dpr));
    spawnT = 1.2 + Math.random()*0.35;
  }
  for(const t of tubes) t.update(dt, speed);
  tubes = tubes.filter(t=>!t.off());
  // clouds
  if(Math.random()<0.015) clouds.push(new Cloud());
  for(const c of clouds) c.update(dt);
  clouds = clouds.filter(c=>!c.off());

  // scoring & collisions
  for(const t of tubes){
    if(!t.scored && t.x + t.w < bird.x){ t.scored=true; state.score++; ui.score.textContent=state.score; }
    if(t.collide(bird.bounds())) bird.alive=false;
  }
  // draw
  ctx.clearRect(0,0,W,H);
  drawBackground(state.t);
  for(const c of clouds) c.draw();
  for(const t of tubes) t.draw();
  bird.draw();

  if(!bird.alive){ return endGame(); }
  requestAnimationFrame(loop);
}

function startGame(){
  ui.menu.classList.add('hidden');
  ui.gameover.classList.add('hidden');
  reset();
  state.running=true; state.started=true; requestAnimationFrame(loop);
}
function reset(){
  state.running=false; state.dead=false; state.score=0; ui.score.textContent=0;
  tubes.length=0; clouds.length=0; spawnT=0; last=0;
  bird.x=W*0.28; bird.y=H*0.5; bird.vy=0; bird.alive=true;
}
function endGame(){
  state.running=false; state.dead=true;
  state.best = Math.max(state.best, state.score);
  ui.finalScore.textContent = `${state.score} (Best: ${state.best})`;
  ui.gameover.classList.remove('hidden');
  LS.save();
  // Placeholder: Here trigger an interstitial ad (AdMob/Unity) on real mobile build.
}

