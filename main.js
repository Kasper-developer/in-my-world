// Сценарий истории: прокрутка двигает одну общую временную шкалу (вперёд и назад).
import { S, F, makeWorld } from './world.js';
import { makeSound } from './sound.js';

const C = window.CONFIG, X = C.text, $ = s => document.querySelector(s), { gsap, ScrollTrigger, Lenis } = window;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
const lite = calm || (navigator.hardwareConcurrency || 4) <= 2;
gsap.registerPlugin(ScrollTrigger); ScrollTrigger.config({ ignoreMobileResize: true });
history.scrollRestoration = 'manual'; scrollTo(0, 0); document.documentElement.classList.add('lock');
const bar = v => $('#load i').style.transform = `scaleX(${v})`;

/* ── тексты ── */
const words = (el, s) => { el.setAttribute('aria-label', s); s.split(' ').forEach((w, i) => { if (i) el.append(' '); const a = document.createElement('span'), b = document.createElement('i'); a.className = 'w'; b.textContent = w; a.append(b); el.append(a); }); return el; };
const mk = (s, cls, root = $('#lines')) => { const p = document.createElement('p'); p.className = 'ln ' + cls; words(p, s); root.append(p); return p; };
$('#enter span').textContent = X.enter; $('#hint span').textContent = X.hint; $('#cnt .top').textContent = X.counterTop; $('#tap').textContent = X.letterTap;
$('#seal text').textContent = X.seal; $('#always').textContent = X.always; $('#sign').textContent = X.sign; $('#note').textContent = X.note; $('#again').textContent = X.again;
X.love.split(' ').forEach((w, i) => { if (i) $('#love').append(' '); const s = document.createElement('span'); s.textContent = w; $('#love').append(s); });
X.secret.forEach(s => { const p = document.createElement('p'); p.textContent = s; $('#secret').append(p); });
[...X.letter, X.letterSign].forEach((s, i, a) => { const p = document.createElement('p'); if (i === a.length - 1) p.className = 'sg'; s.split(' ').forEach((w, k) => { if (k) p.append(' '); const e = document.createElement('s'); e.textContent = w; p.append(e); }); $('#sheet').append(p); });

/* ── календарь ── */
const t0 = new Date(C.start).getTime(), TZ = { timeZone: 'Asia/Tashkent' };
{
  const back = [170, 131, 96, 64, 38, 17, 7, 2, 1, 0], root = $('#pages');
  back.forEach((d, i) => {
    const dt = new Date(t0 - d * 864e5), f = o => dt.toLocaleDateString('ru-RU', { ...TZ, ...o }), p = document.createElement('div'); p.className = 'pg' + (d ? '' : ' end'); p.style.zIndex = 20 - i;
    const [a, b, c] = [['span', f({ month: 'long' })], ['b', f({ day: 'numeric' })], ['small', f({ day: '2-digit', month: '2-digit', year: 'numeric' })]].map(([t, s]) => { const e = document.createElement(t); e.textContent = s; return e; });
    p.append(a, b, c); root.append(p);
    // сердце живёт на самом листе 31-го, поэтому не может оказаться под ним
    if (!d) p.insertAdjacentHTML('beforeend', `<svg id="mark" viewBox="0 0 200 190"><path pathLength="1" d="M101 52C92 24 62 8 36 20C6 34 4 74 24 104C44 134 78 154 101 180C122 152 164 130 181 98C196 68 188 30 160 19C132 9 106 28 97 62"/></svg>`);
  });
}

