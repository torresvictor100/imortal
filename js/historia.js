// O Livro: uma aba só com o mapa, a linha do tempo (embaixo, tocando de 2026 a 2040) e os capítulos.
//   #historia               mapa + capítulos + linha do tempo
//   #historia/em/<cap>      idem, parado na data do capítulo
//   #historia/cap/<cap>     apresentação do capítulo e leitura
//   #historia/editar/<cap>  editor (salva sozinho na API; cópia de reserva no navegador)
//   #historia/novo          cria um capítulo na data em que a linha do tempo está e abre o editor
//   #historia/livro         título e resumo do livro
import { M, G, PERS, idx, LIVROS, CAPS, esc, fmt, aviso, salvar, apagar, recarregarLivros, projetar, EDICAO } from './dados.js';
import { retratoSVG } from './retrato.js';
import { bandeiraSVG } from './bandeira.js';
import { som, painelSom, ligarPainel } from './som.js';

const ESTADOS = { ideia: 'ideia', roteiro: 'roteiro', rascunho: 'rascunho', revisao: 'revisão', pronto: 'pronto' };
const palavras = t => (t || '').trim() ? t.trim().split(/\s+/).length : 0;
const limpo = c => { const { editado, original, ...resto } = c; return resto; };
const estadoChip = e => `<span class="estado est-${e || 'ideia'}">${ESTADOS[e] || e || 'ideia'}</span>`;
const livro = () => LIVROS[0] || { id: 'livro-1', titulo: 'Livro I' };

