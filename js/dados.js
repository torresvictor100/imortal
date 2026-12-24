// O mundo de 2040 carregado uma vez, mais os personagens que você criou ou editou (API).
export let M = null;          // mundo.json
export let G = null;          // geo.json
export const idx = {};        // civ (países, para o retrato), forca, unidade, pers
export let PERS = [];         // canônicos + seus (os seus substituem pelo id)
export let LIVROS = [];       // livros da coleção (canônicos + os que você criou ou editou)
export let CAPS = [];         // capítulos e contos (idem)

export async function carregar() {
  const [m, g] = await Promise.all([fetch('dados/mundo.json').then(r => r.json()), fetch('dados/geo.json').then(r => r.json())]);
  M = m; G = g;
  idx.civ = new Map(Object.entries(M.paises).map(([id, p]) => [id, { id, ...p }]));
  idx.forca = new Map(M.forcas.map(f => [f.id, f]));
  idx.unidade = new Map();
  for (const f of M.forcas) for (const u of f.unidades) idx.unidade.set(u.id, { ...u, forca: f.id });
  await Promise.all([recarregarPersonagens(), recarregarLivros()]);
}

export async function recarregarPersonagens() {
  let meus = [];
  try { meus = await listar('personagens'); } catch { /* sem API: só os canônicos */ }
  const mapa = new Map(M.personagens.map(p => [p.id, p]));
  for (const p of meus) mapa.set(p.id, { ...mapa.get(p.id), ...p, editado: true });
  PERS = [...mapa.values()];
  idx.pers = new Map(PERS.map(p => [p.id, p]));
}

// a coleção: o que você salvou pela API substitui o original pelo id; 'apagado: true' esconde um original
export async function recarregarLivros() {
  const juntar = async (col, base) => {
    let meus = [];
    try { meus = await listar(col); } catch { /* sem API: só os originais */ }
    const mapa = new Map(base.map(x => [x.id, x]));
    for (const x of meus) mapa.set(x.id, { ...mapa.get(x.id), ...x, editado: true, original: mapa.get(x.id) || null });
    return [...mapa.values()].filter(x => !x.apagado);
  };
  [LIVROS, CAPS] = await Promise.all([juntar('livros', M.livros || []), juntar('capitulos', M.capitulos || [])]);
  LIVROS.sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99));
  CAPS.sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99));
}

export const pais = id => idx.civ.get(id) || { nome: id, cor: '#94a3b8' };

// ---------- formatação ----------
const nf = new Intl.NumberFormat('pt-BR');
const nf1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
export const fmt = n => n == null ? '—' : nf.format(n);
export const fmt1 = n => n == null ? '—' : nf1.format(n);
export function compacto(n) {
  if (n == null) return '—';
  if (n >= 1e6) return nf1.format(n / 1e6) + ' mi';
  if (n >= 1e3) return nf1.format(n / 1e3) + ' mil';
  return nf.format(n);
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export function aviso(msg) {
  const el = h(`<div class="aviso">${esc(msg)}</div>`);
  document.body.append(el); setTimeout(() => el.remove(), 3200);
}

// ---------- projeção (mesma do mundo/geo.py) ----------
export function projetar(mapa, lon, lat) {
  const p = mapa.proj;
  return [(lon - p.lon0) * p.k * p.s, (p.lat1 - lat) * p.s];
}

// ---------- API (personagens que você cria) ----------
// Site publicado: só leitura. Nada de criar ou editar pela página (as mudanças são feitas no código, em mundo/*.py).
export const EDICAO = false;
export async function listar(colecao) {
  const r = await fetch(`api/${colecao}`);
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
export async function salvar(colecao, item) {
  if (!EDICAO) throw new Error('site só de leitura');
  const r = await fetch(`api/${colecao}/${encodeURIComponent(item.id)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}
export async function apagar(colecao, id) {
  if (!EDICAO) throw new Error('site só de leitura');
  const r = await fetch(`api/${colecao}/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!r.ok) throw new Error(r.status);
}
