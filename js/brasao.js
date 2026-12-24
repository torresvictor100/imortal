// BRASÕES (copiado da Diáspora, com sol, cacto e jangada): emblema em SVG de cada força e unidade, a partir de um spec { forma, c1, c2, simbolo, num, texto }.
// Também desenha as insígnias de patente e as silhuetas das classes de nave (vistas de cima).

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const FORMAS = {
  escudo: 'M50 6 L88 16 L88 50 C88 74 70 88 50 96 C30 88 12 74 12 50 L12 16 Z',
  circulo: 'M50 5 A45 45 0 1 1 49.9 5 Z',
  hexagono: 'M50 4 L90 27 L90 73 L50 96 L10 73 L10 27 Z',
  losango: 'M50 3 L95 50 L50 97 L5 50 Z',
  estrela: 'M50 3 L61 36 L96 36 L68 57 L79 92 L50 71 L21 92 L32 57 L4 36 L39 36 Z',
};

// símbolos centrados em (50,48), cor = c (traço) e f (preenchimento)
function simbolo(nome, c) {
  const s = `stroke="${c}" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  const f = `fill="${c}"`;
  switch (nome) {
    case 'lancas': return `<path d="M30 70 L68 28 M70 70 L32 28" ${s}/><path d="M68 28 l-2 -9 l9 2z M32 28 l2 -9 l-9 2z" ${f}/><path d="M26 66 l8 8 M74 66 l-8 8" ${s}/>`;
    case 'anel': return `<circle cx="50" cy="48" r="20" ${s}/><circle cx="50" cy="48" r="11" stroke="${c}" stroke-width="2" fill="none" opacity=".7"/><circle cx="50" cy="48" r="3.5" ${f}/>`;
    case 'torre': return `<path d="M36 72 L38 38 L62 38 L64 72 Z M34 38 h32 v-8 h-6 v4 h-5 v-4 h-10 v4 h-5 v-4 h-6 z" ${s}/><path d="M47 72 v-10 a3 3 0 0 1 6 0 v10" ${s}/>`;
    case 'bussola': return `<circle cx="50" cy="48" r="21" ${s}/><path d="M50 24 L55 48 L50 72 L45 48 Z" ${f} opacity=".95"/><path d="M26 48 L50 44 L74 48 L50 52 Z" ${f} opacity=".55"/>`;
    case 'martelo': return `<path d="M34 34 h22 v12 h-22 z" ${f}/><path d="M48 46 L66 72" ${s}/>`;
    case 'punho': return `<path d="M36 46 q0 -10 8 -10 h14 q8 0 8 9 v10 q0 12 -12 14 h-8 q-10 -2 -10 -12 z M44 36 v10 M51 36 v10 M58 37 v10" ${s}/>`;
    case 'olho': return `<path d="M24 48 Q50 24 76 48 Q50 72 24 48 Z" ${s}/><circle cx="50" cy="48" r="8" ${f}/>`;
    case 'hexnos': return `<path d="M50 28 L67 38 L67 58 L50 68 L33 58 L33 38 Z" ${s}/><circle cx="50" cy="28" r="3.5" ${f}/><circle cx="67" cy="58" r="3.5" ${f}/><circle cx="33" cy="58" r="3.5" ${f}/><path d="M50 28 L50 48 L67 58 M50 48 L33 58" stroke="${c}" stroke-width="2" fill="none"/>`;
    case 'ancora': return `<path d="M50 28 v40 M38 36 h24 M30 56 q2 14 20 14 q18 0 20 -14" ${s}/><circle cx="50" cy="25" r="4" ${s}/>`;
    case 'moeda': return `<circle cx="50" cy="48" r="19" ${s}/><path d="M56 40 q-4 -4 -9 -2 q-6 3 0 8 q8 4 2 9 q-5 3 -10 -2 M50 32 v32" ${s}/>`;
    case 'picareta': return `<path d="M30 40 Q50 22 70 40" ${s}/><path d="M50 32 L50 72" ${s}/>`;
    case 'raio': return `<path d="M55 24 L38 52 L50 52 L44 74 L63 44 L51 44 Z" ${f}/>`;
    case 'caixa': return `<path d="M32 38 L50 30 L68 38 L68 60 L50 68 L32 60 Z M32 38 L50 46 L68 38 M50 46 V68" ${s}/>`;
    case 'cruz': return `<path d="M44 28 h12 v14 h14 v12 h-14 v14 h-12 v-14 h-14 v-12 h14 z" ${f}/>`;
    case 'escudinho': return `<path d="M50 26 L68 32 L68 48 Q68 62 50 70 Q32 62 32 48 L32 32 Z" ${s}/><path d="M50 34 V62" stroke="${c}" stroke-width="2"/>`;
    case 'sol': { let d = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; d += `M${50 + 15 * Math.cos(a)} ${48 + 15 * Math.sin(a)} L${50 + 24 * Math.cos(a)} ${48 + 24 * Math.sin(a)} `; }
      return `<circle cx="50" cy="48" r="11" ${f}/><path d="${d}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`; }
    case 'cacto': return `<path d="M50 74 V30 q0 -6 5 -6 q5 0 5 6 V74 M50 52 h-10 q-6 0 -6 -6 V38 q0 -4 4 -4 q4 0 4 4 v6 M60 46 h8 q5 0 5 -5 v-7 q0 -4 -4 -4 q-4 0 -4 4 v5 M38 74 h28" ${s}/>`;
    case 'chapeu': { // chapéu de couro de cangaceiro: aba dobrada em meia-lua e a estrela na testa
      const e = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.4 : 8; e.push(`${(50 + r * Math.cos(a)).toFixed(1)} ${(48 + r * Math.sin(a)).toFixed(1)}`); }
      return `<path d="M22 54 Q50 70 78 54 Q72 44 66 46 Q62 24 50 24 Q38 24 34 46 Q28 44 22 54 Z" ${s}/><path d="M34 46 Q50 56 66 46" ${s}/><path d="M${e.join(' L')} Z" ${f}/>`; }
    case 'jangada': return `<path d="M28 64 h44 l-6 6 h-32 z" ${f}/><path d="M50 64 V26 L70 58 H50" ${s}/><path d="M26 74 q6 -4 12 0 t12 0 t12 0 t12 0" ${s} opacity=".7"/>`;
    case 'infantaria': return simbolo('punho', c);
    case 'engrenagem': { let d = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; d += `M${50 + 15 * Math.cos(a)} ${48 + 15 * Math.sin(a)} L${50 + 22 * Math.cos(a)} ${48 + 22 * Math.sin(a)} `; }
      return `<circle cx="50" cy="48" r="14" ${s}/><circle cx="50" cy="48" r="5" ${f}/><path d="${d}" stroke="${c}" stroke-width="5" stroke-linecap="butt"/>`; }
    case 'alvo': return `<circle cx="50" cy="48" r="19" ${s}/><circle cx="50" cy="48" r="9" ${s}/><path d="M50 22 v10 M50 64 v10 M24 48 h10 M66 48 h10" ${s}/>`;
    case 'asa': return `<path d="M50 52 Q36 30 22 34 Q34 42 34 52 Z M50 52 Q64 30 78 34 Q66 42 66 52 Z" ${f}/><circle cx="50" cy="54" r="5" ${f}/>`;
    case 'onda': return `<path d="M26 40 q6 -8 12 0 t12 0 t12 0 t12 0 M26 52 q6 -8 12 0 t12 0 t12 0 t12 0 M26 64 q6 -8 12 0 t12 0 t12 0 t12 0" ${s}/>`;
    case 'semente': return `<path d="M50 72 V44 M50 52 Q36 50 34 36 Q48 36 50 50 M50 46 Q62 42 66 28 Q52 28 50 42" ${s}/>`;
    case 'cometa': return `<circle cx="62" cy="38" r="8" ${f}/><path d="M56 44 L28 70 M58 48 L36 72 M52 42 L26 62" ${s} opacity=".8"/>`;
    default: return `<path d="M50 26 L56 42 L73 42 L59 52 L64 69 L50 59 L36 69 L41 52 L27 42 L44 42 Z" ${f}/>`; // estrela
  }
}

