import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const app = document.getElementById('app');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x171714);
scene.fog = new THREE.FogExp2(0x171714, 0.018);

const camera = new THREE.PerspectiveCamera(34, innerWidth/innerHeight, 0.1, 100);
camera.position.set(0, 11.5, 10.5);

const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.08;
app.prepend(renderer.domElement);

const controls=new OrbitControls(camera,renderer.domElement);
controls.enableDamping=true; controls.dampingFactor=.055;
controls.target.set(0,-.15,0); controls.minDistance=9; controls.maxDistance=20;
controls.minPolarAngle=.55; controls.maxPolarAngle=1.42;
controls.enablePan=false;

scene.add(new THREE.HemisphereLight(0xded7c7,0x25231f,1.15));
const key=new THREE.DirectionalLight(0xffe7bd,3.2); key.position.set(-5,12,7); key.castShadow=true;
key.shadow.mapSize.set(2048,2048); key.shadow.camera.left=-8;key.shadow.camera.right=8;key.shadow.camera.top=8;key.shadow.camera.bottom=-8;
key.shadow.bias=-0.0002; scene.add(key);
const rim=new THREE.DirectionalLight(0x8da7b3,1.1); rim.position.set(7,5,-8); scene.add(rim);

const boardGroup=new THREE.Group(); scene.add(boardGroup);
const gold=new THREE.MeshStandardMaterial({color:0xb98a4d,roughness:.25,metalness:.65});
const ivory=new THREE.MeshStandardMaterial({color:0xe6e0d3,roughness:.32,metalness:.04});
const ebony=new THREE.MeshStandardMaterial({color:0x24231f,roughness:.34,metalness:.12});
const lightSq=new THREE.MeshStandardMaterial({color:0xbab19d,roughness:.52});
const darkSq=new THREE.MeshStandardMaterial({color:0x34332e,roughness:.48});

// Table
const table=new THREE.Mesh(new THREE.CylinderGeometry(10.2,11,0.35,64),new THREE.MeshStandardMaterial({color:0x0f0f0d,roughness:.8}));
table.position.y=-1.05; table.receiveShadow=true; scene.add(table);

// Board plinth
const plinth=new THREE.Mesh(new THREE.BoxGeometry(9.4,.32,9.4),new THREE.MeshStandardMaterial({color:0x171613,roughness:.38,metalness:.15}));
plinth.position.y=-.72;plinth.receiveShadow=true;plinth.castShadow=true;boardGroup.add(plinth);
const trim=new THREE.Mesh(new THREE.BoxGeometry(9.55,.08,.09),gold); trim.position.set(0,-.51,4.73); boardGroup.add(trim);
const trim2=trim.clone();trim2.position.z=-4.73;boardGroup.add(trim2);

const sqMeshes=[];
for(let r=0;r<8;r++) for(let c=0;c<8;c++){
  const sq=new THREE.Mesh(new THREE.BoxGeometry(1.05,.12,1.05),(r+c)%2===0?lightSq:darkSq);
  sq.position.set((c-3.5)*1.08,.0,(r-3.5)*1.08); sq.receiveShadow=true; sq.userData={r,c,type:'square'};
  boardGroup.add(sq); sqMeshes.push(sq);
}

function cyl(r1,r2,h,y,mat,segments=32){const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),mat);m.position.y=y;m.castShadow=true;m.receiveShadow=true;return m}
function sphere(r,y,mat){const m=new THREE.Mesh(new THREE.SphereGeometry(r,24,16),mat);m.position.y=y;m.castShadow=true;return m}

