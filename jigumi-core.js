// jigumi-core.js — 敷き詰め（tile）・部品の選択（pickPart）・写像（placeStrokes）・描画（drawScene）。通常ページと Export ページで共有
// 各ピースに形の合う漢字の部品を流し込む。部品はブロックとして扱い、意味は見ない。
const NS='http://www.w3.org/2000/svg'; const $=id=>document.getElementById(id);
let PARTS=null;

// ---------- 乱数（Seed 固定） ----------
function rng(seed){ let a=(seed>>>0)||1; return ()=>{ a+=0x6D2B79F5; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
const ri=(r,a,b)=>a+Math.floor(r()*(b-a+1));
const pickW=(r,items,ws)=>{ let s=ws.reduce((a,b)=>a+b,0)*r(); for(let i=0;i<items.length;i++){ s-=ws[i]; if(s<=0)return items[i]; } return items[items.length-1]; };

// ---------- ピースの形 ----------
// c: R=長方形 / G=Γ(⿸) 7=㇆(⿹) L=└(⿺) J=┘(⿽) / N=∩(⿵) U=∪(⿶) C=⊏(⿷) D=⊐(⿼) / O=口(⿴)
// t1: 縦の腕の太さ, t2: 横の腕の太さ（マス数）
const ROT={G:'7','7':'J',J:'L',L:'G',N:'D',D:'U',U:'C',C:'N',O:'O'}; // 時計回り 90°
const CLASSNAME={R:'▭',G:'⿸',7:'⿹',L:'⿺',J:'⿽',N:'⿵',U:'⿶',C:'⿷',D:'⿼',O:'⿴'};
function cellsOf(p){ const S=[]; for(let y=0;y<p.H;y++)for(let x=0;x<p.W;x++){ const l=x<p.t1,r=x>=p.W-p.t1,t=y<p.t2,b=y>=p.H-p.t2;
  const keep={R:true,G:l||t,7:r||t,L:l||b,J:r||b,N:l||r||t,U:l||r||b,C:l||t||b,D:r||t||b,O:l||r||t||b}[p.c]; if(keep)S.push([x,y]); } return S; }
function holeOf(p){ if(p.c==='R')return null; const W=p.W,H=p.H,a=p.t1,b=p.t2;
  const x0={G:a,7:0,L:a,J:0,N:a,U:a,C:a,D:0,O:a}[p.c], x1={G:W,7:W-a,L:W,J:W-a,N:W-a,U:W-a,C:W,D:W-a,O:W-a}[p.c];
  const y0={G:b,7:b,L:0,J:0,N:b,U:0,C:b,D:b,O:b}[p.c], y1={G:H,7:H,L:H-b,J:H-b,N:H,U:H-b,C:H-b,D:H-b,O:H-b}[p.c];
  return [x0,y0,x1,y1]; }
function genPiece(r,o,avail){
  const kind=r()<o.encl? pickW(r,['L','U','O'],[0.32,0.2,0.12]) : 'R';
  if(kind==='R'){ const ws=[2,4,3,1,1,1,1,1].slice(0,o.rmax); const sizes=[1,2,3,4,5,6,7,8].slice(0,o.rmax); return {c:'R',W:pickW(r,sizes,ws),H:pickW(r,sizes,ws),t1:0,t2:0}; }
  const fam={L:'G7LJ',U:'NUCD',O:'O'}[kind].split('').filter(c=>avail.has(c)); if(!fam.length)return {c:'R',W:2,H:2,t1:0,t2:0};
  const c=fam[Math.floor(r()*fam.length)]; const lo=(c==='G'||c==='7'||c==='L'||c==='J')?2:3;
  const p={c,W:ri(r,lo,o.max),H:ri(r,lo,o.max),t1:r()<0.8?1:2,t2:r()<0.8?1:2};
  const h=holeOf(p); if(h[2]-h[0]<1||h[3]-h[1]<1||p.t1>=p.W||p.t2>=p.H)return {c:'R',W:2,H:2,t1:0,t2:0}; return p; }
// 走査順に、最初の空きマスにピースを当てはめる（ピースの最初のマスを合わせる）
function tile(N,seed,o,avail){ const r=rng(seed); const grid=Array.from({length:N},()=>Array(N).fill(-1)); const pcs=[];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){ if(grid[y][x]>=0)continue; let placed=false;
    for(let t=0;t<150&&!placed;t++){ const p=genPiece(r,o,avail); const S=cellsOf(p); let f=S[0]; S.forEach(q=>{ if(q[1]<f[1]||(q[1]===f[1]&&q[0]<f[0]))f=q; });
      const ox=x-f[0], oy=y-f[1]; if(ox<0||oy<0||ox+p.W>N||oy+p.H>N)continue; if(!S.every(([a,b])=>grid[oy+b][ox+a]<0))continue;
      S.forEach(([a,b])=>grid[oy+b][ox+a]=pcs.length); p.x=ox; p.y=oy; p.cells=S; pcs.push(p); placed=true; }
    if(!placed){ const p={c:'R',W:1,H:1,t1:0,t2:0,x,y,cells:[[0,0]]}; grid[y][x]=pcs.length; pcs.push(p); } }
  return {pcs,grid}; }

// ---------- 部品の回転・選択 ----------
const rotBox=(b,k)=>{ for(let i=0;i<k;i++)b=[-b[3],b[0],-b[1],b[2]]; return b; };
const rotPt=(x,y,k)=>{ for(let i=0;i<k;i++){ const t=x; x=-y; y=t; } return [x,y]; };
const rotClass=(c,k)=>{ for(let i=0;i<k;i++)c=ROT[c]; return c; };
function pickPart(r,p,rot,avoid){ // avoid: 直前の部品（引き直しで同じものを避ける）
  if(p.c==='R'){ const a=p.W/p.H, area=p.W*p.H, tgt=1.5*Math.pow(area,0.7); const cands=[]; const R=PARTS.rects;
    for(let n=0;n<700;n++){ const qi=Math.floor(r()*R.length); const q=R[qi]; if(q===avoid)continue; const O=q.O; const aq=(O[2]-O[0]+1)/(O[3]-O[1]+1);
      for(const k of (rot?[0,1,2,3]:[0])){ const ak=k%2?1/aq:aq; const err=Math.abs(Math.log(ak/a)); if(err<0.45)cands.push({s:err+0.5*Math.abs(Math.log(q.s.length/tgt))+r()*0.2,q,k}); } }
    if(!cands.length)return null; cands.sort((x,y)=>x.s-y.s); const c=cands[Math.floor(r()*Math.min(12,cands.length))]; return {q:c.q,k:c.k}; }
  const h=holeOf(p); const wx=(p.W-(h[2]-h[0]))/p.W, wy=(p.H-(h[3]-h[1]))/p.H; const cands=[];
  PARTS.encl.forEach(q=>{ if(q===avoid)return; for(const k of (rot?[0,1,2,3]:[0])){ if(rotClass(q.c,k)!==p.c)continue; const O=rotBox(q.O.slice(),k), H=rotBox(q.H.slice(),k); const w=O[2]-O[0], hh=O[3]-O[1];
    const rx=((H[0]-O[0])+(O[2]-H[2]))/w, ry=((H[1]-O[1])+(O[3]-H[3]))/hh; cands.push({s:Math.abs(rx-wx)+Math.abs(ry-wy)+r()*0.25,q,k}); } });
  if(!cands.length)return null; cands.sort((x,y)=>x.s-y.s); const c=cands[Math.floor(r()*Math.min(4,cands.length))]; return {q:c.q,k:c.k}; }

// ---------- 区分線形の写像：外枠と穴の境界を、ピースの外枠と穴に合わせる ----------
function axisMap(src,dst){ return v=>{ for(let i=0;i<src.length-1;i++){ const a=src[i],b=src[i+1]; if(v<=b||i===src.length-2){ if(b-a<1e-6)return dst[i]; return dst[i]+(v-a)/(b-a)*(dst[i+1]-dst[i]); } } return dst[dst.length-1]; }; }
function placeStrokes(p,pick,cell,pad){ const q=pick.q,k=pick.k; const O=rotBox(q.O.slice(),k); const X0=p.x*cell,Y0=p.y*cell,X1=X0+p.W*cell,Y1=Y0+p.H*cell,pd=pad*cell; let fx,fy;
  if(p.c==='R'){ fx=axisMap([O[0],O[2]],[X0+pd,X1-pd]); fy=axisMap([O[1],O[3]],[Y0+pd,Y1-pd]); }
  else { const Hq=rotBox(q.H.slice(),k), h=holeOf(p);
    // 腕の帯は元の字ではほぼ画1本の幅しかない。そのまま腕のマスいっぱいに引き伸ばすと、傾きやぶれが何倍にも増幅される。
    // そこで腕の帯は「部品全体の自然な倍率」を上限に縮尺し、腕のマスの中央に置く。余りは穴の側が吸収する（写像は連続のまま）。
    const arms=(o0,h0,h1,o1,P0,Ph0,Ph1,P1,cl0,cl1)=>{ const g=(P1-P0)/Math.max(o1-o0,1e-6); const src=[o0], dst=[];
      if(cl0){ const a=Math.max(h0-o0,1e-6), at=Ph0-P0, sc=Math.min(g,at/a), m=(at-a*sc)/2; dst.push(P0+m); src.push(h0); dst.push(P0+m+a*sc); } else { dst.push(P0); src.push(o0); dst.push(P0); }
      if(cl1){ const a=Math.max(o1-h1,1e-6), at=P1-Ph1, sc=Math.min(g,at/a), m=(at-a*sc)/2; src.push(h1); dst.push(P1-m-a*sc); src.push(o1); dst.push(P1-m); } else { src.push(o1); dst.push(P1); src.push(o1); dst.push(P1); }
      return axisMap(src,dst); };
    fx=arms(O[0],Hq[0],Hq[2],O[2], X0+pd, X0+h[0]*cell-pd, X0+h[2]*cell+pd, X1-pd, h[0]>0, h[2]<p.W);
    fy=arms(O[1],Hq[1],Hq[3],O[3], Y0+pd, Y0+h[1]*cell-pd, Y0+h[3]*cell+pd, Y1-pd, h[1]>0, h[3]<p.H); }
  const A=pick.adj||{dx:0,dy:0,s:1}; const cx=(X0+X1)/2, cy=(Y0+Y1)/2; // 微調整：ピースの中心まわりに拡大縮小してから移動
  const adj=(x,y)=>[cx+(x-cx)*A.s+A.dx, cy+(y-cy)*A.s+A.dy];
  return q.s.map(fl=>{ const pts=[]; for(let i=0;i<fl.length;i+=2){ const [x,y]=rotPt(fl[i],fl[i+1],k); pts.push(adj(fx(x),fy(y))); } return pts; }); }

// ---------- 描画 ----------
function mix(a,b,t){ const p=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)); const A=p(a),B=p(b); return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join(''); }
function outlineD(pts,wfn){ const n=pts.length;const L=[],R=[]; if(n<2)return '';
  for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)];let dx=b[0]-a[0],dy=b[1]-a[1];const len=Math.hypot(dx,dy)||1;dx/=len;dy/=len;
    const w=wfn(i/(n-1),Math.atan2(dy,dx))/2;L.push([pts[i][0]-dy*w,pts[i][1]+dx*w]);R.push([pts[i][0]+dy*w,pts[i][1]-dx*w]);}
  const f=q=>q[0].toFixed(2)+','+q[1].toFixed(2); return 'M'+L.map(f).join('L')+'L'+R.reverse().map(f).join('L')+'Z'; }