/* ── счётчик ── */
const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; };
const FORMS = [['день', 'дня', 'дней'], ['час', 'часа', 'часов'], ['минута', 'минуты', 'минут'], ['секунда', 'секунды', 'секунд']];
const units = [{ n: $('#days .n'), l: $('#days .lab') }, ...[1, 2, 3].map(() => { const d = document.createElement('div'), n = document.createElement('span'), l = document.createElement('span'); l.className = 'lab'; d.append(n, l); $('#hms').append(d); return { n, l }; })];
const elapsed = () => { const s = Math.max(0, Math.floor((Date.now() - t0) / 1000)); return [s / 86400 | 0, (s / 3600 | 0) % 24, (s / 60 | 0) % 60, s % 60]; };
// «4 месяца и 2 дня». Началось 31-го, поэтому в коротких месяцах месяц исполняется в последний день.
function calendarSpan(now = Date.now()) {
  const Z = 5 * 36e5, DAY = 864e5, tod = (t0 + Z) % DAY, a = new Date(t0 + Z), b = new Date(Math.max(now, t0) + Z - tod);
  const Y = a.getUTCFullYear(), M = a.getUTCMonth(), D = a.getUTCDate();
  const on = n => Date.UTC(Y, M + n, Math.min(D, new Date(Date.UTC(Y, M + n + 1, 0)).getUTCDate())), today = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate());
  let m = (b.getUTCFullYear() - Y) * 12 + b.getUTCMonth() - M; if (on(m) > today) m--;
  const y = m / 12 | 0, d = Math.round((today - on(m)) / DAY), out = [];
  if (y) out.push(y + ' ' + plural(y, 'год', 'года', 'лет')); if (m % 12) out.push(m % 12 + ' ' + plural(m % 12, 'месяц', 'месяца', 'месяцев')); if (d && m) out.push(d + ' ' + plural(d, 'день', 'дня', 'дней'));
  return out.length > 1 ? out.slice(0, -1).join(', ') + ' и ' + out.at(-1) : out[0] || '';
}
function tickCounter(anim) {
  elapsed().forEach((v, i) => {
    const u = units[i], s = i ? String(v).padStart(2, '0') : String(v), span = i ? '' : calendarSpan(), L = plural(v, ...FORMS[i]) + (span && ', или ' + span); if (u.l.textContent !== L) u.l.textContent = L;
    while (u.n.children.length < s.length) { const d = document.createElement('span'); d.className = 'dg'; d.append(document.createElement('span')); u.n.prepend(d); }
    [...u.n.children].forEach((d, k) => {
      const cur = d.lastChild; if (cur.textContent === s[k]) return;
      if (!anim || !cur.textContent) { cur.textContent = s[k]; return; }
      d.querySelectorAll('.old').forEach(o => o.remove()); const old = cur.cloneNode(true); old.className = 'old'; d.prepend(old); cur.textContent = s[k];
      gsap.fromTo(old, { rotationX: 0, yPercent: 0, opacity: 1 }, { rotationX: 88, yPercent: -46, opacity: 0, duration: .5, ease: 'power2.in', transformOrigin: '50% 50% -20px', onComplete: () => old.remove() });
      gsap.fromTo(cur, { rotationX: -88, yPercent: 46, opacity: 0 }, { rotationX: 0, yPercent: 0, opacity: 1, duration: .55, delay: .16, ease: 'power3.out', transformOrigin: '50% 50% -20px' });
    });
  });
}
tickCounter(false);

/* ── загрузка ── */
bar(.2);
const f = (s, t) => document.fonts.load(s, t).catch(() => {});
await Promise.race([Promise.all([f('700 40px "Playfair Display"', C.particleName), f('400 40px "Playfair Display"', '0123456789'), f('40px "Marck Script"', 'Биби ты и я'), f('300 40px "Cormorant Garamond"', 'Привет'), f('italic 400 40px "Cormorant Garamond"', 'Войти')]), new Promise(r => setTimeout(r, 4500))]);
bar(.5);
bar(.75);
let world, W = innerWidth, H = innerHeight;
try { world = makeWorld($('#gl'), { lite, mobile }); } catch (e) { console.warn('WebGL недоступен', e); }
function shape() {
  const r = e => e.getBoundingClientRect(), n = $('#days .n');
  world?.resize(W, H); world?.build({ cal: r($('#cal')), day: r(n), fs: parseFloat(getComputedStyle($('#days')).fontSize), days: String(elapsed()[0]), name: C.particleName });
}
shape(); world?.warm(); bar(1);

