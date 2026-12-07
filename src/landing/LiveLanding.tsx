/**
 * live.nanosyllabus.com's landing page, built from the Figma redesign
 * (file 5D1OeHdCb2HU4uefNHKs73, frame 476:591 desktop; 340:9841 mobile).
 * Pre-rendered to dist/landing-live.html by scripts/prerender-landing.mjs.
 * Styles are in
 * live-landing.css (plain CSS, measurements from the frame, 1520 wide).
 * nanosyllabus.com keeps the waitlist page (MainLandingView).
 */
import type React from 'react';
import { WHATSAPP_URL } from '../lib/contact';

const DEMO_LESSON = '/demo'; // always a demo lesson that is live (src/pages/Demo.tsx)
// Get Started / Enroll / Start now: browse the programs first (public).
const START = '/courses';
// "Book a free session": the same Calendly link the waitlist site uses.
const BOOK_CALL_URL = 'https://calendly.com/surfwithprashant/30min';

const Arrow = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <path d="M4.5 13.5 13.5 4.5M6 4.5h7.5V12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function Btn({ href, children, tone = 'blue', className = '' }: { href: string; children: React.ReactNode; tone?: 'blue' | 'dark'; className?: string }) {
  return (
    <a href={href} className={`ll-btn ll-btn-${tone} ${className}`}>
      <span>{children}</span>
      <Arrow />
    </a>
  );
}