function el(parent,tag,attrs){ const e=document.createElementNS(NS,tag); for(const k in attrs)e.setAttribute(k,attrs[k]); parent.appendChild(e); return e; }
function txt(parent,x,y,s,size,fill,anchor,weight){ const t=el(parent,'text',{x,y,'font-size':size,fill,'text-anchor':anchor||'start','font-family':"Mono,ui-monospace,monospace",stroke:'none'}); if(weight)t.setAttribute('font-weight',weight); t.textContent=s; return t; }
const CELL=10;

// ---------- 状態を作る／保存する ----------
function availOf(o){ return o.rot?new Set('G7LJNUCDO'.split('')):new Set(PARTS.encl.map(q=>q.c)); }
function buildState(o){ const T=tile(o.N,o.seed,o,availOf(o)); const r=rng(o.seed*7+1); const picks=T.pcs.map(p=>pickPart(r,p,o.rot,null)); return {o,pcs:T.pcs,grid:T.grid,picks}; }
function indexParts(){ PARTS.rects.forEach((q,i)=>{ q._t='r'; q._i=i; }); PARTS.encl.forEach((q,i)=>{ q._t='e'; q._i=i; }); }
const packPicks=picks=>picks.map(pk=>pk?[pk.q._t,pk.q._i,pk.k,pk.adj?[+pk.adj.dx.toFixed(3),+pk.adj.dy.toFixed(3),+pk.adj.s.toFixed(4)]:null]:null);
const unpackPicks=arr=>arr.map(a=>a?{q:(a[0]==='r'?PARTS.rects:PARTS.encl)[a[1]],k:a[2],adj:a[3]?{dx:a[3][0],dy:a[3][1],s:a[3][2]}:null}:null);

