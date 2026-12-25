/**
 * nanosyllabus.com's landing page, built from the Figma redesign
 * (file 5D1OeHdCb2HU4uefNHKs73, frame 476:591 desktop; 340:9841 mobile).
 * Rendered into src/layouts/LandingLive.astro.
 * Styles are in
 * live-landing.css (plain CSS, measurements from the frame, 1520 wide).
 * nanosyllabus.com keeps the waitlist page (MainLandingView).
 */
import { SKETCHES } from './sketches';
import type React from 'react';
import { WHATSAPP_URL } from '../lib/contact';

const DEMO_LESSON = '/demo'; // the site's own demo lesson (src/screens/Demo.tsx)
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

/** One subject at a time: its four corner drawings sketch themselves stroke by stroke, stay a few seconds, fade,
    and the next subject is drawn. Pauses off screen; reduced motion (or no JavaScript) keeps the first subject. */
const SKETCH_SCRIPT = `(function(){var hero=document.querySelector('[data-sketch]');if(!hero||!hero.animate)return;
if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
var n=${SKETCHES.length},k=0,seen=true;
new IntersectionObserver(function(es){seen=es[0].isIntersecting;}).observe(hero);
function sets(i){return hero.querySelectorAll('[data-s="'+i+'"]');}
function draw(i){[].slice.call(sets(i)).forEach(function(g,c){g.querySelectorAll('path,ellipse,circle,rect').forEach(function(el,j){
var at=c*200+j*90,o={duration:800,delay:at,easing:'ease',fill:'both'};if(el.matches('.n,.g')){el.animate([{opacity:0},{opacity:1}],o);return;}
var L=Math.ceil(el.getTotalLength())+1;el.style.strokeDasharray=L;el.animate([{strokeDashoffset:L,strokeOpacity:0},{strokeOpacity:1,offset:.05},{strokeDashoffset:0,strokeOpacity:1}],o);
el.animate([{fillOpacity:0},{fillOpacity:1}],{duration:500,delay:at+200,fill:'both'});});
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
          {[0, 1, 2, 3].map((c) => (
            <svg key={c} className={`ll-sketch is-${c + 1}`} viewBox="0 0 200 200" aria-hidden="true">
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
const COUNT_SCRIPT = `(function(){if(/^(localhost|127\\.)/.test(location.hostname)&&location.port==='5173')return;var k='ns-visitor',v='';try{v=localStorage.getItem(k)||''}catch(e){}if(!v){v=crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),function(b){return b.toString(16).padStart(2,'0')}).join('');try{localStorage.setItem(k,v)}catch(e){}}var p=matchMedia('(pointer: coarse) and (max-width: 600px)').matches,f=new URLSearchParams(location.search).get('utm_source')||'';if(!f){try{f=document.referrer?new URL(document.referrer).hostname:''}catch(e){}}function say(u,b){b.visitor=v;b.phone=p;fetch(u,{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).catch(function(){})}say('/api/stats/view',{path:'/',from:f.slice(0,60)});function here(){say('/api/stats/here',{})}setInterval(function(){if(document.visibilityState==='visible')here()},60000);document.addEventListener('visibilitychange',here)})();`;

/** The page's inline scripts, in order. The Content-Security-Policy allows exactly these (src/server/security.ts). */
export const LANDING_SCRIPTS = [BOOK_SCRIPT, FLOW_SCRIPT, REVEAL_SCRIPT, SKETCH_SCRIPT, COUNT_SCRIPT];
