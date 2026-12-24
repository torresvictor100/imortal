// Sons da linha do tempo d'O Livro — tudo sintetizado no navegador (Web Audio), sem arquivos de áudio.
// Efeitos (explosões, tiros, marcha, aviões, navios, fanfarra, corneta), música militar (marcha original) e
// ambiente de guerra ao fundo enquanto a linha do tempo toca nos anos de guerra.

const CHAVE = 'livro:som';
const PADRAO = { ligado: false, vol: .7, efeitos: true, musica: true, ambiente: true };
let cfg = { ...PADRAO, ...(JSON.parse(localStorage.getItem(CHAVE) || '{}')) };
const gravar = () => localStorage.setItem(CHAVE, JSON.stringify(cfg));

let ctx = null, mestre, busFx, busMus, busAmb, ruido;
const ME = 60; // dó central (MIDI)
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const r = (a, b) => a + Math.random() * (b - a);

function iniciar() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
  mestre = ctx.createGain(); mestre.connect(comp);
  busFx = ctx.createGain(); busMus = ctx.createGain(); busAmb = ctx.createGain();
  busMus.gain.value = .32; busAmb.gain.value = .5;
  [busFx, busMus, busAmb].forEach(b => b.connect(mestre));
  ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  aplicarCfg();
  return true;
}
function aplicarCfg() {
  if (!ctx) return;
  const t = ctx.currentTime;
  mestre.gain.setTargetAtTime(cfg.ligado ? cfg.vol : 0, t, .08);
  busFx.gain.setTargetAtTime(cfg.efeitos ? 1 : 0, t, .08);
  busAmb.gain.setTargetAtTime(cfg.ambiente ? .5 : 0, t, .3);
  if (cfg.ligado && cfg.musica) musica.iniciar(); else musica.parar();
}

// ---------- peças
function fonteRuido(t, dur) { const s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true; s.start(t, Math.random() * 1.5); s.stop(t + dur + .05); return s; }
function env(g, t, ataque, pico, queda) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + queda); }
function pan(destino, p) { if (!ctx.createStereoPanner) return destino; const s = ctx.createStereoPanner(); s.pan.value = p; s.connect(destino); return s; }