/* ── шкала ── */
const END = 41, K = .82, tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
const to = (o, v, at, d = 1, ease = 'none') => tl.to(o, { ...v, duration: d, ease }, at);
const mood = (at, d, a, b, g, gs, gy = 0) => { const c = h => { const q = gsap.utils.splitColor(h); return { r: q[0] / 255, g: q[1] / 255, b: q[2] / 255 }; }; to(S.c0, c(a), at, d); to(S.c1, c(b), at, d); to(S.cg, c(g), at, d); to(S, { gs, gy }, at, d); };
const ui = (at, c) => to(document.documentElement, { '--ui': c }, at, .5);
// появление строки: rise — слова поднимаются из-под линии, fly — пролетает сквозь экран, hand — пишется рукой
function line(s, cls, a, b, fx = 'rise') {
  const p = mk(s, cls), w = p.querySelectorAll('.w>i'), n = Math.max(1, w.length - 1);
  tl.set(p, { visibility: 'inherit' }, a);
  if (fx === 'fly') { tl.fromTo(p, { scale: .34, opacity: 0, z: 0 }, { scale: 1, opacity: 1, duration: .5, ease: 'power2.out' }, a).fromTo(p, { letterSpacing: '-.012em' }, { letterSpacing: '.03em', duration: b - a }, a).to(p, { scale: 3.1, opacity: 0, duration: .42, ease: 'power2.in' }, b - .42); }
  else {
    if (fx === 'hand') tl.fromTo(w, { clipPath: 'inset(-20% 105% -30% -10%)' }, { clipPath: 'inset(-20% -10% -30% -10%)', duration: .22, stagger: .4 / n }, a);
    else tl.fromTo(w, { yPercent: 125, rotation: 7 }, { yPercent: 0, rotation: 0, duration: .4, ease: 'power3.out', stagger: .26 / n }, a);
    tl.fromTo(p, { y: 26 }, { y: -26, duration: b - a }, a);
    if (b < END) tl.to(w, { yPercent: -125, rotation: -4, duration: .32, ease: 'power2.in', stagger: .14 / n }, b - .46);
  }
  if (b < END) tl.set(p, { visibility: 'hidden' }, b + .02);
  return p;
}
const spark = (i, a, b, x, y) => { const e = document.createElement('button'); e.className = 'spark'; e.setAttribute('aria-label', 'Искорка'); e.style.left = x + '%'; e.style.top = y + '%'; $('#sparks').append(e); tl.set(e, { visibility: 'inherit' }, a).set(e, { visibility: 'hidden' }, b); e.onclick = () => whisper(X.whispers[i], x, y); };

// 1. Вселенная 0–7
to(S, { fly: 120, tf: 1.1 }, 0, 4.6, 'power1.in'); to(S, { spread: 1 }, 0, .1); to(S, { size: 1.9 }, .3, 1); to(S, { size: 1 }, 4.1, 1.2); to(S, { petal: 0 }, .1, 1.2);
mood(.2, 1.4, '#04020a', '#0b0412', '#34091d', .8);
X.universe.forEach((s, i) => line(s, 'mid', .75 + i * .88, 1.75 + i * .88, 'fly'));
to(S, { pa: 1 }, 1, 2);
to(S, { m: 1 }, 4.05, 1.25); to(S, { rot: Math.PI * 2 }, 4.05, 1.5, 'power1.out'); mood(4.1, 1, '#080209', '#12040b', '#6d1126', .75);
to(S, { pa: .42 }, 5.15, .3); line(X.met, 'mid lit', 5.25, 6.45); to(S, { pa: 1 }, 6.3, .2);
to(S, { push: 13 }, 6.35, .95, 'power2.in'); to(S, { pa: 0 }, 7.1, .2); spark(0, 1.2, 3.8, 20, 72);
// 2. Календарь 7–10
mood(6.9, .7, '#1a050b', '#2c0911', '#8a2433', .85, .15); to(S, { petal: .16, psize: .8 }, 7, .8);
tl.set(S, { push: 0, m: 2 }, 7.35).fromTo('#cal', { autoAlpha: 0, scale: .35, rotationX: 38, rotationY: -28, y: 90 }, { autoAlpha: 1, scale: 1, rotationX: 6, rotationY: -7, y: 0, duration: .7, ease: 'power2.out' }, 7.05);
{ const pg = [...document.querySelectorAll('.pg')], n = pg.length - 1; let t = 7.5; pg.slice(0, n).forEach((p, i) => { const d = .17 + (i / n) ** 2 * .24; tl.fromTo(p, { rotationX: 0 }, { rotationX: 178, duration: d * 1.5, ease: 'power1.in' }, t).set(p, { autoAlpha: 0 }, t + d * 1.5); t += d * .82; }); }
tl.to('#cal', { rotationY: 5, rotationX: 2, duration: 2.4 }, 7.75);
const mark = $('#mark path'); tl.set(mark, { opacity: 0, strokeDasharray: 1, strokeDashoffset: 1 }, 0).set(mark, { opacity: 1 }, 9.1).to(mark, { strokeDashoffset: 0, duration: .6, ease: 'power1.inOut' }, 9.1);
line(X.calendar, 'low sm', 9.3, 10.65);
// 3. Счётчик 10–12.7
to(S, { pa: .8 }, 10.45, .2); tl.to('#cal', { autoAlpha: 0, duration: .25 }, 10.5); to(S, { m: 3, swirl: 1.3 }, 10.6, .95); mood(10.5, 1, '#140409', '#2a0910', '#86303a', .8, .1); to(S, { petal: 0 }, 10.4, .6);
tl.set('#cnt', { autoAlpha: 1 }, 11.3).fromTo('#days', { autoAlpha: 0 }, { autoAlpha: 1, duration: .3 }, 11.45).fromTo('#cnt .top', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: .35 }, 11.4)
  .fromTo('#hms>div', { autoAlpha: 0, y: 60, rotationX: -70 }, { autoAlpha: 1, y: 0, rotationX: 0, duration: .4, stagger: .1, ease: 'power2.out' }, 11.5);
