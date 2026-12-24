// Militares de 2040: comparação entre as potências e a ficha de cada força.
//   #militar                         comparação
//   #militar/<forca>[/<vista>]       geral | unidades | equipamentos | bases | patentes
//   #militar/<forca>/unidade/<id>    ficha da unidade
import { M, G, PERS, idx, esc, fmt, compacto, projetar } from './dados.js';
import { brasaoSVG, insigniaSVG } from './brasao.js';
import { retratoSVG } from './retrato.js';

const VISTAS = { geral: 'Visão geral', unidades: 'Unidades', equipamentos: 'Equipamentos', bases: 'Bases', patentes: 'Patentes' };
const ICONE = { naval: '⚓', aerea: '✈', exercito: '▲', comando: '★', espacial: '🚀', escola: '◆', porto: '⚓' };

export function montar(el, args) {
  const f = idx.forca.get(args[0]);
  const topo = `<div class="forcas-lista"><a class="forca-bot ${!f ? 'ativa' : ''}" href="#militar"><span style="padding:0 6px">⚖</span>Comparar</a>
    ${M.forcas.map(x => `<a class="forca-bot ${f?.id === x.id ? 'ativa' : ''}" href="#militar/${x.id}">${brasaoSVG(x.brasao, 26)}${esc(x.pais)}</a>`).join('')}</div>`;
  if (!f) return comparar(el, topo);
  if (args[1] === 'unidade' && idx.unidade.has(args[2])) return unidade(el, topo, f, idx.unidade.get(args[2]));
  const vista = VISTAS[args[1]] ? args[1] : 'geral';
  el.innerHTML = `<div class="miolo">${topo}
    <div style="display:flex;gap:18px;align-items:center">${brasaoSVG(f.brasao, 84, { fita: true })}
      <div><div class="rotulo">${esc(f.pais)} · ${esc(f.sigla)}</div><h1 style="margin:4px 0">${esc(f.nome)}</h1><div class="suave" style="font-style:italic;font-family:var(--serifa)">“${esc(f.lema)}”</div></div></div>
    <nav class="sub-abas">${Object.entries(VISTAS).map(([k, v]) => `<a href="#militar/${f.id}/${k}" class="${k === vista ? 'ativa' : ''}">${v}</a>`).join('')}</nav>
    <div id="corpo"></div></div>`;
  const corpo = el.querySelector('#corpo');
  ({ geral, unidades, equipamentos, bases, patentes })[vista](corpo, f);
}

