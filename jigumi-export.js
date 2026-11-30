// jigumi-export.js — ピースが上から1つずつ落ちてきて、下から順に敷き詰まっていく動画。
// 落下中は灰色、着地した瞬間に黒になって固定。タイムラインは決め打ち（実時間に頼らない）なので、プレビューと書き出しは同じ絵になる。
let ST=null, SRC=null, TL=null, rendering=false;
function V(){ return {style:$('style').value,sw:+$('sw').value,pad:+$('pad').value,ink:$('ink').value,paper:$('paper').value,margin:+$('margin').value,boxes:$('boxes').checked,ruler:$('ruler').checked,plist:$('plist').checked}; }
function cfg(){ return {speed:+$('speed').value,gap:+$('gap').value,wander:+$('wander').value,shift:+$('shift').value,rate:+$('rate').value,fall:$('fall').value,lead:+$('leadin').value||0,tail:+$('leadout').value||0}; }
const setStatus=s=>{ $('status').textContent=s; };
function readouts(){ $('speedv').textContent=$('speed').value; $('gapv').textContent=(+$('gap').value).toFixed(2); $('wanderv').textContent=$('wander').value; $('ratev').textContent=(+$('rate').value).toFixed(2); $('shiftv').textContent=$('shift').value; $('swv').textContent=(+$('sw').value).toFixed(3); $('padv').textContent=(+$('pad').value).toFixed(2); $('marginv').textContent=(+$('margin').value).toFixed(1); $('volv').textContent=(+$('vol').value).toFixed(2); $('soundopts').style.display=$('sound').checked?'':'none'; }

// ---------- 落とす順番 ----------
// 基本は下から、上に何も置かれていない（落ちる道が空いている）ピースを優先。
// 囲み（口・門・凵・广 など）の穴に入っているピースはその囲みの「中身」とし、囲みが着地したらすぐ続けて中身を下から落とす。
// 中身は自分を囲む枠（祖先）の腕は通り抜けてよい。
function dropOrder(ST){ const N=ST.o.N, P=ST.pcs; const owner=Array.from({length:N},()=>Array(N).fill(-1));
  P.forEach((p,i)=>p.cells.forEach(([x,y])=>owner[p.y+y][p.x+x]=i));
  // 各囲みの穴のマス
  const holeSet=P.map(p=>{ if(p.c==='R')return null; const h=holeOf(p); const S=new Set(); for(let y=h[1];y<h[3];y++)for(let x=h[0];x<h[2];x++)S.add((p.x+x)+','+(p.y+y)); return S; });
  // 親＝そのピースのマスを一番多く含む穴を持つ囲み（同数なら穴の小さい方＝内側）
  const parent=P.map((q,qi)=>{ let best=-1,bn=0,bs=1e9; P.forEach((p,pi)=>{ if(pi===qi||!holeSet[pi])return; let n=0; q.cells.forEach(([x,y])=>{ if(holeSet[pi].has((q.x+x)+','+(q.y+y)))n++; }); if(n>0&&(n>bn||(n===bn&&holeSet[pi].size<bs))){ best=pi; bn=n; bs=holeSet[pi].size; } }); return best; });
  // 親子関係に循環があれば（まれ）切る
  P.forEach((_,i)=>{ const seen=new Set([i]); let a=parent[i]; while(a>=0){ if(seen.has(a)){ parent[i]=-1; break; } seen.add(a); a=parent[a]; } });
  const ancestors=i=>{ const A=new Set(); let a=parent[i]; while(a>=0){ A.add(a); a=parent[a]; } return A; };
  const occ=Array.from({length:N},()=>Array(N).fill(-1)); const done=new Set(); const order=[];
  const bottom=i=>P[i].y+P[i].H;
  const clear=i=>{ const p=P[i], A=ancestors(i); return p.cells.every(([x,y])=>{ const X=p.x+x; for(let Y=0;Y<p.y+y;Y++){ const o=occ[Y][X]; if(o>=0&&!A.has(o))return false; } return true; }); };
  const better=(a,b)=>{ if(bottom(a)!==bottom(b))return bottom(a)>bottom(b); if(P[a].y!==P[b].y)return P[a].y>P[b].y; return P[a].x<P[b].x; };
  const pick=cands=>{ let best=-1; for(const i of cands)if(clear(i)&&(best<0||better(i,best)))best=i; if(best<0)for(const i of cands)if(best<0||better(i,best))best=i; return best; };
  const place=i=>{ order.push(i); done.add(i); P[i].cells.forEach(([x,y])=>occ[P[i].y+y][P[i].x+x]=i); };
  const drop=i=>{ place(i); if(!holeSet[i])return; // 囲みなら、続けて中身を
    let kids=P.map((_,k)=>k).filter(k=>parent[k]===i&&!done.has(k)); while(kids.length){ const k=pick(kids); kids.splice(kids.indexOf(k),1); drop(k); } };
  let top=P.map((_,k)=>k).filter(k=>parent[k]<0);
  while(top.length){ const k=pick(top); top.splice(top.indexOf(k),1); drop(k); }
  P.forEach((_,k)=>{ if(!done.has(k))place(k); }); // 念のため
  return {order,parent}; }