to(S, { m: 4, pa: .5 }, 11.55, .8); line(X.counter, 'low hand', 12, 13.25); spark(1, 11.9, 13.2, 84, 50);
tl.to('#cnt', { autoAlpha: 0, scale: 1.25, duration: .45, ease: 'power1.in' }, 13.05); to(S, { pa: 0, dust: 0 }, 13, .5);
// 4. Ты 13–17
mood(13.05, .85, '#f4e6d8', '#ecd3c3', '#fff7ec', 1.1, .1); ui(13.5, '#5a1420');
to(S, { petal: .34, psize: 1.15 }, 13.2, .8); to(S, { ry: .5 }, 13, 4); to(S, { reveal: 1 }, 13.5, .95, 'power2.inOut'); to(S, { zoom: 1 }, 13.5, 3.4);
const ty = line(X.you, 'big lit', 14.35, 15.35); ty.classList.add('mid', 'you'); to(S, { full: 1, dark: 1 }, 14.5, 1.15, 'power1.inOut'); ui(15, '#f6e9dc');
X.youLines.forEach((s, i) => line(s, 'low lit', [15.25, 15.95, 16.65][i], [16.0, 16.7, 17.75][i]));
mood(16, .4, '#1c060b', '#25080e', '#6c1a28', .8);
// 5. Имя 17.5–20.4
to(S, { dis: 1 }, 17.5, .8); to(S, { petal: 0 }, 17.3, .7); mood(17.5, .7, '#0b0205', '#17040a', '#5d1020', .85);
tl.set(S, { m: 5, rot: 0, tf: 0 }, 17.45); to(S, { pa: 1, dust: 1, fly: 150 }, 17.6, .5); to(S, { m: 6 }, 17.85, 1, 'power1.inOut'); to(S, { tf: -.95 }, 18.5, .2); to(S.pc2, { r: 1, g: .5, b: .42 }, 17.6, .4);
to(S, { rot: .26 }, 18.8, .7, 'sine.inOut'); to(S, { rot: 0 }, 19.5, .5, 'sine.inOut'); to(S, { push: 11.5 }, 19.75, .95, 'power2.in'); to(S, { pa: 0 }, 20.45, .25);
// 6. Бесконечность 20–22.4
mood(20, .8, '#16050e', '#2a0913', '#7c2038', .85, .05);
tl.set(S, { push: 0, m: 7, tf: .6 }, 20.72); to(S, { pa: 1 }, 20.72, .35); to(S, { m: 8 }, 20.8, .95, 'power1.inOut'); to(S, { rot: .5 }, 21, .8, 'sine.inOut'); to(S, { rot: 0 }, 21.8, .7, 'sine.inOut');
line(X.time, 'low lit', 21.3, 22.75); spark(2, 21.2, 22.7, 80, 20); to(S, { push: 11 }, 22.35, .8, 'power2.in'); to(S, { pa: 0 }, 22.9, .25);
// 7. Роза 23–30
mood(22.8, .9, '#3c0713', '#1e0309', '#8f1428', .8, .2); tl.fromTo(S, { rose: 0 }, { rose: 1, duration: .8, ease: 'power2.out', immediateRender: false }, 23.05); tl.set(S, { m: 9, push: 0 }, 23.3);
to(S, { open: 1 }, 23.5, 4.4); to(S, { ry: 2.1 }, 23.1, 6);
X.reasons.forEach((s, i) => line(s, 'low', 23.55 + i * .74, 24.29 + i * .74)); spark(3, 25, 27.5, 16, 20);
to(S, { rz: 1 }, 27.95, 1.5, 'power1.inOut'); line(X.honest[0], 'low lit', 28.1, 28.8); line(X.honest[1], 'low lit', 28.8, 29.85);
tl.set(S, { spread: .12, pz: 0 }, 28.9); to(S, { rdis: 1 }, 29.5, 1.05); to(S, { petal: 1, psize: 2.5 }, 29.5, .55); to(S, { spread: 1, pz: 3.5 }, 29.5, .9); to(S, { rose: 0 }, 30.3, .25);
// 8. Письмо 30.3–34
mood(30, .7, '#dcb6aa', '#bb827a', '#f8e1d3', 1, 0); ui(30.3, '#4a0d18'); to(S, { petal: .14, psize: 1, pz: 0 }, 30.45, .8); to(S, { dust: 0 }, 30, .4);
line(X.letterIntro, 'high sm ink', 30.75, 34.05);
tl.fromTo('#env', { autoAlpha: 0, y: innerHeight * .5, rotationX: 30, rotationZ: -7 }, { autoAlpha: 1, y: 0, rotationX: 0, rotationZ: 0, duration: .75, ease: 'power2.out' }, 30.6);
const over = Math.max(0, $('#sheet').offsetHeight + H * .12 - H); tl.fromTo('#sheet', { y: 0 }, { y: -over, duration: 1.75 }, 31.95).set('#mail', { visibility: 'inherit' }, 30.5).set('#mail', { visibility: 'hidden' }, 34.3);
tl.to(['#env', '#sheet'], { opacity: 0, duration: .5 }, 33.75).set('#env', { visibility: 'hidden' }, 34.25);
// 9. Ночь 34–38
mood(33.8, .9, '#060513', '#3a1524', '#6e3040', .7, -.5); ui(34, '#f6e9dc'); to(S, { petal: 0 }, 33.8, .5); to(S, { pa: .85, dust: .8 }, 34, .6); to(S, { fly: 158 }, 33.9, 4); to(S, { size: 1.5 }, 33.8, .2); to(S, { size: 1 }, 38.6, .6);
to(S, { moon: 1, my: 1 }, 33.95, 1.1, 'power1.out'); to(S, { cloud: 1 }, 34.1, .8); to(S, { mz: 1 }, 34.1, 3.6);
tl.set(['#meteors', '#star'], { visibility: 'inherit' }, 34.5).fromTo('#land', { autoAlpha: 0, yPercent: 45 }, { autoAlpha: 1, yPercent: 0, duration: .8, ease: 'power1.out' }, 34.1).to('#land', { scale: 1.32, transformOrigin: '50% 90%', duration: 2.6 }, 34.9);
X.future.forEach((s, i) => line(s, 'high sm lit sky', 34.8 + i * 1, 35.85 + i * 1)); line(X.withYou, 'big mid lit', 36.75, 37.75);
// 10. Финал 37.6–40
mood(37.5, .8, '#030103', '#0a0205', '#2c0712', .55, .08); to(S, { moon: 0, cloud: 0 }, 37.45, .5); tl.set(['#meteors', '#star'], { visibility: 'hidden' }, 37.5).to('#land', { autoAlpha: 0, yPercent: 30, duration: .5 }, 37.35); to(S, { pa: .7, tf: .9 }, 37.5, .5);
X.final.forEach((s, i) => line(s, i === 2 ? 'mid big fin' : 'mid', [37.75, 38.66, 39.72][i], [38.66, 39.72, 40.62][i]));
tl.fromTo('#hold', { autoAlpha: 0, scale: .2 }, { autoAlpha: 1, scale: 1, duration: .4, ease: 'power2.out' }, 40.55).set({}, {}, END);
const holdTxt = line(X.hold, 'low hand', 40.5, END);