// ---------------------------------------------------------------- tempo (dias desde 1/1/2026)
const DIA = 86400000, T0 = Date.UTC(2026, 0, 1);
const iso = s => { s = String(s || ''); return s.length === 4 ? s + '-01-01' : s.length === 7 ? s + '-01' : s; };
const dia = s => (Date.parse(iso(s) + 'T00:00:00Z') - T0) / DIA;
const dataDe = d => new Date(T0 + Math.round(d) * DIA);
const isoDe = d => dataDe(d).toISOString().slice(0, 10);
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const fmtDia = d => { const x = dataDe(d); return `${x.getUTCDate()} ${MESES[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
const fmtIso = s => fmtDia(dia(s));
const TFIM = () => dia('2040-12-23');           // "hoje" no mundo do livro: armistício, dia 36
const TRILHO = () => dia('2041-01-01');
const COR_EV = { politica: '#f5c542', diplomacia: '#7dd3fc', guerra: '#fb923c', batalha: '#ef4444', economia: '#4ade80', armisticio: '#ffffff' };
const NOME_EV = { politica: 'política', diplomacia: 'diplomacia', guerra: 'guerra', batalha: 'batalha', economia: 'economia', armisticio: 'armistício' };
const COR_MINA = { critico: '#c084fc', terras_raras: '#f0abfc', energia: '#f97316', industrial: '#cbd5e1' };
const COR_FERROVIA = { guerra: '#fb923c', transnordestina: '#f5c542', urbana: '#e879f9' };

const quandoDe = c => c.quando || (c.ano ? String(c.ano) : null);
const capsNoTempo = () => CAPS.filter(c => quandoDe(c)).map(c => ({ c, d: dia(quandoDe(c)) }));
function era(t) {
  const cr = M.cronologia, ind = dia('2035-03-06'), arm = dia(cr.armisticio);
  if (t < 0) return 'raízes';
  if (t < ind) return 'antes da guerra';
  if (t < arm) return `guerra · dia ${Math.floor(t - ind) + 1}`;
  return `armistício · dia ${Math.floor(t - arm)}`;
}
const estrelasEm = t => Object.entries(M.cronologia.entradas).filter(([, s]) => t >= dia(s)).map(([k]) => k);

// texto: parágrafos por linha em branco; * * * troca de cena; *itálico*; **negrito**
const ehEpigrafe = b => /^\*[^*][\s\S]*\*$/.test(b);
const inline = b => esc(b).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/gs, '<em>$1</em>').replace(/\n/g, '<br>');
export function renderTexto(t, { semEpigrafe = false } = {}) {
  let blocos = (t || '').replace(/\r/g, '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
  if (semEpigrafe && blocos.length && ehEpigrafe(blocos[0])) blocos = blocos.slice(1);
  let abriu = false;
  return blocos.map((b, i) => {
    if (/^(\*\s*){3}$/.test(b)) return '<hr class="cena">';
    if (i === 0 && ehEpigrafe(b)) return `<p class="epigrafe">${inline(b)}</p>`;
    if (!abriu && b.length < 90 && !b.startsWith('—')) return `<p class="lead">${inline(b)}</p>`;
    const cls = !abriu && !b.startsWith('—') ? ' class="abre"' : '';
    abriu = true;
    return `<p${cls}>${inline(b)}</p>`;
  }).join('');
}
const epigrafeDe = t => { const b = (t || '').replace(/\r/g, '').split(/\n\s*\n/)[0]?.trim() || ''; return ehEpigrafe(b) ? b : ''; };

export async function montar(el, args) {
  const [modo, id] = args;
  if (modo === 'cap' || modo === 'ler') return apresentar(el, id);
  if (!EDICAO && (modo === 'editar' || modo === 'livro' || modo === 'novo')) { location.replace(modo === 'editar' && id ? '#historia/cap/' + id : '#historia'); return; }
  if (modo === 'editar') return editor(el, id);
  if (modo === 'livro') return formLivro(el);
  if (modo === 'novo') {
    const ordem = Math.max(0, ...CAPS.map(c => c.ordem || 0)) + 1;
    const q = sessionStorage.getItem('livro:t') ? isoDe(+sessionStorage.getItem('livro:t')) : '2040-11-17';
    const c = { id: 'cap-' + Date.now().toString(36), livro: livro().id, ordem, titulo: 'Capítulo ' + ordem, quando: q, ano: +q.slice(0, 4),
      data: '', lugar: '', lon: null, lat: null, pov: 'domingos-lins', estado: 'ideia', roteiro: [], texto: '' };
    try { await salvar('capitulos', c); await recarregarLivros(); location.replace('#historia/editar/' + c.id); }
    catch (e) { aviso('Não deu para criar: a API está no ar? · ' + e.message); location.hash = '#historia'; }
    return;
  }
  return palco(el, modo === 'em' ? id : null);
}

// ================================================================ o mapa no tempo
// Monta o mapa do Nordeste num elemento e devolve aplicar(t), que põe tudo na situação do dia t.
const CROP = { lon0: -47.6, lat0: -1.3, lon1: -31.9, lat1: -14.6 };
const CROP_LARGO = { lon0: -49.4, lat0: -1.3, lon1: -31.9, lat1: -16.9 }; // em 2040 o mapa abre até Brasília
const NS = 'http://www.w3.org/2000/svg';
function el$(tag, at = {}, pai) { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (pai) pai.append(e); return e; }

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function construirMapa(box, { mini = false, aoClicarPino = null } = {}) {
  const mp = G.regiao, cr = M.cronologia, uid = Math.random().toString(36).slice(2, 7);
  const P = (lon, lat) => projetar(mp, lon, lat);
  const caixa = c => { const [x0, y0] = P(c.lon0, c.lat0), [x1, y1] = P(c.lon1, c.lat1); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
  const VB0 = caixa(CROP), VB1 = caixa(CROP_LARGO), VB = { ...VB0 };
  const d = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + P(p[0], p[1]).map(v => v.toFixed(1)).join(' ')).join('');
  const NOMES = ['Petrolina', 'Garanhuns', 'Juazeiro', 'Sobradinho', 'Salgueiro', 'Paulo Afonso', 'Barreiras', 'Mimoso do Oeste', 'Remanso', 'Barra', 'Goiana', 'Brasília'];
  const cidades = M.cidades.filter(c => c.lon > CROP_LARGO.lon0 && c.lon < CROP_LARGO.lon1 && c.lat < CROP_LARGO.lat0 && c.lat > CROP_LARGO.lat1 && (c.capital || c.prov || c.pop_mil >= 300 || NOMES.includes(c.nome)));
  const sf = M.provincias.find(p => p.id === 'SF');
  const quadradinho = (x, y, cor, l) => `<rect x="${(x - l / 2).toFixed(1)}" y="${(y - l / 2).toFixed(1)}" width="${l}" height="${l}" fill="${cor}"/>`;
  box.innerHTML = `<svg viewBox="${VB.x.toFixed(1)} ${VB.y.toFixed(1)} ${VB.w.toFixed(1)} ${VB.h.toFixed(1)}" preserveAspectRatio="xMidYMid meet">
    <defs>
      <radialGradient id="g-expl"><stop offset="0" stop-color="#fff7c2"/><stop offset=".35" stop-color="#fb923c"/><stop offset="1" stop-color="#ef4444" stop-opacity="0"/></radialGradient>
      <filter id="f-brilho" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <clipPath id="cl-sf-${uid}"><path d="${mp.provincias.SF}"/></clipPath>
      <clipPath id="cl-marcha-${uid}"><polygon id="m-meia" points="0,0 0,0 0,0"/></clipPath>
    </defs>
    <rect x="${VB1.x - 600}" y="${VB1.y - 600}" width="${VB1.w + 1200}" height="${VB1.h + 1200}" fill="transparent"/>
    <g>${Object.entries(mp.estados_br).map(([uf, p]) => `<path d="${p}" fill="#173a2a" stroke="#2f6b4d" stroke-width=".6"/>`).join('')}</g>
    <g id="m-prov">${M.provincias.map(pv => `<path d="${mp.provincias[pv.id]}" data-pv="${pv.id}" fill="#173a2a" stroke="#2f6b4d" stroke-width=".6"/>`).join('')}</g>
    <path id="m-sf-marcha" d="${mp.provincias.SF}" fill="${sf.cor}55" stroke="${sf.cor}" stroke-width="1" clip-path="url(#cl-marcha-${uid})" display="none"/>
    <path id="m-pa" d="${mp.paulo_afonso || ''}" fill="#3b82f655" stroke="#3b82f6" stroke-width=".8" display="none"/>
    <g id="m-rod" opacity="${mini ? .35 : .55}">${(M.rodovias || []).map(r => `<path d="${d(r.pontos)}" fill="none" stroke="#cbd5e1" stroke-width=".7" stroke-linejoin="round"/>`).join('')}
      ${mini ? '' : (M.rodovias || []).map(r => { const pt = r.pontos[Math.floor(r.pontos.length / 2)], [x, y] = P(pt[0], pt[1]);
        return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="-11" y="-4.5" width="22" height="9" rx="2" fill="#0b1426" stroke="#94a3b8" stroke-width=".5"/><text y="2.6" text-anchor="middle" style="font:700 6px var(--mono);fill:#cbd5e1">${r.id}</text></g>`; }).join('')}</g>
    <path d="${mp.rio}" fill="none" stroke="#7dd3fc" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>
    <path id="m-rep" d="" fill="none" stroke="#f5c542" stroke-width="2.2" stroke-linejoin="round"/>
    <g id="m-frente" pointer-events="none">
      <path id="m-fr-glow" d="" fill="none" stroke="#ef4444" stroke-width="7" opacity=".28" stroke-linecap="round"/>
      <path id="m-fr" d="" fill="none" stroke="#f87171" stroke-width="1.6" stroke-dasharray="7 3" stroke-linecap="round"/>
      <g clip-path="url(#cl-sf-${uid})"><line id="m-march-glow" stroke="#ef4444" stroke-width="9" opacity=".35"/><line id="m-march" stroke="#fecaca" stroke-width="2" stroke-dasharray="7 3"/></g>
      <g id="m-march-setas"></g>
      <path id="m-linha" d="${mp.fronteira_2040 || ''}" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="5 4" opacity="0"/>
    </g>
    <g id="m-zonas" pointer-events="none">${(cr.zonas || []).map((z, i) => `<g data-zona="${i}" display="none">
      <path d="${(mp.zonas || {})[z.zona] || ''}" fill="none" stroke="#ef4444" stroke-width="16" opacity=".3" stroke-linecap="round" stroke-linejoin="round" class="zona-brilho"/>
      <path d="${(mp.zonas || {})[z.zona] || ''}" fill="none" stroke="#fef08a" stroke-width="3.2" stroke-dasharray="1.5 4" stroke-linecap="round"/></g>`).join('')}</g>
    <g id="m-ferro">${(M.ferrovias || []).map(f => `<g data-fv="${f.id}" opacity="0"><path d="${d(f.pontos)}" fill="none" stroke="#050b16" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1"/>
      <path d="${d(f.pontos)}" fill="none" stroke="${COR_FERROVIA[f.tipo] || '#fb923c'}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1 1"/></g>`).join('')}</g>
    <g id="m-pocos"></g>
    <g id="m-solar"></g>
    <g id="m-cicatriz"></g>
    <g id="m-ocup"></g>
    <g id="m-vitimas"></g>
    <g id="m-combate" pointer-events="none"></g>
    <g id="m-alcance" display="none"></g>
    <g id="m-minas">${(cr.minas || []).map(mi => { const [x, y] = P(mi.lon, mi.lat), cor = COR_MINA[mi.tipo] || '#cbd5e1', l = mini ? 3.6 : 3;
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" class="mina"><title>${esc(mi.nome)} · ${esc(mi.cidade)}\n${esc(mi.minerio)}${mi.nota ? '\n' + esc(mi.nota) : ''}</title>
        <path d="M0 ${-l} L${l} 0 L0 ${l} L${-l} 0 Z" fill="${mi.tipo === 'terras_raras' ? '#0b1426' : cor}" stroke="${mi.tipo === 'terras_raras' ? cor : '#050b16'}" stroke-width="${mi.tipo === 'terras_raras' ? 1.3 : .6}"/>
        ${mi.tipo === 'terras_raras' ? `<circle r="1" fill="${cor}"/>` : ''}</g>`; }).join('')}</g>
    <g id="m-cid">${cidades.map(c => { const [x, y] = P(c.lon, c.lat); return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="${c.capital ? 3 : 1.9}" fill="${c.capital ? '#f5c542' : '#e6edf7'}" stroke="#050b16" stroke-width=".8"/>${mini ? '' : `<text x="4.5" y="3.2" class="rot-mapa" style="font-size:${c.capital ? 10.5 : 8.5}px">${esc(c.nome)}</text>`}</g>`; }).join('')}</g>
    <g id="m-quarteis"></g>
    <g id="m-energia"></g>
    <g id="m-fab"></g>
    <g id="m-rot">${M.provincias.map(pv => { const c = mp.centros[pv.id]; return `<text data-rot="${pv.id}" x="${c[0]}" y="${c[1] + (pv.id === 'PE' ? 14 : 0)}" class="rot-mapa grande" text-anchor="middle" style="font-size:${mini ? 15 : 12}px">${esc(pv.nome)}</text>`; }).join('')}
      <text x="${P(-46, -9)[0]}" y="${P(-46, -9)[1]}" class="rot-mapa pais" text-anchor="middle" style="font-size:22px">BRASIL</text>
      <text id="m-rot-linha" x="${P(-41.6, -10.25)[0]}" y="${P(-41.6, -10.25)[1]}" class="rot-mapa" text-anchor="middle" style="font-size:9px;fill:#fff" opacity="0">linha do armistício</text>
      <text id="m-rot-frente" class="rot-mapa" text-anchor="middle" style="font-size:9px;fill:#fca5a5" opacity="0">linha de frente</text></g>
    <g id="m-marcos"></g>
    <g id="m-pinos"></g>
    <g id="m-fx"></g>
  </svg>`;
  const svg = box.querySelector('svg'), $ = s => svg.querySelector(s);
  const provEl = new Map([...svg.querySelectorAll('[data-pv]')].map(p => [p.dataset.pv, p]));
  const rotEl = new Map([...svg.querySelectorAll('[data-rot]')].map(p => [p.dataset.rot, p]));
  const ferro = (M.ferrovias || []).map(f => ({ f, g: svg.querySelector(`[data-fv="${f.id}"]`), a: dia(f.inicio || (f.ano - 2) + ''), b: dia(f.fim || f.ano + ''), ult: -1 }));

  // pontos sorteados (sempre os mesmos) dentro das províncias, cada um com o dia em que apareceu
  const sorte = rng(1817);
  function sortear(grupos, grupoEl, desenhar) {
    const lista = [];
    for (const grupo of grupos || []) {
      const paths = grupo.provincias.map(k => provEl.get(k)).filter(Boolean);
      const caixas = paths.map(p => p.getBBox());
      const bx = { x: Math.min(...caixas.map(b => b.x)), y: Math.min(...caixas.map(b => b.y)) };
      bx.w = Math.max(...caixas.map(b => b.x + b.width)) - bx.x; bx.h = Math.max(...caixas.map(b => b.y + b.height)) - bx.y;
      const a = dia(grupo.de), b = dia(grupo.ate);
      let tent = 0;
      for (let n = 0; n < grupo.n && tent < grupo.n * 40; tent++) {
        const x = bx.x + sorte() * bx.w, y = bx.y + sorte() * bx.h;
        if (!paths.some(p => p.isPointInFill(new DOMPoint(x, y)))) continue;
        const item = { x, y, d: a + Math.pow(sorte(), 0.8) * (b - a) };
        grupoEl.insertAdjacentHTML('beforeend', desenhar(x, y));
        item.el = grupoEl.lastElementChild; item.el.setAttribute('display', 'none');
        lista.push(item); n++;
      }
    }
    return lista;
  }
  const pontos = [
    ...sortear(cr.pocos, $('#m-pocos'), (x, y) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${mini ? 1.6 : 1.3}" fill="#38bdf8" opacity=".85"/>`),
    ...sortear(cr.solar, $('#m-solar'), (x, y) => quadradinho(x, y, '#facc15', mini ? 3 : 2.6)),
  ];
  // centrais de baterias e fábricas (guerra → civil)
  const gEn = $('#m-energia'), gFab = $('#m-fab');
  for (const b of cr.baterias || []) { const [x, y] = P(b.lon, b.lat);
    gEn.insertAdjacentHTML('beforeend', `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" display="none"><title>${esc(b.nome)} (baterias)</title><rect x="-3.6" y="-2.2" width="6.6" height="4.4" rx=".6" fill="#a3e635" stroke="#050b16" stroke-width=".6"/><rect x="3" y="-1" width="1.2" height="2" fill="#a3e635"/></g>`);
    pontos.push({ el: gEn.lastElementChild, d: dia(b.de) }); }
  const fabricas = (cr.fabricas || []).map(f => { const [x, y] = P(f.lon, f.lat);
    const desenho = f.drones
      ? `<g class="corpo"><path d="M-3.2 -3.2 L3.2 3.2 M3.2 -3.2 L-3.2 3.2" stroke-width="1.3"/>${[[-3.2, -3.2], [3.2, -3.2], [-3.2, 3.2], [3.2, 3.2]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="1.7"/>`).join('')}</g>`
      : `<path class="corpo" d="M-4.5 3.5 V-1 L-2 -3 V-1 L0.5 -3 V-1 L2.5 -3 V-5 H4.5 V3.5 Z" stroke="#050b16" stroke-width=".6"/>`;
    gFab.insertAdjacentHTML('beforeend', `<g transform="translate(${(x + 7).toFixed(1)} ${(y - 6).toFixed(1)})" display="none"><title>${esc(f.cidade)}: ${esc(f.nome)}${f.civil && f.civil !== f.de ? ` → ${esc(f.depois)} (${fmtIso(f.civil)})` : ''}</title>${desenho}</g>`);
    return { el: gFab.lastElementChild, a: dia(f.de), c: f.civil ? dia(f.civil) : null, energia: f.civil === f.de, drones: f.drones }; });
  // quartéis: os da República aparecem com a Independência (ou quando a região entra), os do Brasil somem quando caem
  const gQ = $('#m-quarteis'), ind0 = dia('2035-03-06');
  const quarteis = M.forcas.filter(f => ['PE', 'BR'].includes(f.id)).flatMap(f => f.bases.filter(b => b.lon > CROP_LARGO.lon0 - 1 && b.lon < CROP_LARGO.lon1 && b.lat < CROP_LARGO.lat0 && b.lat > CROP_LARGO.lat1).map(b => {
    const [x, y] = P(b.lon, b.lat), cor = f.id === 'PE' ? '#60a5fa' : '#4ade80';
    const forma = b.tipo === 'naval' ? `<circle r="2.6" fill="${cor}" stroke="#050b16" stroke-width=".7"/>` : b.tipo === 'aerea' ? `<path d="M0 -3.2 L3.2 0 L0 3.2 L-3.2 0 Z" fill="${cor}" stroke="#050b16" stroke-width=".7"/>`
      : b.tipo === 'comando' ? `<rect x="-2.8" y="-2.8" width="5.6" height="5.6" fill="${cor}" stroke="#050b16" stroke-width=".7"/>` : `<path d="M0 -3.4 L3.2 2.4 L-3.2 2.4 Z" fill="${cor}" stroke="#050b16" stroke-width=".7"/>`;
    gQ.insertAdjacentHTML('beforeend', `<g transform="translate(${(x - 6).toFixed(1)} ${(y + 5).toFixed(1)})" display="none"><title>${esc(b.nome)} (${f.id === 'PE' ? 'República' : 'Brasil'})</title>${forma}</g>`);
    return { el: gQ.lastElementChild, a: b.de ? dia(b.de) : f.id === 'PE' ? ind0 : -1e9, b: b.ate ? dia(b.ate) : 1e9 }; }));

  // marcas que ficam: onde caiu bomba, onde houve batalha
  const gCic = $('#m-cicatriz');
  const cicatrizes = [];
  for (const ev of cr.eventos) {
    const ef = ev.efeito || {}, dd = dia(ev.data);
    const alvos = ef.tipo === 'foguetes' ? [...ef.para, ...(ef.volta || [])] : ['batalha', 'drones'].includes(ef.tipo) || ev.tipo === 'batalha' ? [[ev.lon, ev.lat]] : [];
    for (const [lo, la] of alvos) {
      const [x, y] = P(lo, la);
      const g = el$('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, display: 'none' }, gCic);
      el$('circle', { r: 5, fill: '#ef444433', stroke: '#ef4444', 'stroke-width': '.8', 'stroke-dasharray': '1.5 1.5' }, g);
      el$('path', { d: 'M-2 -2L2 2M2 -2L-2 2', stroke: '#fca5a5', 'stroke-width': '1.1' }, g);
      cicatrizes.push({ g, d: dd });
    }
  }
  // ocupações: a linha de frente em volta da cidade cresce e depois se fecha
  const gOc = $('#m-ocup');
  const ocup = (cr.ocupacoes || []).map(o => { const [x, y] = P(o.lon, o.lat), r = o.raio * mp.proj.s;
    const g = el$('g', { display: 'none' }, gOc);
    const rp = o.lado === 'rep', cor = rp ? '#f5c542' : '#22c55e';
    const c = el$('circle', { cx: x, cy: y, r, fill: cor + '22', stroke: cor, 'stroke-width': '1.2' }, g);
    const f = el$('circle', { cx: x, cy: y, r, fill: 'none', stroke: '#f87171', 'stroke-width': '1.6', 'stroke-dasharray': '6 3' }, g);
    const t = el$('text', { x, y: y + r + 10, class: 'rot-mapa', 'text-anchor': 'middle', style: `font-size:8.5px;fill:${rp ? '#fde68a' : '#86efac'}` }, g); t.textContent = o.rotulo ?? 'ocupada pelo Brasil';
    return { g, c, f, t, y, r, a: dia(o.de), b: dia(o.ate) }; });
  // onde a guerra matou mais: o círculo cresce enquanto dura o combate e fica depois, mais apagado
  const gVit = $('#m-vitimas'), milhar = n => n.toLocaleString('pt-BR');
  const vitimas = (cr.vitimas || []).map(v => { const [x, y] = P(v.lon, v.lat), tot = v.militares + v.civis, R = Math.sqrt(tot) * .34;
    const g = el$('g', { display: 'none', class: 'vitima' }, gVit);
    const tt = el$('title', {}, g); tt.textContent = `${v.nome}\n${milhar(tot)} mortos: ${milhar(v.militares)} militares, ${milhar(v.civis)} civis\n${fmtIso(v.de)} a ${fmtIso(v.ate)}`;
    const c = el$('circle', { cx: x, cy: y, r: 1, fill: '#7f1d1d88', stroke: '#ef4444', 'stroke-width': '1' }, g);
    const cruz = el$('path', { d: `M${x} ${y - 3.2}V${y + 3.2}M${x - 2.2} ${y - 1.2}H${x + 2.2}`, stroke: '#fecaca', 'stroke-width': '1.1' }, g);
    const t = el$('text', { x, y, class: 'rot-mapa', 'text-anchor': 'middle', style: 'font-size:8.5px;fill:#fecaca' }, g);
    return { g, c, t, x, y, R, tot, v, a: dia(v.de), b: Math.max(dia(v.ate), dia(v.de) + 1) }; });
  const mortosAte = t => vitimas.reduce((s, o) => s + (t < o.a ? 0 : o.tot * Math.min(1, (t - o.a + 1) / (o.b - o.a + 1))), 0);
  // zonas de combate: a divisa inteira pegando fogo
  const zonas = (cr.zonas || []).map((z, i) => { const g = svg.querySelector(`[data-zona="${i}"]`), pth = g.querySelector('path:last-child');
    let len = 0; try { len = pth.getTotalLength(); } catch { }
    let rot = null;
    if (len && !mini) { const [dx, dy, an, fr] = z.rot || [8, 0, 'start'], m = pth.getPointAtLength(len * (fr ?? .5));
      rot = el$('text', { x: m.x + dx, y: m.y + dy, 'text-anchor': an, class: 'rot-mapa', style: 'font-size:9px;fill:#fde68a' }, g); rot.textContent = 'zona de combate · ' + z.nome; }
    return { g, pth, len, brilho: g.querySelector('.zona-brilho'), a: dia(z.de), b: dia(z.ate) }; });
  const sob = (() => { const [x, y] = P(-40.83, -9.43); const g = el$('g', { transform: `translate(${x} ${y})`, display: 'none' }, $('#m-marcos'));
    el$('rect', { x: -4, y: -9, width: 8, height: 5.5, fill: '#1d4ed8', stroke: '#fff', 'stroke-width': '.6' }, g);
    el$('line', { x1: -4, y1: -9, x2: -4, y2: 2, stroke: '#fff', 'stroke-width': '.8' }, g);
    return { g, d: dia(cr.sobradinho) }; })();
  // alcance a partir de Barreiras (elipse: a projeção estica a longitude)
  const al = cr.alcance, gAl = $('#m-alcance');
  if (al) { const [x, y] = P(al.lon, al.lat), ry = al.km / 111.32 * mp.proj.s, rx = al.km / (111.32 * Math.cos(al.lat * Math.PI / 180)) * mp.proj.k * mp.proj.s;
    const [bx, by] = P(-47.93, -15.78);
    gAl.innerHTML = `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#ef44440d" stroke="#ef4444" stroke-width="1.2" stroke-dasharray="3 4"/>
      <line x1="${x}" y1="${y}" x2="${bx}" y2="${by}" stroke="#ef4444" stroke-width=".8" stroke-dasharray="2 3"/>
      <circle cx="${bx}" cy="${by}" r="7" fill="none" stroke="#ef4444" stroke-width="1.4"/>
      <text x="${(x + bx) / 2 + 6}" y="${(y + by) / 2}" class="rot-mapa" style="font-size:9px;fill:#fca5a5">${al.km} km: drones, foguetes e mísseis</text>`; }
  // a Marcha para o Cerrado
  const ma = cr.marcha, MO = ma && P(...ma.origem), MD = ma && P(...ma.destino);
  const etapas = ma ? ma.etapas.map(([s, f]) => [dia(s), f]) : [];
  const fracMarcha = t => { if (!ma || t < etapas[0][0]) return 0; for (let i = 1; i < etapas.length; i++) if (t <= etapas[i][0]) { const [a, fa] = etapas[i - 1], [b, fb] = etapas[i]; return fa + (fb - fa) * (t - a) / (b - a); } return 1; };

  // capítulos como alfinetes numerados
  const gPin = $('#m-pinos'), postos = [];
  const naRegiao = (lon, lat) => lon > CROP_LARGO.lon0 - 2 && lon < CROP_LARGO.lon1 + 2 && lat < CROP_LARGO.lat0 + 2 && lat > CROP_LARGO.lat1 - 2;
  const pinos = capsNoTempo().filter(({ c }) => c.lon != null && c.lat != null).sort((a, b) => (a.c.ordem ?? 99) - (b.c.ordem ?? 99)).map(({ c, d: dd }) => {
    let [x, y] = P(c.lon, c.lat);
    const fora = !naRegiao(c.lon, c.lat);
    if (!fora) { while (postos.some(([a, b]) => Math.hypot(a - x, b - y) < 10)) x += 11; postos.push([x, y]); } // dois capítulos no mesmo lugar: lado a lado
    const g = el$('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, class: 'pino', 'data-cap': c.id, display: 'none' }, gPin);
    el$('path', { d: 'M0 0 L-5 -9 A6.5 6.5 0 1 1 5 -9 Z', fill: '#0b1426', stroke: '#f5c542', 'stroke-width': '1.3' }, g);
    const t = el$('text', { x: 0, y: -11.6, 'text-anchor': 'middle', style: 'font:700 8px var(--mono);fill:#f5c542' }, g); t.textContent = c.ordem ?? '•';
    let seta = null;
    if (fora) { // longe do Nordeste (Washington…): o alfinete fica na borda do mapa, apontando para lá
      const r = el$('text', { x: 0, y: 9, 'text-anchor': 'middle', class: 'rot-mapa', style: 'font-size:8px;fill:#f5c542' }, g);
      r.textContent = (c.lugar || '').split(/[ (,]/)[0];
      seta = el$('path', { d: 'M0 -4 L9 0 L0 4 Z', fill: '#f5c542' }, g);
    }
    return { c, g, d: dd, fora, alvo: P(c.lon, c.lat), seta };
  });
  if (aoClicarPino) gPin.addEventListener('click', e => { const id = e.target.closest('[data-cap]')?.dataset.cap; if (id) aoClicarPino(id); });

  const ind = dia('2035-03-06'), ce = dia('2038-06-24'), arm = dia(cr.armisticio), pa = dia('2035-03-08');
  const zoomA = dia('2040-01-10'), zoomB = dia('2040-02-20');
  // câmera: o quadro de base (o Nordeste, ou até Brasília em 2040) e um quadro de perto que a linha do tempo manda mirar
  const BASE = { ...VB0 }, cam = { ...VB0, k: 0, alvo: null, kAlvo: 0 };
  let frenteMarcha = null, frLen = 0, tAgora = 0, ultClarao = 0;
  const gCom = () => $('#m-combate'), claroes = [];
  function clarao(x, y, agora, forte) {
    const e = ultEsc, g = el$('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${e.toFixed(3)})` }, gCom());
    const c = el$('circle', { r: 1, fill: 'url(#g-expl)' }, g);
    claroes.push({ g, c, ini: agora, dur: 380 + Math.random() * 420, max: (forte ? 4.5 : 2.6) + Math.random() * 2.5 });
  }
  // chamado a cada quadro: clarões ao longo da linha de frente (ou da Marcha) e nos lugares em que se está morrendo agora
  function combate(agora, tocando) {
    for (let i = claroes.length - 1; i >= 0; i--) { const k = (agora - claroes[i].ini) / claroes[i].dur;
      if (k >= 1) { claroes[i].g.remove(); claroes.splice(i, 1); continue; }
      claroes[i].c.setAttribute('r', (claroes[i].max * Math.sin(Math.PI * Math.min(1, k * 1.4) / 2)).toFixed(2)); claroes[i].c.setAttribute('opacity', (1 - k).toFixed(2)); }
    const t = tAgora; if (mini || t < ind || t >= arm || claroes.length > 90) return;
    const dt = Math.min(200, agora - (ultClarao || agora)); ultClarao = agora;
    const taxa = (tocando ? 1 : .35) * dt / 1000;
    const fr = $('#m-fr');
    if (frenteMarcha) { for (let n = 0; n < 9 * taxa + Math.random(); n++) if (Math.random() < 9 * taxa) clarao(frenteMarcha[0] + (Math.random() - .5) * 60 * ultEsc, frenteMarcha[1] + (Math.random() - .5) * 60 * ultEsc, agora); }
    else if (frLen && Math.random() < 7 * taxa) { const p = fr.getPointAtLength(Math.random() * frLen); clarao(p.x + (Math.random() - .5) * 5, p.y + (Math.random() - .5) * 5, agora); }
    for (const z of zonas) if (z.v && z.len) {
      z.brilho.setAttribute('opacity', (.3 + .15 * Math.sin(agora / 260 + z.a)).toFixed(2));
      for (let n = 0; n < 3; n++) if (Math.random() < 6 * taxa) { const p = z.pth.getPointAtLength(Math.random() * z.len); clarao(p.x + (Math.random() - .5) * 7, p.y + (Math.random() - .5) * 7, agora, Math.random() < .3); }
    }
    for (const o of vitimas) if (!o.v.zona && t >= o.a && t <= o.b && Math.random() < 10 * taxa) { const a = Math.random() * 6.283, d = Math.random() * Math.max(6, o.R * .8);
      clarao(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, agora, true); }
  }
  // de perto, nomes, ícones e traços mantêm o tamanho na tela (senão o zoom os deixa enormes)
  let escalaveis = null, ultEsc = 1;
  function coletar() {
    const icones = [...svg.querySelectorAll('#m-cid > g, #m-quarteis > g, #m-fab > g, #m-energia > g, #m-minas > g, #m-cicatriz > g, #m-marcos > g, #m-rod g[transform]')]
      .map(e => ({ e, tr: e.getAttribute('transform') }));
    const dentroIcone = e => e.closest('#m-cid, #m-quarteis, #m-fab, #m-energia, #m-minas, #m-cicatriz, #m-marcos, #m-pinos, #m-fx, #m-rod g[transform]');
    const textos = [...svg.querySelectorAll('text')].filter(e => !dentroIcone(e)).map(e => ({ e, fs: parseFloat(e.style.fontSize) || 10, sw: parseFloat(getComputedStyle(e).strokeWidth) || 0 }));
    const tracos = [...svg.querySelectorAll('[stroke-width]')].filter(e => !dentroIcone(e)).map(e => { const da = e.getAttribute('stroke-dasharray');
      return { e, w: +e.getAttribute('stroke-width'), da: da && da.trim() !== '1 1' ? da : null }; }); // as ferrovias usam o tracejado '1 1' para se desenhar: esse fica
    const pontinhos = [...svg.querySelectorAll('#m-pocos circle, #m-solar rect')].map(e => e.tagName === 'circle' ? { e, r: +e.getAttribute('r') }
      : { e, l: +e.getAttribute('width'), cx: +e.getAttribute('x') + +e.getAttribute('width') / 2, cy: +e.getAttribute('y') + +e.getAttribute('height') / 2 });
    escalaveis = { icones, textos, tracos, pontinhos };
  }
  function reescalar(esc) {
    if (Math.abs(esc - ultEsc) < .004) return;
    ultEsc = esc; if (!escalaveis) coletar();
    const f = esc.toFixed(3);
    for (const { e, tr } of escalaveis.icones) e.setAttribute('transform', esc > .995 ? tr : `${tr} scale(${f})`);
    for (const { e, fs, sw } of escalaveis.textos) { e.style.fontSize = (fs * esc).toFixed(2) + 'px'; if (sw) e.style.strokeWidth = (sw * esc).toFixed(2) + 'px'; }
    for (const q of escalaveis.pontinhos) { if (q.r) { q.e.setAttribute('r', (q.r * esc).toFixed(2)); continue; } const l = q.l * esc;
      q.e.setAttribute('width', l.toFixed(2)); q.e.setAttribute('height', l.toFixed(2)); q.e.setAttribute('x', (q.cx - l / 2).toFixed(2)); q.e.setAttribute('y', (q.cy - l / 2).toFixed(2)); }
    for (const { e, w, da } of escalaveis.tracos) { e.setAttribute('stroke-width', (w * esc).toFixed(2)); if (da) e.setAttribute('stroke-dasharray', da.split(/[ ,]+/).map(v => (+v * esc).toFixed(2)).join(' ')); }
  }
  function enquadrar() {
    const k = cam.k * cam.k * (3 - 2 * cam.k);
    for (const q of ['x', 'y', 'w', 'h']) VB[q] = BASE[q] + (cam[q] - BASE[q]) * k;
    svg.setAttribute('viewBox', `${VB.x.toFixed(1)} ${VB.y.toFixed(1)} ${VB.w.toFixed(1)} ${VB.h.toFixed(1)}`);
    const e0 = Math.min(1, VB.w / BASE.w), esc = e0.toFixed(3);
    if (!mini) reescalar(e0);
    for (const p of pinos) {
      // a escala dos alfinetes acompanha o zoom, para não ficarem enormes de perto
      if (!p.fora) { const tr = p.g.getAttribute('transform').replace(/ scale\([^)]*\)/, ''); p.g.setAttribute('transform', tr + ` scale(${esc})`); continue; }
      // fica no alto do mapa, sobre o mar (longe das legendas), com a seta apontando para onde é
      const ax = VB.x + VB.w * .64, ay = VB.y + VB.h * .07, dx = p.alvo[0] - ax, dy = p.alvo[1] - ay;
      p.g.setAttribute('transform', `translate(${ax.toFixed(1)} ${ay.toFixed(1)}) scale(${esc})`);
      p.seta.setAttribute('transform', `translate(0 -9) rotate(${(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(0)}) translate(10 0)`);
    }
  }
  // mira uma caixa (coordenadas do SVG) com no mínimo 'min' da largura do quadro inicial
  function mirarCaixa(x0, y0, x1, y1, min = .26) {
    const asp = VB0.h / VB0.w, pad = 40;
    let w = Math.max(x1 - x0 + 2 * pad, (y1 - y0 + 2 * pad) / asp, VB0.w * min); w = Math.min(w, BASE.w);
    const h = w * asp, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    cam.alvo = { x: cx - w / 2, y: cy - h / 2, w, h }; cam.kAlvo = 1;
  }
  function mirar(pontos, min) {
    // só o que cabe no quadro do momento (Brasília só entra no mapa em 2040)
    const pts = pontos.filter(([lo, la]) => naRegiao(lo, la)).map(([lo, la]) => P(lo, la))
      .filter(([x, y]) => x >= BASE.x && x <= BASE.x + BASE.w && y >= BASE.y && y <= BASE.y + BASE.h);
    if (!pts.length) return false;
    mirarCaixa(Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1])), min);
    return true;
  }
  function soltar() { cam.kAlvo = 0; }
  // um passo da câmera (dt em segundos): desliza para o alvo e entra/sai do zoom
  function passoCamera(dt) {
    const a = Math.min(1, dt * 2.6);
    if (cam.alvo) for (const q of ['x', 'y', 'w', 'h']) cam[q] += (cam.alvo[q] - cam[q]) * (cam.k < .02 ? 1 : a);
    const kv = cam.k + Math.sign(cam.kAlvo - cam.k) * Math.min(Math.abs(cam.kAlvo - cam.k), dt * 1.4);
    const mudou = Math.abs(kv - cam.k) > 1e-4 || cam.k > 0;
    cam.k = kv;
    if (mudou) enquadrar();
  }
  // o quadro que os efeitos devem usar para achar a borda: o de destino da câmera
  const quadroFx = () => cam.kAlvo > 0 && cam.alvo ? cam.alvo : BASE;
  const frente = Object.fromEntries(Object.entries(cr.frente || {}).map(([k, s]) => [k, dia(s)]));
  const entrada = Object.fromEntries(Object.entries(cr.entradas).map(([k, s]) => [k, dia(s)]));
  let ultRep = null, ultPv = {}, ultFr = null, pinoSel = null;
  function aplicar(t, { sel = pinoSel, todosPinos = false } = {}) {
    pinoSel = sel;
    // enquadramento: em 2040 o mapa abre até Brasília
    const z = Math.max(0, Math.min(1, (t - zoomA) / (zoomB - zoomA))), zz = z * z * (3 - 2 * z);
    for (const k of ['x', 'y', 'w', 'h']) BASE[k] = VB0[k] + (VB1[k] - VB0[k]) * zz;
    for (const pv of M.provincias) {
      const e = provEl.get(pv.id), dentro = t >= entrada[pv.id], naFrente = !dentro && frente[pv.id] != null && t >= frente[pv.id];
      const est = dentro ? 'r' : naFrente ? 'f' : 'b';
      if (ultPv[pv.id] !== est) {
        ultPv[pv.id] = est;
        e.setAttribute('fill', dentro ? pv.cor + '55' : naFrente ? '#3a4a22' : '#173a2a');
        e.setAttribute('stroke', dentro ? pv.cor : naFrente ? '#f5c542' : '#2f6b4d');
        e.setAttribute('stroke-width', dentro || naFrente ? 1 : .6);
        e.setAttribute('stroke-dasharray', naFrente ? '4 3' : '');
        rotEl.get(pv.id).style.opacity = dentro ? 1 : naFrente ? .7 : .28;
      }
    }
    $('#m-pa').setAttribute('display', t >= pa ? '' : 'none');
    const rep = t >= entrada.SF ? 'republica' : t >= ce ? 'republica_2038' : t >= ind ? 'republica_2035' : '';
    if (rep !== ultRep) { ultRep = rep; $('#m-rep').setAttribute('d', rep ? mp[rep] || '' : ''); }
    // linhas de frente
    const emGuerra = t >= ind && t < arm, marchando = ma && t >= etapas[0][0] && t < entrada.SF;
    const fr = !emGuerra ? '' : t >= entrada.SF ? 'fronteira_2040' : t >= ce ? (marchando ? 'fronteira_2038' : 'fronteira_2038+sf') : 'fronteira_2035';
    if (fr !== ultFr) { ultFr = fr; const dd = fr === 'fronteira_2038+sf' ? (mp.fronteira_2038 || '') + (mp.fronteira_sf || '') : fr ? mp[fr] || '' : '';
      $('#m-fr').setAttribute('d', dd); $('#m-fr-glow').setAttribute('d', dd); frLen = dd ? $('#m-fr').getTotalLength() : 0; }
    tAgora = t;
    const rf = $('#m-rot-frente');
    if (emGuerra && !marchando) { const [lx, ly] = P(-39.4, -9.05); rf.setAttribute('x', lx); rf.setAttribute('y', ly); rf.setAttribute('opacity', mini ? 0 : .9); } else rf.setAttribute('opacity', 0);
    // a Marcha: metade da província atrás da linha fica pernambucana; a linha anda
    const mEl = $('#m-sf-marcha'), setas = $('#m-march-setas');
    if (marchando) {
      const f = fracMarcha(t), vx = MD[0] - MO[0], vy = MD[1] - MO[1], L = Math.hypot(vx, vy), ux = vx / L, uy = vy / L, nx = -uy, ny = ux, G = 3000;
      const bx = MO[0] + vx * f, by = MO[1] + vy * f; frenteMarcha = [bx, by];
      $('#m-meia').setAttribute('points', [[bx + nx * G, by + ny * G], [bx - nx * G, by - ny * G], [bx - nx * G - ux * G, by - ny * G - uy * G], [bx + nx * G - ux * G, by + ny * G - uy * G]].map(p => p.map(v => v.toFixed(1)).join(',')).join(' '));
      mEl.setAttribute('display', '');
      for (const id of ['#m-march', '#m-march-glow']) { const l = $(id); l.setAttribute('x1', bx + nx * G); l.setAttribute('y1', by + ny * G); l.setAttribute('x2', bx - nx * G); l.setAttribute('y2', by - ny * G); l.setAttribute('display', ''); }
      const ang = Math.atan2(uy, ux) * 180 / Math.PI;
      const e = ultEsc; // de perto, as setas e o nome encolhem junto com o resto
      setas.innerHTML = [-1, 0, 1].map(k => { const sx = bx + nx * k * 38 * e - ux * 10 * e, sy = by + ny * k * 38 * e - uy * 10 * e;
        return `<path d="M-5 -5 L3 0 L-5 5" fill="none" stroke="#fecaca" stroke-width="2" transform="translate(${sx.toFixed(1)} ${sy.toFixed(1)}) rotate(${ang.toFixed(0)}) scale(${e.toFixed(3)})" clip-path="url(#cl-sf-${uid})"/>`; }).join('') +
        (mini ? '' : `<text x="${(bx - ux * 34 * e).toFixed(1)}" y="${(by - (uy * 34 + 8) * e).toFixed(1)}" class="rot-mapa" text-anchor="middle" style="font-size:${(10 * e).toFixed(2)}px;stroke-width:${(3 * e).toFixed(2)}px;fill:#fecaca">Marcha para o Cerrado</text>`);
    } else { frenteMarcha = null; mEl.setAttribute('display', 'none'); $('#m-march').setAttribute('display', 'none'); $('#m-march-glow').setAttribute('display', 'none'); setas.innerHTML = ''; }
    gAl.setAttribute('display', al && t >= dia(al.de) && t < dia(al.ate) ? '' : 'none');
    for (const f of ferro) {
      const p = Math.max(0, Math.min(1, (t - f.a) / Math.max(1, f.b - f.a)));
      if (Math.abs(p - f.ult) < 0.002) continue;
      f.ult = p; f.g.setAttribute('opacity', p > 0 ? 1 : 0);
      for (const ln of f.g.children) ln.setAttribute('stroke-dashoffset', (1 - p).toFixed(4));
    }
    for (const p of pontos) { const v = t >= p.d; if (v !== p.v) { p.v = v; p.el.setAttribute('display', v ? '' : 'none'); } }
    for (const f of fabricas) { const v = t >= f.a; f.el.setAttribute('display', v ? '' : 'none');
      if (v) { const cor = f.energia ? '#facc15' : f.c != null && t >= f.c ? '#4ade80' : '#fb923c', c = f.el.querySelector('.corpo');
        c.setAttribute('fill', f.drones ? '#0b1426' : cor); if (f.drones) { c.setAttribute('stroke', cor); c.querySelectorAll('circle').forEach(k => k.setAttribute('fill', cor)); } } }
    for (const q of quarteis) { const v = t >= q.a && t < q.b; if (v !== q.v) { q.v = v; q.el.setAttribute('display', v ? '' : 'none'); } }
    for (const c of cicatrizes) { const v = t >= c.d; if (v !== c.v) { c.v = v; c.g.setAttribute('display', v ? '' : 'none'); } c.g.setAttribute('opacity', v ? Math.max(.35, 1 - (t - c.d) / 900).toFixed(2) : 0); }
    for (const o of ocup) { const v = t >= o.a && t < o.b; o.g.setAttribute('display', v ? '' : 'none');
      if (v) { const k = Math.min(1, (t - o.a) / 25) * Math.min(1, (o.b - t) / 35), r = Math.max(1, o.r * k); o.c.setAttribute('r', r); o.f.setAttribute('r', r); o.t.setAttribute('y', o.y + r + 10); } }
    for (const z of zonas) { const v = t >= z.a && t < z.b; if (v !== z.v) { z.v = v; z.g.setAttribute('display', v ? '' : 'none'); } }
    for (const o of vitimas) { const v = !mini && t >= o.a; if (v !== o.vis) { o.vis = v; o.g.setAttribute('display', v ? '' : 'none'); }
      if (!v) continue;
      const k = Math.min(1, (t - o.a + 1) / (o.b - o.a + 1)), r = Math.max(3, o.R * Math.sqrt(k)), ativo = t <= o.b + 40, n = Math.round(o.tot * k / 10) * 10;
      o.c.setAttribute('r', r.toFixed(1)); o.g.setAttribute('opacity', ativo ? 1 : .55);
      o.t.setAttribute('y', (o.y - r - 4).toFixed(1)); o.t.textContent = ativo && !o.v.zona ? `${o.v.nome.split(' (')[0]} · ${milhar(n)} mortos` : '';
    }
    sob.g.setAttribute('display', t >= sob.d ? '' : 'none');
    $('#m-linha').setAttribute('opacity', t >= arm ? .95 : 0);
    $('#m-rot-linha').setAttribute('opacity', t >= arm ? .9 : 0);
    for (const p of pinos) {
      const v = todosPinos || p.c.id === pinoSel || (t >= p.d && p.d >= 0);
      p.g.setAttribute('display', v ? '' : 'none');
      p.g.classList.toggle('sel', p.c.id === pinoSel);
    }
    enquadrar();
  }
  return { svg, P, VB, aplicar, mirar, mirarCaixa, soltar, passoCamera, quadroFx, combate, mortosAte, quente: t => vitimas.some(o => t >= o.a && t <= o.b) || zonas.some(z => t >= z.a && t < z.b), marcha: () => frenteMarcha, zoom: () => cam.kAlvo,
    escFx: () => Math.min(1, quadroFx().w / BASE.w) };
}