function explosao(t, { forca = 1, longe = 0, bus = busFx } = {}) {
  const dur = 1.2 + forca * 1.6, saida = pan(bus, r(-.7, .7));
  const n = fonteRuido(t, dur), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'lowpass'; f.frequency.setValueAtTime((1400 - longe * 1000) * (.6 + forca * .4), t); f.frequency.exponentialRampToValueAtTime(70, t + dur);
  env(g, t, .006, .9 * forca * (1 - longe * .75), dur);
  n.connect(f).connect(g).connect(saida);
  const o = ctx.createOscillator(), go = ctx.createGain(); // o baque
  o.frequency.setValueAtTime(75, t); o.frequency.exponentialRampToValueAtTime(28, t + .6);
  env(go, t, .005, 1.1 * forca * (1 - longe * .8), .7);
  o.connect(go).connect(saida); o.start(t); o.stop(t + .9);
}
function tiro(t, { longe = 0, bus = busFx, p = 0 } = {}) {
  const saida = pan(bus, p), n = fonteRuido(t, .2), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'bandpass'; f.frequency.value = 1700 - longe * 1100; f.Q.value = .8;
  env(g, t, .001, .7 * (1 - longe * .8), .09 + longe * .12);
  n.connect(f).connect(g).connect(saida);
}
function rajada(t, { n = 8, longe = 0, bus = busFx } = {}) { const p = r(-.8, .8), passo = r(.075, .11); for (let i = 0; i < n; i++) tiro(t + i * passo + r(0, .015), { longe, bus, p }); }
function caixa(t, forca = .5, bus = busMus) {
  const n = fonteRuido(t, .2), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'highpass'; f.frequency.value = 1300; env(g, t, .001, forca, .13); n.connect(f).connect(g).connect(bus);
  const o = ctx.createOscillator(), go = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 185;
  env(go, t, .001, forca * .5, .07); o.connect(go).connect(bus); o.start(t); o.stop(t + .12);
}
function bumbo(t, forca = .8, bus = busMus) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + .25);
  env(g, t, .004, forca, .35); o.connect(g).connect(bus); o.start(t); o.stop(t + .45);
}
function prato(t, forca = .18, bus = busMus) {
  const n = fonteRuido(t, 1), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'highpass'; f.frequency.value = 6000; env(g, t, .002, forca, .8); n.connect(f).connect(g).connect(bus);
}
function passo(t, p, bus = busFx) {
  const saida = pan(bus, p), n = fonteRuido(t, .12), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'lowpass'; f.frequency.value = r(380, 600); env(g, t, .003, r(.25, .4), .07);
  n.connect(f).connect(g).connect(saida);
}
// metal (trompete / tuba): dentes-de-serra desafinados, filtro que abre no ataque
function metal(t, m, dur, { vol = .22, bus = busMus, grave = false } = {}) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass';
  const brilho = grave ? 700 : 2600;
  f.frequency.setValueAtTime(brilho * .3, t); f.frequency.exponentialRampToValueAtTime(brilho, t + .04); f.frequency.exponentialRampToValueAtTime(brilho * .55, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .025); g.gain.setValueAtTime(vol * .8, t + Math.max(.03, dur - .06)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + .05);
  f.connect(g).connect(bus);
  const vib = ctx.createOscillator(), gv = ctx.createGain(); vib.frequency.value = 5.5; gv.gain.value = grave ? 0 : 3; vib.connect(gv);
  for (const det of [-6, 5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; gv.connect(o.detune); o.connect(f); o.start(t); o.stop(t + dur + .1); }
  vib.start(t); vib.stop(t + dur + .1);
}
function sino(t, m = ME + 19, vol = .12, bus = busFx) {
  for (const [k, a, d] of [[1, 1, 2.5], [2.76, .5, 1.4], [5.4, .25, .7]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz(m) * k; env(g, t, .003, vol * a, d); o.connect(g).connect(bus); o.start(t); o.stop(t + d + .1);
  }
}
function jato(t, dur = 2.6) {
  const n = fonteRuido(t, dur), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(2200, t + dur * .45); f.frequency.linearRampToValueAtTime(380, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.45, t + dur * .45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g); if (p) { p.pan.setValueAtTime(-.9, t); p.pan.linearRampToValueAtTime(.9, t + dur); g.connect(p).connect(busFx); } else g.connect(busFx);
}
function foguete(t) { // o sopro de saída
  const n = fonteRuido(t, .9), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(3000, t + .8); env(g, t, .05, .18, .8);
  n.connect(f).connect(g).connect(pan(busFx, r(-.6, .6)));
}
function buzina(t, dur = 2, desce = false) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 650;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .15); g.gain.setValueAtTime(.3, t + dur - .3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  f.connect(g).connect(busFx);
  for (const fr of [98, 123]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(fr, t); if (desce) o.frequency.linearRampToValueAtTime(fr * .7, t + dur); o.connect(f); o.start(t); o.stop(t + dur + .05); }
}
function zumbido(t, dur = 1.8) { // enxame de drones
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.08, t + .4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2; f.connect(g).connect(busFx);
  for (let i = 0; i < 4; i++) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = r(150, 230); o.connect(f); o.start(t); o.stop(t + dur + .05); }
}
function motores(t, dur = 2.4) {
  const n = fonteRuido(t, dur), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 220;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(busFx);
}