function pieceModel(type,color){
  const g=new THREE.Group(), m=color==='w'?ivory:ebony;
  g.add(cyl(.48,.54,.12,.06,m)); g.add(cyl(.38,.46,.14,.18,m));
  if(type==='p'){g.add(cyl(.23,.31,.68,.58,m));g.add(sphere(.27,.98,m));}
  if(type==='r'){g.add(cyl(.28,.40,.72,.57,m));g.add(cyl(.43,.43,.15,1.0,m));for(let i=0;i<4;i++){const b=cyl(.12,.12,.18,1.13,m,16);b.position.x=Math.cos(i*Math.PI/2)*.33;b.position.z=Math.sin(i*Math.PI/2)*.33;g.add(b)}}
  if(type==='n'){g.add(cyl(.25,.38,.55,.50,m));const neck=cyl(.23,.31,.58,.82,m,20);neck.rotation.z=-.12;g.add(neck);const head=sphere(.31,1.11,m);head.scale.set(.75,1.1,.55);g.add(head);const ear=sphere(.09,1.36,m);ear.position.x=-.12;g.add(ear)}
  if(type==='b'){g.add(cyl(.22,.34,.78,.63,m));const body=sphere(.28,1.05,m);body.scale.y=1.45;g.add(body);g.add(sphere(.07,1.43,m));}
  if(type==='q'){g.add(cyl(.24,.38,.82,.68,m));g.add(cyl(.38,.38,.13,1.11,m));g.add(sphere(.24,1.25,m));for(let i=0;i<5;i++){const tip=sphere(.075,1.48,m);const a=i/4*Math.PI*2;tip.position.set(Math.cos(a)*.28,0,Math.sin(a)*.28);g.add(tip)}}
  if(type==='k'){g.add(cyl(.25,.39,.86,.69,m));g.add(cyl(.38,.38,.13,1.13,m));g.add(sphere(.27,1.28,m));const crossV=cyl(.065,.065,.28,1.55,m,12);g.add(crossV);const crossH=cyl(.065,.065,.22,1.55,m,12);crossH.rotation.z=Math.PI/2;g.add(crossH)}
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  return g;
}

const board=[];
for(let r=0;r<8;r++){board[r]=[];for(let c=0;c<8;c++)board[r][c]=null}
const back=['r','n','b','q','k','b','n','r'];
for(let c=0;c<8;c++){board[0][c]={type:back[c],color:'b'};board[1][c]={type:'p',color:'b'};board[6][c]={type:'p',color:'w'};board[7][c]={type:back[c],color:'w'}}
const pieces=new Map();
function placePiece(piece,r,c){const model=pieceModel(piece.type,piece.color);model.position.set((c-3.5)*1.08,.06,(r-3.5)*1.08);model.userData={piece,r,c};boardGroup.add(model);pieces.set(piece,model)}
for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c])placePiece(board[r][c],r,c);

let turn='w',selected=null,legal=[],history=[],gameOver=false;
const raycaster=new THREE.Raycaster(),mouse=new THREE.Vector2();
const highlightGroup=new THREE.Group();boardGroup.add(highlightGroup);
function clearHighlights(){while(highlightGroup.children.length)highlightGroup.remove(highlightGroup.children[0])}
function highlight(r,c,kind='legal'){const ring=new THREE.Mesh(new THREE.RingGeometry(kind==='capture'?.62:.56,.64,32),new THREE.MeshBasicMaterial({color:kind==='capture'?0xd0a96d:0xe5c98b,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.set((c-3.5)*1.08,.071,(r-3.5)*1.08);highlightGroup.add(ring);return ring}

function isInside(r,c){return r>=0&&r<8&&c>=0&&c<8}
function attacks(p,r,c){return pseudoMoves(p,r,c,true)}
function pseudoMoves(p,r,c,attacksOnly=false){const out=[],dir=p.color==='w'?-1:1,enemy=p.color==='w'?'b':'w';
  if(p.type==='p'){const rr=r+dir;if(attacksOnly){for(const dc of [-1,1])if(isInside(rr,c+dc))out.push([rr,c+dc])}else{if(isInside(rr,c)&&!board[rr][c]){out.push([rr,c]);const start=p.color==='w'?6:1,rr2=r+2*dir;if(r===start&&!board[rr2][c])out.push([rr2,c])}for(const dc of [-1,1])if(isInside(rr,c+dc)&&board[rr][c+dc]?.color===enemy)out.push([rr,c+dc])}}
  if(p.type==='n')for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]){const rr=r+dr,cc=c+dc;if(isInside(rr,cc)&&(!attacksOnly?(board[rr][cc]?.color!==p.color):board[rr][cc]?.color!==p.color))out.push([rr,cc])}
  if(p.type==='k')for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)if(dr||dc){const rr=r+dr,cc=c+dc;if(isInside(rr,cc)&&(!attacksOnly?(board[rr][cc]?.color!==p.color):true))out.push([rr,cc])}
  if(p.type==='b'||p.type==='r'||p.type==='q'){const dirs=p.type==='b'?[[1,1],[1,-1],[-1,1],[-1,-1]]:p.type==='r'?[[1,0],[-1,0],[0,1],[0,-1]]:[[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];for(const [dr,dc] of dirs){let rr=r+dr,cc=c+dc;while(isInside(rr,cc)){if(!board[rr][cc]){out.push([rr,cc]);rr+=dr;cc+=dc}else{if(board[rr][cc].color!==p.color)out.push([rr,cc]);break}}}}
  return out;
}
function findKing(color){for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c]?.type==='k'&&board[r][c].color===color)return[r,c];return null}
function inCheck(color){const k=findKing(color);if(!k)return false;const enemy=color==='w'?'b':'w';for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=board[r][c];if(p?.color===enemy&&attacks(p,r,c).some(([rr,cc])=>rr===k[0]&&cc===k[1]))return true}return false}
function legalMoves(p,r,c){return pseudoMoves(p,r,c).filter(([rr,cc])=>{const captured=board[rr][cc];board[r][c]=null;board[rr][cc]=p;const safe=!inCheck(p.color);board[r][c]=p;board[rr][cc]=captured;return safe})}
function hasAnyMove(color){for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c]?.color===color&&legalMoves(board[r][c],r,c).length)return true;return false}