function comparar(el, topo) {
  const F = M.forcas;
  const linha = (rot, campo, fmtf = fmt, cor = f => f.cor) => {
    const max = Math.max(...F.map(f => f[campo] || 0)) || 1;
    return `<div class="painel"><span class="rotulo">${rot}</span>${[...F].sort((a, b) => (b[campo] || 0) - (a[campo] || 0)).map(f => `<div class="comp-linha">
      <a href="#militar/${f.id}" style="color:var(--tinte)">${esc(f.pais)}</a>
      <div style="background:var(--superficie-3);border-radius:3px"><div class="barra-h" style="width:${Math.max(0.6, 100 * (f[campo] || 0) / max)}%;background:${cor(f)}"></div></div>
      <span class="num" style="text-align:right">${fmtf(f[campo])}</span></div>`).join('')}</div>`;
  };
  const pe = idx.forca.get('PE'), br = idx.forca.get('BR');
  el.innerHTML = `<div class="miolo">${topo}
    <div class="rotulo">Dezembro de 2040 · projeções de ficção</div>
    <h1 style="margin:6px 0 8px">Quem tem o quê</h1>
    <p class="suave" style="max-width:780px">Duas nações em armas: a República passou de 1 milhão de soldados, o Brasil chegou a 2 milhões. O Brasil tem o dobro de gente e quase quatro vezes o orçamento; Pernambuco tem os drones, as ferrovias e as fábricas espalhadas.</p>
    <section class="secao grade g2">
      ${linha('Orçamento de defesa (US$ bi)', 'orcamento_usd_bi', v => fmt(v))}
      ${linha('Militares na ativa', 'efetivo_ativo', compacto)}
      ${linha('Gasto em % do PIB', 'pct_pib', v => String(v).replace('.', ',') + '%')}
    </section>
    <section class="secao"><h2>Frente a frente no rio <span class="rotulo">Pernambuco × Brasil</span></h2>
      <div class="painel"><table class="tab"><tr><th></th><th class="n">República de Pernambuco</th><th class="n">Brasil</th><th class="n">razão</th></tr>
        ${[['Orçamento (US$ bi)', 'orcamento_usd_bi'], ['Militares na ativa', 'efetivo_ativo'], ['Reserva', 'reserva']].map(([r, c]) => `<tr><td>${r}</td><td class="n">${fmt(pe[c])}</td><td class="n">${fmt(br[c])}</td><td class="n">1 : ${(br[c] / pe[c]).toFixed(1).replace('.', ',')}</td></tr>`).join('')}
        ${cruzar(pe, br).map(([cat, a, b]) => `<tr><td>${esc(cat)}</td><td class="n">${fmt(a)}</td><td class="n">${fmt(b)}</td><td class="n">${a && b ? razao(a, b) : '—'}</td></tr>`).join('')}
      </table></div></section>
    <section class="secao"><h2>Quartéis e bases</h2><div class="mini-mundo">${mundo(F.flatMap(f => f.bases.map(b => ({ ...b, cor: f.cor, pais: f.pais }))))}</div></section>
    <section class="secao"><h2>Doutrina</h2><div class="grade auto">${F.map(f => `<a class="painel" href="#militar/${f.id}" style="color:var(--tinte)">
      <div style="display:flex;gap:10px;align-items:center">${brasaoSVG(f.brasao, 40)}<h3>${esc(f.pais)}</h3></div><p class="suave" style="font-size:13px;margin-bottom:0">${esc(f.doutrina)}</p></a>`).join('')}</div></section>
  </div>`;
}

// soma equipamentos por categoria para comparar duas forças
function cruzar(a, b) {
  const soma = f => f.equipamentos.reduce((m, e) => (m[e.cat] = (m[e.cat] || 0) + e.qtd, m), {});
  const A = soma(a), B = soma(b);
  return [...new Set([...Object.keys(A), ...Object.keys(B)])].map(c => [c, A[c] || 0, B[c] || 0]);
}

function geral(el, f) {
  const gente = PERS.filter(p => p.unidade && idx.unidade.get(p.unidade)?.forca === f.id);
  el.innerHTML = `<div class="grade g4">
      <div class="painel cifra"><b>US$ ${fmt(f.orcamento_usd_bi)} bi</b><span>orçamento · ${String(f.pct_pib).replace('.', ',')}% do PIB</span></div>
      <div class="painel cifra"><b>${compacto(f.efetivo_ativo)}</b><span>na ativa</span></div>
      <div class="painel cifra"><b>${compacto(f.reserva)}</b><span>na reserva</span></div>
      <div class="painel cifra"><b>${f.ogivas ? fmt(f.ogivas) : 'nenhuma'}</b><span>ogivas nucleares</span></div></div>
    <section class="secao grade g2">
      <div class="painel faixa"><span class="rotulo">Doutrina</span><p style="margin:0;font:16px/1.6 var(--serifa)">${esc(f.doutrina)}</p></div>
      <div class="painel"><span class="rotulo">Relações</span>${Object.entries(f.relacoes || {}).map(([id, t]) => `<div style="padding:6px 0;border-bottom:1px solid var(--linha)"><b>${esc(M.paises[id]?.nome || id)}</b><br><span class="suave" style="font-size:13px">${esc(t)}</span></div>`).join('')}</div>
    </section>
    <section class="secao"><h2>Ramos</h2><div class="grade auto">${f.ramos.map(r => `<div class="painel" style="display:flex;gap:12px">${brasaoSVG(r.brasao, 54)}<div>
      <h3>${esc(r.nome)}</h3><div class="num apagado">${esc(r.sigla)} · ${fmt(r.efetivo)}</div>${r.lema ? `<div class="suave" style="font-style:italic;font-family:var(--serifa);margin:2px 0 4px">“${esc(r.lema)}”</div>` : ''}<div class="suave" style="font-size:13px">${esc(r.resumo)}</div></div></div>`).join('')}</div></section>
    ${gente.length ? `<section class="secao"><h2>Personagens nesta força</h2><div class="elenco">${gente.map(p => `<a class="cartao-p" href="#personagens/${p.id}">${retratoSVG(p, 60)}<div><div class="nome">${esc(p.nome)}</div><div class="oficio">${esc(idx.unidade.get(p.unidade).nome)}</div></div></a>`).join('')}</div></section>` : ''}`;
}