// marcha da tropa: botas em compasso + caixa de cadência
function marcha(t, dur = 2.6, { tambor = true } = {}) {
  const bpm = 120, b = 60 / bpm;
  for (let k = 0; k * b < dur; k++) {
    const tk = t + k * b, queda = 1 - k * b / dur;
    for (let v = 0; v < 7; v++) passo(tk + r(0, .035), r(-.6, .6), busFx);
    if (tambor) { caixa(tk, .32 * queda, busFx); if (k % 2) { caixa(tk + b * .5, .18 * queda, busFx); caixa(tk + b * .75, .18 * queda, busFx); } }
    if (k % 4 === 0) bumbo(tk, .4 * queda, busFx);
  }
}
// fanfarra curta (bandeira)
function fanfarra(t) {
  const n = [[67, .18], [67, .09], [67, .09], [72, .36], [76, .36], [79, .72]];
  let s = t; for (let i = 0; i < 10; i++) caixa(t - .45 + i * .045, .12 + i * .02, busFx);
  for (const [m, d] of n) { metal(s, m, d * .95, { vol: .2, bus: busFx }); metal(s, m - 12, d * .95, { vol: .12, bus: busFx }); s += d; }
  prato(s - .72, .3, busFx); bumbo(s - .72, .9, busFx);
}
// toque de silêncio (corneta, domínio público) — o armistício
function silencio(t) {
  const G = 55, C = 60, E = 64, G2 = 67, q = .5;
  const n = [[G, .75], [G, .25], [C, 2], [G, .75], [C, .25], [E, 2], [G, .5], [C, .5], [E, 1], [G, .5], [C, .5], [E, 1], [G, .5], [C, .5], [E, 2], [C, .75], [E, .25], [G2, 2], [E, 1], [C, 1], [G, 2], [G, .75], [G, .25], [C, 3]];
  let s = t; for (const [m, d] of n) { metal(s, m + 12, d * q * .92, { vol: .16, bus: busFx }); s += d * q; }
}

// ---------- música militar: marcha original em dó maior, 8 compassos em laço
const MELODIA = [ // [semitom sobre dó4, tempos]
  [7, 1], [12, .5], [12, .5], [12, 1], [16, 1],
  [14, .75], [12, .25], [11, 1], [7, 2],
  [9, 1], [17, .5], [17, .5], [17, 1], [21, 1],
  [19, .75], [17, .25], [16, 1], [12, 2],
  [16, 1], [16, .5], [17, .5], [19, 1], [16, 1],
  [14, 1], [14, .5], [16, .5], [17, 1], [14, 1],
  [12, .5], [16, .5], [19, 1], [21, .75], [19, .25], [17, .5], [14, .5],
  [12, 2], [7, 1], [null, 1],
];
const BAIXO = [[0, 7], [7, 2], [5, 0], [0, 7], [0, 7], [7, 2], [0, 7], [0, 7]]; // fundamental e quinta por compasso
const musica = (() => {
  let timer = 0, prox = 0, comp = 0, nota = 0, notaT = 0;
  const bpm = 112, b = 60 / bpm;
  function agendar() {
    while (prox < ctx.currentTime + .4) {
      const t0 = prox;
      // percussão do compasso
      for (let k = 0; k < 4; k++) {
        const tk = t0 + k * b;
        if (k === 0 || k === 2) bumbo(tk, .55); else prato(tk, .07);
        caixa(tk, k % 2 ? .22 : .3); if (k === 3) { caixa(tk + b * .5, .16); caixa(tk + b * .75, .16); }
      }
      // tuba: um-pá
      const [f1, f2] = BAIXO[comp % 8];
      metal(t0, ME - 24 + f1, b * .8, { vol: .2, grave: true }); metal(t0 + 2 * b, ME - 24 + f2 + (f2 < f1 ? 12 : 0), b * .8, { vol: .18, grave: true });
      // trompetes: as notas que cabem neste compasso
      let tempos = 0;
      while (tempos < 4 - 1e-6) {
        const [m, d] = MELODIA[nota];
        if (m != null) { metal(t0 + notaT * b, ME + m, d * b * .9, { vol: .17 }); metal(t0 + notaT * b, ME + m - 5, d * b * .9, { vol: .07 }); }
        notaT += d; tempos += d; nota = (nota + 1) % MELODIA.length;
      }
      notaT = 0; comp++; prox += 4 * b;
    }
  }
  return {
    iniciar() { if (timer || !ctx) return; prox = ctx.currentTime + .15; comp = 0; nota = 0; notaT = 0; agendar(); timer = setInterval(agendar, 120); },
    parar() { clearInterval(timer); timer = 0; },
  };
})();

