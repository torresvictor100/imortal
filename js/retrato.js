// Retratos em estilo pintura (copiado da Diáspora), gerados em SVG (sem IA, sem custo).
// Camadas: fundo de nebulosa na cor do reino → cabelo de trás → roupa (pelo ofício/bloco) → pescoço → rosto com
// luz quente pela esquerda e contorno frio na cor do reino → olhos, nariz, boca, sobrancelhas (pela personalidade)
// → cabelo da frente → implantes (pela % de corpo artificial) → textura de pintura e grão.
// Cada retrato vira <img> com data URL em cache: a galeria com centenas fica leve e os ids do SVG não colidem.
import { rng, hash3 } from './aleatorio.js';
import { idx } from './dados.js';

const cache = new Map();

// ---------- cores ----------
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h, 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function rgb2hex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
const clarear = (c, t) => mix(c, '#ffffff', t);
const escurecer = (c, t) => mix(c, '#000000', t);
function hsl2hex(h, s, l) {
  s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgb2hex(255 * f(0), 255 * f(8), 255 * f(4));
}
function corParaHex(c) { // aceita #hex ou hsl(h s% l%)
  if (!c) return '#7c8599';
  if (c.startsWith('#')) return c;
  const m = c.match(/hsl\((\d+)\s+(\d+)%\s+(\d+)%\)/); return m ? hsl2hex(+m[1], +m[2], +m[3]) : '#7c8599';
}

const PELES = ['#f6dcc6', '#eecaa8', '#e2b48f', '#d19f78', '#c08660', '#a56d4a', '#8a5638', '#6e4229', '#55311f', '#3f2416'];
const CABELOS = ['#16110e', '#2a1c14', '#3d2817', '#5a3a22', '#7a4f2c', '#9c6a3c', '#c9a06a', '#e2c58f', '#8c3a24', '#b5532f'];
const TINGIDOS = ['#3fd0c9', '#c2408f', '#8a7dff', '#e9e9f2', '#ff7a3d', '#59c26a'];
const OLHOS = ['#3b2a1a', '#5a3b22', '#2f5d8a', '#4f7fa8', '#4d7a3a', '#6c8f4a', '#7a7a7a', '#8a6a2a'];

// ---------- o personagem lido como traços visuais ----------
const NEUTROS = ['piloto', 'pirata', 'agiota', 'diplomata', 'jornalista', 'artista', 'guia', 'profeta', 'intérprete', 'tripulante', 'aprendiz', 'herege', 'cético', 'poeta', 'estudante', 'agente', 'cliente', 'voz', 'nó', 'instância', 'unidade', 'corpo', 'fragmento', 'cópia', 'náufrago', 'condottiero', 'espião'];
function genero(p, r) {
  const o = (p.oficio || '').toLowerCase().split(/[\s-]/)[0];
  if (!o || NEUTROS.some(n => o.startsWith(n))) return r() < 0.5 ? 'f' : 'm';
  if (/(ã|a|ora|eira|esa|essa|iz)$/.test(o) && !/(ista|ota|ata|eta)$/.test(o)) return 'f';
  return 'm';
}
function roupaDe(p, civ) {
  const o = (p.oficio || '').toLowerCase();
  if (/(soldad|oficial|almirant|general|capit|artilh|miliciana|guarda|escolta|veteran|comandant|cavaleir|margr|desertor|militar|batedor|condottier|mercen)/.test(o)) return 'farda';
  if (/(miner|estivad|operári|soldador|draga|rebocad|fundid|mecânic|técnic|reciclag|construt|ferreir|operador)/.test(o)) return 'trabalho';
  if (/(sacerdot|monge|abade|abadessa|bispo|pregador|noviç|irmã|profeta|peregrin|crente|inquisid|culto)/.test(o)) return 'manto';
  if (/(princes|duques|conde|rei|rainha|herdeir|nobre|senador|chancel|patriarca|camareir|corte|patrici|governador|diretor|banqueir|plutocr|embaixad)/.test(o)) return 'nobre';
  if (/(engenh|médic|cientist|analist|programad|auditor|matemát|geneticist|professor|arquivist|historiador|astrólog|cronista|cartógraf)/.test(o)) return 'jaleco';
  if (/(pirata|contraband|ladr|falsific|catador|caçador)/.test(o)) return 'aventura';
  return civ?.bloco === 'urs' ? 'farda' : 'tunica';
}
function expressao(p) {
  const t = p.tracos || [];
  if (t.some(x => ['cruel', 'vingativo', 'paranoico', 'xenófobo', 'teimoso'].includes(x))) return 'duro';
  if (t.some(x => ['melancólico', 'traumatizado', 'nostálgico da Terra', 'solitário'].includes(x))) return 'triste';
  if (t.some(x => ['gentil', 'carismático', 'idealista', 'curioso', 'irônico'].includes(x))) return 'sorriso';
  return 'neutro';
}

export function retratoSVG(p, tam = 84) {
  const url = retratoURL(p);
  return `<img class="retrato" src="${url}" width="${tam}" height="${tam}" alt="${(p.nome || '').replace(/"/g, '')}" loading="lazy" decoding="async">`;
}

export function retratoURL(p) {
  if (p.foto) return p.foto; // foto pintada por IA (protagonistas)
  const chave = JSON.stringify([p.nome, p.semente, p.povo, p.aumento, p.variante, p.pele, p.civ, p.oficio, p.idade_bio, (p.tracos || []).join(), p.cabelo, p.estilo_cabelo, p.genero, p.roupa]);
  if (cache.has(chave)) return cache.get(chave);
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(desenhar(p));
  if (cache.size > 2000) cache.clear();
  cache.set(chave, url);
  return url;
}