// ================================================================ efeitos (foguetes, drones, aviões…)
function motorFx(svg, P, quadro0, escFx = () => 1) {
  const g = svg.querySelector('#m-fx');
  let itens = [], VB = quadro0(), Z = 1; // Z: tamanho dos efeitos (menor quando a câmera está de perto)
  const agora = () => performance.now();
  const dentro = ([x, y]) => x >= VB.x && x <= VB.x + VB.w && y >= VB.y && y <= VB.y + VB.h;
  function borda(dd, s) { // ponto onde o segmento dd→s sai do quadro (dd dentro)
    const m = 8, dx = s[0] - dd[0], dy = s[1] - dd[1]; let t = 1;
    if (dx > 0) t = Math.min(t, (VB.x + VB.w - m - dd[0]) / dx); if (dx < 0) t = Math.min(t, (VB.x + m - dd[0]) / dx);
    if (dy > 0) t = Math.min(t, (VB.y + VB.h - m - dd[1]) / dy); if (dy < 0) t = Math.min(t, (VB.y + m - dd[1]) / dy);
    return [dd[0] + dx * t, dd[1] + dy * t];
  }
  // um par de pontos em coordenadas do mapa, trazendo para a borda o que estiver fora
  function par(a, b) {
    VB = quadro0(); const meio = [VB.x + VB.w / 2, VB.y + VB.h / 2];
    let A = P(a[0], a[1]), B = P(b[0], b[1]);
    const ia = dentro(A), ib = dentro(B);
    if (!ia && ib) A = borda(B, A); else if (ia && !ib) B = borda(A, B); else if (!ia && !ib) { A = borda(meio, A); B = borda(meio, B); }
    return [A, B];
  }
  const qb = (A, B, curva) => { const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, dx = B[0] - A[0], dy = B[1] - A[1];
    const C = [mx - dy * curva, my + dx * curva - Math.hypot(dx, dy) * Math.abs(curva) * 0.6];
    return p => [(1 - p) ** 2 * A[0] + 2 * (1 - p) * p * C[0] + p * p * B[0], (1 - p) ** 2 * A[1] + 2 * (1 - p) * p * C[1] + p * p * B[1]]; };
  const add = (ini, dur, criar, upd) => itens.push({ ini, dur, criar, upd, els: null });
  const ease = p => 1 - (1 - p) ** 2;

  const anel = (x, y, cor, r = 22, atraso = 0, dur = 1300, w = 1.6) => { r *= Z; w *= Z; add(agora() + atraso, dur,
    () => [el$('circle', { cx: x, cy: y, r: 0, fill: 'none', stroke: cor, 'stroke-width': w }, g)],
    (p, [c]) => { c.setAttribute('r', (ease(p) * r).toFixed(1)); c.setAttribute('opacity', (1 - p).toFixed(2)); }); };
  const explosao = (x, y, atraso = 0, r = 13) => { r *= Z;
    add(agora() + atraso, 900, () => [el$('circle', { cx: x, cy: y, r: 0, fill: 'url(#g-expl)' }, g)],
      (p, [c]) => { c.setAttribute('r', (Math.sin(Math.min(1, p * 1.6) * Math.PI / 2) * r).toFixed(1)); c.setAttribute('opacity', (1 - p * p).toFixed(2)); });
    anel(x, y, '#fb923c', r * 1.9 / Z, atraso + 60, 900, 1.2);
  };
  const foguete = (A, B, atraso, cor = '#fde68a', dur = 1500, curva = 0.22) => {
    const f = qb(A, B, curva);
    add(agora() + atraso, dur, () => [el$('path', { fill: 'none', stroke: cor, 'stroke-width': 1.4 * Z, opacity: .8, 'stroke-linecap': 'round' }, g),
      el$('circle', { r: 2.1 * Z, fill: '#fff', filter: 'url(#f-brilho)' }, g)],
      (p, [rastro, cab]) => { const q = p ** 1.15, pts = []; for (let s = Math.max(0, q - .28); s <= q + 1e-6; s += .02) pts.push(f(s));
        rastro.setAttribute('d', pts.map((pt, i) => (i ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1)).join(''));
        const [x, y] = f(q); cab.setAttribute('cx', x); cab.setAttribute('cy', y); });
    explosao(B[0], B[1], atraso + dur);
  };
  const viajante = (A, B, dur, desenho, { curva = 0.12, afunda = false, rastroCor = '#e6edf7' } = {}) => {
    const f = qb(A, B, curva), zv = Z.toFixed(3);
    add(agora(), dur, () => { const r = el$('path', { fill: 'none', stroke: rastroCor, 'stroke-width': Z, 'stroke-dasharray': `${3 * Z} ${3 * Z}`, opacity: .55 }, g);
      const v = el$('g', {}, g); v.innerHTML = desenho; return [r, v]; },
      (p, [r, v]) => { const pts = []; for (let s = 0; s <= p + 1e-6; s += .02) pts.push(f(s));
        r.setAttribute('d', pts.map((pt, i) => (i ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1)).join(''));
        const [x, y] = f(p), [x2, y2] = f(Math.min(1, p + .01)); const ang = Math.atan2(y2 - y, x2 - x) * 180 / Math.PI;
        v.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(0)}) scale(${zv})`);
        r.setAttribute('opacity', (.55 * (1 - Math.max(0, p - .85) / .15)).toFixed(2)); });
    if (afunda) {
      add(agora() + dur, 1600, () => { const v = el$('g', {}, g); v.innerHTML = desenho; return [v]; },
        (p, [v]) => v.setAttribute('transform', `translate(${B[0]} ${B[1] + p * 6 * Z}) rotate(${-20 - p * 60}) scale(${(1 - p * .6) * Z})`) || v.setAttribute('opacity', 1 - p));
      explosao(B[0], B[1], dur, 10); anel(B[0], B[1], '#7dd3fc', 26, dur + 300, 1400);
    } else anel(B[0], B[1], rastroCor, 16, dur, 900);
  };
  const AVIAO = '<path d="M7 0 L-5 -6 L-3 0 L-5 6 Z M-1 -1 L-3 -9 L1 -9 L3 -1 Z M-1 1 L-3 9 L1 9 L3 1 Z" fill="#e6edf7" stroke="#050b16" stroke-width=".6"/>';
  const NAVIO = '<path d="M-8 -2 L7 -2 L9 0 L7 2 L-8 2 Z" fill="#cbd5e1" stroke="#050b16" stroke-width=".6"/><rect x="-4" y="-4.5" width="5" height="2.5" fill="#94a3b8"/>';
  const BARCO = '<path d="M4 0 L-3 -2.6 L-3 2.6 Z" fill="#7dd3fc" stroke="#050b16" stroke-width=".4"/>';

  function tocar(ev) {
    Z = escFx();
    const ef = ev.efeito || {}, L = [ev.lon, ev.lat], [x, y] = P(ev.lon, ev.lat);
    const cor = COR_EV[ev.tipo] || '#fff';
    switch (ef.tipo) {
      case 'pulso': for (let i = 0; i < 3; i++) anel(x, y, cor, 26, i * 260); break;
      case 'ligacao': { const [A, B] = par(ef.de, L); const f = qb(A, B, .18);
        add(agora(), 1700, () => [el$('path', { fill: 'none', stroke: cor, 'stroke-width': 1.2 * Z, 'stroke-dasharray': `${2 * Z} ${3 * Z}` }, g), el$('circle', { r: 2.4 * Z, fill: cor, filter: 'url(#f-brilho)' }, g)],
          (p, [r, c]) => { const pts = []; for (let s = 0; s <= p + 1e-6; s += .02) pts.push(f(s)); r.setAttribute('d', pts.map((pt, i) => (i ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1)).join(''));
            const [cx, cy] = f(p); c.setAttribute('cx', cx); c.setAttribute('cy', cy); r.setAttribute('opacity', p > .9 ? (1 - p) * 10 : 1); });
        for (let i = 0; i < 3; i++) anel(B[0], B[1], cor, 22, 1700 + i * 240); break; }
      case 'aviao': { const [A, B] = par(ef.de, ef.para); viajante(A, B, 2600, AVIAO, { rastroCor: cor }); break; }
      case 'navio': { const [A, B] = par(ef.de, ef.para); viajante(A, B, 2600, NAVIO, { curva: .04, afunda: ef.afunda, rastroCor: ef.afunda ? '#fca5a5' : '#cbd5e1' }); break; }
      case 'foguetes': { const n = ef.n || 8, r = rng(dia(ev.data) | 0);
        for (let i = 0; i < n; i++) { const alvo = ef.para[i % ef.para.length]; const [A, B] = par(ef.de, [alvo[0] + (r() - .5) * .06, alvo[1] + (r() - .5) * .06]); foguete(A, B, i * 170 + r() * 90, '#fde68a', 1400 + r() * 300); }
        if (ef.volta) for (let i = 0; i < Math.ceil(n * .7); i++) { const de = ef.para[i % ef.para.length], alvo = ef.volta[i % ef.volta.length];
          const [A, B] = par(de, [alvo[0] + (r() - .5) * .05, alvo[1] + (r() - .5) * .05]); foguete(A, B, 600 + i * 190 + r() * 90, '#93c5fd', 1300, -.25); }
        if (ef.batalha) for (let i = 0; i < 16; i++) explosao(x + (r() - .5) * 30 * Z, y + (r() - .5) * 26 * Z, 900 + r() * 2200, 6 + r() * 5);
        break; }
      case 'drones': { const n = ef.n || 20, r = rng(dia(ev.data) | 0), [, B] = par(ef.de[0], ef.para);
        for (let i = 0; i < n; i++) { const o = ef.de[i % ef.de.length]; const [A] = par([o[0] + (r() - .5) * .15, o[1] + (r() - .5) * .15], ef.para);
          const alvo = [B[0] + (r() - .5) * 16 * Z, B[1] + (r() - .5) * 14 * Z], f = qb(A, alvo, (r() - .5) * .3), at = i * 45 + r() * 200, dur = 1500 + r() * 500;
          add(agora() + at, dur, () => [el$('circle', { r: 1.5 * Z, fill: '#fb923c', stroke: '#050b16', 'stroke-width': .4 * Z }, g)],
            (p, [c]) => { const [cx, cy] = f(p); c.setAttribute('cx', cx); c.setAttribute('cy', cy); });
          if (i % 3 === 0) explosao(alvo[0], alvo[1], at + dur, 5 + r() * 3); }
        anel(B[0], B[1], '#ef4444', 30, 1600, 1400); break; }
      case 'barcos': { const n = ef.n || 6, r = rng(dia(ev.data) | 0);
        for (let i = 0; i < n; i++) { const off = (i - n / 2) * .035; const [A, B] = par([ef.de[0] + off, ef.de[1] - off], [ef.para[0] + off * .4, ef.para[1] - off * .4]);
          setTimeout(() => viajante(A, B, 2200 + r() * 300, BARCO, { curva: .05, rastroCor: '#7dd3fc' }), i * 120); }
        break; }
      case 'batalha': { const r = rng(dia(ev.data) | 0), raio = (ef.raio || .2) * 51;
        for (let i = 0; i < 18; i++) explosao(x + (r() - .5) * 2 * raio, y + (r() - .5) * 2 * raio, r() * 2600, 5 + r() * 5);
        anel(x, y, '#ef4444', raio * 1.6, 0, 2200); break; }
      case 'coluna': { const pts = ef.pontos.map(pt => P(pt[0], pt[1])), segs = [];
        let tot = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); tot += l; }
        const em = p => { let dd = p * tot; for (let i = 0; i < segs.length; i++) { if (dd <= segs[i] || i === segs.length - 1) { const q = Math.min(1, dd / segs[i]); return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * q, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * q, Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])]; } dd -= segs[i]; } };
        const n = ef.n || 6, fim = pts[pts.length - 1];
        add(agora(), 2400, () => [el$('path', { d: pts.map((pt, i) => (i ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1)).join(''), fill: 'none', stroke: '#fecaca', 'stroke-width': 1.2 * Z, 'stroke-dasharray': `${3 * Z} ${3 * Z}`, opacity: .7 }, g)], (p, [r]) => r.setAttribute('opacity', (.7 * (1 - p * p)).toFixed(2)));
        const corC = ef.cor || '#3b82f6', Zc = (Z * 1.25).toFixed(3);
        for (let i = 0; i < n; i++) add(agora() + i * 160, 2000, () => [el$('path', { d: 'M-4 -3.5 L3 0 L-4 3.5 Z', fill: corC, stroke: '#fff', 'stroke-width': .7 }, g)],
          (p, [c]) => { const [cx, cy, a] = em(Math.min(1, p)); c.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${(a * 180 / Math.PI).toFixed(0)}) scale(${Zc})`); c.setAttribute('opacity', p > .9 ? (1 - p) * 10 : 1); });
        if (ef.batalha) { const r = rng(dia(ev.data) | 0); for (let i = 0; i < 12; i++) explosao(fim[0] + (r() - .5) * 18 * Z, fim[1] + (r() - .5) * 16 * Z, 2000 + r() * 1500, 5 + r() * 4); }
        anel(fim[0], fim[1], corC, 30, 2200, 1200, 2); break; }
      case 'pontos': (ef.lugares || [L]).forEach((lu, i) => { const [a, b] = P(lu[0], lu[1]); anel(a, b, cor, 18, i * 220); anel(a, b, cor, 10, i * 220 + 200); }); break;
      case 'bandeira': {
        for (let i = 0; i < 4; i++) anel(x, y, '#f5c542', 60, i * 300, 1800, 2);
        add(agora() + 200, 2600, () => { const v = el$('g', {}, g); v.innerHTML = bandeiraSVG(['PE', 'PB', 'AL', 'SF'], 60).replace('<svg', '<svg x="-30" y="-20" width="60" height="40"'); return [v]; },
          (p, [v]) => { const s = Math.min(1, p * 4); v.setAttribute('transform', `translate(${x} ${y - 30 - p * 8}) scale(${(.3 + .7 * s).toFixed(2)})`); v.setAttribute('opacity', p > .8 ? (1 - p) * 5 : 1); });
        break; }
      case 'pomba': {
        for (let i = 0; i < 3; i++) anel(x, y, '#fff', 40, i * 350, 1800);
        add(agora() + 150, 3200, () => { const t = el$('text', { x, y, 'text-anchor': 'middle', style: 'font-size:22px' }, g); t.textContent = '🕊'; return [t]; },
          (p, [t]) => { t.setAttribute('y', (y - 8 - p * 40).toFixed(1)); t.setAttribute('x', (x + Math.sin(p * 7) * 5).toFixed(1)); t.setAttribute('opacity', p > .75 ? (1 - p) * 4 : 1); });
        break; }
      default: anel(x, y, cor, 22);
    }
  }
  function quadro(t = agora()) {
    itens = itens.filter(it => {
      if (t < it.ini) return true;
      if (!it.els) it.els = it.criar();
      const p = Math.min(1, (t - it.ini) / it.dur);
      it.upd(p, it.els);
      if (p >= 1) { it.els.forEach(e => e.remove()); return false; }
      return true;
    });
  }
  const limpar = () => { itens.forEach(it => it.els?.forEach(e => e.remove())); itens = []; };
  return { tocar, quadro, limpar, ativo: () => itens.length > 0 };
}