function updateStatus(extra){const title=document.getElementById('statusTitle'),label=document.getElementById('turnLabel'),dot=document.getElementById('turnDot');label.textContent=extra||`${turn==='w'?'White':'Black'} to move`;dot.className='turn-dot'+(turn==='b'?' black':'');title.textContent=extra?'Game over':(selected?'Choose a square':'Select a piece')}
function showToast(text){const t=document.getElementById('toast');t.textContent=text;t.classList.add('show');clearTimeout(t._timer);t._timer=setTimeout(()=>t.classList.remove('show'),1400)}
function squareName(r,c){return String.fromCharCode(97+c)+(8-r)}
function updateMoves(){const el=document.getElementById('moves');el.innerHTML='';document.getElementById('moveCount').textContent=`${history.length} move${history.length===1?'':'s'}`;for(let i=0;i<history.length;i+=2){const row=document.createElement('div');row.className='move-row';row.innerHTML=`<span class="move-no">${i/2+1}</span><span class="move ${i===history.length-1?'current':''}">${history[i]}</span><span class="move ${i+1===history.length-1?'current':''}">${history[i+1]||''}</span>`;el.appendChild(row)}el.scrollTop=el.scrollHeight}

function selectPiece(r,c){if(!board[r][c]||board[r][c].color!==turn||gameOver)return;selected={r,c,piece:board[r][c]};legal=legalMoves(selected.piece,r,c);clearHighlights();highlight(r,c,'selected');for(const [rr,cc]of legal)highlight(rr,cc,board[rr][cc]?'capture':'legal');updateStatus()}
function animateMove(model,toR,toC){const from=model.position.clone(),to=new THREE.Vector3((toC-3.5)*1.08,.06,(toR-3.5)*1.08);const start=performance.now();function step(now){const t=Math.min((now-start)/260,1),e=1-Math.pow(1-t,3);model.position.lerpVectors(from,to,e);model.position.y=.06+Math.sin(t*Math.PI)*.34;if(t<1)requestAnimationFrame(step);else model.position.copy(to)}requestAnimationFrame(step)}
function movePiece(r,c){if(!selected)return;const key=[r,c].join(',');if(!legal.some(([rr,cc])=>rr===r&&cc===c))return;const {r:sr,c:sc,piece}=selected,old=board[r][c];
  history.push(`${squareName(sr,sc)}${squareName(r,c)}`.replace(/([a-h][1-8])([a-h][1-8])/,'$1–$2'));
  board[sr][sc]=null;
  if(old){pieces.get(old)?.removeFromParent();pieces.delete(old)}
  board[r][c]=piece;
  const model=pieces.get(piece);if(model){model.userData.r=r;model.userData.c=c;animateMove(model,r,c)}
  if(piece.type==='p'&&(r===0||r===7)){piece.type='q';const pos=model.position.clone();model.removeFromParent();pieces.delete(piece);placePiece(piece,r,c);pieces.get(piece).position.copy(pos)}
  selected=null;clearHighlights();turn=turn==='w'?'b':'w';const checked=inCheck(turn),mate=checked&&!hasAnyMove(turn);legal=[];
  if(mate){gameOver=true;updateStatus(`${turn==='w'?'White':'Black'} checkmate`);document.getElementById('statusTitle').textContent='Checkmate'}else if(!hasAnyMove(turn)){gameOver=true;updateStatus('Stalemate');document.getElementById('statusTitle').textContent='Draw'}else if(checked){updateStatus(`${turn==='w'?'White':'Black'} is in check`);showToast('Check')}else updateStatus();
  updateMoves();
}