// ---------- タイムライン ----------
// 迷わないピースは「一番下の段だけが格子の上端に顔を出した位置」から落ちる。迷うピース（Rate の割合）は最上段に全身を出して現れ、テトリスのように左右に迷ってから、目標の列に合わせて落ちる。
// 迷う範囲は「その高さで置いても他のピースと重ならず、目標の列まで空きがつながっている位置」だけ。盤面が埋まるほど迷う幅は狭くなる。
function compile(c){ const N=ST.o.N, P=ST.pcs; const {order,parent}=dropOrder(ST); const r=rng((ST.o.seed*13+5)>>>0);
  const occ=Array.from({length:N},()=>Array(N).fill(-1)); const ev=[], snd=[]; let t=c.lead;
  const anc=i=>{ const A=new Set(); let a=parent[i]; while(a>=0){ A.add(a); a=parent[a]; } return A; };
  order.forEach(i=>{ const p=P[i], A=anc(i); const xt=p.x, yt=p.y, ys=-(p.H-1);
    const free=(x,y)=>p.cells.every(([cx,cy])=>{ const X=x+cx, Y=y+cy; if(X<0||X>=N||Y>=N)return false; if(Y<0)return true; const o=occ[Y][X]; return o<0||A.has(o); });
    const span=y=>{ if(!free(xt,y))return null; let a=xt,b=xt; while(a-1>=0&&free(a-1,y))a--; while(b+1+p.W<=N&&free(b+1,y))b++; return [a,b]; }; // 目標の列からつながる、置ける列の範囲
    let straight=true; for(let y=ys;y<=yt;y++)if(!free(xt,y)){ straight=false; break; }
    const keys=[]; let x=xt, y=ys, tt=t; const dt=1/c.shift;
    const roll=r(), off=r(), cnt=r(); // 乱数の消費を一定に（設定を変えても他のピースの迷い方が変わりにくいように）
    if(straight&&c.wander>0&&roll<c.rate&&yt>=0){ y=0; const sp=span(0); if(sp){ x=Math.max(sp[0],Math.min(sp[1],xt+Math.round((off*2-1)*c.wander))); } // 迷うピースは最上段に全身を出して現れる
      keys.push({t:tt,x,y}); const k=Math.floor(cnt*(c.wander+1));
      for(let m=0;m<k;m++){ const opts=[]; const s0=span(y); if(!s0)break;
        if(x-1>=s0[0])opts.push([-1,0]); if(x+1<=s0[1])opts.push([1,0]);
        if(y+1<yt){ const s1=span(y+1); if(s1&&x>=s1[0]&&x<=s1[1])opts.push([0,1]); }
        if(!opts.length)break; const [ddx,ddy]=opts[Math.floor(r()*opts.length)]; x+=ddx; y+=ddy; tt+=dt; keys.push({t:tt,x,y}); snd.push({t:tt,kind:ddy?'tick':'move'}); }
      while(x!==xt){ x+=x<xt?1:-1; tt+=dt; keys.push({t:tt,x,y}); snd.push({t:tt,kind:'move'}); } // 目標の列へ
      tt+=dt*0.5; }
    else { keys.push({t:tt,x:xt,y:ys}); y=ys; }
    const D=yt-y, fall=Math.max(1/30,D/c.speed); ev[i]={t0:t,tf:tt,yf:y,D,t1:tt+fall,keys};
    snd.push({t,kind:'spawn'}); snd.push({t:tt+fall,kind:'land',area:p.cells.length});
    p.cells.forEach(([cx,cy])=>occ[p.y+cy][p.x+cx]=i); t=tt+fall+c.gap; });
  const end=t-c.gap; snd.push({t:end+0.12,kind:'end'}); return {ev,snd,order,dur:end+c.tail,end}; }