let seq = 0;
export function brasaoSVG(b, tam = 64, op = {}) {
  if (!b) return '';
  const id = 'b' + (++seq);
  const forma = FORMAS[b.forma] || FORMAS.escudo;
  const c1 = b.c1 || '#ffb547', c2 = b.c2 || '#05070d';
  const num = b.num ? `<text x="50" y="${b.forma === 'losango' ? 82 : 86}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" font-size="${String(b.num).length > 3 ? 9 : 11}" fill="${c1}">${esc(b.num)}</text>` : '';
  const fita = op.fita && b.texto ? `<path d="M2 104 L98 104 L94 116 L98 128 L2 128 L6 116 Z" fill="${c1}"/><text x="50" y="120" text-anchor="middle" font-family="Inter, sans-serif" font-weight="800" font-size="${b.texto.length > 12 ? 7.5 : 9.5}" fill="${c2}" letter-spacing=".6">${esc(b.texto)}</text>` : '';
  return `<svg class="brasao" viewBox="0 0 100 ${op.fita ? 130 : 100}" width="${tam}" height="${op.fita ? tam * 1.3 : tam}" aria-hidden="true">
    <defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c2}" stop-opacity=".85"/><stop offset="1" stop-color="#000"/></linearGradient>
    <clipPath id="${id}c"><path d="${forma}"/></clipPath></defs>
    <path d="${forma}" fill="url(#${id}g)"/>
    <g clip-path="url(#${id}c)"><path d="M0 0 L100 100 M100 0 L0 100" stroke="${c1}" stroke-opacity=".07" stroke-width="18"/></g>
    <path d="${forma}" fill="none" stroke="${c1}" stroke-width="3.5"/>
    <path d="${forma}" fill="none" stroke="${c1}" stroke-opacity=".35" stroke-width="1" transform="translate(50 50) scale(.88) translate(-50 -50)"/>
    <g transform="translate(50 47) scale(${b.forma === 'estrela' ? .62 : .8}) translate(-50 -48)">${simbolo(b.simbolo, c1)}</g>${num}${fita}</svg>`;
}