// ---------- 描画 ----------
// opt.state(i) → null（描かない）または {dx, dy: ずれ（マス）, ink: 線の色, clip: 格子の外を切るか}
// opt.sel / opt.ui: 通常ページの選択表示とクリック判定
function outlinePath(p,ox,oy){ const set=new Set(p.cells.map(c=>c[0]+','+c[1])); let d=''; p.cells.forEach(([x,y])=>{ const bx=(ox+x)*CELL, by=(oy+y)*CELL;
  if(!set.has((x-1)+','+y))d+=`M${bx},${by}v${CELL}`; if(!set.has((x+1)+','+y))d+=`M${bx+CELL},${by}v${CELL}`; if(!set.has(x+','+(y-1)))d+=`M${bx},${by}h${CELL}`; if(!set.has(x+','+(y+1)))d+=`M${bx},${by+CELL}h${CELL}`; }); return d; }
function drawScene(svg,ST,v,opt){ opt=opt||{}; const N=ST.o.N; const S=N*CELL; const Mr=v.ruler?9:0; const Mo=Math.max(v.margin*CELL,5); const M=Mr+Mo; // Mo: 外周の余白。下端にクレジットの1行を置くので最低 0.5 マス
  svg.innerHTML=''; svg.setAttribute('data-ruler-inset',Mo); svg.setAttribute('viewBox',(-M)+' '+(-M)+' '+(S+2*M)+' '+(S+2*M));
  el(svg,'rect',{x:-M,y:-M,width:S+2*M,height:S+2*M,fill:v.paper});
  if(v.ruler){ const rc=mix(v.ink,v.paper,0.55), G=1; let d=''; // 目盛り：格子から G 離して外向きに。0.5 マス短・1 マス中・4 マス長。数字はその外側
    for(let j=0;j<=2*N;j++){ const L=(j%8===0)?4:(j%2===0)?2:1.2; const x=j*CELL/2; d+=`M${x},${-G}v${-L}M${x},${S+G}v${L}M${-G},${x}h${-L}M${S+G},${x}h${L}`; }
    el(svg,'path',{d,stroke:rc,'stroke-width':0.25,fill:'none'}); for(let i=0;i<=N;i+=4){ txt(svg,i*CELL,-G-5,String(i),2,rc,'middle'); txt(svg,-G-4.8,i*CELL+0.7,String(i),2,rc,'end'); } }
  const defs=el(svg,'defs',{}); const cp=el(defs,'clipPath',{id:'gridclip'}); el(cp,'rect',{x:-0.5,y:-0.5,width:S+1,height:S+1});
  const W=v.sw*CELL; const sw=v.style==='hair'?Math.min(W,0.5):W;
  const placed=el(svg,'g',{}), moving=el(svg,'g',{'clip-path':'url(#gridclip)'});
  ST.pcs.forEach((p,i)=>{ const pk=ST.picks[i]; const s=opt.state?opt.state(i):{dy:0,ink:v.ink}; if(!s)return; const host=s.clip?moving:placed;
    const gg=el(host,'g',(s.dy||s.dx)?{transform:'translate('+((s.dx||0)*CELL).toFixed(3)+','+((s.dy||0)*CELL).toFixed(3)+')'}:{}); const ink=s.ink||v.ink; const soft=mix(ink,v.paper,0.62), box=mix(ink,v.paper,0.6);
    if(v.boxes&&!(opt.sel===i))el(gg,'path',{d:outlinePath(p,p.x,p.y),stroke:box,'stroke-width':0.25,'stroke-dasharray':'1.2 1',fill:'none'});
    if(opt.sel===i){ const hl=el(gg,'g',{class:'ui'}); p.cells.forEach(([x,y])=>el(hl,'rect',{x:(p.x+x)*CELL,y:(p.y+y)*CELL,width:CELL,height:CELL,fill:'#2a7fff',opacity:0.08,stroke:'none'})); el(hl,'path',{d:outlinePath(p,p.x,p.y),stroke:'#2a7fff','stroke-width':0.6,fill:'none'}); }
    if(!pk)return; if(v.plist){ const f=p.cells[0]; txt(gg,(p.x+f[0])*CELL+0.6,(p.y+f[1])*CELL+2.7,String(i+1).padStart(2,'0')+' '+pk.q.e,2.25,soft); }
    const g=el(gg,'g',{fill:'none',stroke:ink,'stroke-width':sw,'stroke-linecap':v.style==='flat'?'butt':'round','stroke-linejoin':v.style==='flat'?'miter':'round'});
    placeStrokes(p,pk,CELL,v.pad).forEach(pts=>{ if(v.style==='brush'){ el(g,'path',{d:outlineD(pts,(t)=>W*(0.55+0.75*Math.sin(Math.PI*Math.min(1,t*1.6))*(1-t*0.55)+0.15)),fill:ink,stroke:'none'}); }
      else if(v.style==='nib'){ el(g,'path',{d:outlineD(pts,(t,a)=>W*(0.25+1.1*Math.abs(Math.sin(a-0.15)))),fill:ink,stroke:'none'}); }
      else el(g,'path',{d:'M'+pts.map(q=>q[0].toFixed(2)+','+q[1].toFixed(2)).join('L')}); }); });
  if(opt.ui){ const hit=el(svg,'g',{class:'ui',fill:'transparent',stroke:'none'}); ST.grid.forEach((row,y)=>row.forEach((i,x)=>{ const r=el(hit,'rect',{x:x*CELL,y:y*CELL,width:CELL,height:CELL}); r.dataset.i=i; r.style.cursor='pointer'; })); }
  if(window.ExportCredits)ExportCredits.decorate(svg,{project:'jigumi',paper:v.paper}); } // 下端中央に credits: ogrew.github.io/jigumi/credits.html