/* ── прокрутка ── */
let lenis, TH = H; const GATE = 31.45; // пока письмо не открыто, история заканчивается на конверте
let opened = false;
// Длина истории считается от высоты экрана TH один раз. Когда на телефоне прячется адресная строка, TH не меняется, иначе место прокрутки съедет.
const track = () => { const t = $('#track').style, h = TH * (opened ? END : GATE) * K; t.height = h + Math.max(H, screen.height) + 'px'; t.height = `calc(${h}px + 100lvh)`; lenis?.resize(); };
const size = () => { TH = H; track(); };
const st = ScrollTrigger.create({ trigger: '#track', start: 0, end: () => TH * END * K, animation: tl, scrub: calm ? true : .75 });
if (!mobile && !calm && Lenis) { lenis = new Lenis({ lerp: .09 }); lenis.on('scroll', ScrollTrigger.update); lenis.stop(); }
const jump = y => lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y);

size(); ScrollTrigger.refresh();

/* ── вход ── */
const snd = makeSound(C.music), sb = $('#snd'); const music = async v => sb.classList.toggle('on', !!await snd.set(v)); sb.onclick = () => music(!snd.on);
const intro = gsap.timeline(), iw = [];
let started = false;
X.intro.forEach((s, i) => {
  const p = mk(s, i ? 'sm' : '', $('#intro')), w = p.querySelectorAll('.w>i'); iw.push(p); const at = .5 + i * 2.5;
  intro.set(p, { visibility: 'inherit' }, at).fromTo(w, { yPercent: 125, rotation: 7 }, { yPercent: 0, rotation: 0, duration: 1.1, ease: 'power3.out', stagger: .07 }, at).fromTo(p, { scale: .96 }, { scale: 1.03, duration: 2.6, ease: 'none' }, at);
  if (i < X.intro.length - 1) intro.to(w, { yPercent: -125, duration: .6, ease: 'power2.in', stagger: .03 }, at + 1.95).set(p, { visibility: 'hidden' }, at + 2.7);
});
gsap.to('#load', { autoAlpha: 0, duration: .6 });
intro.to(S, { pa: .9, gs: .75, duration: 6 }, 0).fromTo('#enter', { autoAlpha: 0 }, { autoAlpha: 1, duration: .9 }, '-=1.2').to('#enter path', { strokeDashoffset: 0, duration: 1.5, ease: 'power2.inOut' }, '<');
const sayIn = mk(X.entered, 'mid', $('#intro'));
function enter() {
  if (started) return; started = true; intro.progress(1); music(true);
  const cur = iw.at(-1), e = gsap.timeline(), w = sayIn.querySelectorAll('.w>i');
  e.to(cur, { scale: 2.6, opacity: 0, duration: 1.1, ease: 'power2.in' }, 0).to('#enter', { autoAlpha: 0, scale: 1.5, duration: .7, ease: 'power2.in' }, 0)
    .to(S, { flash: .85, gs: 1.6, duration: 1.15, ease: 'power3.in' }, 0).set(S, { petal: 1 }, .55).fromTo(S, { spread: 0 }, { spread: 1, duration: 3.2, ease: 'power2.out' }, .6).fromTo(S, { fly: 0 }, { fly: 60, duration: 2.6, ease: 'power3.inOut' }, .3).fromTo(S, { pz: 2 }, { pz: 0, duration: 3, ease: 'power2.out' }, .6)
    .to(S, { flash: 0, gs: .8, duration: 2, ease: 'power2.out' }, 1.15).to(S, { petal: .22, duration: 2 }, 2.4)
    .set(sayIn, { visibility: 'inherit' }, 2).fromTo(w, { yPercent: 125, rotation: 7 }, { yPercent: 0, rotation: 0, duration: 1.2, ease: 'power3.out', stagger: .07 }, 2)
    .to(['#hint', '#prog', '#snd'], { autoAlpha: 1, duration: .8 }, 3)
    .add(() => {
      tl.invalidate(); // шкала подхватывает мир таким, каким его оставил вход
      tl.fromTo([sayIn, '#hint'], { opacity: 1, scale: 1 }, { opacity: 0, scale: 1.7, duration: .55, ease: 'power1.in', immediateRender: false }, .05).set([sayIn, '#hint'], { visibility: 'hidden' }, .65);
      document.documentElement.classList.remove('lock'); lenis?.start(); ScrollTrigger.refresh();
    }, 3.9);
}
$('#enter').onclick = enter;

