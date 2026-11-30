// jigumi.js — 通常ページ（敷き詰め・選択と微調整・SVG/PNG 書き出し）。中身は jigumi-core.js
// ---------- 状態 ----------
let ST=null; let sel=-1;
function opts(){ return {N:+$('grid').value,seed:+$('seed').value||1,rot:$('rotate').checked,encl:+$('encl').value,max:+$('maxsz').value,rmax:+$('rmax').value}; }
function V(){ return {style:$('style').value,sw:+$('sw').value,pad:+$('pad').value,ink:$('ink').value,paper:$('paper').value,margin:+$('margin').value,boxes:$('boxes').checked,ruler:$('ruler').checked,plist:$('plist').checked}; }
function rebuild(){ const o=opts(); ST=buildState(o); sel=-1; render(); pieceBar();
  $('status').textContent=o.N+'×'+o.N+' · '+ST.pcs.length+' pieces · seed '+o.seed; }

function render(target){ const svg=target||$('stage'); drawScene(svg,ST,V(),target?{}:{sel,ui:true}); if(!target){ const vb=svg.getAttribute('viewBox').split(' '); svg.style.aspectRatio=vb[2]+' / '+vb[3]; } }

// ---------- 選択したピースの操作：部品の位置と大きさだけを微調整（ピース自体は動かさない） ----------
const adjOf=i=>{ const pk=ST.picks[i]; if(!pk)return null; if(!pk.adj)pk.adj={dx:0,dy:0,s:1}; return pk.adj; };
function pieceBar(){ const b=$('piecebar'); b.innerHTML=''; if(sel<0){ b.innerHTML='<span class="hint">ピースをクリックで選択 → ドラッグで部品を移動、ホイール／ピンチで拡大縮小（矢印キー・+/−・0 でリセット・Esc）</span>'; return; }
  const p=ST.pcs[sel], pk=ST.picks[sel]; const A=pk&&pk.adj||{dx:0,dy:0,s:1}; const info=document.createElement('span'); info.id='pinfo';
  info.innerHTML=String(sel+1).padStart(2,'0')+'  '+CLASSNAME[p.c]+'  '+p.W+'×'+p.H+'  '+(pk?'<span class="k">'+pk.q.e+'</span>  ← '+pk.q.h+(pk.k?'  ↻'+pk.k*90+'°':''):'—')+'   dx '+(A.dx/CELL).toFixed(2)+'  dy '+(A.dy/CELL).toFixed(2)+'  ×'+A.s.toFixed(2); b.appendChild(info);
  if(pk){ const rs=document.createElement('button'); rs.textContent='Reset'; rs.onclick=()=>{ pk.adj={dx:0,dy:0,s:1}; render(); pieceBar(); }; b.appendChild(rs); }
  if(p.c==='R'&&ST.o.rot&&pk){ const rb=document.createElement('button'); rb.textContent='↻ 90°'; rb.onclick=()=>{ pk.k=(pk.k+1)%4; render(); pieceBar(); }; b.appendChild(rb); }
  const x=document.createElement('button'); x.textContent='×'; x.title='選択を解除'; x.onclick=()=>{ sel=-1; render(); pieceBar(); }; b.appendChild(x); }