// ------------------------------------------------------------------ desenho
function desenhar(p) {
  let semente = 17;
  for (const ch of (p.nome || '?')) semente = hash3(semente, ch.charCodeAt(0), 7);
  const r = rng(semente + (p.semente || 0) * 7919);
  const pick = a => a[Math.floor(r() * a.length)];
  const civ = idx.civ?.get(p.civ);
  const corReino = corParaHex(civ?.cor || '#6be4ff');
  const povo = p.povo || 'H';
  const maquina = povo === 'A';
  const aum = maquina ? 100 : povo === 'C' ? (p.aumento ?? 50) : 0;
  const v = p.variante || 'padrão';
  const g0 = genero(p, r), g = p.genero || g0; // gênero, cabelo e roupa podem vir escritos à mão (personagens da história)
  const idade = povo === 'H' ? (p.idade_bio ?? 35) : povo === 'C' ? Math.min(75, 28 + (p.idade_bio || 100) / 25) : 30;
  const expr = expressao(p);
  const roupa = p.roupa || roupaDe(p, civ);

  // pele
  let pele = p.pele && p.pele !== '#c98e66' ? p.pele : pick(PELES);
  if (v === 'Pálidos') pele = mix(pele, '#f4e6ef', 0.65);
  if (v === 'Abissais') pele = mix(pele, '#7fa7b8', 0.35);
  if (v === 'Radiantes') pele = mix(pele, '#b98a4a', 0.25);
  if (maquina) pele = pick(['#e9ecef', '#d7dde3', '#c9ced6', '#f3efe9', '#9aa3ad', '#2b3038']);
  const peleLuz = clarear(pele, 0.22), peleSombra = escurecer(pele, maquina ? 0.35 : 0.32);

  // proporções
  let w = 31 + r() * 5, jaw = 20 + r() * 7, topo = 50 + r() * 4, queixo = 140 + r() * 7;
  if (g === 'f') { jaw -= 3; queixo -= 3; w -= 1; } else { jaw += 2; }
  if (v === 'Alongados' || v === 'Orbitais') { w -= 4; jaw -= 3; topo -= 4; queixo += 8; }
  if (v === 'Densos') { w += 4; jaw += 6; queixo -= 6; }
  const cx = 100, olhoY = topo + (queixo - topo) * 0.46, narizY = olhoY + (queixo - olhoY) * 0.42, bocaY = olhoY + (queixo - olhoY) * 0.68;
  const sep = w * 0.43;
  let olhoR = 4.2 + r() * 0.8;
  if (v === 'Pálidos') olhoR += 1.6;

  const rosto = `M${cx} ${topo} C${cx + w * 0.92} ${topo} ${cx + w} ${topo + 18} ${cx + w} ${olhoY} C${cx + w} ${olhoY + 22} ${cx + jaw + 5} ${queixo - 18} ${cx + jaw * 0.45} ${queixo - 4} Q${cx} ${queixo + 2} ${cx - jaw * 0.45} ${queixo - 4} C${cx - jaw - 5} ${queixo - 18} ${cx - w} ${olhoY + 22} ${cx - w} ${olhoY} C${cx - w} ${topo + 18} ${cx - w * 0.92} ${topo} ${cx} ${topo}Z`;

  const D = []; // defs
  const L = []; // camadas
  // ---------- defs comuns ----------
  D.push(`<radialGradient id="fundo" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${mix(corReino, '#0b1020', 0.55)}"/><stop offset=".55" stop-color="${mix(corReino, '#05070d', 0.82)}"/><stop offset="1" stop-color="#020308"/></radialGradient>`);
  D.push(`<linearGradient id="pele" x1="0" x2="1" y1="0" y2=".25"><stop offset="0" stop-color="${peleLuz}"/><stop offset=".5" stop-color="${pele}"/><stop offset="1" stop-color="${peleSombra}"/></linearGradient>`);
  D.push(`<radialGradient id="brilho" cx="38%" cy="35%" r="45%"><stop offset="0" stop-color="#fff3e0" stop-opacity="${maquina ? .55 : .28}"/><stop offset="1" stop-color="#fff3e0" stop-opacity="0"/></radialGradient>`);
  D.push(`<linearGradient id="metal" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#e4e9ef"/><stop offset=".35" stop-color="#8d97a5"/><stop offset=".6" stop-color="#4a525e"/><stop offset="1" stop-color="#b9c2cc"/></linearGradient>`);
  D.push(`<filter id="desfoque" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>`);
  D.push(`<filter id="desfoque2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter>`);
  D.push(`<filter id="brilhoLuz" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
  D.push(`<filter id="pincel" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="${semente % 97}" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="2.2"/></filter>`);
  D.push(`<filter id="grao"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${semente % 89}"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .55 0"/></filter>`);
  D.push(`<clipPath id="rostoClip"><path d="${rosto}"/></clipPath>`);

  // ---------- fundo: nebulosa ----------
  L.push(`<rect width="200" height="200" fill="url(#fundo)"/>`);
  for (let i = 0; i < 4; i++) {
    const c = i % 2 ? corReino : pick(['#ff7a59', '#7a5cff', '#3fd0c9', '#ffb547', '#ff4f8b', corReino]);
    L.push(`<ellipse cx="${20 + r() * 160}" cy="${10 + r() * 120}" rx="${30 + r() * 50}" ry="${18 + r() * 30}" fill="${c}" opacity="${0.1 + r() * 0.16}" filter="url(#desfoque)" transform="rotate(${r() * 180} 100 100)"/>`);
  }
  for (let i = 0; i < 26; i++) L.push(`<circle cx="${r() * 200}" cy="${r() * 150}" r="${r() < .9 ? .5 + r() * .6 : 1.3}" fill="#fff" opacity="${.25 + r() * .6}"/>`);
  if (r() < 0.35) { const px = r() < .5 ? 22 + r() * 25 : 150 + r() * 30, py = 25 + r() * 30, pr = 8 + r() * 14; // planeta no fundo
    D.push(`<radialGradient id="planeta" cx="35%" cy="35%"><stop offset="0" stop-color="${clarear(corReino, .3)}"/><stop offset="1" stop-color="${escurecer(corReino, .75)}"/></radialGradient>`);
    L.push(`<circle cx="${px}" cy="${py}" r="${pr}" fill="url(#planeta)" opacity=".75"/>`); }

  // luz de contorno atrás da figura
  L.push(`<ellipse cx="${cx + 8}" cy="${olhoY + 20}" rx="62" ry="80" fill="${corReino}" opacity=".18" filter="url(#desfoque)"/>`);

  const fig = []; // tudo da figura (recebe o filtro de pincel)

  // ---------- cabelo de trás ----------
  const grisalho = !maquina && idade > 58 ? Math.min(1, (idade - 50) / 35) : 0;
  let corCabelo = pick(CABELOS);
  if (r() < 0.12 && idade < 45) corCabelo = pick(TINGIDOS);
  if (v === 'Pálidos') corCabelo = mix(corCabelo, '#f0f0f5', 0.6);
  if (p.cabelo) corCabelo = p.cabelo;
  corCabelo = mix(corCabelo, '#d8d8dc', grisalho);
  D.push(`<linearGradient id="cabelo" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="${clarear(corCabelo, .25)}"/><stop offset=".5" stop-color="${corCabelo}"/><stop offset="1" stop-color="${escurecer(corCabelo, .45)}"/></linearGradient>`);
  const estilos = g === 'f' ? ['longo', 'longo', 'coque', 'curto', 'cacheado', 'tranca', 'raspado', 'franja'] : ['curto', 'curto', 'raspado', 'penteado', 'cacheado', 'careca', 'longo', 'crista'];
  let estilo = pick(estilos);
  if (p.estilo_cabelo) estilo = p.estilo_cabelo;
  if (idade > 65 && g === 'm' && r() < .4) estilo = 'careca';
  if (roupa === 'manto' && r() < .6) estilo = 'capuz';
  if (v === 'Radiantes' && r() < .5) estilo = 'raspado';
  if (maquina) estilo = pick(['nenhum', 'nenhum', 'crista-sint', 'cabos']);
  if (aum > 85 && !maquina && r() < .5) estilo = 'raspado';

  if (estilo === 'longo' || estilo === 'tranca') fig.push(`<path d="M${cx - w - 6} ${olhoY - 8} Q${cx - w - 12} ${queixo + 30} ${cx - w + 2} ${queixo + 44} L${cx + w - 2} ${queixo + 44} Q${cx + w + 12} ${queixo + 30} ${cx + w + 6} ${olhoY - 8} Q${cx} ${topo - 26} ${cx - w - 6} ${olhoY - 8}Z" fill="url(#cabelo)"/>`);
  if (estilo === 'cacheado') for (let i = 0; i < 22; i++) { const a = Math.PI * (0.95 + r() * 1.1), rr = w + 6 + r() * 10; fig.push(`<circle cx="${cx + Math.cos(a) * rr}" cy="${olhoY - 6 + Math.sin(a) * (rr + 6)}" r="${7 + r() * 6}" fill="${mix(corCabelo, '#000', r() * .35)}"/>`); }

  // ---------- roupa / ombros ----------
  const corRoupa = {
    farda: civ?.bloco === 'urs' ? '#3d4a2f' : civ?.bloco === 'rep' ? '#1d2c4a' : mix(corReino, '#1a1d24', .7),
    trabalho: pick(['#5b4a32', '#3e4a52', '#6a3f22', '#4a4f2a']),
    manto: pick(['#3a2333', '#2b2b38', '#4a3a28', '#e6e0d2']),
    nobre: pick(['#4a1f2e', '#1f2f4a', '#2e2a46', '#3d2a14']),
    jaleco: pick(['#d9dde3', '#c8ced6', '#2f3a48']),
    aventura: pick(['#3a2a20', '#2a3030', '#412626']),
    tunica: mix(corReino, pick(['#2a2a2a', '#3a3530', '#20283a']), .65),
  }[roupa] || mix(corReino, '#20283a', .65);
  const ombroY = queixo + 22, largOmbro = (v === 'Densos' ? 92 : v === 'Alongados' || v === 'Orbitais' ? 70 : 82) + (g === 'm' ? 6 : 0);
  D.push(`<linearGradient id="roupa" x1="0" x2="1"><stop offset="0" stop-color="${clarear(corRoupa, .18)}"/><stop offset=".55" stop-color="${corRoupa}"/><stop offset="1" stop-color="${escurecer(corRoupa, .5)}"/></linearGradient>`);
  const ombros = `M${cx - largOmbro} 205 C${cx - largOmbro} ${ombroY + 6} ${cx - 40} ${ombroY - 6} ${cx - 16} ${ombroY - 10} L${cx + 16} ${ombroY - 10} C${cx + 40} ${ombroY - 6} ${cx + largOmbro} ${ombroY + 6} ${cx + largOmbro} 205Z`;
  // pescoço
  const pescL = v === 'Densos' ? 17 : v === 'Alongados' || v === 'Orbitais' ? 10 : g === 'f' ? 12 : 14;
  D.push(`<linearGradient id="pesc" x1="0" x2="1"><stop offset="0" stop-color="${pele}"/><stop offset="1" stop-color="${escurecer(pele, .45)}"/></linearGradient>`);
  if (maquina) {
    fig.push(`<rect x="${cx - pescL}" y="${queixo - 14}" width="${pescL * 2}" height="${ombroY - queixo + 10}" fill="#20252c"/>`);
    for (let i = 0; i < 5; i++) fig.push(`<rect x="${cx - pescL + 1}" y="${queixo - 8 + i * 6}" width="${pescL * 2 - 2}" height="3.5" rx="1.5" fill="url(#metal)"/>`);
    fig.push(`<rect x="${cx - 1}" y="${queixo - 8}" width="2" height="${ombroY - queixo + 4}" fill="${corReino}" opacity=".8" filter="url(#brilhoLuz)"/>`);
  } else {
    fig.push(`<path d="M${cx - pescL} ${queixo - 16} L${cx - pescL - 2} ${ombroY} L${cx + pescL + 2} ${ombroY} L${cx + pescL} ${queixo - 16}Z" fill="url(#pesc)"/>`);
    fig.push(`<path d="M${cx - pescL} ${queixo - 8} Q${cx} ${queixo + 8} ${cx + pescL} ${queixo - 8} L${cx + pescL} ${queixo} Q${cx} ${queixo + 12} ${cx - pescL} ${queixo}Z" fill="${escurecer(pele, .5)}" opacity=".45"/>`);
    if (aum > 75) for (const s of [-1, 1]) fig.push(`<path d="M${cx + s * (pescL - 3)} ${queixo - 4} Q${cx + s * (pescL + 6)} ${queixo + 12} ${cx + s * (pescL + 14)} ${ombroY}" stroke="#2a3038" stroke-width="3" fill="none"/><path d="M${cx + s * (pescL - 3)} ${queixo - 4} Q${cx + s * (pescL + 6)} ${queixo + 12} ${cx + s * (pescL + 14)} ${ombroY}" stroke="#8d97a5" stroke-width="1" fill="none"/>`);
  }
  fig.push(`<path d="${ombros}" fill="url(#roupa)"/>`);
  // detalhes da roupa
  const ouro = '#d9a93f';
  if (roupa === 'farda') {
    fig.push(`<path d="M${cx - 18} ${ombroY - 10} L${cx} ${ombroY + 16} L${cx + 18} ${ombroY - 10} L${cx + 14} ${ombroY - 12} L${cx} ${ombroY + 6} L${cx - 14} ${ombroY - 12}Z" fill="${escurecer(corRoupa, .4)}"/>`);
    fig.push(`<rect x="${cx - largOmbro + 12}" y="${ombroY + 2}" width="26" height="6" rx="2" fill="${ouro}" transform="rotate(-12 ${cx - largOmbro + 25} ${ombroY + 5})"/><rect x="${cx + largOmbro - 38}" y="${ombroY + 2}" width="26" height="6" rx="2" fill="${ouro}" transform="rotate(12 ${cx + largOmbro - 25} ${ombroY + 5})"/>`);
    fig.push(`<circle cx="${cx - 30}" cy="${ombroY + 24}" r="4.5" fill="${corReino}" stroke="${ouro}" stroke-width="1.2"/>`);
    if (civ?.bloco === 'urs') fig.push(`<path d="M${cx - 30} ${ombroY + 20.5} l1.1 2.4 2.6.3-1.9 1.8.5 2.6-2.3-1.3-2.3 1.3.5-2.6-1.9-1.8 2.6-.3z" fill="${ouro}"/>`);
    for (let i = 0; i < 3; i++) fig.push(`<circle cx="${cx}" cy="${ombroY + 22 + i * 9}" r="1.6" fill="${ouro}"/>`);
  } else if (roupa === 'trabalho') {
    fig.push(`<path d="M${cx - 30} ${ombroY - 8} Q${cx} ${ombroY + 4} ${cx + 30} ${ombroY - 8} L${cx + 33} ${ombroY - 2} Q${cx} ${ombroY + 11} ${cx - 33} ${ombroY - 2}Z" fill="url(#metal)"/>`);
    for (let i = -3; i <= 3; i++) fig.push(`<path d="M${cx + i * 14 - 4} 196 l8 -10 h5 l-8 10z" fill="#f0b429" opacity=".85"/>`);
    fig.push(`<rect x="${cx + 22}" y="${ombroY + 16}" width="14" height="8" rx="1.5" fill="#1b1f25" stroke="${corReino}" stroke-width=".8"/>`);
  } else if (roupa === 'manto') {
    fig.push(`<path d="M${cx - 34} ${ombroY - 8} Q${cx} ${ombroY + 40} ${cx + 34} ${ombroY - 8}" stroke="${escurecer(corRoupa, .45)}" stroke-width="5" fill="none"/>`);
    fig.push(`<path d="M${cx} ${ombroY + 14} v14 M${cx - 6} ${ombroY + 19} h12" stroke="${ouro}" stroke-width="2"/>`);
  } else if (roupa === 'nobre') {
    fig.push(`<path d="M${cx - 24} ${ombroY - 12} L${cx - 30} ${queixo - 6} L${cx - 16} ${ombroY - 8}Z M${cx + 24} ${ombroY - 12} L${cx + 30} ${queixo - 6} L${cx + 16} ${ombroY - 8}Z" fill="${escurecer(corRoupa, .25)}" stroke="${ouro}" stroke-width="1"/>`);
    fig.push(`<path d="M${cx - largOmbro + 6} ${ombroY + 16} Q${cx} ${ombroY + 30} ${cx + largOmbro - 6} ${ombroY + 16}" stroke="${ouro}" stroke-width="2" fill="none"/>`);
    fig.push(`<circle cx="${cx}" cy="${ombroY + 10}" r="5" fill="${corReino}" stroke="${ouro}" stroke-width="1.5"/>`);
  } else if (roupa === 'jaleco') {
    fig.push(`<path d="M${cx - 16} ${ombroY - 10} L${cx - 8} 205 M${cx + 16} ${ombroY - 10} L${cx + 8} 205" stroke="${escurecer(corRoupa, .3)}" stroke-width="2"/>`);
    fig.push(`<path d="M${cx - 16} ${ombroY - 10} L${cx} ${ombroY + 12} L${cx + 16} ${ombroY - 10}" fill="#20262e"/>`);
    fig.push(`<rect x="${cx + 26}" y="${ombroY + 18}" width="16" height="3" fill="${corReino}"/>`);
  } else if (roupa === 'aventura') {
    fig.push(`<path d="M${cx - 30} ${ombroY - 6} Q${cx} ${ombroY + 20} ${cx + 30} ${ombroY - 6} Q${cx + 20} ${ombroY + 24} ${cx} ${ombroY + 26} Q${cx - 20} ${ombroY + 24} ${cx - 30} ${ombroY - 6}Z" fill="${pick(['#7a2a2a', '#2a5a5a', '#6a5a2a'])}"/>`);
    fig.push(`<path d="M${cx - largOmbro + 4} ${ombroY + 8} L${cx + largOmbro - 10} 200" stroke="#2a1c14" stroke-width="5"/>`);
  } else {
    fig.push(`<path d="M${cx - 20} ${ombroY - 10} Q${cx} ${ombroY + 10} ${cx + 20} ${ombroY - 10}" stroke="${escurecer(corRoupa, .45)}" stroke-width="3" fill="none"/>`);
  }
  if (v === 'Radiantes' || (aum > 60 && roupa !== 'nobre')) fig.push(`<path d="M${cx - largOmbro + 2} ${ombroY + 14} Q${cx - largOmbro + 14} ${ombroY - 2} ${cx - 34} ${ombroY - 2} L${cx - 30} ${ombroY + 12} Q${cx - largOmbro + 18} ${ombroY + 12} ${cx - largOmbro + 6} ${ombroY + 24}Z" fill="url(#metal)" stroke="#2a3038" stroke-width=".8"/>`);

  // ---------- orelhas ----------
  if (!maquina || r() < .4) for (const s of [-1, 1]) {
    const ox = cx + s * (w - 1);
    fig.push(`<ellipse cx="${ox}" cy="${olhoY + 6}" rx="5" ry="9" fill="${s < 0 ? pele : peleSombra}"/>`);
    fig.push(`<path d="M${ox + s * -1} ${olhoY + 1} q${s * 3} 4 0 9" stroke="${escurecer(pele, .4)}" stroke-width="1" fill="none"/>`);
  }

  // ---------- rosto ----------
  fig.push(`<path d="${rosto}" fill="url(#pele)"/>`);
  const sombra = [];
  if (!maquina) {
    // sombras e volumes (multiplicação suave), recortadas no rosto
    sombra.push(`<path d="M${cx + w * 0.35} ${topo} C${cx + w * 1.1} ${topo + 20} ${cx + w * 0.9} ${queixo} ${cx + jaw * 0.2} ${queixo + 4} L${cx + w + 10} ${queixo + 10} L${cx + w + 10} ${topo}Z" fill="${escurecer(pele, .55)}" opacity=".32" filter="url(#desfoque2)"/>`);
    sombra.push(`<ellipse cx="${cx}" cy="${olhoY - 5}" rx="${w * 0.85}" ry="6" fill="${escurecer(pele, .4)}" opacity=".22" filter="url(#desfoque2)"/>`);
    sombra.push(`<ellipse cx="${cx - sep - 4}" cy="${narizY + 3}" rx="8" ry="5" fill="#e0726a" opacity="${g === 'f' ? .22 : .12}" filter="url(#desfoque2)"/><ellipse cx="${cx + sep + 4}" cy="${narizY + 3}" rx="8" ry="5" fill="#e0726a" opacity="${g === 'f' ? .15 : .08}" filter="url(#desfoque2)"/>`);
    sombra.push(`<path d="M${cx - jaw} ${queixo - 12} Q${cx} ${queixo + 6} ${cx + jaw} ${queixo - 12} L${cx + jaw} ${queixo + 6} L${cx - jaw} ${queixo + 6}Z" fill="${escurecer(pele, .5)}" opacity=".18" filter="url(#desfoque2)"/>`);
    if (g === 'm' && idade > 20 && r() < .45 && estilo !== 'capuz') { // barba ou sombra de barba
      const cheia = r() < .5;
      sombra.push(`<path d="M${cx - w + 3} ${olhoY + 14} C${cx - w + 4} ${queixo - 6} ${cx - 12} ${queixo + 4} ${cx} ${queixo + 4} C${cx + 12} ${queixo + 4} ${cx + w - 4} ${queixo - 6} ${cx + w - 3} ${olhoY + 14} L${cx + w - 6} ${olhoY + 18} Q${cx + 14} ${bocaY + 2} ${cx} ${bocaY - 4} Q${cx - 14} ${bocaY + 2} ${cx - w + 6} ${olhoY + 18}Z" fill="${cheia ? corCabelo : escurecer(pele, .45)}" opacity="${cheia ? .92 : .35}"/>`);
    }
    if (idade > 50) { // rugas
      const a = Math.min(.5, (idade - 45) / 60);
      sombra.push(`<path d="M${cx - 14} ${topo + 12} q14 -3 28 0 M${cx - 11} ${topo + 17} q11 -2 22 0" stroke="${escurecer(pele, .45)}" stroke-width=".9" fill="none" opacity="${a}"/>`);
      sombra.push(`<path d="M${cx - 10} ${narizY + 2} q-6 8 -5 15 M${cx + 10} ${narizY + 2} q6 8 5 15" stroke="${escurecer(pele, .45)}" stroke-width="1" fill="none" opacity="${a}"/>`);
      for (const s of [-1, 1]) sombra.push(`<path d="M${cx + s * (sep + olhoR + 3)} ${olhoY - 1} l${s * 4} -2 M${cx + s * (sep + olhoR + 3)} ${olhoY + 2} l${s * 4} 1" stroke="${escurecer(pele, .45)}" stroke-width=".8" opacity="${a}"/>`);
    }
    if (r() < .18) for (let i = 0; i < 14; i++) sombra.push(`<circle cx="${cx - 18 + r() * 36}" cy="${narizY - 6 + r() * 10}" r=".7" fill="${escurecer(pele, .4)}" opacity=".6"/>`); // sardas
    if (r() < .14) { const s = r() < .5 ? -1 : 1; sombra.push(`<path d="M${cx + s * (sep - 4)} ${olhoY - 14} l${s * 6} 24" stroke="${mix(pele, '#ffdede', .4)}" stroke-width="1.4" opacity=".8"/>`); } // cicatriz
    if (civ && ['tupi', 'banto', 'ara'].includes(civ.cultura) && r() < .35) // pintura facial
      sombra.push(`<path d="M${cx - w + 6} ${narizY - 2} h14 M${cx - w + 7} ${narizY + 3} h11 M${cx + w - 20} ${narizY - 2} h14 M${cx + w - 18} ${narizY + 3} h11" stroke="${pick(['#c2402f', '#e8e2d0', '#2a6a8a', ouro])}" stroke-width="1.8" opacity=".8"/>`);
    if (v === 'Abissais') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) sombra.push(`<path d="M${cx + s * (jaw + 2)} ${queixo - 22 + i * 4} q${s * 4} 1 ${s * 6} 4" stroke="${escurecer(pele, .4)}" stroke-width="1" fill="none"/>`);
  } else {
    // androide: emendas e linhas de luz
    sombra.push(`<path d="M${cx + w * 0.2} ${topo} C${cx + w * 1.1} ${topo + 20} ${cx + w * 0.9} ${queixo} ${cx} ${queixo + 4} L${cx + w + 10} ${queixo + 10} L${cx + w + 10} ${topo}Z" fill="#000" opacity=".25" filter="url(#desfoque2)"/>`);
    sombra.push(`<path d="M${cx} ${topo} V${olhoY - 10} M${cx - w} ${olhoY + 6} Q${cx - sep} ${narizY + 4} ${cx - 8} ${bocaY - 6} M${cx + w} ${olhoY + 6} Q${cx + sep} ${narizY + 4} ${cx + 8} ${bocaY - 6} M${cx - jaw * .8} ${queixo - 10} Q${cx} ${queixo - 2} ${cx + jaw * .8} ${queixo - 10}" stroke="#1a1d22" stroke-width=".9" fill="none" opacity=".7"/>`);
    sombra.push(`<path d="M${cx - w + 4} ${topo + 24} Q${cx - sep} ${topo + 14} ${cx - 6} ${topo + 18}" stroke="${corReino}" stroke-width="1.2" fill="none" filter="url(#brilhoLuz)"/>`);
    if (r() < .6) sombra.push(`<circle cx="${cx}" cy="${topo + 12}" r="2.2" fill="${corReino}" filter="url(#brilhoLuz)"/>`);
  }
  sombra.push(`<path d="${rosto}" fill="url(#brilho)"/>`);
  fig.push(`<g clip-path="url(#rostoClip)">${sombra.join('')}</g>`);
  // contorno de luz fria (cor do reino) no lado da sombra
  fig.push(`<g clip-path="url(#rostoClip)"><path d="M${cx + w * .3} ${topo + 1} C${cx + w * 0.92} ${topo} ${cx + w} ${topo + 18} ${cx + w} ${olhoY} C${cx + w} ${olhoY + 22} ${cx + jaw + 5} ${queixo - 18} ${cx + jaw * 0.45} ${queixo - 4}" stroke="${clarear(corReino, .3)}" stroke-width="3.2" fill="none" opacity=".55" filter="url(#desfoque2)"/></g>`);

  // ---------- olhos ----------
  const corOlho = maquina ? corReino : v === 'Pálidos' ? '#c24a4a' : pick(OLHOS);
  const inclin = expr === 'duro' ? 1 : expr === 'triste' ? -1 : 0;
  const olhoMeca = aum >= 30 && !maquina ? (r() < .5 ? -1 : 1) : 0;
  for (const s of [-1, 1]) {
    const ex = cx + s * sep;
    if (maquina) {
      fig.push(`<path d="M${ex - olhoR - 2} ${olhoY} Q${ex} ${olhoY - olhoR} ${ex + olhoR + 2} ${olhoY} Q${ex} ${olhoY + olhoR * .6} ${ex - olhoR - 2} ${olhoY}Z" fill="#0b0e12"/>`);
      fig.push(`<ellipse cx="${ex}" cy="${olhoY}" rx="${olhoR * .9}" ry="${olhoR * .32}" fill="${corOlho}" filter="url(#brilhoLuz)"/>`);
      continue;
    }
    if (s === olhoMeca) {
      fig.push(`<circle cx="${ex}" cy="${olhoY}" r="${olhoR + 4}" fill="url(#metal)" stroke="#20252c" stroke-width="1"/>`);
      fig.push(`<circle cx="${ex}" cy="${olhoY}" r="${olhoR + 1}" fill="#0b0e12"/><circle cx="${ex}" cy="${olhoY}" r="${olhoR * .55}" fill="#ff4d4d" filter="url(#brilhoLuz)"/><circle cx="${ex - 1.4}" cy="${olhoY - 1.4}" r=".9" fill="#fff"/>`);
      continue;
    }
    const abert = olhoR * (expr === 'duro' ? .5 : .62);
    fig.push(`<path d="M${ex - olhoR - 2.5} ${olhoY + .5} Q${ex} ${olhoY - abert * 1.25} ${ex + olhoR + 2.5} ${olhoY + .5} Q${ex} ${olhoY + abert} ${ex - olhoR - 2.5} ${olhoY + .5}Z" fill="#f1ece4"/>`);
    D.push(`<radialGradient id="iris${s}" cx="50%" cy="45%"><stop offset="0" stop-color="${clarear(corOlho, .35)}"/><stop offset=".7" stop-color="${corOlho}"/><stop offset="1" stop-color="${escurecer(corOlho, .6)}"/></radialGradient>`);
    D.push(`<clipPath id="olho${s}"><path d="M${ex - olhoR - 2.5} ${olhoY + .5} Q${ex} ${olhoY - abert * 1.25} ${ex + olhoR + 2.5} ${olhoY + .5} Q${ex} ${olhoY + abert} ${ex - olhoR - 2.5} ${olhoY + .5}Z"/></clipPath>`);
    fig.push(`<g clip-path="url(#olho${s})"><circle cx="${ex + .5}" cy="${olhoY}" r="${olhoR * .72}" fill="url(#iris${s})"/><circle cx="${ex + .5}" cy="${olhoY}" r="${olhoR * .32}" fill="#0a0806"/><rect x="${ex - olhoR - 3}" y="${olhoY - olhoR}" width="${olhoR * 2 + 6}" height="${olhoR * .55}" fill="#000" opacity=".22"/></g>`);
    fig.push(`<circle cx="${ex - .6}" cy="${olhoY - 1.3}" r=".95" fill="#fff"/>`);
    fig.push(`<path d="M${ex - olhoR - 3} ${olhoY + .3} Q${ex} ${olhoY - abert * 1.4} ${ex + olhoR + 3} ${olhoY}" stroke="${escurecer(pele, .7)}" stroke-width="${g === 'f' ? 1.6 : 1.1}" fill="none" stroke-linecap="round"/>`);
    fig.push(`<path d="M${ex - olhoR} ${olhoY + abert + 1.5} Q${ex} ${olhoY + abert + 3} ${ex + olhoR} ${olhoY + abert + 1.5}" stroke="${escurecer(pele, .35)}" stroke-width=".7" fill="none" opacity=".6"/>`);
    // sobrancelhas
    const sy = olhoY - olhoR - 6.5, ext = s * (olhoR + 4), int = -s * (olhoR + 1);
    const corSob = estilo === 'careca' || grisalho > .6 ? mix(corCabelo, '#999', .3) : escurecer(corCabelo, .1);
    const yi = sy + inclin * 2.8, ye = sy - inclin * 1.2 + (expr === 'triste' ? 2 : 0);
    fig.push(`<path d="M${ex + int} ${yi} Q${ex} ${sy - 3} ${ex + ext} ${ye}" stroke="${corSob}" stroke-width="${g === 'f' ? 1.8 : 2.8}" fill="none" stroke-linecap="round"/>`);
  }

  // ---------- nariz ----------
  if (maquina) fig.push(`<path d="M${cx} ${olhoY + 4} L${cx + 3} ${narizY} L${cx - 2} ${narizY + 1}" stroke="#1a1d22" stroke-width=".8" fill="none" opacity=".5"/>`);
  else {
    const nl = 5 + r() * 2.5;
    fig.push(`<path d="M${cx + 1} ${olhoY + 3} Q${cx + 4} ${narizY - 6} ${cx + nl - 1} ${narizY}" stroke="${escurecer(pele, .4)}" stroke-width="1.4" fill="none" opacity=".55"/>`);
    fig.push(`<path d="M${cx - nl} ${narizY} Q${cx - nl - 2} ${narizY + 4} ${cx - 2} ${narizY + 3.5} Q${cx} ${narizY + 5} ${cx + 2} ${narizY + 3.5} Q${cx + nl + 2} ${narizY + 4} ${cx + nl} ${narizY}" stroke="${escurecer(pele, .5)}" stroke-width="1.2" fill="none" opacity=".7"/>`);
    fig.push(`<ellipse cx="${cx - 1}" cy="${narizY - 3}" rx="1.6" ry="3" fill="#fff" opacity=".18"/>`);
  }

  // ---------- boca ----------
  const bl = (g === 'f' ? 9 : 10) + r() * 2;
  const curva = expr === 'sorriso' ? 3 : expr === 'triste' ? -2 : expr === 'duro' ? -1 : 0.5;
  if (maquina) fig.push(`<path d="M${cx - bl + 2} ${bocaY} Q${cx} ${bocaY + curva} ${cx + bl - 2} ${bocaY}" stroke="#14171b" stroke-width="1.4" fill="none"/>`);
  else {
    const labio = g === 'f' ? mix(pele, '#b0444e', .45) : mix(pele, '#8a4a44', .3);
    D.push(`<linearGradient id="labio" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${escurecer(labio, .15)}"/><stop offset="1" stop-color="${clarear(labio, .1)}"/></linearGradient>`);
    fig.push(`<path d="M${cx - bl} ${bocaY} Q${cx - bl / 2} ${bocaY - 3.5} ${cx} ${bocaY - 1.8} Q${cx + bl / 2} ${bocaY - 3.5} ${cx + bl} ${bocaY} Q${cx} ${bocaY + 6 + curva * .3} ${cx - bl} ${bocaY}Z" fill="url(#labio)"/>`);
    fig.push(`<path d="M${cx - bl} ${bocaY} Q${cx} ${bocaY + curva} ${cx + bl} ${bocaY}" stroke="${escurecer(labio, .55)}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`);
    fig.push(`<ellipse cx="${cx - 2}" cy="${bocaY + 3}" rx="3" ry="1" fill="#fff" opacity=".25"/>`);
  }

  // ---------- cabelo da frente ----------
  const H = [];
  const franja = `M${cx - w - 2} ${olhoY - 4} C${cx - w - 4} ${topo - 14} ${cx + w + 4} ${topo - 14} ${cx + w + 2} ${olhoY - 4}`;
  if (estilo === 'curto' || estilo === 'penteado' || estilo === 'longo' || estilo === 'tranca' || estilo === 'franja' || estilo === 'coque') {
    const lado = r() < .5 ? -1 : 1;
    const baixa = estilo === 'franja' ? 14 : estilo === 'penteado' ? 0 : 4;
    const volume = estilo === 'curto' ? 10 : 15;
    const touca = `M${cx - w - 3} ${olhoY + 2} C${cx - w - 6} ${topo - volume - 6} ${cx + w + 6} ${topo - volume - 6} ${cx + w + 3} ${olhoY + 2} L${cx + w - 2} ${olhoY - 6} C${cx + w - 3} ${topo + 14} ${cx + lado * 10} ${topo + 4 + baixa} ${cx + lado * 2} ${topo + 9 + baixa} C${cx - lado * 12} ${topo + 6 + baixa} ${cx - w + 3} ${topo + 12} ${cx - w + 2} ${olhoY - 6}Z`;
    D.push(`<clipPath id="toucaClip"><path d="${touca}"/></clipPath>`);
    H.push(`<path d="${touca}" fill="url(#cabelo)"/>`);
    const fios = [];
    for (let i = 0; i < 16; i++) { const x0 = cx - w + r() * w * 2; fios.push(`<path d="M${x0 - lado * 6} ${topo - volume + r() * 6} Q${x0 + lado * 4} ${topo - 2} ${x0 + lado * 8} ${topo + 8 + r() * 10}" stroke="${clarear(corCabelo, .3 + r() * .2)}" stroke-width="${.6 + r() * .6}" fill="none" opacity=".5"/>`); }
    fios.push(`<path d="M${cx - w * .6} ${topo - volume + 2} Q${cx - w * .2} ${topo - volume - 4} ${cx + w * .1} ${topo - volume + 1}" stroke="#fff" stroke-width="3" opacity=".12" fill="none"/>`);
    H.push(`<g clip-path="url(#toucaClip)">${fios.join('')}</g>`);
    if (estilo === 'coque') H.push(`<circle cx="${cx + lado * 6}" cy="${topo - 14}" r="12" fill="url(#cabelo)"/><path d="M${cx + lado * 6 - 9} ${topo - 16} q9 -8 18 0" stroke="${clarear(corCabelo, .3)}" stroke-width="1" fill="none"/>`);
    if (estilo === 'tranca') H.push(`<path d="M${cx + w - 2} ${olhoY} Q${cx + w + 10} ${queixo} ${cx + w + 4} ${ombroY + 20}" stroke="url(#cabelo)" stroke-width="9" fill="none" stroke-linecap="round"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${cx + w + 1 + i * .8} ${olhoY + 12 + i * 14} q4 3 8 0" stroke="${escurecer(corCabelo, .5)}" stroke-width="1" fill="none"/>`).join('')}`);
  } else if (estilo === 'raspado') {
    H.push(`<path d="${franja} C${cx + w} ${topo + 2} ${cx - w} ${topo + 2} ${cx - w - 2} ${olhoY - 4}Z" fill="${corCabelo}" opacity=".45"/>`);
  } else if (estilo === 'crista') {
    H.push(`<path d="${franja} C${cx + w} ${topo + 2} ${cx - w} ${topo + 2} ${cx - w - 2} ${olhoY - 4}Z" fill="${corCabelo}" opacity=".35"/><path d="M${cx - 8} ${topo + 4} Q${cx - 4} ${topo - 26} ${cx + 4} ${topo - 22} Q${cx + 10} ${topo - 6} ${cx + 8} ${topo + 4}Z" fill="url(#cabelo)"/>`);
  } else if (estilo === 'cacheado') {
    for (let i = 0; i < 16; i++) { const a = Math.PI * (1.05 + r() * .9), rr = w * (.7 + r() * .4); H.push(`<circle cx="${cx + Math.cos(a) * rr}" cy="${topo + 8 + Math.sin(a) * rr * .55}" r="${6 + r() * 5}" fill="${mix(corCabelo, '#fff', r() * .15)}"/>`); }
  } else if (estilo === 'capuz') {
    H.push(`<path d="M${cx - w - 12} ${ombroY} C${cx - w - 18} ${topo - 10} ${cx - 10} ${topo - 26} ${cx} ${topo - 26} C${cx + 10} ${topo - 26} ${cx + w + 18} ${topo - 10} ${cx + w + 12} ${ombroY} L${cx + w - 2} ${ombroY - 4} C${cx + w + 6} ${topo + 10} ${cx + 8} ${topo - 10} ${cx} ${topo - 10} C${cx - 8} ${topo - 10} ${cx - w - 6} ${topo + 10} ${cx - w + 2} ${ombroY - 4}Z" fill="url(#roupa)"/>`);
  } else if (estilo === 'crista-sint') {
    H.push(`<path d="M${cx - 6} ${topo + 2} L${cx} ${topo - 18} L${cx + 6} ${topo + 2}Z" fill="url(#metal)"/><path d="M${cx} ${topo - 14} V${topo + 2}" stroke="${corReino}" stroke-width="1.2" filter="url(#brilhoLuz)"/>`);
  } else if (estilo === 'cabos') {
    for (let i = 0; i < 7; i++) { const x0 = cx - w * .8 + i * w * .27; H.push(`<path d="M${x0} ${topo + 6} Q${x0 + (i - 3) * 6} ${topo - 10} ${x0 + (i - 3) * 9} ${olhoY + 30 + r() * 20}" stroke="#1d2228" stroke-width="3.2" fill="none"/><path d="M${x0} ${topo + 6} Q${x0 + (i - 3) * 6} ${topo - 10} ${x0 + (i - 3) * 9} ${olhoY + 30}" stroke="${corReino}" stroke-width=".6" fill="none" opacity=".6"/>`); }
  }
  fig.push(H.join(''));

  // ---------- implantes de ciborgue ----------
  if (!maquina && aum > 0) {
    const s = olhoMeca || (r() < .5 ? -1 : 1);
    const I = [];
    if (aum >= 10) I.push(`<circle cx="${cx + s * (w - 6)}" cy="${olhoY - 12}" r="2.6" fill="url(#metal)" stroke="#20252c" stroke-width=".6"/><path d="M${cx + s * (w - 6)} ${olhoY - 9} q${-s * 6} 8 ${-s * 3} 18 q${-s * 2} 6 ${-s * 8} 8" stroke="${corReino}" stroke-width=".8" fill="none" opacity=".85" filter="url(#brilhoLuz)"/>`);
    if (aum >= 50) {
      const borda = cx + s * (w * (1 - Math.min(1, (aum - 40) / 60)) * .5);
      I.push(`<path d="M${borda} ${topo - 2} Q${borda + s * 4} ${olhoY} ${borda - s * 2} ${queixo + 2} L${cx + s * (w + 12)} ${queixo + 2} L${cx + s * (w + 12)} ${topo - 2}Z" fill="url(#metal)"/>`);
      I.push(`<path d="M${borda} ${topo - 2} Q${borda + s * 4} ${olhoY} ${borda - s * 2} ${queixo + 2}" stroke="#1a1e24" stroke-width="1.4" fill="none"/>`);
      for (let k = 1; k < 4; k++) I.push(`<path d="M${borda + s * 2} ${topo + (queixo - topo) * k / 4} H${cx + s * (w + 10)}" stroke="#2a3038" stroke-width=".8"/>`);
      for (let k = 0; k < 4; k++) I.push(`<circle cx="${borda + s * 5}" cy="${topo + 10 + k * 22}" r="1" fill="#2a3038"/>`);
      I.push(`<path d="M${borda + s * 6} ${bocaY + 6} H${cx + s * (w - 2)}" stroke="${corReino}" stroke-width="1.1" filter="url(#brilhoLuz)"/>`);
    }
    if (aum >= 80) I.push(`<path d="M${cx - jaw * .8} ${queixo - 10} Q${cx} ${queixo + 4} ${cx + jaw * .8} ${queixo - 10} L${cx + jaw * .6} ${queixo - 2} Q${cx} ${queixo + 8} ${cx - jaw * .6} ${queixo - 2}Z" fill="url(#metal)" stroke="#20252c" stroke-width=".6"/>`);
    fig.push(`<g clip-path="url(#rostoClip)">${I.join('')}</g>`);
    if (olhoMeca) { const ex = cx + olhoMeca * sep; fig.push(`<circle cx="${ex}" cy="${olhoY}" r="${olhoR + 4}" fill="none" stroke="#20252c" stroke-width="1.2"/><circle cx="${ex}" cy="${olhoY}" r="${olhoR * .55}" fill="#ff4d4d" filter="url(#brilhoLuz)"/>`); }
  }

  // ---------- montagem ----------
  L.push(`<g filter="url(#pincel)">${fig.join('')}</g>`);
  // luz quente vinda da esquerda e vinheta
  D.push(`<linearGradient id="luzQ" x1="0" x2="1"><stop offset="0" stop-color="#ffcf8a" stop-opacity=".16"/><stop offset=".5" stop-color="#ffcf8a" stop-opacity="0"/></linearGradient>`);
  D.push(`<radialGradient id="vinheta" cx="50%" cy="45%" r="70%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>`);
  L.push(`<rect width="200" height="200" fill="url(#luzQ)"/>`);
  L.push(`<rect width="200" height="200" fill="url(#vinheta)"/>`);
  L.push(`<rect width="200" height="200" filter="url(#grao)" opacity=".16" style="mix-blend-mode:overlay"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="24 20 152 152" width="400" height="400"><defs>${D.join('')}</defs>${L.join('')}</svg>`;
}