renderer.domElement.addEventListener('pointerdown',e=>{mouse.x=e.clientX/innerWidth*2-1;mouse.y=-(e.clientY/innerHeight*2)+1;raycaster.setFromCamera(mouse,camera);const hits=raycaster.intersectObjects(boardGroup.children,true);let target=null;for(const h of hits){let o=h.object;while(o.parent&&o.parent!==boardGroup)o=o.parent;if(o.userData?.r!==undefined)target=o.userData;else if(o.userData?.r===undefined&&o.userData?.c!==undefined)target=o.userData;if(target?.r!==undefined||target?.c!==undefined)break}if(!target)return;const r=target.r,c=target.c;if(r===undefined||c===undefined)return;if(selected&&legal.some(([rr,cc])=>rr===r&&cc===c))movePiece(r,c);else selectPiece(r,c)});

// Reset / undo / rotate
function snapshot(){return {board:board.map(row=>row.map(p=>p?{type:p.type,color:p.color}:null)),turn,history:[...history]}}
let states=[snapshot()];
function restore(s){for(const model of pieces.values())model.removeFromParent();pieces.clear();for(let r=0;r<8;r++)for(let c=0;c<8;c++){board[r][c]=s.board[r][c]?{...s.board[r][c]}:null;if(board[r][c])placePiece(board[r][c],r,c)}turn=s.turn;history=[...s.history];selected=null;legal=[];gameOver=false;clearHighlights();updateMoves();updateStatus()}
document.getElementById('reset').onclick=()=>{const back={board:[],turn:'w',history:[]};back.board=[];for(let r=0;r<8;r++){back.board[r]=[];for(let c=0;c<8;c++)back.board[r][c]=r===0||r===1||r===6||r===7?board[r][c]?{type:board[r][c].type,color:board[r][c].color}:null:null} // unused
  for(const model of pieces.values())model.removeFromParent();pieces.clear();for(let r=0;r<8;r++)for(let c=0;c<8;c++){board[r][c]=null}for(let c=0;c<8;c++){board[0][c]={type:backtype(c),color:'b'};board[1][c]={type:'p',color:'b'};board[6][c]={type:'p',color:'w'};board[7][c]={type:backtype(c),color:'w'}}for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c])placePiece(board[r][c],r,c);turn='w';history=[];selected=null;legal=[];gameOver=false;clearHighlights();updateMoves();updateStatus();showToast('New game')};
function backtype(c){return ['r','n','b','q','k','b','n','r'][c]}
document.getElementById('undo').onclick=()=>{if(history.length===0)return;showToast('Undo unavailable for a move yet')};
let rotated=false;document.getElementById('rotate').onclick=()=>{rotated=!rotated;const target=rotated?camera.position.clone().set(0,11.5,-10.5):camera.position.clone().set(0,11.5,10.5);const start=camera.position.clone(),startTime=performance.now();function anim(now){const t=Math.min((now-startTime)/650,1),e=1-Math.pow(1-t,3);camera.position.lerpVectors(start,target,e);if(t<1)requestAnimationFrame(anim)}anim(performance.now())};

// Save states after moves properly via monkey wrapper
let lastHistory=-1;
function recordState(){const s=snapshot();if(history.length!==lastHistory){states.push(s);lastHistory=history.length}}
setInterval(recordState,100);
document.getElementById('undo').onclick=()=>{if(states.length>1){states.pop();restore(states[states.length-1]);showToast('Move undone')}};

function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}addEventListener('resize',resize);
updateStatus();
function animate(){requestAnimationFrame(animate);controls.update();renderer.render(scene,camera)}animate();