function stateAt(tl,c,v,t){ const gray=mix(v.ink,v.paper,0.55);
  return i=>{ const e=tl.ev[i], p=ST.pcs[i]; if(!e||t<e.t0)return null; if(t>=e.t1)return {dx:0,dy:0,ink:v.ink};
    if(t<e.tf){ let k=e.keys[0]; for(const q of e.keys){ if(q.t<=t)k=q; else break; } return {dx:k.x-p.x,dy:k.y-p.y,ink:gray,clip:true}; }
    let f=(t-e.tf)*c.speed; if(c.fall==='step')f=Math.floor(f); return {dx:0,dy:(e.yf+Math.min(e.D,f))-p.y,ink:gray,clip:true}; }; }
function drawAt(svg,t){ const v=V(), c=cfg(); drawScene(svg,ST,v,{state:stateAt(TL,c,v,t)}); }
function showStatic(keep){ TL=compile(cfg()); drawScene($('stage'),ST,V(),{}); const vb=$('stage').getAttribute('viewBox').split(' '); $('stage').style.aspectRatio=vb[2]+' / '+vb[3];
  $('durinfo').textContent='→ '+TL.dur.toFixed(1)+' s · '+ST.pcs.length+' pieces'; if(!keep)setStatus('ready  '+TL.dur.toFixed(2)+'s  ('+Math.ceil(TL.dur*30)+' frames @30fps)'); }

// ---------- 音（rigo / naiji と同じ矩形波） ----------
function scheduleSound(ac,dest,e,t0,vol){ vol=vol||1; const o=ac.createOscillator(), g=ac.createGain(); o.connect(g); g.connect(dest); o.type='square';
  let f0,f1,len,amp;
  if(e.kind==='spawn'){ f0=1600; f1=1200; len=0.015; amp=0.05; }
  else if(e.kind==='move'){ f0=2400; f1=2200; len=0.008; amp=0.035; }
  else if(e.kind==='tick'){ f0=1900; f1=1700; len=0.008; amp=0.03; }
  else if(e.kind==='land'){ const a=e.area||1; f0=Math.max(110,420/Math.sqrt(a)+120); f1=f0*0.5; len=0.05+Math.min(0.08,a*0.006); amp=0.16; }
  else { f0=520; f1=260; len=0.25; amp=0.14; }
  o.frequency.setValueAtTime(f0,t0); o.frequency.exponentialRampToValueAtTime(f1,t0+len); g.gain.setValueAtTime(amp*vol,t0); g.gain.exponentialRampToValueAtTime(0.0001,t0+len); o.start(t0); o.stop(t0+len+0.01);
  if(e.kind==='end'){ const o2=ac.createOscillator(), g2=ac.createGain(); o2.connect(g2); g2.connect(dest); o2.type='square'; o2.frequency.setValueAtTime(780,t0+0.12); g2.gain.setValueAtTime(0.0001,t0); g2.gain.setValueAtTime(amp*vol,t0+0.12); g2.gain.exponentialRampToValueAtTime(0.0001,t0+0.5); o2.start(t0); o2.stop(t0+0.52); } }
let AC=null; function snd(e){ if(!$('sound').checked)return; try{ if(!AC)AC=new (window.AudioContext||window.webkitAudioContext)(); if(AC.state==='suspended')AC.resume(); scheduleSound(AC,AC.destination,e,AC.currentTime,+$('vol').value); }catch(err){} }