// ================================================================ a aba: mapa + capítulos + linha do tempo
function palco(el, capInicial) {
  const L = livro(), cr = M.cronologia;
  const EV = cr.eventos.map(e => ({ ...e, d: dia(e.data) })).sort((a, b) => a.d - b.d);
  const NT = capsNoTempo();
  const total = CAPS.reduce((s, c) => s + palavras(c.texto), 0);
  const TF = TFIM(), TR = TRILHO(), pos = d => (Math.max(0, Math.min(TR, d)) / TR * 100).toFixed(3) + '%';
  const ind = dia('2035-03-06'), arm = dia(cr.armisticio);
  const raizes = NT.filter(x => x.d < 0);
  let t = 0, tocando = false, vel = +(sessionStorage.getItem('livro:vel') || 1), pararCaps = sessionStorage.getItem('livro:parar2') === '1', sel = null, aba = 'caps';
  const salvo = sessionStorage.getItem('livro:t');
  if (salvo != null) t = Math.max(0, Math.min(TF, +salvo));

  el.innerHTML = `<div class="lt">
    <div class="lt-palco" id="lt-palco">
      <div id="lt-mapa" class="lt-mapa"></div>
      <div class="lt-legenda-ev" id="lt-ev" hidden></div>
      <div class="legenda-mapa lt-leg">
        <span><i style="background:#173a2a;border:1px solid #2f6b4d"></i>Brasil</span>
        <span><i style="background:#1d4ed855;border:1px solid #3b82f6"></i>República</span>
        <span><i style="border:1px dashed #f5c542"></i>Frente (2034)</span>
        <span><i style="background:#fb923c;height:3px"></i>ferrovias</span>
        <span><i style="background:#38bdf8;border-radius:50%;width:7px;height:7px"></i>poços</span>
        <span><i style="border:1px dashed #ef4444;border-radius:50%"></i>bombas e batalhas</span>
        <span><i style="background:#f87171;height:3px;box-shadow:0 0 6px #ef4444"></i>linha de frente</span>
        <span><i style="background:#7f1d1d;border:1px solid #ef4444;border-radius:50%;width:8px;height:8px"></i>mortos (tamanho = quantos)</span>
        <span><i style="background:repeating-linear-gradient(90deg,#fb923c 0 2px,transparent 2px 5px);height:3px;box-shadow:0 0 6px #ef4444"></i>zona de combate</span>
        <span><i style="background:#cbd5e1;height:1px"></i>rodovias</span>
        <span><i style="background:#facc15;width:7px;height:7px"></i>usinas solares</span>
        <span><i style="background:#a3e635;width:9px;height:6px"></i>baterias</span>
        <span><i style="background:linear-gradient(90deg,#fb923c 50%,#4ade80 50%)"></i>fábricas: guerra → civil</span>
        <span><i style="border:1.5px solid #fb923c;border-radius:50%;width:7px;height:7px"></i>oficinas de drones</span>
        <span><i style="background:#c084fc;width:7px;height:7px;transform:rotate(45deg)"></i>minas: minerais críticos</span>
        <span><i style="border:1.3px solid #f0abfc;width:6px;height:6px;transform:rotate(45deg)"></i>terras raras</span>
        <span><i style="background:#f97316;width:7px;height:7px;transform:rotate(45deg)"></i>urânio e petróleo</span>
        <span><i style="background:#cbd5e1;width:7px;height:7px;transform:rotate(45deg)"></i>gesso, sal, fosfato…</span>
        <span><i style="background:#60a5fa;clip-path:polygon(50% 0,100% 100%,0 100%)"></i>quartéis PE · <b style="color:#4ade80">▲</b> Brasil</span>
      </div>
    </div>
    <aside class="lt-lado">
      <div id="lt-cab"></div>
      <div class="barra-ferr" id="lt-abas" style="margin:14px 0 8px"><span class="chip ativo" data-a="caps">Capítulos</span><span class="chip" data-a="ev">Acontecimentos</span></div>
      <div id="lt-lista"></div>
    </aside>
    <div class="lt-tempo">
      <div class="lt-ctrl">
        <button class="lt-play" id="lt-play" title="Tocar (espaço)">▶</button>
        <div class="barra-ferr" id="lt-vel">${[1, 2, 4, 8].map(v => `<span class="chip ${v === vel ? 'ativo' : ''}" data-v="${v}">${v}×</span>`).join('')}</div>
        <div class="lt-data" id="lt-data"></div>
        <div class="lt-era" id="lt-era"></div>
        <label class="chip ${pararCaps ? 'ativo' : ''}" id="lt-parar" style="margin-left:auto;cursor:pointer">parar nos capítulos</label>
        <button class="botao fantasma" id="lt-reiniciar" title="Voltar a 2026">⟲ 2026</button>
        ${painelSom()}
      </div>
      <div class="lt-faixa">
        ${raizes.length ? `<div class="lt-raizes">${raizes.map(({ c }) => `<button data-cap="${c.id}" title="${esc(c.titulo)}"><b>${c.ordem}</b> ${esc(String(c.ano))}<br><span>raízes</span></button>`).join('')}</div>` : ''}
        <div class="lt-trilho">
          <div class="lt-capitulos">${NT.filter(x => x.d >= 0).map(({ c, d }) => `<button class="lt-cap" data-cap="${c.id}" style="left:${pos(d)}" title="${esc(c.titulo)} · ${fmtIso(quandoDe(c))}">${c.ordem ?? '•'}</button>`).join('')}
            ${NT.filter(x => x.c.moldura).map(({ c }) => `<span class="lt-moldura" style="left:${pos(dia(c.moldura))}" title="O presente do capítulo ${c.ordem}: ${fmtIso(c.moldura)}">${c.ordem}′</span>`).join('')}</div>
          <div class="lt-barra">
            <div class="lt-eras"><span style="left:0;width:${pos(ind)}" class="paz"></span><span style="left:${pos(ind)};width:calc(${pos(arm)} - ${pos(ind)})" class="guerra"></span><span style="left:${pos(arm)};right:0" class="arm"></span></div>
            ${EV.map(e => `<i class="lt-tick" style="left:${pos(e.d)};background:${COR_EV[e.tipo] || '#fff'}" title="${esc(fmtIso(e.data) + ' · ' + e.titulo)}"></i>`).join('')}
            <div class="lt-feito" id="lt-feito"></div>
            <div class="lt-cabeca" id="lt-cabeca"></div>
            <input type="range" id="lt-range" min="0" max="${TF.toFixed(0)}" step="1" value="${t}" style="width:${pos(TF)}">
          </div>
          <div class="lt-anos">${Array.from({ length: 16 }, (_, i) => 2026 + i).map(a => `<span style="left:${pos(dia(String(a)))}">${a === 2041 ? '' : a}</span>`).join('')}
            <span class="lt-rot-era" style="left:calc(${pos(ind)} + 4px)">guerra</span><span class="lt-rot-era" style="left:calc(${pos(arm)} + 4px);color:#e6edf7">armistício</span></div>
        </div>
      </div>
    </div>
  </div>`;
  const $ = s => el.querySelector(s);
  const mapa = construirMapa($('#lt-mapa'), { aoClicarPino: id => selecionar(id, true) });
  const fx = motorFx(mapa.svg, mapa.P, mapa.quadroFx, mapa.escFx);
  // câmera: cada acontecimento puxa o zoom para onde ele acontece; depois solta (ou vai para o próximo)
  let camAte = 0;
  const pontosDe = e => { const ef = e.efeito || {}, pts = [[e.lon, e.lat]], par = v => Array.isArray(v) && typeof v[0] === 'number';
    for (const k of ['de', 'para', 'pontos', 'lugares', 'volta']) { const v = ef[k]; if (!v) continue; if (par(v)) pts.push(v); else if (Array.isArray(v)) v.forEach(x => par(x) && pts.push(x)); }
    // foguetes e aviões de longe: o lugar do impacto basta
    return ['foguetes', 'aviao', 'ligacao', 'navio'].includes(ef.tipo) ? [[e.lon, e.lat], ...(ef.tipo === 'foguetes' ? ef.para : [])] : pts; };
  function focar(e) {
    const ef = e.efeito || {}, perto = ['batalha', 'drones', 'coluna', 'barcos', 'foguetes'].includes(ef.tipo) || ['batalha', 'guerra'].includes(e.tipo);
    if (!mapa.mirar(pontosDe(e), perto ? .2 : .32)) return;
    camAte = performance.now() + (perto ? 3600 : 2400);
  }

  // ---- painel do lado
  const capAtual = () => [...NT].filter(x => x.d >= 0 && x.d <= t + 0.5).sort((a, b) => a.d - b.d).pop()?.c;
  function lista() {
    const atual = capAtual();
    if (aba === 'caps') $('#lt-lista').innerHTML = CAPS.map(c => { const n = palavras(c.texto);
      return `<div class="lt-item ${c.id === sel ? 'sel' : ''} ${c.id === atual?.id ? 'agora' : ''} ${quandoDe(c) && dia(quandoDe(c)) > t + .5 ? 'futuro' : ''}" data-cap="${c.id}">
        <span class="lt-n">${c.ordem ?? ''}</span>
        <div><b>${esc(c.titulo)}</b><div class="apagado" style="font-size:11.5px">${quandoDe(c) ? fmtIso(quandoDe(c)) : 'sem data'}${c.lugar ? ' · ' + esc(c.lugar) : ''}</div></div>
        <div style="text-align:right">${EDICAO ? estadoChip(c.estado) : ''}<div class="apagado num" style="font-size:11px">${n ? fmt(n) + ' pal.' : ''}</div></div></div>`; }).join('');
    else $('#lt-lista').innerHTML = EV.map((e, i) => `<div class="lt-item ev ${e.d <= t + .5 ? '' : 'futuro'}" data-ev="${i}">
        <span class="bola" style="background:${COR_EV[e.tipo]}"></span>
        <div><b>${esc(e.titulo)}</b><div class="apagado" style="font-size:11.5px">${fmtIso(e.data)} · ${NOME_EV[e.tipo] || e.tipo}</div></div></div>`).join('');
  }
  // o quadro de cima: o capítulo em que a linha do tempo está (ou o escolhido); antes do 1º, o livro
  let ultPrevia = null;
  function previa() {
    const c = CAPS.find(x => x.id === sel) || capAtual();
    ultPrevia = c?.id || null;
    const rodapeLivro = `<div class="apagado num" style="font-size:11.5px;margin-top:10px">${esc(L.titulo)} · ${CAPS.length} capítulos · ${fmt(total)} palavras</div>`;
    const botoes = extra => `<div class="barra-ferr" style="margin-top:12px">${extra}<button class="botao fantasma" id="lt-baixar">Baixar .md</button>
      ${EDICAO ? `<a class="botao fantasma" href="#historia/novo">+ Capítulo aqui</a><a class="botao fantasma" href="#historia/livro" title="Título e resumo do livro">✎</a>` : ''}</div>`;
    if (!c) {
      $('#lt-cab').innerHTML = `<div class="lt-cab">
        <div class="rotulo">${esc(L.subtitulo || 'Livro I')}</div>
        <h2 style="margin:4px 0 6px">${esc(L.titulo)}</h2>
        <p class="suave" style="margin:0 0 8px;font-size:13.5px">${esc(L.resumo || '')}</p>
        <div class="apagado num" style="font-size:12px">${CAPS.length} capítulos · ${fmt(total)} palavras</div>
        ${botoes('')}</div>
        <div class="painel lt-convite"><span class="rotulo">Como funciona</span>
        <p class="suave" style="margin:6px 0 0;font-size:13.5px">Aperte <b>▶</b> e veja o mapa andar de 2026 a 2040: a Frente, a Independência, os poços, as ferrovias, os foguetes, as batalhas e o armistício.
        Os capítulos acendem quando a linha passa por eles (ligue <b>parar nos capítulos</b> se quiser que ela pare). Arraste a barra para ir a qualquer dia; clique num número para abrir o capítulo.</p></div>`;
      $('#lt-baixar').onclick = baixar; return;
    }
    const p = idx.pers.get(c.pov), n = palavras(c.texto), epi = epigrafeDe(c.texto);
    const trecho = n ? renderTexto(c.texto, { semEpigrafe: true }).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 320) + '…' : '';
    // o que acontece no mapa entre este capítulo e o próximo
    const d0 = quandoDe(c) ? dia(quandoDe(c)) : null;
    const prox = d0 == null ? null : NT.filter(x => x.d > d0 + .5).sort((a, b) => a.d - b.d)[0];
    const evs = d0 == null || d0 < 0 ? [] : EV.filter(e => e.d >= d0 - .5 && e.d < (prox ? prox.d - .5 : TF + 1));
    const epiCurta = epi ? epi.replace(/^\*|\*$/g, '').split('\n').pop().trim() : '';
    const rot = c.roteiro || [];
    $('#lt-cab').innerHTML = `<div class="lt-cab lt-prev-cab" style="--cor:${COR_EV.politica}">
      <div class="rotulo">${esc(L.titulo)} · capítulo ${c.ordem ?? ''} de ${CAPS.length}</div>
      <h2 style="margin:4px 0 4px">${esc(c.titulo)}</h2>
      <div class="apagado" style="font-size:12.5px">${esc(c.data || fmtIso(quandoDe(c)))}${c.lugar ? ' · ' + esc(c.lugar) : ''}</div>
      ${p ? `<div class="lt-narr">${retratoSVG(p, 30)}<span>narrado por <b>${esc(p.nome.replace(/^(General|Coronel) /, ''))}</b></span></div>` : ''}
      ${epiCurta ? `<p class="apagado" style="font:italic 13px/1.5 var(--serifa);margin:10px 0 0;border-left:2px solid var(--ouro);padding-left:10px">${inline(epiCurta)}</p>` : ''}
      ${trecho ? `<p class="suave" style="font:14px/1.55 var(--serifa);margin:10px 0 0">${esc(trecho)}</p>` : ''}
      <div class="apagado num" style="font-size:12px;margin-top:10px">${n ? `${fmt(n)} palavras · ${Math.max(1, Math.round(n / 230))} min de leitura` : 'ainda em roteiro'}${evs.length ? ` · ${evs.length} acontecimento${evs.length > 1 ? 's' : ''} no mapa` : ''}</div>
      ${rot.length ? `<details class="lt-det" ${n ? '' : 'open'}><summary>O que acontece no capítulo (${rot.length})</summary>
        <ol class="suave" style="font-size:13px;padding-left:18px;margin:6px 0 0">${rot.map(r => `<li style="margin-bottom:4px">${esc(r)}</li>`).join('')}</ol></details>` : ''}
      ${evs.length ? `<details class="lt-det"><summary>No mapa, até o próximo capítulo (${evs.length})</summary>
        <ul style="list-style:none;padding:0;margin:6px 0 0;font-size:12.5px">${evs.map(e => `<li style="display:flex;gap:8px;margin-bottom:4px"><span class="bola" style="background:${COR_EV[e.tipo]};width:8px;height:8px;border-radius:50%;margin-top:5px;flex:none"></span><span><span class="apagado num">${fmtIso(e.data)}</span> ${esc(e.titulo)}</span></li>`).join('')}</ul></details>` : ''}
      ${botoes(`<a class="botao ouro" href="#historia/cap/${c.id}">Abrir capítulo →</a>${tocando ? '' : `<button class="botao fantasma" id="lt-seguir">▶ seguir</button>`}${EDICAO ? `<a class="botao fantasma" href="#historia/editar/${c.id}">Escrever</a>` : ''}`)}
      ${rodapeLivro}</div>`;
    $('#lt-baixar').onclick = baixar;
    const sg = $('#lt-seguir'); if (sg) sg.onclick = () => tocar(true);
  }
  function selecionar(id, mover) {
    sel = id;
    const c = CAPS.find(x => x.id === id), q = c && quandoDe(c);
    if (mover && q && dia(q) >= 0) { pausar(); irPara(dia(q)); }
    previa(); lista(); mapa.aplicar(t, { sel });
    el.querySelectorAll('[data-cap].lt-cap').forEach(b => b.classList.toggle('sel', b.dataset.cap === sel));
  }

  // ---- legenda do acontecimento
  let evTimer = null;
  function legenda(e, animado) {
    const box = $('#lt-ev');
    if (!e) { box.hidden = true; return; }
    box.hidden = false;
    box.style.setProperty('--cor', COR_EV[e.tipo] || '#fff');
    box.innerHTML = `<div class="apagado num" style="font-size:11px">${fmtIso(e.data)} · ${NOME_EV[e.tipo] || e.tipo}</div><b>${esc(e.titulo)}</b><p>${esc(e.texto)}</p>`;
    box.classList.remove('entra'); void box.offsetWidth; if (animado) box.classList.add('entra');
    clearTimeout(evTimer);
  }
  const ultimoEv = () => [...EV].filter(e => e.d <= t + .5).pop();

  // ---- linha do tempo
  function desenharTempo() {
    $('#lt-data').textContent = fmtDia(t).toUpperCase();
    const mt = t >= ind ? Math.round(mapa.mortosAte(t) / 10) * 10 : 0;
    $('#lt-era').textContent = era(t) + (mt ? ` · ✝ ${mt.toLocaleString('pt-BR')} mortos` : '');
    $('#lt-era').className = 'lt-era ' + (t >= arm ? 'arm' : t >= ind ? 'guerra' : '');
    $('#lt-cabeca').style.left = pos(t); $('#lt-feito').style.width = pos(t);
    if (document.activeElement !== $('#lt-range')) $('#lt-range').value = Math.round(t);
    $('#lt-play').textContent = tocando ? '❚❚' : '▶';
  }
  let ultLista = -1;
  function atualizar() {
    mapa.aplicar(t, { sel });
    desenharTempo();
    const k = Math.floor(t / 15); if (k !== ultLista) { ultLista = k; lista(); }
    if (!sel && (capAtual()?.id || null) !== ultPrevia) previa();
    sessionStorage.setItem('livro:t', t.toFixed(1));
  }
  function irPara(d) { fx.limpar(); camAte = 0; mapa.soltar(); t = Math.max(0, Math.min(TF, d)); legenda(ultimoEv(), false); atualizar(); }

  // ---- tocar
  let raf = 0, ult = performance.now();
  const BASE = 55; // dias por segundo em 1×
  function tocar(seguir) {
    if (t >= TF - .5) t = 0;
    if (seguir) sel = null;
    tocando = true; ult = performance.now(); previa(); desenharTempo();
  }
  function pausar() { tocando = false; desenharTempo(); previa(); }
  function quadro(agora) {
    const dt = Math.min(.1, (agora - ult) / 1000); ult = agora;
    if (tocando) {
      // na guerra o tempo anda mais devagar (são muitas batalhas); onde os acontecimentos se amontoam, mais devagar ainda
      const naGuerra = t >= ind && t < arm, perto = naGuerra ? EV.filter(e => e.d > t && e.d < t + 45).length : 0;
      const fator = (fx.ativo() ? .18 : 1) * (naGuerra ? Math.max(.12, .35 / (1 + perto * .35)) : 1);
      let t2 = Math.min(TF, t + dt * BASE * vel * fator);
      let parada = null;
      const prox = NT.filter(x => x.d > t + 1e-6 && x.d <= t2).sort((a, b) => a.d - b.d)[0];
      if (prox && pararCaps) { t2 = prox.d; parada = prox.c; }
      else if (prox) { sel = prox.c.id; previa(); el.querySelectorAll('.lt-cap').forEach(b => b.classList.toggle('sel', b.dataset.cap === sel)); }
      for (const e of EV) if (e.d > t + 1e-6 && e.d <= t2 + 1e-6) { focar(e); fx.tocar(e); som.evento(e); legenda(e, true); }
      t = t2;
      if (parada) { tocando = false; sel = parada.id; previa(); lista(); el.querySelectorAll('.lt-cap').forEach(b => b.classList.toggle('sel', b.dataset.cap === sel)); }
      if (t >= TF) tocando = false;
      atualizar();
    }
    // a câmera: segura no acontecimento enquanto ele anima; na Marcha, acompanha a linha de frente; senão, volta ao mapa inteiro
    if (camAte && agora > camAte && !fx.ativo()) {
      camAte = 0;
      const mf = tocando && mapa.marcha();
      if (mf) mapa.mirarCaixa(mf[0], mf[1], mf[0], mf[1], .42); else mapa.soltar();
    } else if (!camAte && tocando && mapa.marcha()) { const mf = mapa.marcha(); mapa.mirarCaixa(mf[0], mf[1], mf[0], mf[1], .42); }
    else if (!camAte && !mapa.marcha() && mapa.zoom()) mapa.soltar();
    som.era(t >= arm ? 'arm' : t >= ind ? 'guerra' : 'paz', tocando, mapa.quente(t));
    mapa.passoCamera(dt);
    fx.quadro(agora); mapa.combate(agora, tocando);
    raf = requestAnimationFrame(quadro);
  }

  // ---- eventos da tela
  $('#lt-play').onclick = () => tocando ? pausar() : tocar(true);
  $('#lt-reiniciar').onclick = () => { pausar(); sel = null; irPara(0); previa(); lista(); };
  $('#lt-vel').onclick = e => { const v = +e.target.closest('[data-v]')?.dataset.v; if (!v) return; vel = v; sessionStorage.setItem('livro:vel', v);
    el.querySelectorAll('#lt-vel .chip').forEach(c => c.classList.toggle('ativo', +c.dataset.v === v)); };
  $('#lt-parar').onclick = () => { pararCaps = !pararCaps; sessionStorage.setItem('livro:parar2', pararCaps ? '1' : '0'); $('#lt-parar').classList.toggle('ativo', pararCaps); };
  $('#lt-range').oninput = e => { sel = null; irPara(+e.target.value); };
  el.querySelector('.lt-capitulos').onclick = e => { const id = e.target.closest('[data-cap]')?.dataset.cap; if (id) selecionar(id, true); };
  el.querySelector('.lt-raizes')?.addEventListener('click', e => { const id = e.target.closest('[data-cap]')?.dataset.cap; if (id) { pausar(); selecionar(id, false); } });
  $('#lt-abas').onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; aba = a;
    el.querySelectorAll('#lt-abas .chip').forEach(c => c.classList.toggle('ativo', c.dataset.a === a)); lista(); };
  $('#lt-lista').onclick = e => {
    const c = e.target.closest('[data-cap]')?.dataset.cap; if (c) return selecionar(c, true);
    const i = e.target.closest('[data-ev]')?.dataset.ev; if (i == null) return;
    const ev = EV[+i]; pausar(); irPara(ev.d); focar(ev); fx.tocar(ev); som.evento(ev); legenda(ev, true);
  };
  const tecla = e => { if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement?.tagName)) { e.preventDefault(); tocando ? pausar() : tocar(true); } };
  window.addEventListener('keydown', tecla);

  if (capInicial && CAPS.find(c => c.id === capInicial)) {
    const q = quandoDe(CAPS.find(c => c.id === capInicial));
    if (q && dia(q) >= 0) t = dia(q);
    sel = capInicial;
  }
  legenda(ultimoEv(), false);
  previa(); lista(); atualizar();
  const soltarSom = ligarPainel(el); som.retomar();
  raf = requestAnimationFrame(quadro);
  return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', tecla); soltarSom(); som.parar(); };
}