// ---------- ambiente de guerra: combate distante enquanto a linha do tempo anda pelos anos de guerra
let ambTimer = 0;
function ambiente(ligado) {
  if (ligado && !ambTimer && ctx) {
    const tique = () => {
      const t = ctx.currentTime + .05;
      if (Math.random() < .55) explosao(t + r(0, 1), { forca: r(.4, .9), longe: r(.6, .95), bus: busAmb });
      if (Math.random() < .45) rajada(t + r(0, 1.2), { n: Math.round(r(4, 12)), longe: r(.55, .9), bus: busAmb });
      if (Math.random() < .25) tiro(t + r(0, 1), { longe: .7, bus: busAmb, p: r(-.8, .8) });
    };
    tique(); ambTimer = setInterval(tique, 1300);
  } else if (!ligado && ambTimer) { clearInterval(ambTimer); ambTimer = 0; }
}

// ---------- o que cada acontecimento do mapa toca (casado com a animação de historia.js)
let ultimoLeve = 0;
function evento(ev) {
  if (!ctx || !cfg.ligado || !cfg.efeitos || ctx.state !== 'running') return;
  const t = ctx.currentTime + .02, ef = ev.efeito || {};
  switch (ef.tipo) {
    case 'foguetes': {
      const n = Math.min(ef.n || 8, 14);
      for (let i = 0; i < n; i++) { const s = t + i * .17 + r(0, .09); foguete(s); explosao(s + 1.45, { forca: r(.6, 1) }); }
      if (ef.volta) for (let i = 0; i < Math.ceil(n * .5); i++) { const s = t + .6 + i * .19; foguete(s); explosao(s + 1.3, { forca: r(.4, .7), longe: .4 }); }
      if (ef.batalha) for (let i = 0; i < 8; i++) { explosao(t + .9 + r(0, 2.2), { forca: r(.4, .8), longe: .3 }); rajada(t + r(.5, 3), { n: 7 }); }
      break; }
    case 'batalha':
      for (let i = 0; i < 9; i++) explosao(t + r(0, 2.6), { forca: r(.5, 1) });
      for (let i = 0; i < 6; i++) rajada(t + r(0, 2.8), { n: Math.round(r(5, 14)), longe: r(0, .4) });
      break;
    case 'drones': zumbido(t, 1.9); for (let i = 0; i < 6; i++) explosao(t + 1.5 + r(0, .7), { forca: r(.4, .7) }); break;
    case 'coluna':
      marcha(t, 2.6);
      if (ef.batalha) { for (let i = 0; i < 6; i++) explosao(t + 2 + r(0, 1.5), { forca: r(.5, .9) }); for (let i = 0; i < 4; i++) rajada(t + 2 + r(0, 1.6), { n: 9 }); }
      break;
    case 'aviao': jato(t, 2.6); break;
    case 'navio': buzina(t, ef.afunda ? 2.4 : 1.8, !!ef.afunda); if (ef.afunda) explosao(t + 2.4, { forca: 1 }); break;
    case 'barcos': motores(t, 2.4); break;
    case 'bandeira': fanfarra(t + .5); break;
    case 'pomba': sino(t, ME + 7, .14); silencio(t + 1.2); break;
    default: {
      if (performance.now() - ultimoLeve < 350) return; ultimoLeve = performance.now();
      if (ev.tipo === 'batalha') { explosao(t, { forca: .8 }); rajada(t + .3, { n: 8 }); }
      else if (ev.tipo === 'guerra') { explosao(t, { forca: .6, longe: .5 }); }
      else if (ev.tipo === 'politica') { bumbo(t, .35, busFx); caixa(t + .12, .12, busFx); }
      else sino(t, ev.tipo === 'economia' ? ME + 24 : ME + 19, .07);
    }
  }
}