// ---------- プレビュー（実時間） ----------
let playTok=0, raf=0;
$('preview').onclick=()=>{ if(rendering)return; TL=compile(cfg()); const tl=TL; const tok=++playTok; let ei=0; const t0=performance.now(); $('preview').disabled=true; setStatus('preview  '+tl.dur.toFixed(2)+'s');
  const sorted=tl.snd.slice().sort((a,b)=>a.t-b.t);
  (function f(now){ if(tok!==playTok)return; const t=(now-t0)/1000; while(ei<sorted.length&&sorted[ei].t<=t){ snd(sorted[ei]); ei++; }
    drawAt($('stage'),Math.min(t,tl.dur)); if(t>=tl.dur){ $('preview').disabled=false; setStatus('preview done'); return; } raf=requestAnimationFrame(f); })(performance.now()); };
$('stopbtn').onclick=()=>{ playTok++; cancelAnimationFrame(raf); $('preview').disabled=false; if(!rendering)showStatic(); setStatus('stopped'); };

// ---------- 書き出し（1コマずつ描いて WebCodecs で動画に） ----------
let downloads=null; (async()=>{try{if(window.claude&&claude.use){downloads=await claude.use('downloads');}}catch(e){downloads=null;}})();
let fontCss=null;
async function loadFontCss(){ if(fontCss!==null)return fontCss; const b64=async u=>{const r=await fetch(u); const buf=await r.arrayBuffer(); let s=''; const a=new Uint8Array(buf); for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode.apply(null,a.subarray(i,i+0x8000)); return btoa(s);};
  try{ const [r,b]=await Promise.all([b64('mono.woff2'),b64('mono-bold.woff2')]); fontCss="@font-face{font-family:'Mono';font-weight:400;src:url(data:font/woff2;base64,"+r+") format('woff2')}@font-face{font-family:'Mono';font-weight:700;src:url(data:font/woff2;base64,"+b+") format('woff2')}"; }catch(e){ fontCss=''; } return fontCss; }
function svgToImage(svg,W,H,css){ const c=svg.cloneNode(true); c.setAttribute('xmlns',NS); c.setAttribute('width',W); c.setAttribute('height',H); if(css){ const st=document.createElementNS(NS,'style'); st.textContent=css; c.insertBefore(st,c.firstChild); }
  const xml=new XMLSerializer().serializeToString(c); const url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml;charset=utf-8'})); const img=new Image();
  return new Promise((ok,ng)=>{ img.onload=()=>{URL.revokeObjectURL(url);ok(img);}; img.onerror=e=>{URL.revokeObjectURL(url);ng(e);}; img.src=url; }); }
async function pickCodecs(W,H,fps,withAudio){ if(!('VideoEncoder' in window))return null;
  const tryV=async c=>{ try{ return (await VideoEncoder.isConfigSupported({codec:c,width:W,height:H,framerate:fps,bitrate:12_000_000})).supported; }catch(e){ return false; } };
  const tryA=async c=>{ try{ return (await AudioEncoder.isConfigSupported({codec:c,sampleRate:48000,numberOfChannels:1,bitrate:128000})).supported; }catch(e){ return false; } };
  const v264=W>1920?'avc1.640033':'avc1.640028';
  if(await tryV(v264)&&(!withAudio||await tryA('mp4a.40.2'))) return {container:'mp4',v:v264,a:'mp4a.40.2'};
  if(await tryV('avc1.4d0028')&&(!withAudio||await tryA('mp4a.40.2'))) return {container:'mp4',v:'avc1.4d0028',a:'mp4a.40.2'};
  if(await tryV('vp09.00.40.08')&&(!withAudio||await tryA('opus'))) return {container:'webm',v:'vp09.00.40.08',a:'opus'};
  if(await tryV('vp8')&&(!withAudio||await tryA('opus'))) return {container:'webm',v:'vp8',a:'opus'};
  return null; }