function baixar() {
  const l = livro();
  const md = [`# ${l.titulo}`, l.subtitulo ? `*${l.subtitulo}${l.anos ? ' · ' + l.anos : ''}*` : '', '',
    ...CAPS.flatMap(c => [`## ${c.ordem ? c.ordem + '. ' : ''}${c.titulo}`, [c.data, c.lugar].filter(Boolean).length ? `*${[c.data, c.lugar].filter(Boolean).join(' · ')}*` : '', '', c.texto || '(em branco)', ''])].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
  a.download = (l.titulo || 'livro').toLowerCase().normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-') + '.md';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ================================================================ apresentação do capítulo
function apresentar(el, id) {
  const c = CAPS.find(x => x.id === id);
  if (!c) { el.innerHTML = `<div class="miolo"><p>Capítulo não encontrado. <a href="#historia">Voltar ao livro</a></p></div>`; return; }
  const i = CAPS.indexOf(c), ant = CAPS[i - 1], prox = CAPS[i + 1];
  const p = idx.pers.get(c.pov), q = quandoDe(c), d = q ? dia(q) : 0, n = palavras(c.texto), epi = epigrafeDe(c.texto);
  const dm = c.moldura ? dia(c.moldura) : null;
  const EV = M.cronologia.eventos.map(e => ({ ...e, d: dia(e.data) }));
  const perto = d >= 0 ? [...EV].sort((a, b) => Math.abs(a.d - d) - Math.abs(b.d - d)).slice(0, 3).sort((a, b) => a.d - b.d) : [];
  const estrelas = estrelasEm(d);
  const minutos = Math.max(1, Math.round(n / 230));
  el.innerHTML = `<div class="cap-tela">
    <section class="cap-hero">
      <div class="cap-hero-mapa" id="cap-mapa"></div>
      <div class="cap-hero-txt">
        <a class="apagado" href="#historia/em/${c.id}" style="font-size:13px">← ${esc(livro().titulo)}</a>
        <div class="cap-num"><span>Capítulo</span><b>${c.ordem ?? ''}</b></div>
        <h1 class="cap-titulo-g">${esc(c.titulo)}</h1>
        <div class="cap-quando">${esc(c.data || (q ? fmtIso(q) : ''))}</div>
        <div class="cap-onde">${esc(c.lugar || '')}</div>
        ${p ? `<a class="cap-narr" href="#personagens/${p.id}">${retratoSVG(p, 46)}<span><span class="apagado">narrado por</span><br><b>${esc(p.nome)}</b><br><span class="apagado">${esc(p.oficio || '')}</span></span></a>` : ''}
        ${epi ? `<blockquote class="cap-epi">${inline(epi.replace(/^\*|\*$/g, ''))}</blockquote>` : ''}
        <div class="barra-ferr" style="margin-top:22px">
          <a class="botao ouro" href="#ler" id="cap-ler">${n ? `Ler · ${minutos} min` : 'Ver o roteiro'}</a>
          <a class="botao" href="#historia/em/${c.id}">Ver no mapa</a>
          ${EDICAO ? `<a class="botao fantasma" href="#historia/editar/${c.id}">Escrever</a>` : ''}
          ${EDICAO ? estadoChip(c.estado) : ''}</div>
      </div>
    </section>
    ${perto.length || dm != null ? `<section class="cap-contexto">
      <div><span class="rotulo">Neste ponto da história</span>
        <div class="cap-evs">${perto.map(e => `<div class="cap-ev" style="--cor:${COR_EV[e.tipo]}"><span class="num">${fmtIso(e.data)}</span><b>${esc(e.titulo)}</b></div>`).join('')}</div></div>
      <div class="cap-band">${estrelas.length ? bandeiraSVG(estrelas, 96) : bandeiraSVG(['PE'], 96)}<span class="apagado" style="font-size:11.5px">${estrelas.length ? `${estrelas.length} estrelas` : 'ainda um estado do Brasil'}${dm != null ? `<br>narrado em ${fmtIso(c.moldura)}` : ''}</span></div>
    </section>` : ''}
    <div class="miolo leitor" id="ler">
      ${n ? `<article class="leitura">${renderTexto(c.texto, { semEpigrafe: true })}</article>`
        : `<div class="painel" style="max-width:700px;margin:0 auto"><span class="rotulo">Ainda sem texto · roteiro</span>
            <ol class="suave">${(c.roteiro || []).map(r => `<li style="margin-bottom:6px">${esc(r)}</li>`).join('')}</ol>
            <a class="botao ouro" href="#historia/editar/${c.id}">Começar a escrever</a></div>`}
      <div class="nav-caps">
        ${ant ? `<a href="#historia/cap/${ant.id}">← ${ant.ordem ?? ''}. ${esc(ant.titulo)}</a>` : '<span></span>'}
        ${prox ? `<a href="#historia/cap/${prox.id}">${prox.ordem ?? ''}. ${esc(prox.titulo)} →</a>` : '<span></span>'}</div>
    </div></div>`;
  el.querySelector('#cap-ler').onclick = e => { e.preventDefault(); el.querySelector('#ler').scrollIntoView({ behavior: 'smooth' }); };
  const m = construirMapa(el.querySelector('#cap-mapa'), { mini: true });
  m.aplicar(Math.max(0, d), { sel: c.id });
  // o lugar do capítulo pulsando, e (se houver) o presente da narração
  const g = m.svg.querySelector('#m-fx');
  const marca = (lon, lat, cor, rot) => { const [x, y] = m.P(lon, lat);
    g.insertAdjacentHTML('beforeend', `<g transform="translate(${x} ${y})"><circle r="6" fill="none" stroke="${cor}" stroke-width="2" class="cap-pulso"/><circle r="6" fill="none" stroke="${cor}" stroke-width="2" class="cap-pulso" style="animation-delay:1s"/><circle r="3.2" fill="${cor}"/>
      ${rot ? `<text x="7" y="-6" class="rot-mapa" style="font-size:11px;fill:${cor}">${esc(rot)}</text>` : ''}</g>`); };
  if (c.lon != null) marca(c.lon, c.lat, '#f5c542', q ? q.slice(0, 4) : '');
  if (dm != null) marca(-40.505, -9.405, '#ffffff', c.moldura.slice(0, 4));
}

// ================================================================ editor
function editor(el, id) {
  const base = CAPS.find(x => x.id === id);
  if (!base) { el.innerHTML = `<div class="miolo"><p>Capítulo não encontrado. <a href="#historia">Voltar ao livro</a></p></div>`; return; }
  let c = limpo(structuredClone(base));
  let restaurou = false;
  try { // uma cópia do navegador mais nova que a da API (se a API caiu no meio da escrita)
    const r = JSON.parse(localStorage.getItem('cap:' + id) || 'null');
    if (r && r._quando > Date.parse(base.atualizado || 0) && r.texto !== c.texto) { c = { ...c, ...r }; restaurou = true; }
  } catch { /* cópia estragada: ignora */ }
  delete c._quando;
  const pessoas = [...PERS].sort((a, b) => a.nome.localeCompare(b.nome));
  const cidades = [...M.cidades].sort((a, b) => a.nome.localeCompare(b.nome));
  const cidAtual = cidades.find(x => Math.abs(x.lon - c.lon) < .03 && Math.abs(x.lat - c.lat) < .03);
  el.innerHTML = `<div class="miolo">
    <div class="barra-ferr" style="margin-bottom:12px">
      <a class="apagado" href="#historia/em/${id}">← O Livro</a>
      <span id="estado-salvo" class="apagado num" style="margin-left:auto"></span>
      <a class="botao" href="#historia/cap/${id}">Ver capítulo</a>
      ${base.original ? `<button class="botao fantasma" id="original">Voltar ao original</button>` : ''}
      <button class="botao fantasma" id="apagar">Apagar</button></div>
    <div class="editor-grade">
      <div>
        <input id="f-titulo" class="titulo-cap" value="${esc(c.titulo)}" placeholder="Título">
        <div class="meta-cap">
          <label class="campo">Nº<input id="f-ordem" type="number" value="${c.ordem ?? ''}"></label>
          <label class="campo" title="Põe o capítulo na linha do tempo">Quando se passa<input id="f-quando" type="date" min="1500-01-01" max="2060-12-31" value="${esc(iso(quandoDe(c) || ''))}"></label>
          <label class="campo" title="Se o capítulo abre noutro tempo (o presente da narração)">Narrado em (opcional)<input id="f-moldura" type="date" value="${esc(c.moldura || '')}"></label>
          <label class="campo">Data por extenso<input id="f-data" value="${esc(c.data || '')}"></label>
          <label class="campo">Lugar<input id="f-lugar" value="${esc(c.lugar || '')}"></label>
          <label class="campo" title="Onde fica o alfinete no mapa">Alfinete no mapa<select id="f-alfinete"><option value="">${c.lon != null && !cidAtual ? `manter (${(+c.lon).toFixed(2)}, ${(+c.lat).toFixed(2)})` : 'sem alfinete'}</option>${cidades.map(x => `<option value="${esc(x.nome)}" ${x === cidAtual ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
          <label class="campo">Narrador<select id="f-pov"><option value="">narrador externo</option>${pessoas.map(p => `<option value="${p.id}" ${p.id === c.pov ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label>
          <label class="campo">Estado<select id="f-estado">${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}" ${k === c.estado ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        </div>
        <textarea id="f-texto" class="editor-texto" placeholder="Escreva aqui. Linha em branco separa parágrafos; * * * numa linha sozinha troca de cena; *itálico*, **negrito**. Um primeiro parágrafo todo em itálico vira a epígrafe.">${esc(c.texto || '')}</textarea>
        <div class="apagado" style="font-size:12px;margin-top:6px">Salva sozinho enquanto você escreve (Ctrl+S salva na hora). Linha em branco = novo parágrafo · <b>* * *</b> = troca de cena · <b>*itálico*</b> · <b>**negrito**</b> · primeiro parágrafo em itálico = epígrafe</div>
      </div>
      <aside class="editor-lado">
        <div class="barra-ferr" id="abas-lado"><span class="chip ativo" data-a="roteiro">Roteiro</span><span class="chip" data-a="pessoas">Personagens</span><span class="chip" data-a="tempo">Linha do tempo</span></div>
        <div id="lado-roteiro"><label class="campo">Roteiro (um passo por linha)<textarea id="f-roteiro" style="min-height:340px">${esc((c.roteiro || []).join('\n'))}</textarea></label></div>
        <div id="lado-pessoas" hidden><input id="busca-p" placeholder="buscar personagem"><div id="lista-p" class="lista-p"></div><div id="ficha-p"></div></div>
        <div id="lado-tempo" hidden><div class="tempo mini">${M.cronologia.eventos.map(e => `<div class="marco ${e.tipo === 'armisticio' ? 'agora' : ''}"><span class="ano">${fmtIso(e.data)}</span><b>${esc(e.titulo)}</b><p style="font-size:12.5px">${esc(e.texto)}</p></div>`).join('')}</div></div>
      </aside>
    </div></div>`;

  const $ = s => el.querySelector(s), info = $('#estado-salvo'), txt = $('#f-texto');
  const contar = () => `${fmt(palavras(txt.value))} palavras`;
  info.textContent = restaurou ? 'recuperado da cópia do navegador · ' + contar() : contar();
  const crescer = () => { const y = window.scrollY; txt.style.height = 'auto'; txt.style.height = Math.max(window.innerHeight * 0.7, txt.scrollHeight + 4) + 'px'; window.scrollTo(0, y); };
  crescer();

  const lerForm = () => {
    const quando = $('#f-quando').value || null, cid = cidades.find(x => x.nome === $('#f-alfinete').value);
    return { ...c, titulo: $('#f-titulo').value.trim() || 'Sem título', ordem: +$('#f-ordem').value || null,
      quando, ano: quando ? +quando.slice(0, 4) : null, moldura: $('#f-moldura').value || null,
      data: $('#f-data').value.trim(), lugar: $('#f-lugar').value.trim(), pov: $('#f-pov').value,
      lon: cid ? cid.lon : ($('#f-alfinete').value === '' && c.lon != null && !cidAtual ? c.lon : null),
      lat: cid ? cid.lat : ($('#f-alfinete').value === '' && c.lat != null && !cidAtual ? c.lat : null),
      estado: $('#f-estado').value, texto: txt.value, roteiro: $('#f-roteiro').value.split('\n').map(s => s.trim()).filter(Boolean) };
  };
  const reservar = () => localStorage.setItem('cap:' + id, JSON.stringify({ ...lerForm(), _quando: Date.now() }));
  let timer = null, sujo = restaurou, salvando = false;
  async function gravar() {
    clearTimeout(timer); timer = null;
    if (!sujo || salvando) return;
    salvando = true; sujo = false;
    const item = lerForm();
    reservar();
    try {
      const r = await salvar('capitulos', item);
      c = item;
      localStorage.removeItem('cap:' + id);
      const i = CAPS.findIndex(x => x.id === id);
      if (i >= 0) CAPS[i] = { ...CAPS[i], ...item, atualizado: r.atualizado, editado: true, original: CAPS[i].original || (M.capitulos || []).find(x => x.id === id) || null };
      info.textContent = `salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · ${contar()}`;
      info.style.color = '';
    } catch (e) {
      sujo = true;
      info.textContent = 'NÃO SALVOU na API (guardado no navegador) · ' + e.message;
      info.style.color = 'var(--cruz)';
    } finally { salvando = false; if (sujo && !timer) timer = setTimeout(gravar, 4000); }
  }
  const mudou = () => { sujo = true; info.textContent = 'escrevendo… · ' + contar(); info.style.color = ''; clearTimeout(timer); timer = setTimeout(gravar, 1200); };
  el.querySelectorAll('input, select, textarea').forEach(x => { if (x.id !== 'busca-p') x.addEventListener(x.tagName === 'SELECT' || x.type === 'date' ? 'change' : 'input', mudou); });
  txt.addEventListener('input', crescer);
  const atalho = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); sujo = true; gravar(); } };
  window.addEventListener('keydown', atalho);
  const antesDeSair = e => { if (sujo) { reservar(); e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', antesDeSair);
  if (restaurou) gravar();

  $('#abas-lado').onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    el.querySelectorAll('#abas-lado .chip').forEach(ch => ch.classList.toggle('ativo', ch.dataset.a === a));
    ['roteiro', 'pessoas', 'tempo'].forEach(k => { $('#lado-' + k).hidden = k !== a; }); };
  const listaP = q => { $('#lista-p').innerHTML = pessoas.filter(p => !q || (p.nome + ' ' + (p.oficio || '')).toLowerCase().includes(q.toLowerCase()))
    .map(p => `<div class="item-p" data-p="${p.id}">${retratoSVG(p, 26)}<div><b>${esc(p.nome)}</b><br><span class="apagado">${esc(p.oficio || '')}</span></div></div>`).join(''); };
  listaP('');
  $('#busca-p').oninput = e => listaP(e.target.value);
  $('#lista-p').onclick = e => { const p = idx.pers.get(e.target.closest('[data-p]')?.dataset.p); if (!p) return;
    $('#ficha-p').innerHTML = `<div class="painel" style="margin-top:10px"><b>${esc(p.nome)}</b> <a href="#personagens/${p.id}" target="_blank">ficha →</a>
      <p class="suave" style="font-size:13px">${esc(p.resumo || '')}</p>
      <dl class="par" style="font-size:12.5px;grid-template-columns:70px 1fr"><dt>Quer</dt><dd>${esc(p.quer || '')}</dd><dt>Medo</dt><dd>${esc(p.medo || '')}</dd><dt>Segredo</dt><dd>${esc(p.segredo || '')}</dd><dt>Aparência</dt><dd>${esc(p.retrato_falado || '')}</dd></dl></div>`; };

  $('#apagar').onclick = async () => {
    if (!confirm(`Apagar "${c.titulo}"? ${base.original ? 'É um capítulo original: ele some do livro (o texto continua guardado em dados/capitulos.json).' : 'Uma cópia fica em dados/.anteriores/.'}`)) return;
    try { base.original ? await salvar('capitulos', { ...lerForm(), apagado: true }) : await apagar('capitulos', id); sujo = false; localStorage.removeItem('cap:' + id); await recarregarLivros(); location.hash = '#historia'; }
    catch (e) { aviso('Erro: ' + e.message); }
  };
  if ($('#original')) $('#original').onclick = async () => {
    if (!confirm('Descartar o que você mudou e voltar ao texto original deste capítulo?')) return;
    try { await apagar('capitulos', id); sujo = false; localStorage.removeItem('cap:' + id); await recarregarLivros(); location.hash = '#historia/cap/' + id; }
    catch (e) { aviso('Erro: ' + e.message); }
  };

  return () => {
    window.removeEventListener('keydown', atalho); window.removeEventListener('beforeunload', antesDeSair);
    if (sujo) { reservar(); gravar().then(recarregarLivros); }
  };
}

// ================================================================ livro (título e resumo)
function formLivro(el) {
  const l = limpo(structuredClone(livro()));
  el.innerHTML = `<div class="miolo" style="max-width:820px">
    <a class="apagado" href="#historia">← O Livro</a>
    <h1 style="margin:10px 0 18px">O livro</h1>
    <form class="grade g2" id="form">
      <label class="campo" style="grid-column:1/-1">Título<input name="titulo" value="${esc(l.titulo || '')}" required></label>
      <label class="campo">Subtítulo<input name="subtitulo" value="${esc(l.subtitulo || '')}"></label>
      <label class="campo">Anos em que se passa<input name="anos" value="${esc(l.anos || '')}"></label>
      <label class="campo" style="grid-column:1/-1">Do que trata<textarea name="resumo" style="min-height:120px">${esc(l.resumo || '')}</textarea></label>
      <div class="barra-ferr" style="grid-column:1/-1"><button class="botao ouro" type="submit">Salvar</button></div>
    </form></div>`;
  const f = el.querySelector('#form');
  f.onsubmit = async e => { e.preventDefault();
    try { await salvar('livros', { ...l, ...Object.fromEntries(new FormData(f)) }); await recarregarLivros(); aviso('Livro salvo.'); location.hash = '#historia'; }
    catch (err) { aviso('Não salvou: a API está no ar? · ' + err.message); } };
}
