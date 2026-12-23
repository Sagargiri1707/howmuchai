import { esc } from './cards.js';

export function page(cards, { year, caption }) {
  const tweet = new URL('https://twitter.com/intent/tweet');
  tweet.searchParams.set('text', caption);
  tweet.searchParams.set('url', 'https://github.com/Sagargiri1707/howmuchai');
  const json = JSON.stringify({ year, caption }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:">
<title>How much AI? ${year}</title><style>${CSS}</style></head><body>
<main aria-label="Your year in cards">
${cards.map((c, i) => `<section id="${c.id}" data-ground="${c.ground}" data-ink="${c.ink}" aria-label="${i + 1} of ${cards.length}: ${esc(c.label)}"${i ? ' hidden' : ''}>${c.svg}</section>`).join('\n')}
</main>
<nav aria-label="Cards">${cards.map((c, i) => `<button data-go="${i}" aria-label="${esc(c.label)}"><i></i></button>`).join('')}</nav>
<footer><div><button id="prev">Back</button><button id="next">Next</button></div>
<div><a href="${esc(tweet.href)}" target="_blank" rel="noopener noreferrer" title="Review your caption on X before posting">Share on X (Twitter)</a><button id="copy">Copy caption</button><button id="all">Save all</button><button id="save">Save this card</button></div></footer>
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
footer a{display:inline-flex;align-items:center;text-decoration:none}
footer button,footer a{min-height:40px;padding:0 14px;border:1.5px solid;background:none;border-radius:4px;cursor:pointer}
footer button:hover,footer a:hover,#save{background:var(--ink);color:var(--ground);border-color:var(--ink)}
footer button:disabled{opacity:.4;cursor:default;background:none;color:inherit}
:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
@media(max-width:750px){footer,footer div{justify-content:center}footer button,footer a{padding:0 9px;font-size:14px}}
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
$('main').onclick=(e)=>go(at+(e.clientX<innerWidth/3?-1:1));
addEventListener('keydown',(e)=>{if(e.key==='ArrowRight')go(at+1);if(e.key==='ArrowLeft')go(at-1)});
go(Math.max(0,sections.findIndex(s=>'#'+s.id===location.hash)));`;