const icons = {
  target: (
    <svg width="31" height="31" viewBox="0 0 31 31" fill="none" aria-hidden="true">
      <g stroke="#000" strokeOpacity=".7" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="15.5" cy="15.51" r="4.56" />
        <circle cx="15.5" cy="15.51" r="11.07" />
        <path d="M29.17 15.5h-5.36M7.13 15.5H1.76M15.5 1.76V7.1M15.5 23.88v5.36" />
      </g>
    </svg>
  ),
  bulb: (
    <svg width="23" height="23" viewBox="0 0 23 23" fill="none" aria-hidden="true">
      <path fill="#172019" d="M2.875 8.625a8.625 8.625 0 1 1 14.625 6.196c-.292.282-.516.575-.651.89l-1.095 2.542a.719.719 0 0 1-.66.434.719.719 0 0 1 0 1.438.719.719 0 0 1 0 1.437l-.322.643a1.437 1.437 0 0 1-1.285.795H9.513a1.437 1.437 0 0 1-1.285-.795l-.322-.643a.719.719 0 0 1 0-1.437.719.719 0 0 1 0-1.438.719.719 0 0 1-.661-.434l-1.094-2.544a2.962 2.962 0 0 0-.651-.888 8.597 8.597 0 0 1-2.625-6.196ZM11.5 1.438a7.187 7.187 0 0 0-5 12.35c.378.366.739.812.972 1.353l.91 2.109h6.24l.909-2.109c.233-.541.594-.987.972-1.352A7.188 7.188 0 0 0 11.5 1.437Z" />
    </svg>
  ),
  compass: (
    <svg width="24" height="25" viewBox="0 0 24 25" fill="none" aria-hidden="true">
      <path fill="#172019" d="M12 1.563C6.202 1.563 1.5 6.46 1.5 12.5S6.202 23.438 12 23.438 22.5 18.54 22.5 12.5 17.798 1.563 12 1.563Zm0 20.02c-4.814 0-8.719-4.068-8.719-9.083S7.186 3.418 12 3.418s8.719 4.067 8.719 9.082-3.905 9.082-8.719 9.082Zm4.65-14.359a.737.737 0 0 0-.574.012L9.724 10.132l-2.777 6.616a.84.84 0 0 0 0 .627.75.75 0 0 0 .689.469.71.71 0 0 0 .3-.066l6.351-2.896 2.778-6.616a.83.83 0 0 0-.415-1.042Zm-3.131 5.823.614.64-.994 1.035-.614-.64-3.619 1.65 1.582-3.77-.597-.625.993-1.035.598.623 3.621-1.648-1.584 3.77Z" />
    </svg>
  ),
  refresh: (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path fill="#172019" d="M19.07 4.93A9.97 9.97 0 0 0 8.1 2.79a10.02 10.02 0 0 0-6.11 9.21h2a7.94 7.94 0 0 1 4.89-7.36 8.05 8.05 0 0 1 6.23 0 7.96 7.96 0 0 1 3.02 2.24L16 9.01h6V3l-2.45 2.45c-.15-.18-.31-.36-.48-.52Zm.3 10.18a7.96 7.96 0 0 1-10.49 4.25 7.96 7.96 0 0 1-3.02-2.24L7.99 14.99H2v6l2.45-2.45c.15.18.31.36.48.52A9.97 9.97 0 0 0 12 21.99a9.99 9.99 0 0 0 10-10h-2c0 1.08-.21 2.13-.63 3.11Z" />
    </svg>
  ),
  book: (
    <svg width="40" height="33" viewBox="0 0 40 33" fill="none" aria-hidden="true">
      <path d="M20 30.91s2.73-1.82 9.09-1.82 9.09 1.82 9.09 1.82V5.45s-2.73-3.63-9.09-3.63S20 5.45 20 5.45s-2.73-3.63-9.09-3.63-9.09 3.63-9.09 3.63v25.46s2.73-1.82 9.09-1.82S20 30.91 20 30.91Zm0-25.46v25.46" stroke="#000" strokeWidth="3.64" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

/** "Why Choose NanoSyllabus?": moved here from the program page (ProgramDetail.tsx). */
const FEATURES = [
  { icon: '/app/program/feat-syllabus.svg', w: 37, h: 39, lines: ['Full Syllabus', 'Covered'] },
  { icon: '/app/program/feat-derivation.svg', w: 33, h: 39, lines: ['Derivations', 'Explained'] },
  { icon: '/app/program/feat-language.svg', w: 42, h: 39, lines: ['Nepali', 'Translation'] },
  { icon: '/app/program/feat-video.svg', w: 41, h: 39, lines: ['Videos for', 'Every Topic'] },
  { icon: '/app/program/feat-questions.svg', w: 39, h: 39, lines: ['Old Questions', 'Solved'] },
];

const audiences = [
  { icon: icons.target, title: 'Students aiming for higher marks', text: 'See which topics cost you marks and spend your time there.' },
  { icon: icons.bulb, title: 'Students of difficult science subjects', small: true, text: 'Hard concepts explained step by step, then practised straight away.' },
  { icon: icons.compass, title: 'Students preparing independently', text: 'No tutor? A clear path through your syllabus replaces guesswork.' },
  { icon: icons.refresh, title: 'Students who struggle with revision', small: true, text: 'Short lessons and visible progress make revision manageable' },
];

const courses = [
  { name: 'Bsc.CSIT', bg: '#eaf3d9' },
  { name: 'BEI', bg: '#e8eaf8' },
  { name: 'BCT', bg: '#f6ebd7' },
];

/* [desktop label, phone label (Figma 340:10026), recorded lectures, Q&A collections] */
const rows: [string, string, string, string][] = [
  ['Clear explanation', 'Clear explanation', 'Yes', 'Rarely'],
  ['You take part while learning', 'Interactive learning', 'No', 'No'],
  ['Instant feedback on your answers', 'Instant feedback', 'No', 'No'],
  ['Focused on your exam', 'Exam-focused', 'Sometimes', 'Yes'],
  ["Shows what you still don't know", 'Identify knowledge gaps', 'No', 'No'],
];

/* "Book a free counselor" cards (Figma 556:613, button per card from
   541:3078): photo left, card right with name, role, a short note and a
   button: "Book a call" (Calendly) or "Whatsapp" (wa.me chat).
   Assets in public/landing/counselor/. */
const C = '/landing/counselor';
const counselors = [
  {
    id: 'ramesh', name: 'Ramesh Shrestha', role: 'Co-Founder, Chairman', photo: `${C}/ramesh-card.webp`, w: 336, h: 420, action: 'call',
    note: 'Many students know the topics but lose marks in how they write the answers. I help you practise the right questions and fix the small mistakes.',
  },
  {
    id: 'prashant', name: 'Prashant Soni', role: 'Co-Founder, CEO', photo: `${C}/prashant-card.webp`, w: 406, h: 406, action: 'whatsapp',
    note: 'I have seen many students struggle with back exams. Most of the time it is not a lack of effort, it is not knowing where to start. We sit down together and build a clear plan.',
  },
];

const faqs = [
  { q: 'What is NanoSyllabus?', a: 'Interactive video lessons built from your syllabus. You answer as you learn and see what you still need to work on.' },
  { q: 'How is it different from YouTube lectures or my notes?', a: 'Lectures and notes are one-way. NanoSyllabus asks, checks and shows your gaps.' },
  { q: 'Why not just use ChatGPT?', a: "It doesn't know your syllabus or track what you've covered, and it won't tell you if you're not ready. NanoSyllabus follows your course topic by topic and measures what you actually know." },
  { q: 'Can it replace my classes or teacher?', a: 'No. It works alongside them for understanding, practice and revision.' },
];

/* The demo video player, styled as in the frame: big play button, a seek
   bar, the time, and the control row. Icons are the frame's own. */
const ctl = (d: React.ReactNode, w = 26) => (
  <svg width="25" height="25" viewBox={`0 0 ${w} ${w}`} fill="none" aria-hidden="true">{d}</svg>
);
const S = { stroke: '#fff', strokeOpacity: 0.9, strokeWidth: 1.625, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const SPEAKER = <path {...S} strokeLinecap="butt" strokeLinejoin="miter" d="M2.17 10.83v4.34c0 2.16 1.08 3.25 3.25 3.25h1.55c.4 0 .8.12 1.14.32l3.17 1.98c2.73 1.71 4.97.47 4.97-2.75V8.03c0-3.23-2.24-4.47-4.97-2.75L8.11 7.26c-.34.2-.74.32-1.14.32H5.42c-2.17 0-3.25 1.09-3.25 3.25Z" />;
const I = {
  back: ctl(<><path {...S} d="M21.93 7.82v10.37c0 2.12-2.31 3.46-4.15 2.39l-4.5-2.59-4.5-2.6c-1.84-1.06-1.84-3.71 0-4.77l4.5-2.6 4.5-2.59c1.84-1.06 4.15.26 4.15 2.39Z" /><path {...S} d="M4.07 19.7V6.3" /></>),
  fwd: ctl(<><path {...S} d="M4.07 7.82v10.37c0 2.12 2.31 3.46 4.15 2.39l4.5-2.59 4.5-2.6c1.84-1.06 1.84-3.71 0-4.77l-4.5-2.6-4.5-2.59C6.38 4.37 4.07 5.69 4.07 7.82Z" /><path {...S} d="M21.93 19.7V6.3" /></>),
  share: ctl(<path fill="#fff" fillOpacity=".9" d="M19.094 16.86c-.724 0-1.392.253-1.915.677l-5.26-3.806a3.85 3.85 0 0 0 0-1.462l5.26-3.806a3.047 3.047 0 1 0-1.013-1.524l-4.997 3.618a4.063 4.063 0 1 0 0 4.885l4.997 3.618a3.047 3.047 0 1 0 2.928-2.2Zm0-12.087a1.32 1.32 0 1 1 0 2.64 1.32 1.32 0 0 1 0-2.64ZM7.922 15.234a2.234 2.234 0 1 1 0-4.468 2.234 2.234 0 0 1 0 4.468Zm11.172 5.993a1.32 1.32 0 1 1 0-2.64 1.32 1.32 0 0 1 0 2.64Z" />),
  sound: ctl(<>{SPEAKER}<path {...S} d="M19.5 8.67a7.2 7.2 0 0 1 0 8.66M21.48 5.96a11.9 11.9 0 0 1 0 14.08" /></>),
  muted: ctl(<>{SPEAKER}<path {...S} d="m19 10 5 5M24 10l-5 5" /></>),
  cc: (
    <svg width="25" height="25" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path {...S} strokeWidth={1.5} d="M9 22h6c5 0 7-2 7-7V9c0-5-2-7-7-7H9C4 2 2 4 2 9v6c0 5 2 7 7 7Z" />
      <path {...S} strokeWidth={1.5} d="M16.5 15.5h-2.11M12.4 15.5H7.5M16.5 12.5h-5.53M7.5 12.5h1.03" />
    </svg>
  ),
  full: ctl(<><path {...S} d="M9.75 23.83h6.5c5.42 0 7.58-2.16 7.58-7.58v-6.5c0-5.42-2.16-7.58-7.58-7.58h-6.5c-5.42 0-7.58 2.16-7.58 7.58v6.5c0 5.42 2.16 7.58 7.58 7.58Z" /><path {...S} d="M13.65 20.04h4.12c1.62 0 2.27-.65 2.27-2.27v-1.95c0-1.63-.65-2.28-2.27-2.28h-4.12c-1.62 0-2.27.65-2.27 2.28v1.95c0 1.62.65 2.27 2.27 2.27Z" /></>),
};
const BIG_PLAY = (
  <svg width="91" height="91" viewBox="0 0 92 92" fill="none" aria-hidden="true">
    <rect x="1.06" y="1.06" width="89.88" height="89.88" rx="44.63" stroke="#fff" strokeOpacity=".5" strokeWidth="2.13" />
    <path fill="#fff" d="M46 5.75C23.77 5.75 5.75 23.77 5.75 46S23.77 86.25 46 86.25 86.25 68.23 86.25 46 68.23 5.75 46 5.75Zm12.95 40.87L39.32 60.9a.75.75 0 0 1-1.14-.59V31.78a.75.75 0 0 1 1.14-.58l19.62 14.26a.71.71 0 0 1 0 1.16Z" />
  </svg>
);

// "Choose your program" 3D carousel (2026-12-07, user: a rotating carousel like a cover-flow reference,
// in our own look). The page ships no bundle, so this is plain inline JS.
// - Builds the cards from the real programs (/api/programs), shuffled every visit; the pre-rendered cards are the fallback.
// - Each card gets data-pos (-2..2 or "far"); the CSS turns that into the 3D placement and animates the move.
// - Turns every 3s; pauses on mouse hover/keyboard focus, off screen and in a hidden tab. Reduced motion: no auto-turn.
// - Builds once: the stage stays hidden until /api/programs answers (or 2.5s pass, then the fallback shows), so
//   the cards never get swapped out under the viewer. No per-card fill-mode animation: it pinned opacity and
//   left cards invisible or the front card see-through.
// - Prev/next buttons, dots, click a side card to bring it forward, swipe on touch.
const FLOW_SCRIPT = `(function(){var root=document.querySelector('[data-flow]');if(!root)return;
var stage=root.querySelector('.ll-flow-stage'),dots=root.querySelector('.ll-flow-dots'),tpl=stage.querySelector('.ll-flow-card');if(!tpl)return;
var still=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
var tints=['#eaf3d9','#e8eaf8','#f6ebd7','#e2f0f3','#f5e6ec','#efe9f9'];
var cards=[],marks=[],cur=0,timer=0,paused=false,seen=true;
function q(el,s){return el.querySelector(s)}
function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function layout(){var n=cards.length;cards.forEach(function(el,i){var k=i-cur;if(k>n/2)k-=n;if(k<-n/2)k+=n;if(n%2===0&&k===-n/2)k=n/2;
el.setAttribute('data-pos',Math.abs(k)>2?'far':String(k));if(k===0){el.tabIndex=0;el.removeAttribute('aria-hidden')}else{el.tabIndex=-1;el.setAttribute('aria-hidden','true')}});
marks.forEach(function(d,i){if(i===cur)d.setAttribute('aria-current','true');else d.removeAttribute('aria-current')})}
function go(i,manual){if(!cards.length)return;cur=(i+cards.length)%cards.length;layout();if(manual)restart()}
function restart(){clearInterval(timer);if(still||cards.length<2)return;timer=setInterval(function(){if(!paused&&seen&&!document.hidden)go(cur+1)},3000)}
function build(list,start){stage.innerHTML='';dots.innerHTML='';marks=[];
cards=list.map(function(p,i){var el=tpl.cloneNode(true);el.href=p.href;el.style.setProperty('--tint',p.bg);
q(el,'.ll-flow-name').textContent=p.short;q(el,'.ll-flow-mark').textContent=p.short;
var f=q(el,'.ll-flow-full');f.textContent=p.sub;f.title=p.sub;q(el,'.ll-flow-meta').textContent=p.meta||'';
var t=q(el,'.ll-flow-tag');t.textContent=p.tag;t.classList.toggle('is-open',!p.soon);
el.setAttribute('aria-label',p.short+': '+p.sub+', '+p.tag);
el.addEventListener('click',function(e){if(i!==cur){e.preventDefault();go(i,true)}});stage.appendChild(el);
var d=document.createElement('button');d.type='button';d.className='ll-flow-dot';d.setAttribute('aria-label','Show '+p.short);
d.addEventListener('click',function(){go(i,true)});dots.appendChild(d);marks.push(d);return el});
root.classList.toggle('is-single',cards.length<2);cur=start||0;layout();restart();root.classList.remove('is-wait')}
q(root,'[data-flow-prev]').addEventListener('click',function(){go(cur-1,true)});
q(root,'[data-flow-next]').addEventListener('click',function(){go(cur+1,true)});
root.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse')paused=true});root.addEventListener('pointerleave',function(){paused=false});
root.addEventListener('focusin',function(e){try{if(e.target.matches(':focus-visible'))paused=true}catch(_){}});root.addEventListener('focusout',function(){paused=false});
root.addEventListener('keydown',function(e){if(e.key==='ArrowLeft'){go(cur-1,true)}else if(e.key==='ArrowRight'){go(cur+1,true)}});
var sx=null;stage.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse')sx=e.clientX});
stage.addEventListener('pointerup',function(e){if(sx===null)return;var dx=e.clientX-sx;sx=null;if(Math.abs(dx)>40)go(cur+(dx<0?1:-1),true)});
if('IntersectionObserver' in window)new IntersectionObserver(function(e){seen=e[0].isIntersecting}).observe(root);
var all=[].slice.call(stage.querySelectorAll('.ll-flow-card'));
var fallback=all.map(function(el){return{short:q(el,'.ll-flow-name').textContent,sub:q(el,'.ll-flow-full').textContent,tag:q(el,'.ll-flow-tag').textContent,soon:true,href:el.getAttribute('href'),bg:el.style.getPropertyValue('--tint')}});
var done=false;root.classList.add('is-wait');
function useFallback(){if(done)return;done=true;build(fallback,Math.max(0,all.findIndex(function(el){return el.getAttribute('data-pos')==='0'})))}
var wait=setTimeout(useFallback,2500);
fetch('/api/programs',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(d){
if(done)return;var ps=((d&&d.programs)||[]).filter(function(p){return p&&p.slug&&p.short});if(!ps.length)return useFallback();
done=true;clearTimeout(wait);build(shuffle(ps.map(function(p,i){return{short:p.short,sub:p.name||p.place||p.university||'',meta:[p.place||p.university,p.years?p.years+' years':''].filter(Boolean).join(' · '),tag:p.soon?'Coming soon':'Available now',soon:!!p.soon,href:'/programs/'+encodeURIComponent(p.slug),bg:tints[i%tints.length]}})))
}).catch(useFallback)})();`;

// The page ships no bundle; this inline script drives the player.
// - Loads the video when it enters view, but waits for the viewer to play it.
// - Pauses playback when it scrolls out of view.
const PLAYER_SCRIPT = `(function(){var r=document.querySelector('[data-player]');if(!r)return;var v=r.querySelector('video'),bar=r.querySelector('.ll-video-bar'),time=r.querySelector('.ll-video-time'),snd=r.querySelector('[data-a=mute]'),hint=r.querySelector('.ll-video-sound');v.muted=true;v.defaultMuted=true;var seen=false,idle;
function f(t){t=Math.max(0,Math.floor(t||0));return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}
function tick(){var d=v.duration||0,p=d?v.currentTime/d:0;bar.value=Math.round(p*1000);bar.style.setProperty('--p',(p*100)+'%');time.textContent=f(v.currentTime)+' / '+f(d)}
function state(){r.classList.toggle('is-playing',!v.paused);r.classList.toggle('is-muted',v.muted);snd.setAttribute('aria-label',v.muted?'Turn sound on':'Mute');hint.hidden=!(v.muted&&!v.paused)}
function play(){var p=v.play();if(p)p.catch(function(){})}
function toggle(){if(v.paused){play()}else{v.pause()}}
function wake(){r.classList.remove('is-idle');clearTimeout(idle);if(!v.paused)idle=setTimeout(function(){r.classList.add('is-idle')},2500)}
['play','pause','volumechange','ended'].forEach(function(e){v.addEventListener(e,function(){state();wake()})});
v.addEventListener('timeupdate',tick);v.addEventListener('loadedmetadata',tick);
v.addEventListener('click',toggle);r.querySelector('.ll-video-big').addEventListener('click',toggle);
r.addEventListener('pointermove',wake);r.addEventListener('focusin',wake);
bar.addEventListener('input',function(){if(v.duration){v.currentTime=bar.value/1000*v.duration;tick()}});
function unmute(){v.muted=false;play()}
hint.addEventListener('click',unmute);
r.querySelector('.ll-video-ctl').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var a=b.dataset.a;
if(a==='back')v.currentTime=Math.max(0,v.currentTime-10);
else if(a==='fwd')v.currentTime=Math.min(v.duration||0,v.currentTime+10);
else if(a==='mute'){if(v.muted)unmute();else v.muted=true}
else if(a==='share'){var u=location.origin+'/';if(navigator.share)navigator.share({title:document.title,url:u}).catch(function(){});else if(navigator.clipboard)navigator.clipboard.writeText(u).then(function(){b.setAttribute('aria-label','Link copied');b.classList.add('is-done');setTimeout(function(){b.classList.remove('is-done');b.setAttribute('aria-label','Share')},1600)})}
else if(a==='full'){var el=r;if(document.fullscreenElement)document.exitFullscreen();else if(el.requestFullscreen)el.requestFullscreen().catch(function(){});else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen()}});
r.addEventListener('keydown',function(e){if(e.target===bar)return;if(e.key===' '||e.key==='k'){e.preventDefault();toggle()}else if(e.key==='ArrowRight')v.currentTime+=5;else if(e.key==='ArrowLeft')v.currentTime-=5;else if(e.key==='m')v.muted=!v.muted});
if('IntersectionObserver' in window)new IntersectionObserver(function(es){es.forEach(function(e){var on=e.intersectionRatio>=0.5;if(on){if(!seen){seen=true;v.preload='auto'}}else if(!v.paused){v.pause()}})},{threshold:[0,0.5]}).observe(r);
state();tick()})();
(function(){var b=document.querySelector('.ll-book-scene');if(!b||!('IntersectionObserver' in window))return;b.classList.add('is-off');new IntersectionObserver(function(es){es.forEach(function(e){b.classList.toggle('is-off',!e.isIntersecting)})}).observe(b)})();`;

export function LiveLanding() {
  return (
    <div className="ll">
      <header className="ll-nav">
        <div className="ll-nav-in">
          <a href="/" className="ll-brand" aria-label="Nano Syllabus home">
            <img src="/brand-logo.svg" width="184" height="47" alt="" />
          </a>
          <Btn href={DEMO_LESSON} tone="dark" className="ll-nav-btn">Demo lesson</Btn>
        </div>
      </header>

      <main id="main-content">
        <section className="ll-hero">
          <div className="ll-hero-glow" aria-hidden="true" />
          <div className="ll-hero-glow2" aria-hidden="true" />
          <div className="ll-hero-stage">
            <img className="ll-card ll-card-1" src="/landing/card-1.webp" width="266" height="292" alt="" />
            <img className="ll-card ll-card-2" src="/landing/card-2.webp" width="280" height="299" alt="" />
            <img className="ll-card ll-card-3" src="/landing/card-3.webp" width="299" height="323" alt="" />
            <img className="ll-card ll-card-4" src="/landing/card-4.webp" width="296" height="321" alt="" />
            <div className="ll-hero-copy">
              <h1>Ace exams with short interactive video lesson</h1>
              {/* Mobile (340:9841) keeps the short line; desktop (476:591) has the long one. */}
              <p className="ll-hero-short">Watch, learn and revise with ease. Turn notes into simple video lessons.</p>
              <p className="ll-hero-long">Watching a lesson isn&apos;t studying if you forget it five minutes later. Nano Syllabus makes you think, answer interactive questions, and spot weak topics instantly, so every video becomes active exam preparation.</p>
              <Btn href={START}>Get Started</Btn>
            </div>
          </div>
        </section>

        <div className="ll-wrap">
          <div className="ll-video is-muted" data-player tabIndex={-1}>
            <video
              src="/demo-video/nanosyllabus-promo.mp4"
              poster="/demo-video/nanosyllabus-promo-poster.jpg"
              muted
              playsInline
              preload="none"
              aria-label="NanoSyllabus product video"
            />
            <button type="button" className="ll-video-big" aria-label="Play video">{BIG_PLAY}</button>
            <button type="button" className="ll-video-sound" hidden>
              {I.muted}
              <span>Tap for sound</span>
            </button>
            <div className="ll-video-ui">
              <input className="ll-video-bar" type="range" min="0" max="1000" step="1" defaultValue="0" aria-label="Seek" />
              <div className="ll-video-row">
                <span className="ll-video-time">00:00 / 00:53</span>
                <span className="ll-video-ctl">
                  <button type="button" data-a="back" aria-label="Back 10 seconds" className="ll-hide-sm">{I.back}</button>
                  <button type="button" data-a="fwd" aria-label="Forward 10 seconds" className="ll-hide-sm">{I.fwd}</button>
                  <i className="ll-hide-sm" />
                  <button type="button" data-a="share" aria-label="Share" className="ll-hide-sm">{I.share}</button>
                  <button type="button" data-a="mute" aria-label="Turn sound on">
                    <span className="ll-ico-on">{I.sound}</span>
                    <span className="ll-ico-off">{I.muted}</span>
                  </button>
                  <button type="button" data-a="cc" aria-label="Subtitles (not available for this video)" disabled className="ll-hide-sm">{I.cc}</button>
                  <button type="button" data-a="full" aria-label="Full screen">{I.full}</button>
                </span>
              </div>
            </div>
          </div>
        </div>

        <section className="ll-feats" aria-labelledby="ll-feats-h">
          <div className="ll-wrap">
            <h2 id="ll-feats-h" className="ll-h2">Why Choose NanoSyllabus?</h2>
            <ul className="ll-feats-row">
              {FEATURES.map((f) => (
                <li key={f.lines[0]}>
                  <img src={f.icon} width={f.w} height={f.h} alt="" aria-hidden="true" />
                  <span>{f.lines.map((line) => <span key={line}>{line}</span>)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="ll-band ll-who">
          <div className="ll-wrap">
            <h2 className="ll-h2">Who it&apos;s for</h2>
            <div className="ll-split ll-who-row">
              <div className="ll-split-copy">
                <h3>Made for students who want results, not just more content.</h3>
                <p>If you&apos;ve ever finished a lecture feeling like you understood everything, only to realise you still can&apos;t solve the questions on your own, Nano Syllabus is made for you.</p>
              </div>
              <div className="ll-aud">
                {audiences.map((a) => (
                  <article key={a.title} className={'ll-aud-card' + (a.small ? ' is-small' : '')}>
                    <span className="ll-aud-icon">{a.icon}</span>
                    <h4>{a.title}</h4>
                    <p>{a.text}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Hidden, not removed: drop `hidden` to bring it back. */}
        <section className="ll-why" hidden>
          <div className="ll-wrap">
            <h2 className="ll-h2">Why interactive matters now</h2>
            <div className="ll-split ll-split-rev">
              <div className="ll-panel ll-panel-sand" aria-hidden="true" />
              <div className="ll-split-copy">
                <h3>In the age of AI, answers are easy. Understanding is not.</h3>
                <p>An exam doesn't test whether you can find an answer. It tests whether you can build one, from memory, under time pressure. In every lesson you stop, think, respond and fix your mistakes. What you work out yourself is what you remember.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Hidden, not removed: drop `hidden` to bring it back. */}
        <section className="ll-band ll-solution" hidden>
          <div className="ll-wrap">
            <h2 className="ll-h2">The Solution</h2>
            <div className="ll-split ll-solution-row">
              <div className="ll-split-copy">
                <h3>Your goals.<br className="ll-br-d" /> One study space.</h3>
                <p>You watch, you nod, you feel ready. Then the exam asks something slightly different, and the feeling disappears. Passive study leaves gaps you only find on exam day. We fix that.</p>
              </div>
              <div className="ll-panel ll-panel-blue" aria-hidden="true" />
            </div>
          </div>
        </section>

        <section className="ll-courses" id="courses">
          <div className="ll-wrap">
            <h2 className="ll-h2"><span className="ll-only-lg">Choose your program</span><span className="ll-only-sm">We&apos;re building<br />program by program</span></h2>
            <p className="ll-sub">More courses on the way.</p>
            {/* 3D program carousel. FLOW_SCRIPT rebuilds it from the real programs (/api/programs) in random
                order; these three cards are the no-JS / offline fallback. Positions live in data-pos (CSS). */}
            <div className="ll-flow" data-flow role="group" aria-roledescription="carousel" aria-label="Programs">
              <div className="ll-flow-stage">
                {courses.map((c, i) => (
                  <a key={c.name} href={START} className="ll-flow-card" data-pos={i - 1} style={{ '--tint': c.bg } as React.CSSProperties} tabIndex={i === 1 ? 0 : -1} aria-hidden={i === 1 ? undefined : true}>
                    <span className="ll-flow-mark" aria-hidden="true">{c.name}</span>
                    <span className="ll-flow-top">
                      {icons.book}
                      <span className="ll-flow-tag">Coming soon</span>
                    </span>
                    <span className="ll-flow-name">{c.name}</span>
                    <span className="ll-flow-full">Course in development</span>
                    <span className="ll-flow-meta" />
                    <span className="ll-flow-go">View program <span aria-hidden="true">↗</span></span>
                  </a>
                ))}
              </div>
              <div className="ll-flow-nav">
                <button type="button" className="ll-flow-btn" data-flow-prev aria-label="Previous program">‹</button>
                <span className="ll-flow-dots">
                  {courses.map((c, i) => <button key={c.name} type="button" className="ll-flow-dot" aria-label={`Show ${c.name}`} aria-current={i === 1 ? 'true' : undefined} />)}
                </span>
                <button type="button" className="ll-flow-btn" data-flow-next aria-label="Next program">›</button>
              </div>
            </div>
            <div className="ll-center">
              <Btn href={START} className="ll-enroll">Enroll now</Btn>
            </div>
          </div>
        </section>

        {/* Hidden, not removed: drop `hidden` to bring it back. */}
        <section className="ll-compare" hidden>
          <div className="ll-wrap">
            <h2 className="ll-h2">Why NanoSyllabus</h2>
            <p className="ll-sub">Clear explanation, active participation, and exam-focused preparation, together.</p>
            <div className="ll-table-scroll">
              <table className="ll-table">
                <thead>
                  <tr>
                    <th><span className="sr-only">Feature</span></th>
                    <th>Recorded lectures</th>
                    <th>Q&amp;A collections</th>
                    <th><span className="ll-pill">With NanoSyllabus</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, short, a, b]) => (
                    <tr key={label}>
                      <th scope="row"><span className="ll-only-lg">{label}</span><span className="ll-only-sm">{short}</span></th>
                      <td>{a}</td>
                      <td>{b}</td>
                      <td className="is-ns">Yes</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="ll-counsel" aria-labelledby="ll-counsel-title">
          <h2 className="ll-h2" id="ll-counsel-title">Book a free counselor</h2>
          <div className="ll-counsel-row">
            <div className="ll-counsel-copy">
              <h3>Not sure where to start?<br />Talk to us first.</h3>
              <p>Book a free 15-minute call. Tell us your course and<br className="ll-br-d" /> exam date, and we&apos;ll help you plan what to study first.</p>
              <p className="ll-counsel-meta">15 minutes · Phone or WhatsApp · Free</p>
            </div>
            <ul className="ll-counsel-people">
              {counselors.map((c) => (
                <li key={c.id} className={`ll-person is-${c.id}`}>
                  <span className="ll-person-photo">
                    <img src={c.photo} width={c.w} height={c.h} alt={c.name} loading="lazy" />
                  </span>
                  <div className="ll-person-body">
                    <h4>{c.name}</h4>
                    <p className="ll-person-role">{c.role}</p>
                    <p className="ll-person-note">{c.note}</p>
                  </div>
                  {c.action === 'call' ? (
                    <a href={BOOK_CALL_URL} target="_blank" rel="noopener" className="ll-person-btn is-call">
                      Book a call <img src={`${C}/call-arrow.svg`} width="10" height="10" alt="" />
                    </a>
                  ) : (
                    <a href={WHATSAPP_URL} target="_blank" rel="noopener" className="ll-person-btn is-whatsapp">
                      <img src={`${C}/whatsapp.svg`} width="13" height="13" alt="" /> Whatsapp
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="ll-faq" id="questions">
          <div className="ll-faq-in">
            <h2>Frequently<br />Asked Question</h2>
            <div className="ll-faq-list">
              {faqs.map((f, i) => (
                <details key={f.q} open={i === 0}>
                  <summary>
                    <span>{f.q}</span>
                    <i aria-hidden="true" />
                  </summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="ll-cta-wrap">
          <div className="ll-cta">
            <div className="ll-cta-copy">
              <h2>Your exam won't wait.<br />Start preparing the right way.</h2>
              <a href={START} className="ll-cta-btn">
                Start now <span aria-hidden="true">↗</span>
              </a>
            </div>
            <img className="ll-cta-img" src="/landing/cta/books.webp" width="413" height="303" alt="" loading="lazy" />
          </div>
        </section>
      </main>

      <footer className="ll-foot">
        <a href="/" className="ll-foot-brand" aria-label="Nano Syllabus home">
          <img src="/app/course-detail-footer-logo.svg" width="138" height="22" alt="" />
        </a>
        <p>Small challenges. Shared ambition.</p>
        <div className="ll-social" aria-label="Social media">
          {/* TikTok has no account link yet: shown, not linked. */}
          <a href={WHATSAPP_URL} aria-label="WhatsApp" rel="noopener" target="_blank">
            <img src="/app/course-detail-social-whatsapp.svg" width="22" height="22" alt="" />
          </a>
          <a href="https://www.facebook.com/nanosyllabus" aria-label="Facebook" rel="noopener" target="_blank">
            <img src="/app/course-detail-social-facebook.svg" width="24" height="24" alt="" />
          </a>
          <a href="https://www.instagram.com/nanosyllabus" aria-label="Instagram" rel="noopener" target="_blank">
            <img src="/app/course-detail-social-instagram.svg" width="20" height="20" alt="" />
          </a>
          <span><img src="/app/course-detail-social-tiktok.svg" width="22" height="22" alt="" /></span>
          <a href="https://www.linkedin.com/company/nanosyllabus" aria-label="LinkedIn" rel="noopener" target="_blank">
            <img src="/app/course-detail-social-linkedin.svg" width="22" height="22" alt="" />
          </a>
        </div>
      </footer>
      <script dangerouslySetInnerHTML={{ __html: PLAYER_SCRIPT }} />
      <script dangerouslySetInnerHTML={{ __html: FLOW_SCRIPT }} />
      <script dangerouslySetInnerHTML={{ __html: REVEAL_SCRIPT }} />
    </div>
  );
}

// Sections and cards rise in as they scroll into view (2026-12-07, user: smooth animation on the landing). The
// landing ships no framework, so this is a few lines over CSS transitions (live-landing.css .ll-rv). Without
// JavaScript, or with reduced motion, everything simply shows.
const REVEAL_SCRIPT = `(function(){if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;var sel='.ll-h2,.ll-sub,.ll-video,.ll-feats li,.ll-split-copy,.ll-aud-card,.ll-flow,.ll-enroll,.ll-counsel-copy,.ll-person,.ll-faq h2,.ll-faq details,.ll-cta';var els=[].slice.call(document.querySelectorAll(sel)).filter(function(e){return e.getBoundingClientRect().top>innerHeight*0.9});var io=new IntersectionObserver(function(es){es.forEach(function(x){if(!x.isIntersecting)return;var e=x.target,sib=[].slice.call(e.parentNode.children).filter(function(c){return c.classList.contains('ll-rv')});e.style.transitionDelay=Math.min(sib.indexOf(e),6)*70+'ms';e.classList.add('ll-in');io.unobserve(e)})},{rootMargin:'0px 0px -60px 0px'});els.forEach(function(e){e.classList.add('ll-rv');io.observe(e)})})();`;