/* ── письмо ── */
const letter = gsap.timeline({ paused: true });
letter.to('#seal', { scale: 1.25, rotation: -14, duration: .25, ease: 'power2.out' }).to('#seal', { y: 190, x: 46, rotation: 75, opacity: 0, duration: .7, ease: 'power2.in' }).to('#tap', { opacity: 0, duration: .3 }, 0)
  .to('#flap', { rotationX: 180, duration: .9, ease: 'power2.inOut' }, .45).set('#flap', { zIndex: 0 }, .92)
  .to('#peek', { yPercent: -78, duration: 1.1, ease: 'power2.inOut' }, 1.15)
  .set('#sheet', { visibility: 'inherit' }, 2).fromTo('#sheet', { clipPath: 'inset(0% 0% 100% 0%)', scale: .86 }, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.15, ease: 'power3.out' }, 2).set('#sheet', { clipPath: 'none' }, 3.2)
  .to('#env', { yPercent: 130, scale: .8, duration: 1.1, ease: 'power2.in' }, 1.95).to('#env>*', { opacity: 0, duration: .5 }, 2.6)
  .fromTo('#sheet s', { clipPath: 'inset(-30% 110% -40% -10%)' }, { clipPath: 'inset(-30% -12% -40% -10%)', duration: .22, stagger: .06, ease: 'none' }, 2.6);