function unidades(el, f) {
  // organograma simples: unidades sem pai no topo, filhas embaixo
  const filhos = id => f.unidades.filter(u => u.pai === id);
  const no = (u, n = 0) => `<div style="margin-left:${n * 26}px;margin-top:8px"><a class="unidade-cartao" href="#militar/${f.id}/unidade/${u.id}">${brasaoSVG(u.brasao, 46)}
    <div style="flex:1"><b>${esc(u.nome)}</b> <span class="tag">${esc(u.tipo)}</span><div class="apagado" style="font-size:12.5px">${esc(u.ramo)} · ${esc(u.sede)} · ${fmt(u.efetivo)}</div>
    ${u.nota ? `<div class="suave" style="font-size:13px">${esc(u.nota)}</div>` : ''}</div></a>${filhos(u.id).map(c => no(c, n + 1)).join('')}</div>`;
  el.innerHTML = `<div class="grade" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);align-items:start">
    <div>${f.unidades.filter(u => !u.pai).map(u => no(u)).join('')}</div>
    <div class="painel" style="position:sticky;top:10px"><span class="rotulo">Brasões</span><div style="display:flex;flex-wrap:wrap;gap:10px">
      ${f.unidades.map(u => `<a href="#militar/${f.id}/unidade/${u.id}" title="${esc(u.nome)}">${brasaoSVG(u.brasao, 58, { fita: !!u.brasao.texto })}</a>`).join('')}</div></div></div>`;
}

function equipamentos(el, f) {
  const cats = [...new Set(f.equipamentos.map(e => e.cat))];
  el.innerHTML = `<div class="grade auto">${cats.map(c => `<div class="painel"><span class="rotulo">${esc(c)}</span>
    ${f.equipamentos.filter(e => e.cat === c).map(e => `<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--linha)">
      <div><b>${esc(e.nome)}</b>${e.nota ? `<div class="suave" style="font-size:12.5px">${esc(e.nota)}</div>` : ''}</div><span class="num" style="font-size:18px;color:var(--ouro)">${fmt(e.qtd)}</span></div>`).join('')}</div>`).join('')}</div>
    <p class="apagado" style="font-size:12px;margin-top:14px">Números de 2040 inventados a partir das encomendas e programas conhecidos até 2026.</p>`;
}

function bases(el, f) {
  el.innerHTML = `<div class="mini-mundo">${mundo(f.bases.map(b => ({ ...b, cor: f.cor, pais: f.pais })), f.id === 'PE' || f.id === 'BR')}</div>
    <div class="painel" style="margin-top:14px"><table class="tab"><tr><th>Base</th><th>Tipo</th><th>Nota</th></tr>
    ${f.bases.map(b => `<tr><td>${ICONE[b.tipo] || ''} ${esc(b.nome)}</td><td>${esc(b.tipo)}</td><td class="suave">${esc(b.nota)}</td></tr>`).join('')}</table></div>`;
}

function patentes(el, f) {
  el.innerHTML = `<div class="grade auto">${f.patentes.map(p => `<div class="painel" style="display:flex;gap:12px;align-items:center">${insigniaSVG(p, f.cor, 44)}
    <div><b>${esc(p.nome)}</b><div class="apagado" style="font-size:12px">${p.grupo}</div></div></div>`).join('')}</div>`;
}

