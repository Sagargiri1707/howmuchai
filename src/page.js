import { esc } from './cards.js';

export function page(cards, { year, caption }) {
  const tweet = new URL('https://twitter.com/intent/tweet');
  tweet.searchParams.set('text', caption);
  const project = 'https://github.com/Sagargiri1707/howmuchai';
  tweet.searchParams.set('url', project);
  const json = JSON.stringify({ year, caption, project }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; media-src blob:">
<title>How much AI? ${year}</title><style>${CSS}</style></head><body>
<main aria-label="Your year in cards">
${cards.map((c, i) => `<section id="${c.id}" data-ground="${c.ground}" data-ink="${c.ink}" aria-label="${i + 1} of ${cards.length}: ${esc(c.label)}"${i ? ' hidden' : ''}>${c.svg}</section>`).join('\n')}
</main>
<nav aria-label="Cards">${cards.map((c, i) => `<button data-go="${i}" aria-label="${esc(c.label)}"><i></i></button>`).join('')}</nav>
<footer><div><button id="prev">Back</button><button id="next">Next</button></div>
<div><button id="share" aria-haspopup="dialog">Share on X (Twitter)</button><button id="copy">Copy caption</button><button id="all">Save all</button><button id="save">Save this card</button></div></footer>
<dialog id="video" aria-labelledby="title">
<button id="close" aria-label="Close">×</button>
<h2 id="title">Share on X (Twitter)</h2>
<p id="message" role="status">Preparing video…</p>
<div id="actions" hidden>
<video controls playsinline preload="metadata" aria-label="Your year in commits"></video>
<p class="caption">${esc(caption)}</p>
<button id="native" hidden>Share video + text · Choose X</button>
<p>On desktop, save the video and attach it to the prefilled X draft. If your browser exports WebM, use Chrome or Safari for MP4.</p>
<div class="row"><a id="download" download>Save video</a>
<a href="${esc(tweet.href)}" target="_blank" rel="noopener noreferrer">Open X draft ↗</a></div>
</div></dialog>
<p id="status" role="status"></p>
<script>const DATA=${json};${CLIENT}</script></body></html>`;
}

const CSS = `
:root{--ground:#FFC21A;--ink:#1F1500}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:12px;padding:16px;background:var(--ground);color:var(--ink);font:500 16px/1.3 'Helvetica Neue',Helvetica,Arial,sans-serif;transition:background .35s}
nav{grid-row:1;display:flex;gap:4px;width:min(100%,760px);margin:auto}
nav button{flex:1;height:24px;padding:10px 0;border:0;background:none;cursor:pointer}
nav i{display:block;height:4px;background:currentColor;opacity:.25}
nav [aria-current] i,nav .past i{opacity:1}
main{grid-row:2;min-height:0;display:grid;place-items:center}
section{height:100%;width:100%;min-height:0;display:grid;place-items:center}
section svg{display:block;max-width:100%;max-height:100%;width:auto;height:100%;min-height:0}
footer{grid-row:3;display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;width:min(100%,760px);margin:auto}
footer div{display:flex;gap:8px;flex-wrap:wrap}
button{font:inherit;color:inherit}
footer button{min-height:40px;padding:0 14px;border:1.5px solid;background:none;border-radius:4px;cursor:pointer}
footer button:hover,#save{background:var(--ink);color:var(--ground);border-color:var(--ink)}
footer button:disabled{opacity:.4;cursor:default;background:none;color:inherit}
:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
@media(max-width:750px){footer,footer div{justify-content:center}footer button{padding:0 9px;font-size:14px}}
dialog{width:min(520px,94vw);max-height:94dvh;padding:20px;border:0;border-radius:12px;background:#fff;color:#161616;font-size:15px}
dialog::backdrop{background:#0009}
dialog h2{margin:0;letter-spacing:-.04em}
#close{float:right;border:0;background:none;font-size:24px;cursor:pointer}
video{display:block;max-width:100%;width:34vh;aspect-ratio:4/5;margin:auto;background:#111}
.caption{white-space:pre-line;background:#f3f4f5;padding:12px;border-radius:6px}
.row{display:flex;flex-wrap:wrap;gap:8px}
.row>*,#native{display:inline-block;padding:10px 14px;border:1px solid;border-radius:6px;cursor:pointer;background:white}
.row a,#native{background:#111;color:white;text-decoration:none}
#download{color:#111;background:white}
#status{position:fixed;left:50%;top:44px;transform:translateX(-50%);margin:0;padding:8px 14px;background:var(--ink);color:var(--ground);border-radius:4px}
#status:empty{display:none}
@media (prefers-reduced-motion:no-preference){
.play .c{animation:pop .3s both}
${Array.from({ length: 12 }, (_, i) => `.play .d${i}{animation-delay:${i * 55}ms}`).join('')}
@keyframes pop{from{opacity:0}}}
@media (prefers-reduced-motion:reduce){body{transition:none}}`;

const CLIENT = `
const $=(q)=>document.querySelector(q),sections=[...document.querySelectorAll('section')],dots=[...document.querySelectorAll('nav button')];
let at=0,timer;
function say(m){$('#status').textContent=m;clearTimeout(timer);timer=setTimeout(()=>{$('#status').textContent=''},2600)}
function go(i){at=Math.max(0,Math.min(sections.length-1,i));
sections.forEach((s,n)=>{s.hidden=n!==at;s.classList.toggle('play',n===at)});
dots.forEach((d,n)=>{d.classList.toggle('past',n<at);n===at?d.setAttribute('aria-current','true'):d.removeAttribute('aria-current')});
const s=sections[at].dataset,r=document.documentElement.style;r.setProperty('--ground',s.ground);r.setProperty('--ink',s.ink);
$('#prev').disabled=at===0;$('#next').disabled=at===sections.length-1;history.replaceState(null,'','#'+sections[at].id)}
async function png(section){const src=new XMLSerializer().serializeToString(section.querySelector('svg'));
const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(src);await img.decode();
const c=document.createElement('canvas');c.width=1080;c.height=1350;c.getContext('2d').drawImage(img,0,0,1080,1350);
return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('empty image')),'image/png'))}
async function save(section,n){const a=document.createElement('a'),url=URL.createObjectURL(await png(section));
a.href=url;a.download='howmuchai-'+DATA.year+'-'+(n+1)+'-'+section.id+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)}
const attempt=(fn,done)=>async()=>{try{await fn();say(done)}catch(e){say('That did not work: '+e.message)}};
$('#prev').onclick=()=>go(at-1);$('#next').onclick=()=>go(at+1);dots.forEach((d,n)=>d.onclick=()=>go(n));
$('#save').onclick=attempt(()=>save(sections[at],at),'Card saved');
$('#all').onclick=attempt(async()=>{for(const [n,s] of sections.entries()){await save(s,n);await new Promise(r=>setTimeout(r,250))}},'All cards saved');
$('#copy').onclick=attempt(()=>navigator.clipboard.writeText(DATA.caption),'Caption copied');
const dialog=$('#video'), message=$('#message'), player=$('video');
let movie;
async function record(){
  const type=['video/mp4;codecs=avc1.420028','video/mp4','video/webm;codecs=vp9','video/webm']
    .find(t=>window.MediaRecorder?.isTypeSupported(t));
  if(!type)throw new Error('Try Chrome or Safari to export video.');
  const frames=[];
  for(const section of sections){
    if(!dialog.open)return;
    const img=new Image();
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(section.querySelector('svg')));
    await img.decode();
    frames.push(img);
  }
  const canvas=document.createElement('canvas');
  canvas.width=1080;canvas.height=1350;
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.drawImage(frames[0],0,0);
  const stream=canvas.captureStream(30), chunks=[];
  try{
    const recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:6000000});
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    await new Promise((resolve,reject)=>{
      let timer;
      recorder.onerror=e=>{clearInterval(timer);reject(e.error)};
      recorder.onstop=()=>{clearInterval(timer);resolve()};
      recorder.start();
      const start=performance.now(), duration=frames.length*3000+2000;
      timer=setInterval(()=>{
        const elapsed=performance.now()-start;
        if(!dialog.open || elapsed>=duration){recorder.stop();return}
        const i=Math.min(Math.floor(elapsed/3000),frames.length-1);
        const t=Math.min(1,(elapsed-i*3000)/350);
        ctx.drawImage(frames[i],0,0);
        if(i && t<1){
          ctx.save();ctx.beginPath();ctx.rect(0,0,1080,Math.round(1350*(1-t*t*(3-2*t))));ctx.clip();
          ctx.drawImage(frames[i-1],0,0);ctx.restore();
        }
        message.textContent='Recording card '+(i+1)+' of '+frames.length+' · Keep this tab visible · '+Math.ceil((duration-elapsed)/1000)+'s left';
      },1000/30);
    });
  }finally{stream.getTracks().forEach(track=>track.stop())}
  if(!dialog.open)return;
  if(!chunks.length)throw new Error('No video recorded. Try Chrome or Safari.');
  const ext=type.includes('mp4')?'mp4':'webm';
  return new File(chunks,'howmuchai-'+DATA.year+'.'+ext,{type:'video/'+ext});
}
function payload(){return {files:[movie],text:DATA.caption+'\\n\\n'+DATA.project}}
$('#share').onclick=async()=>{
  dialog.showModal();
  if(movie)return;
  $('#share').disabled=true;
  message.textContent='Preparing your cards…';
  try{
    movie=await record();
    if(!movie)return;
    const save=$('#download');
    save.href=player.src=URL.createObjectURL(movie);
    save.download=movie.name;
    save.textContent='Save '+movie.type.split('/')[1].toUpperCase();
    $('#actions').hidden=false;
    message.textContent='Review all '+sections.length+' cards for names and private details before sharing.';
    $('#native').hidden=!(navigator.share && navigator.canShare?.(payload()));
  }catch(e){message.textContent='Video export failed. '+e.message}
  finally{$('#share').disabled=false}
};
$('#close').onclick=()=>dialog.close();
dialog.onclose=()=>player.pause();
$('#native').onclick=async()=>{
  try{await navigator.share(payload())}
  catch(e){if(e.name!=='AbortError')message.textContent='Save the video and attach it to the X draft.'}
};
$('main').onclick=(e)=>go(at+(e.clientX<innerWidth/3?-1:1));
addEventListener('keydown',(e)=>{if(dialog.open)return;if(e.key==='ArrowRight')go(at+1);if(e.key==='ArrowLeft')go(at-1)});
go(Math.max(0,sections.findIndex(s=>'#'+s.id===location.hash)));`;