const nudge = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 1.3 }).to('#seal svg', { scale: 1.1, duration: .28, ease: 'sine.inOut', yoyo: true, repeat: 3, transformOrigin: '50% 50%' });
const openLetter = () => { if (!opened) { opened = true; nudge.pause(0); letter.play(); track(); } }; $('#seal').onclick = openLetter;
const introLine = [...document.querySelectorAll('#lines .ln')].find(e => e.getAttribute('aria-label') === X.letterIntro); letter.to(introLine, { opacity: 0, duration: .5 }, 1.5);

/* ── финал: удержание ── */
const hold = $('#hold'), ring = $('#hold circle+circle'); let hp = 0, pressing = false, auto = false, pressT = 0, done = false, ph = 0;
const fin = gsap.timeline({ paused: true });
fin.to(F, { flash: 1.25, duration: .35, ease: 'power3.in' }, 0).to(F, { flash: 0, duration: 2.4, ease: 'power2.out' }, .35)
  .to(F, { m: 2, duration: 3, ease: 'power2.out' }, .2).to(F, { m: 3, duration: 5, ease: 'sine.inOut' }, 3.2).to(F, { dim: .45, glow: .58, duration: 3 }, 5).to(F, { rot: 0, duration: 3 }, .4).set(F, { petal: 1, spread: 0 }, .3).to(F, { spread: 1, duration: 3.4, ease: 'power2.out' }, .32).to(F, { petal: .22, duration: 4 }, 3)
  .set('#end', { visibility: 'inherit' }, .5).set(['#always', '#sign', '#note', '#again'], { autoAlpha: 0 }, 0)
  .fromTo('#love span', { scale: 2.4, opacity: 0, y: 30 }, { scale: 1, opacity: 1, y: 0, duration: 1.7, stagger: .32, ease: 'power3.out' }, .65)
  .fromTo('#always', { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1.6, ease: 'power2.out' }, 3.4)
  .set('#sign', { autoAlpha: 1 }, 5.2).fromTo('#sign', { clipPath: 'inset(-20% 100% -30% -5%)' }, { clipPath: 'inset(-20% -5% -30% -5%)', duration: 2.4, ease: 'none' }, 5.2)
  .fromTo('#note', { autoAlpha: 0, y: 14 }, { autoAlpha: .9, y: 0, duration: 1.8, ease: 'power2.out' }, 8.4)
  .fromTo('#again', { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.2 }, 10.6);
// Свайп не считается касанием: удержание начинается, только когда прокрутка остановилась и палец лежит на месте.
const ARM = 200; let armed = false, pxy = null, lastScroll = 0;
addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true });
const press = e => { if (done || auto || !e.isPrimary || tl.time() < END - .15 || performance.now() - lastScroll < 250) return; pxy = [e.clientX, e.clientY]; pressT = performance.now(); armed = true; };
const moved = e => { if (!armed || pressing) return; if (Math.hypot(e.clientX - pxy[0], e.clientY - pxy[1]) > 10) armed = false; };
const release = e => { const tap = armed && !pressing && e.type === 'pointerup'; armed = pressing = false; if (tap) auto = true; };
hold.addEventListener('pointerdown', press); addEventListener('pointermove', moved); addEventListener('pointerup', release); addEventListener('pointercancel', release);
hold.addEventListener('contextmenu', e => e.preventDefault()); hold.addEventListener('touchmove', e => { if (pressing && e.cancelable) e.preventDefault(); }, { passive: false });
hold.addEventListener('keydown', e => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (tl.time() > 40.64) auto = true; } });
function resetFinal() { fin.pause(0); done = auto = pressing = false; hp = 0; Object.assign(F, { m: 0, beat: 0, flash: 0, dim: 0, glow: 0, petal: 0, spread: 1, rot: 0 }); gsap.set('#end', { visibility: 'hidden', opacity: 1 }); $('#stage').classList.remove('fin'); leaving = false; }
// прокрутка назад из финала: признание мягко гаснет, и только потом возвращаются предыдущие сцены
let leaving = false;
function leaveFinal() {
  leaving = true; fin.pause();
  gsap.to('#end', { opacity: 0, duration: .5, ease: 'power1.out' });
  gsap.to(F, { dim: 1, glow: 0, petal: 0, flash: 0, duration: .55, ease: 'power1.inOut', onComplete() { if (!leaving) return; resetFinal(); gsap.fromTo(F, { dim: 1 }, { dim: 0, duration: .8 }); } });
}
function finale(dt) {
  const here = tl.time() > 40.64; hold.style.pointerEvents = here && !done ? 'auto' : 'none';
  if (done) { if (!leaving && tl.time() < 40.64) leaveFinal(); return; }
  if (!here) auto = pressing = armed = false;
  if (armed && !pressing && performance.now() - pressT > ARM) pressing = true;
  hp = Math.min(1, Math.max(0, hp + (pressing || auto ? dt / 3 : -dt / .9)));
  ph += dt * (1.05 + hp * 2.4); const q = ph % 1, b = Math.exp(-((q - .1) ** 2) * 160) + .6 * Math.exp(-((q - .32) ** 2) * 160);
  F.beat = b * (.05 + hp * .1); F.m = hp; F.rot = hp * hp * 1.2; F.flash = hp * hp * .16 + b * hp * .05;
  ring.style.strokeDashoffset = 1 - hp; $('#hold .dot').style.transform = `scale(${.75 + b * .42 + hp * 1.1})`;
  if (hp >= 1) { done = true; gsap.killTweensOf(F, 'dim'); F.dim = 0; $('#stage').classList.add('fin'); navigator.vibrate?.([30, 60, 90]); fin.invalidate().restart(); }
}
$('#again').onclick = () => {
  const v = document.createElement('div'); v.style.cssText = 'position:fixed;inset:0;background:#0b0306;z-index:9;opacity:0'; document.body.append(v);
  gsap.to(v, { opacity: 1, duration: 1.1, onComplete() { resetFinal(); opened = false; letter.pause(0); jump(0); size(); ScrollTrigger.refresh(); st.update(); st.getTween?.()?.progress(1); tl.time(0); gsap.to(v, { opacity: 0, duration: 1.6, delay: .3, onComplete: () => v.remove() }); } });
};