async function renderAudio(tl,vol){ const sr=48000; const ac=new OfflineAudioContext(1,Math.ceil((tl.dur+0.6)*sr),sr); tl.snd.forEach(e=>scheduleSound(ac,ac.destination,e,e.t,vol)); return await ac.startRendering(); }
const vname=ext=>'jigumi_'+ST.o.N+'x'+ST.o.N+'_s'+ST.o.seed+(ST.o.rot?'':'_norot')+'_fall'+$('speed').value+'_'+ST.picks.slice(0,4).map(p=>p?p.q.e:'').join('')+'.'+ext;
$('render').onclick=async()=>{ if(rendering)return; playTok++; cancelAnimationFrame(raf); const tl=compile(cfg()); TL=tl;
  const W=+$('size').value, H=W, fps=30, withAudio=$('sound').checked, total=Math.ceil(tl.dur*fps);
  const codecs=await pickCodecs(W,H,fps,withAudio); if(!codecs){ setStatus('このブラウザでは動画を書き出せません（WebCodecs 非対応）。Chrome / Edge をお使いください'); return; }
  rendering=true; $('render').disabled=true; $('preview').disabled=true; $('prog').style.display=''; $('result').innerHTML='';
  const css=(V().ruler||V().plist)?await loadFontCss():''; const svg=document.createElementNS(NS,'svg'); const cv=$('cv'); cv.width=W; cv.height=H; const g2=cv.getContext('2d'); const paper=$('paper').value;
  const isMp4=codecs.container==='mp4'; let muxer,target;
  if(isMp4){ target=new Mp4Muxer.ArrayBufferTarget(); muxer=new Mp4Muxer.Muxer({target,video:{codec:'avc',width:W,height:H},audio:withAudio?{codec:'aac',sampleRate:48000,numberOfChannels:1}:undefined,fastStart:'in-memory'}); }
  else { target=new WebMMuxer.ArrayBufferTarget(); muxer=new WebMMuxer.Muxer({target,video:{codec:codecs.v.startsWith('vp8')?'V_VP8':'V_VP9',width:W,height:H,frameRate:fps},audio:withAudio?{codec:'A_OPUS',sampleRate:48000,numberOfChannels:1}:undefined}); }
  let failed=null; const venc=new VideoEncoder({output:(ch,meta)=>muxer.addVideoChunk(ch,meta),error:e=>{failed=e;}});
  venc.configure({codec:codecs.v,width:W,height:H,framerate:fps,bitrate:W>1440?24_000_000:12_000_000,...(isMp4?{avc:{format:'avc'}}:{})});
  try{
    if(withAudio){ const buf=await renderAudio(tl,+$('vol').value); const aenc=new AudioEncoder({output:(ch,meta)=>muxer.addAudioChunk(ch,meta),error:e=>{failed=e;}});
      aenc.configure({codec:codecs.a,sampleRate:48000,numberOfChannels:1,bitrate:128000}); const data=buf.getChannelData(0), CH=4800, n=Math.min(data.length,Math.ceil(tl.dur*48000));
      for(let i=0;i<n;i+=CH){ const m=Math.min(CH,n-i); const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:m,numberOfChannels:1,timestamp:Math.round(i/48000*1e6),data:data.subarray(i,i+m)}); aenc.encode(ad); ad.close(); }
      await aenc.flush(); aenc.close(); }
    const t0=performance.now();
    for(let f=0;f<total;f++){ if(failed)throw failed; drawAt(svg,f/fps); const img=await svgToImage(svg,W,H,css); g2.fillStyle=paper; g2.fillRect(0,0,W,H); g2.drawImage(img,0,0,W,H);
      const vf=new VideoFrame(cv,{timestamp:Math.round(f*1e6/fps),duration:Math.round(1e6/fps)}); venc.encode(vf,{keyFrame:f%(fps*2)===0}); vf.close();
      while(venc.encodeQueueSize>6)await new Promise(r=>setTimeout(r,5));
      if(f%5===0){ const pc=Math.round((f+1)/total*100); $('bar').style.width=pc+'%'; const el_=(performance.now()-t0)/1000; setStatus('rendering '+(f+1)+'/'+total+'  '+pc+'%  残り約 '+Math.ceil(el_/(f+1)*(total-f-1))+'s'); }
      if(f%10===0)drawAt($('stage'),f/fps); }
    await venc.flush(); venc.close(); muxer.finalize();
    const blob=new Blob([target.buffer],{type:isMp4?'video/mp4':'video/webm'}); const name=vname(isMp4?'mp4':'webm'); const url=URL.createObjectURL(blob);
    const vid=document.createElement('video'); vid.controls=true; vid.src=url; vid.style.width='min(60vw,420px)'; $('result').appendChild(vid);
    const info=document.createElement('div'); info.className='hint'; info.textContent=name+'  ('+(blob.size/1048576).toFixed(1)+' MB, '+codecs.container.toUpperCase()+' '+codecs.v+(withAudio?' + '+codecs.a:'')+')'; $('result').appendChild(info);
    let saved=false; if(downloads){ try{ await downloads.save({filename:name,data:blob}); saved=true; }catch(e){} }
    if(!saved){ const a=document.createElement('a'); a.href=url; a.download=name; a.textContent='⤓ Download '+name; a.className='dl'; $('result').appendChild(a); try{a.click();}catch(e){} }
    setStatus('done  '+total+' frames  '+tl.dur.toFixed(2)+'s'); $('bar').style.width='100%';
  }catch(e){ console.error(e); setStatus('render failed: '+(e&&e.message||e)); }
  rendering=false; $('render').disabled=false; $('preview').disabled=false; showStatic(true); };