let raf=0; const redraw=()=>{ if(raf)return; raf=requestAnimationFrame(()=>{ raf=0; render(); pieceBar(); }); };
(()=>{ const svg=$('stage'); const ptrs=new Map(); let drag=null, pinch=null;
  const toSvg=(e)=>{ const m=svg.getScreenCTM().inverse(); const pt=svg.createSVGPoint(); pt.x=e.clientX; pt.y=e.clientY; const q=pt.matrixTransform(m); return [q.x,q.y]; };
  svg.addEventListener('pointerdown',e=>{ ptrs.set(e.pointerId,toSvg(e)); const t=e.target; const i=(t.dataset&&t.dataset.i!==undefined)?+t.dataset.i:-1;
    if(ptrs.size===2&&sel>=0){ const [a,b]=[...ptrs.values()]; pinch={d0:Math.hypot(a[0]-b[0],a[1]-b[1]),s0:adjOf(sel).s}; drag=null; return; }
    drag={i,p0:toSvg(e),moved:false,a0:(i===sel&&i>=0)?Object.assign({},adjOf(i)):null}; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove',e=>{ if(!ptrs.has(e.pointerId))return; ptrs.set(e.pointerId,toSvg(e));
    if(pinch&&ptrs.size===2&&sel>=0){ const [a,b]=[...ptrs.values()]; const A=adjOf(sel); A.s=Math.max(0.3,Math.min(3,pinch.s0*Math.hypot(a[0]-b[0],a[1]-b[1])/Math.max(pinch.d0,1e-6))); redraw(); return; }
    if(!drag)return; const q=toSvg(e); const dx=q[0]-drag.p0[0], dy=q[1]-drag.p0[1]; if(Math.hypot(dx,dy)>0.4)drag.moved=true;
    if(drag.a0&&drag.moved){ const A=adjOf(sel); A.dx=drag.a0.dx+dx; A.dy=drag.a0.dy+dy; redraw(); } });
  const end=e=>{ ptrs.delete(e.pointerId); if(ptrs.size<2)pinch=null; if(!drag)return; if(!drag.moved){ sel=(drag.i<0||sel===drag.i)?-1:drag.i; render(); pieceBar(); } drag=null; };
  svg.addEventListener('pointerup',end); svg.addEventListener('pointercancel',end);
  svg.addEventListener('wheel',e=>{ if(sel<0||!ST.picks[sel])return; e.preventDefault(); const A=adjOf(sel); A.s=Math.max(0.3,Math.min(3,A.s*Math.exp(-e.deltaY*0.0015))); redraw(); },{passive:false});
  svg.style.touchAction='none'; })();
document.addEventListener('keydown',e=>{ if(e.target.tagName==='INPUT'&&e.target.type!=='range'&&e.target.type!=='checkbox')return; if(e.target.tagName==='SELECT')return;
  if(e.key==='Escape'){ sel=-1; render(); pieceBar(); return; } if(sel<0||!ST.picks[sel])return; const A=adjOf(sel); const st=e.shiftKey?CELL*0.25:CELL*0.05; let hit=true;
  if(e.key==='ArrowLeft')A.dx-=st; else if(e.key==='ArrowRight')A.dx+=st; else if(e.key==='ArrowUp')A.dy-=st; else if(e.key==='ArrowDown')A.dy+=st;
  else if(e.key==='+'||e.key==='=')A.s=Math.min(3,A.s*1.03); else if(e.key==='-'||e.key==='_')A.s=Math.max(0.3,A.s/1.03); else if(e.key==='0'){ A.dx=0;A.dy=0;A.s=1; } else hit=false;
  if(hit){ e.preventDefault(); render(); pieceBar(); } });

// ---------- 書き出し ----------
let downloads=null; (async()=>{try{if(window.claude&&claude.use){downloads=await claude.use('downloads');}}catch(e){downloads=null;}})();
async function download(blob,name){ if(downloads){ try{ await downloads.save({filename:name,data:blob}); $('status').textContent='saved '+name; return; }catch(e){} }
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000); $('status').textContent='saved '+name; }
let fontCss=null;
async function loadFontCss(){ if(fontCss!==null)return fontCss; const b64=async u=>{const r=await fetch(u); const buf=await r.arrayBuffer(); let s=''; const a=new Uint8Array(buf); for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000)); return btoa(s);};
  try{ const [r,b]=await Promise.all([b64('mono.woff2'),b64('mono-bold.woff2')]); fontCss="@font-face{font-family:'Mono';font-weight:400;src:url(data:font/woff2;base64,"+r+") format('woff2')}@font-face{font-family:'Mono';font-weight:700;src:url(data:font/woff2;base64,"+b+") format('woff2')}"; }catch(e){ fontCss=''; } return fontCss; }
async function exportSVG(){ const s=document.createElementNS(NS,'svg'); render(s); const vb=s.getAttribute('viewBox').split(' ').map(Number); const W=+$('size').value; s.setAttribute('xmlns',NS); s.setAttribute('width',W); s.setAttribute('height',Math.round(W*vb[3]/vb[2]));
  const css=await loadFontCss(); if(css){ const st=document.createElementNS(NS,'style'); st.textContent=css; s.insertBefore(st,s.firstChild); } await ExportCredits.embedFontLicense(s);
  return {xml:new XMLSerializer().serializeToString(s),W,H:Math.round(W*vb[3]/vb[2])}; }