/* ── секреты ── */
const show = el => { gsap.killTweensOf(el); lenis?.stop(); gsap.to(el, { autoAlpha: 1, duration: .6 }); }, hide = el => { lenis?.start(); gsap.to(el, { autoAlpha: 0, duration: .45 }); };
$('#star').onclick = () => { show($('#secret')); gsap.fromTo('#secret p', { opacity: 0, y: 34, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.5, stagger: 1.5, delay: .4, ease: 'power2.out' }); };
$('#secret').onclick = () => hide($('#secret'));
const wh = $('#whisper'); function whisper(s, x, y) { wh.textContent = s; const w = Math.min(230, W * .6); wh.style.width = w + 'px'; wh.style.left = Math.min(W - w - 30, Math.max(14, W * x / 100 - w / 2)) + 'px'; wh.style.top = (y > 50 ? y - 15 : y + 5) + '%'; gsap.killTweensOf(wh); gsap.timeline().fromTo(wh, { autoAlpha: 0, y: 14, scale: .9 }, { autoAlpha: 1, y: 0, scale: 1, duration: .7, ease: 'power2.out' }).to(wh, { autoAlpha: 0, y: -14, duration: .7 }, 3.4); }
const at = e => { const T = world?.touch; if (!T) return; T.x = e.clientX / W * 2 - 1; T.y = 1 - e.clientY / H * 2; T.goal = 1; clearTimeout(at.t); at.t = setTimeout(() => T.goal = 0, 420); };
addEventListener('pointerdown', at); addEventListener('pointermove', at, { passive: true });
addEventListener('touchmove', e => at(e.touches[0]), { passive: true });

/* ── кадр ── */
let sec = -1;
gsap.ticker.lagSmoothing(400, 33);
gsap.ticker.add((time, ms) => {
  const dt = Math.min(.05, ms / 1000); lenis?.raf(time * 1000); finale(dt);
  const t = tl.time(), p = t / END; $('#prog i').style.transform = `scaleY(${p})`; $('#prog b').style.top = `calc(${p * 100}% - 3px)`;
  if (!opened) t > 31.2 ? nudge.play() : nudge.pause(0);
  const s = Date.now() / 1000 | 0; if (s !== sec) { sec = s; tickCounter(t > 11 && t < 13.6); }
  world?.frame(time, dt);
});
addEventListener('resize', () => { if (Math.abs(innerWidth - W) < 2) { clearTimeout(size.t); size.t = setTimeout(() => { H = innerHeight; world?.resize(W, H); }, 140); return; } const p = st.progress; W = innerWidth; H = innerHeight; size(); tl.time() < 7 || tl.time() > 11 ? shape() : world?.resize(W, H); ScrollTrigger.refresh(); jump(p * H * END * K); });
if (!world) document.body.style.background = 'radial-gradient(circle at 50% 40%,#5d1020,#12040a)';
window.__story = { tl, S, F, enter, openLetter, st, jump, H: () => TH, isOpen: () => opened, calendarSpan, END, K }; // для проверки