function unidade(el, topo, f, u) {
  const pai = u.pai ? idx.unidade.get(u.pai) : null;
  const filhas = f.unidades.filter(x => x.pai === u.id);
  const gente = PERS.filter(p => p.unidade === u.id);
  el.innerHTML = `<div class="miolo">${topo}<a href="#militar/${f.id}/unidades" class="apagado">← ${esc(f.nome)}</a>
    <div style="display:flex;gap:22px;align-items:center;margin:14px 0">${brasaoSVG(u.brasao, 130, { fita: true })}
      <div><div class="rotulo">${esc(f.pais)} · ${esc(u.ramo)} · ${esc(u.tipo)}</div><h1 style="margin:6px 0">${esc(u.nome)}</h1>
      <div class="suave">${esc(u.sede)} · <span class="num">${fmt(u.efetivo)}</span> militares</div>
      ${pai ? `<div style="margin-top:6px">Subordinada a <a href="#militar/${f.id}/unidade/${pai.id}">${esc(pai.nome)}</a></div>` : ''}</div></div>
    ${u.nota ? `<p style="font:17px/1.6 var(--serifa);max-width:760px">${esc(u.nota)}</p>` : ''}
    ${filhas.length ? `<section class="secao"><h2>Subordinadas</h2><div class="grade auto">${filhas.map(x => `<a class="unidade-cartao" href="#militar/${f.id}/unidade/${x.id}">${brasaoSVG(x.brasao, 44)}<div><b>${esc(x.nome)}</b><div class="apagado">${fmt(x.efetivo)}</div></div></a>`).join('')}</div></section>` : ''}
    ${gente.length ? `<section class="secao"><h2>Quem serve aqui</h2><div class="elenco">${gente.map(p => `<a class="cartao-p" href="#personagens/${p.id}">${retratoSVG(p, 64)}<div><div class="nome">${esc(p.nome)}</div><div class="oficio">${esc(p.oficio)}</div></div></a>`).join('')}</div></section>` : ''}
    <section class="secao"><h2>Onde fica</h2><div class="mini-mundo">${mundo([{ nome: u.nome, lon: u.lon, lat: u.lat, cor: f.cor, tipo: 'comando', nota: u.sede }], u.lon > -52 && u.lon < -30 && u.lat > -20 && u.lat < 2)}</div></section>
  </div>`;
}

// mini mapa (mundo ou Nordeste) com pontos
function mundo(pontos, regiao = false) {
  const mp = regiao ? G.regiao : G.mundo;
  const P = (lon, lat) => projetar(mp, lon, lat);
  const terra = regiao
    ? Object.values(mp.estados_br).map(d => `<path d="${d}" fill="#173a2a" stroke="#2f6b4d" stroke-width=".5"/>`).join('') + `<path d="${mp.republica}" fill="#1d4ed866" stroke="#f5c542" stroke-width="1.6"/><path d="${mp.rio}" fill="none" stroke="#7dd3fc" stroke-width="2"/>`
    : mp.paises.map(p => `<path d="${p.d}" fill="${p.iso === 'PER_PE' ? '#1d4ed8' : p.iso === 'BRA' ? '#1f7a46' : '#16263f'}" stroke="#2c4670" stroke-width=".3"/>`).join('');
  const r = regiao ? 7 : 4.2;
  const pts = pontos.map(b => { const [x, y] = P(b.lon, b.lat); return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="${r}" fill="${b.cor}" stroke="#050b16" stroke-width="1"/><title>${esc(b.pais || '')} · ${esc(b.nome)}${b.nota ? ': ' + esc(b.nota) : ''}</title></g>`; }).join('');
  const rot = regiao ? pontos.map(b => { const [x, y] = P(b.lon, b.lat); return `<text x="${x + 10}" y="${y + 4}" class="rot-mapa">${esc(b.nome)}</text>`; }).join('') : '';
  return `<svg viewBox="0 0 ${mp.largura} ${mp.altura}">${terra}${pts}${rot}</svg>`;
}

// 1 : x quando o Brasil tem mais, x : 1 quando Pernambuco tem mais
function razao(a, b) { const r = b >= a ? b / a : a / b, t = r.toFixed(1).replace('.', ','); return b >= a ? '1 : ' + t : t + ' : 1'; }