const fname=ext=>'jigumi_'+ST.o.N+'x'+ST.o.N+'_s'+ST.o.seed+(ST.o.rot?'':'_norot')+'_'+ST.picks.slice(0,4).map(p=>p?p.q.e:'').join('')+'.'+ext;
$('svgbtn').onclick=async()=>{ const {xml}=await exportSVG(); download(new Blob([xml],{type:'image/svg+xml'}),fname('svg')); };
$('pngbtn').onclick=async()=>{ const {xml,W,H}=await exportSVG(); const url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml'})); const img=new Image();
  img.onload=()=>{ const c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); g.fillStyle=$('paper').value; g.fillRect(0,0,W,H); g.drawImage(img,0,0,W,H); c.toBlob(b=>download(b,fname('png')),'image/png'); URL.revokeObjectURL(url); }; img.src=url; };

// ---------- UI ----------
function readouts(){ $('gridv').textContent=$('grid').value; $('enclv').textContent=(+$('encl').value).toFixed(2); $('maxszv').textContent=$('maxsz').value; $('rmaxv').textContent=$('rmax').value; $('swv').textContent=(+$('sw').value).toFixed(3); $('padv').textContent=(+$('pad').value).toFixed(2); $('marginv').textContent=(+$('margin').value).toFixed(1); }
['grid','encl','maxsz','rmax'].forEach(k=>{ $(k).oninput=readouts; $(k).onchange=()=>{ readouts(); rebuild(); }; });
$('seed').onchange=rebuild; $('rotate').onchange=rebuild;
$('newbtn').onclick=()=>{ $('seed').value=1+Math.floor(Math.random()*999999); rebuild(); };
['style','sw','pad','margin','ink','paper','boxes','ruler','plist'].forEach(k=>{ $(k).oninput=()=>{ readouts(); if(ST)render(); }; $(k).onchange=$(k).oninput; });
let settingsOpen=true; $('settoggle').onclick=()=>{ settingsOpen=!settingsOpen; $('settings').style.display=settingsOpen?'':'none'; $('settoggle').classList.toggle('on',!settingsOpen); };
document.addEventListener('mousedown',e=>{ if(e.target.closest&&e.target.closest('button'))e.preventDefault(); },true);
readouts();
// ---------- Export ページとの受け渡し（URL の # に JSON） ----------
const OKEYS={N:'grid',seed:'seed',encl:'encl',max:'maxsz',rmax:'rmax'}, VKEYS=['style','sw','pad','margin','ink','paper'], BKEYS=['boxes','ruler','plist'];
function stateObj(){ return {o:ST.o,v:V(),picks:packPicks(ST.picks),size:$('size').value}; }
function applyState(st){ try{ const o=st.o; for(const k in OKEYS)if(o[k]!==undefined)$(OKEYS[k]).value=o[k]; $('rotate').checked=!!o.rot;
    const v=st.v||{}; VKEYS.forEach(k=>{ if(v[k]!==undefined)$(k).value=v[k]; }); BKEYS.forEach(k=>{ if(v[k]!==undefined)$(k).checked=!!v[k]; }); if(st.size)$('size').value=st.size; readouts();
    ST=buildState(opts()); if(st.picks&&st.picks.length===ST.pcs.length)ST.picks=unpackPicks(st.picks); sel=-1; render(); pieceBar();
    $('status').textContent=ST.o.N+'×'+ST.o.N+' · '+ST.pcs.length+' pieces · seed '+ST.o.seed; return true; }catch(e){ console.error(e); return false; } }
$('exportbtn').onclick=()=>{ if(!ST)return; location.href='jigumi-export.html#'+encodeURIComponent(JSON.stringify(stateObj())); };
fetch('parts.json').then(r=>r.json()).then(d=>{ PARTS=d; indexParts(); if(innerWidth<=820)$('settoggle').click();
  let st=null; try{ if(location.hash.length>1)st=JSON.parse(decodeURIComponent(location.hash.slice(1))); }catch(e){} history.replaceState(null,'',location.pathname);
  if(!(st&&applyState(st)))rebuild(); });