// insígnia de patente: praça = divisas, oficial = barras, general = estrelas
export function insigniaSVG(p, cor = '#ffb547', tam = 34) {
  let g = '';
  if (p.grupo === 'praça') { const n = Math.min(4, p.nivel); for (let i = 0; i < n; i++) g += `<path d="M8 ${30 - i * 7} L20 ${22 - i * 7} L32 ${30 - i * 7}" stroke="${cor}" stroke-width="3" fill="none"/>`; if (p.nivel > 4) g += `<circle cx="20" cy="8" r="3" fill="${cor}"/>`; }
  else if (p.grupo === 'oficial') { const n = p.nivel - 6 + (p.nivel > 6 ? 0 : 1); for (let i = 0; i < Math.max(1, n); i++) g += `<rect x="9" y="${6 + i * 7}" width="22" height="4" fill="${cor}"/>`; }
  else { const n = Math.max(1, p.nivel - 11); for (let i = 0; i < n; i++) { const x = 20 + (i - (n - 1) / 2) * 9; g += `<path d="M${x} 13 l2.4 5 5.4 .6 -4 3.7 1.1 5.3 -4.9 -2.7 -4.9 2.7 1.1 -5.3 -4 -3.7 5.4 -.6z" fill="${cor}"/>`; } }
  return `<svg viewBox="0 0 40 40" width="${tam}" height="${tam}"><rect x="2" y="2" width="36" height="36" rx="4" fill="#0a0f1c" stroke="${cor}" stroke-opacity=".35"/>${g}</svg>`;
}