// ---------- 受け渡し ----------
const VK=['style','sw','pad','margin','ink','paper'], BK=['boxes','ruler','plist'];
function applyState(st){ SRC=st; const v=st.v||{}; VK.forEach(k=>{ if(v[k]!==undefined)$(k).value=v[k]; }); BK.forEach(k=>{ if(v[k]!==undefined)$(k).checked=!!v[k]; });
  const a=st.anim||{}; ['speed','gap','wander','rate','shift','fall','leadin','leadout','vol'].forEach(k=>{ if(a[k]!==undefined)$(k).value=a[k]; }); if(a.sound!==undefined)$('sound').checked=a.sound; if(a.vsize)$('size').value=a.vsize;
  ST=buildState(st.o); if(st.picks&&st.picks.length===ST.pcs.length)ST.picks=unpackPicks(st.picks); readouts(); }
function stateObj(){ const st=Object.assign({},SRC); st.v=Object.assign({},SRC.v||{},V()); st.picks=packPicks(ST.picks); st.anim={speed:$('speed').value,gap:$('gap').value,wander:$('wander').value,rate:$('rate').value,shift:$('shift').value,fall:$('fall').value,leadin:$('leadin').value,leadout:$('leadout').value,vol:$('vol').value,sound:$('sound').checked,vsize:$('size').value}; return st; }
$('back').addEventListener('click',e=>{ e.preventDefault(); if(!ST){ location.href='index.html'; return; } location.href='index.html#'+encodeURIComponent(JSON.stringify(stateObj())); });

// ---------- UI ----------
['speed','gap','wander','rate','shift','fall','leadin','leadout','style','sw','pad','margin','ink','paper','boxes','ruler','plist'].forEach(k=>{ $(k).oninput=()=>{ readouts(); if(ST&&!rendering){ playTok++; $('preview').disabled=false; showStatic(); } }; $(k).onchange=$(k).oninput; });
$('vol').oninput=readouts; $('sound').onchange=()=>{ readouts(); if($('sound').checked)snd({kind:'land',area:4}); };
let settingsOpen=true; $('settoggle').onclick=()=>{ settingsOpen=!settingsOpen; $('settings').style.display=settingsOpen?'':'none'; $('settoggle').classList.toggle('on',!settingsOpen); };
document.addEventListener('mousedown',e=>{ if(e.target.closest&&e.target.closest('button'))e.preventDefault(); },true);
document.addEventListener('keydown',e=>{ if(e.code==='Space'&&e.target.tagName!=='INPUT'&&e.target.tagName!=='SELECT'){ e.preventDefault(); if($('preview').disabled)$('stopbtn').click(); else $('preview').click(); } });
readouts();
fetch('parts.json').then(r=>r.json()).then(d=>{ PARTS=d; indexParts(); let st=null; try{ if(location.hash.length>1)st=JSON.parse(decodeURIComponent(location.hash.slice(1))); }catch(e){}
  if(!st){ setStatus('作品がありません。jigumi で作ってから ▶ Export を押してください'); return; } applyState(st); if(innerWidth<=820)$('settoggle').click(); showStatic(); });
