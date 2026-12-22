/**
 * nanosyllabus.com's landing page, built from the Figma redesign
 * (file 5D1OeHdCb2HU4uefNHKs73, frame 476:591 desktop; 340:9841 mobile).
 * Rendered into src/layouts/LandingLive.astro.
 * Styles are in
 * live-landing.css (plain CSS, measurements from the frame, 1520 wide).
 * nanosyllabus.com keeps the waitlist page (MainLandingView).
 */
import type React from 'react';
import { WHATSAPP_URL } from '../lib/contact';

const DEMO_LESSON = '/demo'; // always a demo lesson that is live (src/screens/Demo.tsx)
// Get Started / Enroll / Start now: browse the programs first (public).
const START = '/courses';
// Start learning / Start now: sign in first, then Topics, which asks for a programme when none is saved (2026-12-17, user).
const SIGN_IN = '/login?next=%2Fapp%2Ftopics';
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
  book: (
    <svg width="40" height="33" viewBox="0 0 40 33" fill="none" aria-hidden="true">
      <path d="M20 30.91s2.73-1.82 9.09-1.82 9.09 1.82 9.09 1.82V5.45s-2.73-3.63-9.09-3.63S20 5.45 20 5.45s-2.73-3.63-9.09-3.63-9.09 3.63-9.09 3.63v25.46s2.73-1.82 9.09-1.82S20 30.91 20 30.91Zm0-25.46v25.46" stroke="#000" strokeWidth="3.64" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

/** The two-card section (2026-12-08), titled "Only what your exam asks, explained simply" since 2026-12-17
    (was "How NanoSyllabus works"). Replaced "Why Choose NanoSyllabus?" and "Who it's for". */
const HOW = [
  {
    tone: 'blue',
    tag: 'Exact syllabus',
    title: 'Your syllabus. Topic by topic. Nothing missing.',
    points: [
      'Every topic in your syllabus has its own lesson',
      'Nothing extra that won\u2019t come up in your exam',
      'Past questions solved under the topic they belong to',
    ],
  },
  {
    tone: 'lime',
    tag: 'Short lectures',
    title: 'Short enough to focus. Complete enough to score.',
    points: ['One concept per lesson, a few minutes each', 'Simple language, derivations worked line by line', 'Nepali explanations for the hard topics'],
  },
] as const;

const CHECK = (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m2.5 6.2 2.3 2.3 4.7-4.9" />
  </svg>
);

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

/* "Not sure where to start? Talk to us." (2026-12-08, replaced "Book a free counselor"):
   one card per founder: photo with name and role below it, a first-person note (optional bold title) and a button:
   "Book a call" (Calendly) or "Chat on WhatsApp" (wa.me). Photos in public/landing/counselor/. */
const C = '/landing/counselor';
const counselors = [
  {
    id: 'ramesh', name: 'Ramesh Shrestha', role: 'Co-founder, Chairman', photo: `${C}/ramesh-card.webp`, w: 336, h: 420, action: 'call',
    title: '“Tough subjects in small and clear lessons, at your own pace”',
    note: [
      "In 25 years in engineering and IT education, I have seen many capable students lose confidence because no one showed them how to turn hard work into real understanding.",
      "Lost motivation, self-doubt, career questions? Reach out. I'll listen and help you find your next step.",
    ],
  },
  {
    id: 'prashant', name: 'Prashant Soni', role: 'Co-founder, CEO', photo: `${C}/prashant-card.webp`, w: 406, h: 406, action: 'whatsapp',
    title: '“My bachelor took 6 years”',
    note: ["I always learned by understanding, and I scored excellent marks until Grade 12. In engineering, I ended up with many backlogs because there wasn't enough time and resources to keep learning that way.", "So we built NanoSyllabus to help students learn by understanding, in less time, with everything they need."],
  },
];

export const faqs = [
  { q: 'How short are the lectures?', a: 'Most take a few minutes and cover one concept, so you can focus fully and revise fast.' },
  { q: 'Which courses do you cover?', a: "Grade 10 (SEE), Grade 11 and 12 (NEB), and Bachelor's programs in Engineering, IT and Management. We add new courses regularly." },
  { q: 'How is it different from YouTube or my notes?', a: "YouTube doesn't follow your syllabus and notes can't tell you if you understood. We cover every topic, solve past questions and check you inside every lesson." },
  { q: 'Why not just use ChatGPT?', a: 'ChatGPT answers what you ask. NanoSyllabus shows you what your exam will ask, in order, with solved past papers.' },
  { q: 'Can it replace tuition?', a: 'For many students, yes: clear explanations and past question practice at your own pace. It also works well alongside class.' },
  { q: 'Does it help with back papers?', a: 'Yes. Focused lessons and solved old questions give you a clear place to restart.' },
  { q: 'Is there Nepali explanation?', a: 'Yes. Difficult concepts come with a Nepali explanation, so language never gets in the way of understanding.' },
];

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
var title=p.full||p.short,nm=q(el,'.ll-flow-name');nm.textContent=title;nm.title=title;nm.classList.toggle('is-long',!!p.full);q(el,'.ll-flow-mark').textContent=p.short;
var f=q(el,'.ll-flow-full');f.textContent=p.sub;f.title=p.sub;q(el,'.ll-flow-meta').textContent=p.meta||'';
var t=q(el,'.ll-flow-tag');t.textContent=p.tag;t.classList.toggle('is-open',!p.soon);
el.setAttribute('aria-label',(p.full?title:p.short+': '+p.sub)+', '+p.tag);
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
done=true;clearTimeout(wait);build(shuffle(ps.map(function(p,i){return{short:p.short,full:p.name||'',sub:p.name?'':(p.place||p.university||''),meta:[p.place||p.university,p.years?p.years+' years':''].filter(Boolean).join(' · '),tag:p.soon?'Coming soon':'Available now',soon:!!p.soon,href:'/programs/'+encodeURIComponent(p.slug),bg:tints[i%tints.length]}})))
}).catch(useFallback)})();`;

// The page ships no bundle: pauses the book animation while it is off screen.
const BOOK_SCRIPT = `(function(){var b=document.querySelector('.ll-book-scene');if(!b||!('IntersectionObserver' in window))return;b.classList.add('is-off');new IntersectionObserver(function(es){es.forEach(function(e){b.classList.toggle('is-off',!e.isIntersecting)})}).observe(b)})();`;

/** Hero sketches (2026-12-17, "variant E"): each subject is four pencil drawings, one per corner around the
    headline. Coordinates are in a 1440 × 680 page; each corner's SVG shows its own window of it (SKETCH_BOX). */
const SKETCHES: { name: string; d: string[] }[] = [
  { name: "Physics",
    d: [
      "<g class=\"d b\"><ellipse cx=\"190\" cy=\"170\" rx=\"70\" ry=\"24\"/><ellipse cx=\"190\" cy=\"170\" rx=\"70\" ry=\"24\" transform=\"rotate(60 190 170)\"/><ellipse cx=\"190\" cy=\"170\" rx=\"70\" ry=\"24\" transform=\"rotate(-60 190 170)\"/><circle cx=\"190\" cy=\"170\" r=\"7\"/></g>",
      "<g class=\"d\"><path d=\"M1110 150 h 200 M1120 100 v 100\"/><path d=\"M1120 150 q 30 -60 60 0 t 60 0 t 60 0\"/></g>",
      "<g class=\"d b\"><path d=\"M150 470 h 120\"/><path d=\"M210 470 L 160 600\"/><circle cx=\"156\" cy=\"610\" r=\"12\"/><path d=\"M210 470 L 210 600\"/><path d=\"M175 560 a 50 50 0 0 1 30 -10\"/></g>",
      "<g class=\"d l\"><path d=\"M1230 430 a 50 50 0 1 1 60 0 c -8 8 -10 16 -10 30 h -40 c 0 -14 -2 -22 -10 -30 z\"/><path d=\"M1250 475 h 40 M1255 490 h 30\"/><path d=\"M1260 380 v -26 M1310 395 l 18 -18 M1210 395 l -18 -18\"/></g>",
] },
  { name: "Maths",
    d: [
      "<g class=\"d\"><path d=\"M120 230 L 300 230 L 120 110 Z\"/><path d=\"M165 230 a 45 45 0 0 0 -8 -26\"/><path d=\"M120 214 h 14 v 16\"/></g>",
      "<g class=\"d b\"><path d=\"M1100 220 h 220 M1210 90 v 150\"/><path d=\"M1130 100 Q 1210 330 1290 100\"/></g>",
      "<g class=\"d l\"><circle cx=\"220\" cy=\"520\" r=\"80\"/><path d=\"M220 520 L 290 480\"/><path d=\"M220 520 h 80\"/><path d=\"M250 520 a 30 30 0 0 0 -4 -16\"/></g>",
      "<g class=\"d\"><path d=\"M1160 600 C 1150 520, 1200 520, 1190 440\"/><path d=\"M1180 440 C 1200 430, 1215 445, 1205 455\"/><path d=\"M1170 600 C 1160 615, 1140 610, 1145 595\"/><path d=\"M1230 520 h 40 M1250 500 v 40\"/></g>",
] },
  { name: "Chemistry",
    d: [
      "<g class=\"d b\"><path d=\"M190 110 l 52 30 v 60 l -52 30 l -52 -30 v -60 z\"/><circle cx=\"190\" cy=\"170\" r=\"30\"/></g>",
      "<g class=\"d\"><path d=\"M1180 90 v 60 l -50 90 h 140 l -50 -90 v -60\"/><path d=\"M1170 90 h 40\"/><path d=\"M1145 210 h 110\"/><circle cx=\"1185\" cy=\"190\" r=\"6\"/><circle cx=\"1215\" cy=\"170\" r=\"4\"/></g>",
      "<g class=\"d l\"><circle cx=\"190\" cy=\"520\" r=\"28\"/><circle cx=\"270\" cy=\"480\" r=\"18\"/><circle cx=\"270\" cy=\"565\" r=\"18\"/><path d=\"M214 507 L 254 488 M214 533 L 254 556\"/></g>",
      "<g class=\"d\"><path d=\"M1130 600 h 170\"/><path d=\"M1150 600 v -90 h 30 v 90 M1200 600 v -140 h 30 v 140 M1250 600 v -60 h 30 v 60\"/></g>",
] },
  { name: "Biology",
    d: [
      "<g class=\"d\"><ellipse cx=\"205\" cy=\"170\" rx=\"95\" ry=\"62\"/><circle cx=\"195\" cy=\"165\" r=\"22\"/><circle cx=\"190\" cy=\"160\" r=\"6\"/><ellipse cx=\"255\" cy=\"195\" rx=\"20\" ry=\"9\" transform=\"rotate(-20 255 195)\"/><path d=\"M140 150 q 10 -10 20 0 t 20 0\"/></g>",
      "<g class=\"d b\"><path d=\"M1100 165 L1105 176 L1110 186 L1115 194 L1120 200 L1125 203 L1130 203 L1135 200 L1140 194 L1145 186 L1150 176 L1155 165 L1160 154 L1165 144 L1170 136 L1175 130 L1180 127 L1185 127 L1190 130 L1195 136 L1200 144 L1205 154 L1210 165 L1215 176 L1220 186 L1225 194 L1230 200 L1235 203 L1240 203 L1245 200 L1250 194 L1255 186 L1260 176 L1265 165 L1270 154 L1275 144 L1280 136 L1285 130 L1290 127 L1295 127 L1300 130 L1305 136 L1310 144 L1315 154 L1320 165\"/><path d=\"M1100 165 L1105 154 L1110 144 L1115 136 L1120 130 L1125 127 L1130 127 L1135 130 L1140 136 L1145 144 L1150 154 L1155 165 L1160 176 L1165 186 L1170 194 L1175 200 L1180 203 L1185 203 L1190 200 L1195 194 L1200 186 L1205 176 L1210 165 L1215 154 L1220 144 L1225 136 L1230 130 L1235 127 L1240 127 L1245 130 L1250 136 L1255 144 L1260 154 L1265 165 L1270 176 L1275 186 L1280 194 L1285 200 L1290 203 L1295 203 L1300 200 L1305 194 L1310 186 L1315 176 L1320 165\"/><path class=\"l\" d=\"M1110 148 V182 M1124 132 V198 M1138 138 V192 M1152 163 V167 M1166 147 V183 M1180 131 V199 M1194 139 V191 M1222 145 V185 M1236 131 V199 M1250 140 V190 M1278 143 V187 M1292 131 V199 M1306 142 V188\"/></g>",
      "<g class=\"d l\"><path d=\"M150 610 Q 140 490 300 470 Q 310 610 150 610 Z\"/><path d=\"M150 610 L 290 482\"/><path d=\"M190 573 l -4 -36 M225 541 l -2 -40 M260 509 l 0 -30 M190 573 l 36 4 M225 541 l 40 4 M260 509 l 28 4\"/></g>",
      "<g class=\"d\"><circle cx=\"1210\" cy=\"470\" r=\"12\"/><ellipse cx=\"1210\" cy=\"444\" rx=\"18\" ry=\"10\" transform=\"rotate(-90 1210 444)\"/> <ellipse cx=\"1235\" cy=\"462\" rx=\"18\" ry=\"10\" transform=\"rotate(-18 1235 462)\"/> <ellipse cx=\"1225\" cy=\"491\" rx=\"18\" ry=\"10\" transform=\"rotate(54 1225 491)\"/> <ellipse cx=\"1195\" cy=\"491\" rx=\"18\" ry=\"10\" transform=\"rotate(126 1195 491)\"/> <ellipse cx=\"1185\" cy=\"462\" rx=\"18\" ry=\"10\" transform=\"rotate(198 1185 462)\"/><path d=\"M1210 482 V 620\"/><path d=\"M1210 580 q 30 -30 55 -10 q -30 25 -55 10 z\"/></g>",
] },
  { name: "Accounts",
    d: [
      "<g class=\"d b\"><path d=\"M120 240 h 200 M130 240 v -150\"/><path d=\"M150 240 v -40 h 26 v 40 M195 240 v -80 h 26 v 80 M240 240 v -120 h 26 v 120\"/><path d=\"M150 180 L 205 140 L 255 100 M240 100 h 16 v 14\"/></g>",
      "<g class=\"d\"><circle cx=\"1210\" cy=\"160\" r=\"70\"/><path d=\"M1210 160 V 90 M1210 160 L 1275 185 M1210 160 L 1160 210\"/></g>",
      "<g class=\"d l\"><circle cx=\"210\" cy=\"530\" r=\"55\"/><circle cx=\"210\" cy=\"530\" r=\"42\"/><text class=\"dt\" x=\"186\" y=\"541\">Rs</text></g>",
      "<g class=\"d\"><path d=\"M1130 450 h 170 v 150 h -170 z M1130 490 h 170 M1215 450 v 150\"/><path d=\"M1145 520 h 50 M1145 545 h 40 M1230 520 h 50 M1230 545 h 40\"/></g>",
] },
  { name: "Economics",
    d: [
      "<g class=\"d\"><path d=\"M130 90 V 240 H 320\"/><path class=\"b\" d=\"M150 110 L 300 225\"/><path class=\"l\" d=\"M150 225 L 300 110\"/><circle cx=\"225\" cy=\"168\" r=\"6\"/><text class=\"dt sm\" x=\"305\" y=\"248\">D</text><text class=\"dt sm\" x=\"305\" y=\"112\">S</text></g>",
      "<g class=\"d b\"><path d=\"M1100 230 L 1160 180 L 1200 200 L 1260 130 L 1310 100\"/><path d=\"M1288 98 h 22 v 22\"/><path d=\"M1100 240 h 220\"/></g>",
      "<g class=\"d l\"><path d=\"M115 480 h 230 v 110 h -230 z\"/><circle cx=\"230\" cy=\"535\" r=\"30\"/><text class=\"dt sm\" x=\"216\" y=\"545\">Rs</text><path d=\"M135 500 h 30 M310 570 h 20\"/></g>",
      "<g class=\"d\"><path d=\"M1210 440 V 610 M1160 612 h 100 M1130 470 h 160\"/><path d=\"M1130 470 l -22 50 h 44 z M1290 470 l -22 50 h 44 z\"/><circle cx=\"1210\" cy=\"440\" r=\"7\"/></g>",
] },
  { name: "Computer",
    d: [
      "<g class=\"d\"><path d=\"M120 100 h 200 v 130 h -200 z\"/><path d=\"M205 230 v 20 M235 230 v 20 M180 250 h 80\"/><path class=\"b\" d=\"M180 145 l -22 20 l 22 20 M260 145 l 22 20 l -22 20 M232 138 l -22 54\"/></g>",
      "<g class=\"d b\"><circle cx=\"1210\" cy=\"95\" r=\"14\"/><circle cx=\"1150\" cy=\"165\" r=\"14\"/><circle cx=\"1270\" cy=\"165\" r=\"14\"/><circle cx=\"1115\" cy=\"235\" r=\"14\"/><circle cx=\"1185\" cy=\"235\" r=\"14\"/><path d=\"M1200 106 L 1160 154 M1220 106 L 1260 154 M1142 177 L 1122 223 M1158 177 L 1178 223\"/></g>",
      "<g class=\"d l\"><path d=\"M150 450 h 100 v 40 h -100 z\"/><path d=\"M200 490 v 25\"/><path d=\"M200 515 l 45 35 l -45 35 l -45 -35 z\"/><path d=\"M245 550 h 60 v -80 h -55 M300 475 l -50 -5\"/><path d=\"M200 585 v 30\"/></g>",
      "<g class=\"d\"><path d=\"M1150 470 h 120 v 120 h -120 z M1180 500 h 60 v 60 h -60 z\"/><path d=\"M1170 470 v -20 M1195 470 v -20 M1225 470 v -20 M1250 470 v -20 M1170 590 v 20 M1195 590 v 20 M1225 590 v 20 M1250 590 v 20 M1150 490 h -20 M1150 520 h -20 M1150 545 h -20 M1150 570 h -20 M1270 490 h 20 M1270 520 h 20 M1270 545 h 20 M1270 570 h 20\"/></g>",
] },
  { name: "Engineering",
    d: [
      "<g class=\"d\"><circle cx=\"200\" cy=\"170\" r=\"62\"/><circle cx=\"200\" cy=\"170\" r=\"22\"/><path d=\"M200 98 v -18 M200 242 v 18 M128 170 h -18 M272 170 h 18 M149 119 l -13 -13 M251 221 l 13 13 M149 221 l -13 13 M251 119 l 13 -13\"/></g>",
      "<g class=\"d b\"><path d=\"M1090 160 h 40 l 10 -18 l 18 36 l 18 -36 l 18 36 l 18 -36 l 10 18 h 40 v 70 h -60 M1220 230 h -10 M1196 222 v 16 M1188 228 v 4 M1180 230 h -90 v -70\"/><text class=\"dt sm\" x=\"1150\" y=\"128\">10Ω</text></g>",
      "<g class=\"d l\"><path d=\"M110 520 h 240 v 24 h -240 z\"/><path d=\"M110 580 h 240 M110 572 v 16 M350 572 v 16\"/><path d=\"M230 460 v 50 M222 498 l 8 12 l 8 -12\"/><text class=\"dt sm\" x=\"205\" y=\"612\">2.4 m</text></g>",
      "<g class=\"d\"><path d=\"M1110 600 a 100 100 0 0 1 200 0 z\"/><path d=\"M1210 600 L 1150 520 M1210 600 L 1270 530\"/><path d=\"M1240 600 a 30 30 0 0 0 -10 -24\"/><text class=\"dt sm\" x=\"1245\" y=\"585\">60°</text></g>",
] }
];
const SKETCH_BOX = ['90 70 280 210', '1070 50 280 230', '90 420 280 220', '1090 340 280 290'];

/** One subject at a time: its four corner drawings sketch themselves stroke by stroke, stay a few seconds, fade,
    and the next subject is drawn. Pauses off screen; reduced motion (or no JavaScript) keeps the first subject. */
const SKETCH_SCRIPT = `(function(){var hero=document.querySelector('[data-sketch]');if(!hero||!hero.animate)return;
if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
var n=${SKETCHES.length},k=0,seen=true;
new IntersectionObserver(function(es){seen=es[0].isIntersecting;}).observe(hero);
function sets(i){return hero.querySelectorAll('[data-s="'+i+'"]');}
function draw(i){[].slice.call(sets(i)).forEach(function(g,c){g.querySelectorAll('path,ellipse,circle').forEach(function(el,j){
var L=el.getTotalLength();el.style.strokeDasharray=L;el.animate([{strokeDashoffset:L},{strokeDashoffset:0}],{duration:1100,delay:c*350+j*220,easing:'ease',fill:'both'});});
g.querySelectorAll('text').forEach(function(t){t.animate([{opacity:0},{opacity:0,offset:.6},{opacity:1}],{duration:1600+c*350,fill:'both'});});});}
function show(i){[].slice.call(hero.querySelectorAll('[data-s]')).forEach(function(g){g.classList.toggle('is-on',+g.dataset.s===i);});draw(i);}
show(0);setInterval(function(){if(!seen||document.hidden)return;k=(k+1)%n;show(k);},5500);})();`;

export function LiveLanding() {
  return (
    <div className="ll">
      <header className="ll-nav">
        <div className="ll-nav-in">
          <a href="/" className="ll-brand" aria-label="Nano Syllabus home">
            <img src="/brand-logo.svg" width="184" height="47" alt="" />
          </a>
          <nav className="ll-nav-links" aria-label="Main">
            <Btn href={DEMO_LESSON} tone="dark" className="ll-nav-btn">Demo lesson</Btn>
          </nav>
        </div>
      </header>

      <main id="main-content">
        {/* Hero (2026-12-17): a sketchbook page. The headline sits in the middle; around it pencil drawings of one
            subject sketch themselves, then the next subject (SKETCH_SCRIPT). The first subject is in the page, so
            without JavaScript the drawings simply show. */}
        <section className="ll-hero" data-sketch>
          {SKETCH_BOX.map((box, c) => (
            <svg key={c} className={`ll-sketch is-${c + 1}`} viewBox={box} aria-hidden="true">
              {SKETCHES.map((sk, i) => (
                <g key={i} data-s={i} className={i === 0 ? 'is-on' : ''} dangerouslySetInnerHTML={{ __html: sk.d[c] }} />
              ))}
            </svg>
          ))}
          <div className="ll-hero-copy">
            <h1>
              <em>Exam-focused</em> video lectures, notes, solved old questions &amp; mock tests,{' '}
              <span className="ll-mark">
                <em>free access.</em>
                <svg viewBox="0 0 300 30" preserveAspectRatio="none" aria-hidden="true"><path d="M4 20 C 80 8, 200 6, 296 16" /></svg>
              </span>
            </h1>
            <p>
              Every concept explained simply. Every past question solved. So you understand it, remember it, and walk
              into your exam ready.
            </p>
            <Btn href={SIGN_IN}>Start learning</Btn>
          </div>
        </section>

        <section className="ll-courses" id="courses">
          <div className="ll-wrap">
            <h2 className="ll-h2">Pick your level</h2>
            <p className="ll-sub">Your exact syllabus is already laid out.</p>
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
                    <span className="ll-flow-go">View program <Arrow size={14} /></span>
                  </a>
                ))}
              </div>
              <div className="ll-flow-nav">
                <button type="button" className="ll-flow-btn" data-flow-prev aria-label="Previous program"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg></button>
                <span className="ll-flow-dots">
                  {courses.map((c, i) => <button key={c.name} type="button" className="ll-flow-dot" aria-label={`Show ${c.name}`} aria-current={i === 1 ? 'true' : undefined} />)}
                </span>
                <button type="button" className="ll-flow-btn" data-flow-next aria-label="Next program"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg></button>
              </div>
            </div>
            <div className="ll-center">
              <Btn href={START} className="ll-enroll">More Courses</Btn>
            </div>
          </div>
        </section>

        {/* Third section since 2026-12-17 (programs moved up): one quiet statement. */}
        <section className="ll-quote" aria-label="What you get with NanoSyllabus">
          <div className="ll-quote-in">
            <h2 className="ll-quote-title">What you get with <em>NanoSyllabus</em></h2>
            <blockquote>
              <p>
                <strong>Everything you need to learn, in one place.</strong> Easy-to-follow, detailed lecture videos
                that follow your syllabus unit by unit, and mock tests from past questions that get you exam-ready. You learn
                more, stress less, and build the deep understanding that top universities around the world look for, not just
                an A+
              </p>
            </blockquote>
          </div>
        </section>

        <section className="ll-how" aria-labelledby="ll-how-h">
          <div className="ll-wrap">
            <h2 id="ll-how-h" className="ll-h2">Only what your exam asks, <em>explained simply</em></h2>
            <div className="ll-how-grid">
              {HOW.map((c, i) => (
                <article key={c.tag} className={`ll-how-card is-${c.tone}`}>
                  <div className="ll-how-top">
                    <span className="ll-how-step">0{i + 1}</span>
                  </div>
                  <h3>{c.title}</h3>
                  <ul>
                    {c.points.map((pt) => (
                      <li key={pt}><span className="ll-how-check">{CHECK}</span>{pt}</li>
                    ))}
                  </ul>
                </article>
              ))}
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

        <section className="ll-talk" aria-labelledby="ll-talk-h">
          <div className="ll-wrap">
            <h2 className="ll-h2" id="ll-talk-h">Not sure where to start? <em>Talk to us.</em></h2>
            <p className="ll-talk-sub">
              Have a question, or just feeling stuck? Reach out to us directly. We&apos;ll listen, understand where you are, and
              help you figure out the next step.
            </p>
            <ul className="ll-talk-grid">
              {counselors.map((c) => (
                <li key={c.id} className={`ll-talk-card is-${c.id}`}>
                  <img className="ll-talk-photo" src={c.photo} width={c.w} height={c.h} alt={c.name} loading="lazy" />
                  <div className="ll-talk-who">
                    <h3>{c.name}</h3>
                    <p>{c.role}</p>
                  </div>
                  <blockquote className="ll-talk-note">
                    {c.title && <p className="ll-talk-title">{c.title}</p>}
                    {c.note.map((t) => <p key={t}>{t}</p>)}
                  </blockquote>
                  {c.action === 'call' ? (
                    <a href={BOOK_CALL_URL} target="_blank" rel="noopener" className="ll-talk-btn is-call">
                      Book a call <Arrow size={16} />
                    </a>
                  ) : (
                    <a href={WHATSAPP_URL} target="_blank" rel="noopener" className="ll-talk-btn is-whatsapp">
                      <img src={`${C}/whatsapp.svg`} width="16" height="16" alt="" /> Chat on WhatsApp
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="ll-faq" id="questions">
          <div className="ll-faq-in">
            <div className="ll-faq-head">
              <h2>Questions,<br />answered</h2>
              <p>
                Can&apos;t find your answer? <a href={WHATSAPP_URL} target="_blank" rel="noopener">Message us on WhatsApp</a> and
                we&apos;ll reply.
              </p>
            </div>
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
              <h2>Walk into your exam ready.</h2>
              <a href={SIGN_IN} className="ll-cta-btn">
                Start now <Arrow />
              </a>
            </div>
            <img className="ll-cta-img" src="/landing/cta/books.webp" width="413" height="303" alt="" loading="lazy" />
          </div>
        </section>
      </main>

      <footer className="ll-foot">
        <div className="ll-foot-id">
          <a href="/" className="ll-foot-brand" aria-label="Nano Syllabus home">
            <img src="/app/course-detail-footer-logo.svg" width="138" height="22" alt="" />
          </a>
          <p>Short lectures. Every topic. Every past question.</p>
        </div>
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
          <a href="https://www.youtube.com/@nanosyllabus" aria-label="YouTube" rel="noopener" target="_blank">
            <img src="/app/course-detail-social-youtube.svg" width="22" height="22" alt="" />
          </a>
          <span><img src="/app/course-detail-social-tiktok.svg" width="22" height="22" alt="" /></span>
          <a href="https://www.linkedin.com/company/nanosyllabus" aria-label="LinkedIn" rel="noopener" target="_blank">
            <img src="/app/course-detail-social-linkedin.svg" width="22" height="22" alt="" />
          </a>
        </div>
        <p className="ll-foot-copy">© {new Date().getFullYear()} Nano Syllabus. All rights reserved.</p>
      </footer>
    </div>
  );
}

// Sections and cards rise in as they scroll into view (2026-12-07, user: smooth animation on the landing). The
// landing ships no framework, so this is a few lines over CSS transitions (live-landing.css .ll-rv). Without
// JavaScript, or with reduced motion, everything simply shows.
const REVEAL_SCRIPT = `(function(){if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;var sel='.ll-h2,.ll-sub,.ll-quote-in,.ll-how-card,.ll-split-copy,.ll-flow,.ll-enroll,.ll-talk-sub,.ll-talk-card,.ll-faq h2,.ll-faq details,.ll-cta';var els=[].slice.call(document.querySelectorAll(sel)).filter(function(e){return e.getBoundingClientRect().top>innerHeight*0.9});var io=new IntersectionObserver(function(es){es.forEach(function(x){if(!x.isIntersecting)return;var e=x.target,sib=[].slice.call(e.parentNode.children).filter(function(c){return c.classList.contains('ll-rv')});e.style.transitionDelay=Math.min(sib.indexOf(e),6)*70+'ms';e.classList.add('ll-in');io.unobserve(e)})},{rootMargin:'0px 0px -60px 0px'});els.forEach(function(e){e.classList.add('ll-rv');io.observe(e)})})();`;

// Counts the visit for the admin's Stats page (as src/lib/stats.ts does in the app; same random visitor id).
const COUNT_SCRIPT = `(function(){if(/^(localhost|127\\.)/.test(location.hostname)&&location.port==='5173')return;var k='ns-visitor',v='';try{v=localStorage.getItem(k)||''}catch(e){}if(!v){v=crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),function(b){return b.toString(16).padStart(2,'0')}).join('');try{localStorage.setItem(k,v)}catch(e){}}fetch('/api/stats/view',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({path:'/',visitor:v})}).catch(function(){})})();`;

/** The page's inline scripts, in order. The Content-Security-Policy allows exactly these (src/server/security.ts). */
export const LANDING_SCRIPTS = [BOOK_SCRIPT, FLOW_SCRIPT, REVEAL_SCRIPT, SKETCH_SCRIPT, COUNT_SCRIPT];