// silhueta de nave vista de cima (proporcional ao tipo, não à escala real)
export function silhuetaSVG(tipo, cor = '#c8d3f0', w = 220) {
  const s = `fill="${cor}" fill-opacity=".14" stroke="${cor}" stroke-width="1.6"`;
  const m = {
    arca: `<rect x="20" y="24" width="180" height="32" rx="16" ${s}/><g stroke="${cor}" stroke-width="1.2" fill="none"><ellipse cx="70" cy="40" rx="8" ry="26"/><ellipse cx="110" cy="40" rx="8" ry="26"/><ellipse cx="150" cy="40" rx="8" ry="26"/></g><path d="M200 34 l14 -6 v24 l-14 -6z" ${s}/><circle cx="214" cy="40" r="3" fill="#ffb547"/>`,
    semeadora: `<path d="M20 36 h120 v8 h-120z" ${s}/><circle cx="168" cy="40" r="26" fill="none" stroke="#ffb547" stroke-width="3"/><circle cx="168" cy="40" r="15" fill="none" stroke="#6be4ff" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M8 30 l12 4 v12 l-12 4z" ${s}/><path d="M40 28 h60 v24 h-60z" ${s}/>`,
    lanca: `<path d="M14 40 L60 26 L180 32 L212 40 L180 48 L60 54 Z" ${s}/><path d="M60 26 L52 12 L90 28 M60 54 L52 68 L90 52" ${s}/><path d="M14 34 l-8 6 l8 6" stroke="#ffb547" stroke-width="2" fill="none"/>`,
    tranca: `<path d="M30 22 h120 l40 10 v16 l-40 10 h-120 z" ${s}/><path d="M190 22 v36" stroke="${cor}" stroke-width="4"/><path d="M46 22 v36 M80 22 v36 M114 22 v36" stroke="${cor}" stroke-opacity=".5"/>`,
    vespa: `<path d="M70 40 L130 30 L160 40 L130 50 Z" ${s}/><path d="M100 34 L84 16 L118 32 M100 46 L84 64 L118 48" ${s}/>`,
    toupeira: `<path d="M40 40 q20 -30 70 -26 q60 4 70 26 q-10 26 -70 26 q-56 0 -70 -26z" fill="#6b6257" fill-opacity=".35" stroke="#a7a08f" stroke-width="1.4"/><path d="M96 30 h40 v20 h-40z" ${s}/><path d="M136 40 h40" stroke="${cor}" stroke-width="3"/>`,
    sentinela: `<circle cx="110" cy="40" r="20" ${s}/><circle cx="110" cy="40" r="32" fill="none" stroke="#5ef2a0" stroke-dasharray="2 4"/><path d="M30 40 h60 M130 40 h60" stroke="${cor}" stroke-width="5"/><rect x="18" y="28" width="16" height="24" ${s}/><rect x="186" y="28" width="16" height="24" ${s}/>`,
    fornalha: `<rect x="40" y="18" width="140" height="44" rx="6" ${s}/><circle cx="80" cy="40" r="12" fill="#ffb547" fill-opacity=".5"/><circle cx="140" cy="40" r="12" fill="#ffb547" fill-opacity=".5"/><path d="M180 30 l20 -8 M180 50 l20 8" stroke="${cor}" stroke-width="2"/>`,
    bandeira: `<path d="M30 40 L80 28 L170 30 L196 40 L170 50 L80 52 Z" ${s}/><circle cx="120" cy="22" r="6" ${s}/><circle cx="120" cy="58" r="6" ${s}/><path d="M120 28 v-0 M120 52 v0" stroke="${cor}"/>`,
  };
  return `<svg class="silhueta" viewBox="0 0 220 80" width="${w}" height="${w * 80 / 220}">${m[tipo] || m.vespa}</svg>`;
}