// ---------- o painel de som da linha do tempo
const ROT = { efeitos: 'Efeitos', musica: 'Música militar', ambiente: 'Ambiente de guerra' };
export function painelSom() {
  return `<div class="lt-som-box"><button class="botao fantasma" id="lt-som" title="Sons do livro">${cfg.ligado ? '🔊' : '🔇'} Som</button>
    <div class="lt-som-pop" id="lt-som-pop" hidden>
      <label class="chip ${cfg.ligado ? 'ativo' : ''}" data-s="ligado">${cfg.ligado ? 'Som ligado' : 'Som desligado'}</label>
      ${Object.entries(ROT).map(([k, v]) => `<label class="chip ${cfg[k] ? 'ativo' : ''}" data-s="${k}">${v}</label>`).join('')}
      <div class="lt-som-vol">volume <input type="range" id="lt-som-vol" min="0" max="1" step=".05" value="${cfg.vol}"></div>
      <button class="botao fantasma" id="lt-som-teste" style="width:100%">Ouvir um teste</button>
    </div></div>`;
}
export function ligarPainel(raiz) {
  const $ = s => raiz.querySelector(s), pop = $('#lt-som-pop');
  const redesenhar = () => {
    $('#lt-som').textContent = (cfg.ligado ? '🔊' : '🔇') + ' Som';
    pop.querySelectorAll('[data-s]').forEach(c => c.classList.toggle('ativo', !!cfg[c.dataset.s]));
    pop.querySelector('[data-s="ligado"]').textContent = cfg.ligado ? 'Som ligado' : 'Som desligado';
  };
  $('#lt-som').onclick = e => {
    e.stopPropagation();
    if (!cfg.ligado && pop.hidden) { cfg.ligado = true; gravar(); } // o 1º clique já liga
    iniciar(); aplicarCfg(); redesenhar(); pop.hidden = !pop.hidden;
  };
  pop.onclick = e => {
    e.stopPropagation();
    const k = e.target.closest('[data-s]')?.dataset.s; if (!k) return;
    cfg[k] = !cfg[k]; gravar(); iniciar(); aplicarCfg(); redesenhar();
  };
  $('#lt-som-vol').oninput = e => { cfg.vol = +e.target.value; gravar(); aplicarCfg(); };
  $('#lt-som-teste').onclick = e => { e.stopPropagation(); if (!iniciar()) return; cfg.ligado = true; gravar(); aplicarCfg(); redesenhar();
    const t = ctx.currentTime + .05; marcha(t, 2); rajada(t + 2.2, { n: 10 }); explosao(t + 2.6, { forca: 1 }); };
  const fora = () => { pop.hidden = true; };
  document.addEventListener('click', fora);
  // navegador só deixa tocar depois de um gesto: se o som estava ligado, acorda no 1º clique/tecla
  const acordar = () => { if (cfg.ligado) { iniciar(); aplicarCfg(); } };
  window.addEventListener('pointerdown', acordar, { once: true });
  window.addEventListener('keydown', acordar, { once: true });
  return () => { document.removeEventListener('click', fora); window.removeEventListener('pointerdown', acordar); window.removeEventListener('keydown', acordar); };
}

export const som = {
  evento,
  // chamado a cada quadro: era = 'paz' | 'guerra' | 'arm'
  era(era, tocando) { if (ctx && cfg.ligado) ambiente(cfg.ambiente && tocando && era === 'guerra'); },
  parar() { ambiente(false); musica.parar(); if (ctx) ctx.suspend(); },
  retomar() { if (ctx && cfg.ligado) { ctx.resume(); aplicarCfg(); } },
};
