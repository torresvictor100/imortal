// Personagens: galeria por país, ficha (macro → micro, economia, segredo, conexões), rede de relações e criar/editar.
//   #personagens              galeria
//   #personagens/<id>         ficha
//   #personagens/<id>/editar  editar (ou #personagens/novo)
import { M, PERS, idx, esc, fmt, pais, salvar, apagar, aviso, recarregarPersonagens, EDICAO } from './dados.js';
import { retratoSVG } from './retrato.js';
import { brasaoSVG } from './brasao.js';

const ORDEM = ['PE', 'BR', 'US', 'UA', 'CN', 'RU', 'IN', 'FR', 'GB'];
const PAPEL = { protagonista: 0, antagonista: 1, coadjuvante: 2 };

export function montar(el, args) {
  if (!EDICAO && (args[0] === 'novo' || args[1] === 'editar')) { location.replace(args[0] === 'novo' ? '#personagens' : '#personagens/' + args[0]); return; }
  if (args[0] === 'novo') return editar(el, null);
  if (args[0] && args[1] === 'editar') return editar(el, idx.pers.get(args[0]));
  if (args[0] && idx.pers.has(args[0])) return ficha(el, idx.pers.get(args[0]));
  galeria(el);
}

function galeria(el) {
  const grupos = ORDEM.map(id => [id, PERS.filter(p => p.pais === id).sort((a, b) => (PAPEL[a.papel] ?? 3) - (PAPEL[b.papel] ?? 3))]).filter(g => g[1].length);
  el.innerHTML = `<div class="miolo">
    <div style="display:flex;align-items:end;gap:14px;flex-wrap:wrap">
      <div><div class="rotulo">${PERS.length} personagens</div><h1 style="margin-top:6px">Elenco de 2040</h1></div>
      ${EDICAO ? `<a class="botao ouro" href="#personagens/novo" style="margin-left:auto">+ Criar personagem</a>` : ''}
    </div>
    <p class="suave" style="max-width:760px">Todos saem de cinco anos de guerra: na ficha, <b>como o mundo o afeta</b> liga a guerra, a paz por assinar, a água, a base e o porto à vida da pessoa, e <b>de onde vem o dinheiro</b> mostra o que ela tem a perder.</p>
    <section class="secao"><h2>Rede de relações</h2><div class="painel rede" id="rede"></div></section>
    ${grupos.map(([id, ps]) => `<section class="secao"><h2><span style="color:${pais(id).cor}">■</span> ${esc(pais(id).nome)} <span class="rotulo">${ps.length}</span></h2>
      <div class="elenco">${ps.map(cartao).join('')}</div></section>`).join('')}
  </div>`;
  el.querySelector('#rede').innerHTML = rede(PERS);
}

const cartao = p => `<a class="cartao-p" href="#personagens/${p.id}">${retratoSVG(p, 72)}<div>
  ${p.papel !== 'coadjuvante' ? `<span class="tag ${p.papel === 'protagonista' ? 'prot' : 'anta'}">${p.papel}</span>` : ''}${p.editado ? ' <span class="tag">seu</span>' : ''}
  <div class="nome">${esc(p.nome)}</div><div class="oficio">${esc(p.oficio)}</div><div class="apagado" style="font-size:11.5px">${esc(p.cidade || '')}${p.idade_bio ? ' · ' + p.idade_bio + ' anos' : ''}</div></div></a>`;

// rede: países em setores de um círculo, conexões como arcos
function rede(lista, foco) {
  const W = 1000, H = 560, cx = W / 2, cy = H / 2, R = 230;
  const ord = [...lista].sort((a, b) => ORDEM.indexOf(a.pais) - ORDEM.indexOf(b.pais));
  const pos = new Map(ord.map((p, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / ord.length; return [p.id, { x: cx + R * 1.7 * Math.cos(a), y: cy + R * Math.sin(a), a }]; }));
  const COR = { amizade: '#22c55e', namoro: '#f472b6', pai: '#22c55e', filha: '#22c55e', lealdade: '#22c55e', inimigo: '#e23b3b', adversário: '#e23b3b', adversária: '#e23b3b', rival: '#f97316', tensão: '#f97316', desconfiança: '#f97316' };
  const L = [];
  const vistos = new Set();
  for (const p of ord) for (const c of p.conexoes || []) {
    const a = pos.get(p.id), b = pos.get(c.id); if (!a || !b) continue;
    const ch = [p.id, c.id].sort().join('|'); if (vistos.has(ch)) continue; vistos.add(ch);
    const real = !foco || p.id === foco || c.id === foco;
    L.push(`<path d="M${a.x} ${a.y} Q${cx} ${cy} ${b.x} ${b.y}" fill="none" stroke="${COR[c.tipo] || '#7dd3fc'}" stroke-width="${real ? 1.6 : 0.6}" opacity="${real ? .75 : .15}"><title>${esc(p.nome)} → ${esc(idx.pers.get(c.id)?.nome)}: ${esc(c.tipo)}${c.nota ? '. ' + esc(c.nota) : ''}</title></path>`);
  }
  for (const p of ord) { const q = pos.get(p.id), cor = pais(p.pais).cor, dir = Math.cos(q.a) >= 0;
    L.push(`<a href="#personagens/${p.id}"><circle cx="${q.x}" cy="${q.y}" r="${p.id === foco ? 9 : 6}" fill="${cor}" stroke="${p.papel === 'protagonista' ? '#f5c542' : p.papel === 'antagonista' ? '#e23b3b' : '#050b16'}" stroke-width="2.4"/>
      <text x="${q.x + (dir ? 12 : -12)}" y="${q.y + 4}" text-anchor="${dir ? 'start' : 'end'}" class="rot-mapa" style="font-size:12.5px">${esc(p.nome)}</text></a>`); }
  return `<svg viewBox="-170 0 ${W + 340} ${H}">${L.join('')}</svg>
    <div class="barra-ferr" style="font-size:12px">${[['#22c55e', 'afeto e lealdade'], ['#f472b6', 'namoro'], ['#e23b3b', 'inimigo'], ['#f97316', 'rival e tensão'], ['#7dd3fc', 'contato, chefe e outros']].map(([c, t]) => `<span class="chip"><span class="bola" style="background:${c}"></span>${t}</span>`).join('')}</div>`;
}

function ficha(el, p) {
  const u = p.unidade ? idx.unidade.get(p.unidade) : null;
  const ec = p.economia || {};
  const de = (p.conexoes || []).map(c => ({ ...c, p: idx.pers.get(c.id) })).filter(c => c.p);
  const para = PERS.filter(o => o.id !== p.id && (o.conexoes || []).some(c => c.id === p.id) && !de.some(d => d.id === o.id))
    .map(o => ({ ...o.conexoes.find(c => c.id === p.id), p: o, volta: true }));
  el.innerHTML = `<div class="miolo">
    <a href="#personagens" class="apagado">← Elenco</a>
    <div class="ficha-topo" style="margin-top:14px">
      <div>${retratoSVG(p, 220)}
        <div class="barra-ferr" style="margin-top:10px">${EDICAO ? `<a class="botao" href="#personagens/${p.id}/editar">Editar</a>` : ''}<a class="botao fantasma" href="#mapa">No mapa</a></div></div>
      <div>
        <div class="barra-ferr"><span class="chip"><span class="bola" style="background:${pais(p.pais).cor}"></span>${esc(pais(p.pais).nome)}</span>
          ${p.papel !== 'coadjuvante' ? `<span class="tag ${p.papel === 'protagonista' ? 'prot' : 'anta'}">${esc(p.papel)}</span>` : '<span class="tag">coadjuvante</span>'}${p.editado ? '<span class="tag">editado por você</span>' : ''}</div>
        <h1 style="margin:8px 0 2px">${esc(p.nome)}</h1>
        <div class="suave" style="font-size:16px">${esc(p.oficio)} · ${p.idade_bio} anos · ${esc(p.cidade || '')}</div>
        <p style="font:17px/1.6 var(--serifa);margin:14px 0">${esc(p.resumo || '')}</p>
        ${p.retrato_falado ? `<div class="citacao">${esc(p.retrato_falado)}</div>` : ''}
        ${(p.tracos || []).length ? `<div class="barra-ferr" style="margin-top:12px">${p.tracos.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
      </div>
    </div>
    <section class="secao grade g3">
      <div class="painel faixa"><span class="rotulo">O que quer</span>${esc(p.quer || '—')}</div>
      <div class="painel"><span class="rotulo">Do que tem medo</span>${esc(p.medo || '—')}</div>
      <div class="painel"><span class="rotulo">Segredo · clique para ver</span><div class="segredo">${esc(p.segredo || 'Nenhum, que se saiba.')}</div></div>
    </section>
    <section class="secao grade g2">
      <div class="painel"><span class="rotulo">Como o mundo de 2040 o afeta</span><p style="margin:0">${esc(p.macro || '—')}</p></div>
      <div class="painel"><span class="rotulo">De onde vem o dinheiro</span>
        <dl class="par"><dt>Classe</dt><dd>${esc(ec.classe || '—')}</dd><dt>Renda/mês</dt><dd class="num">${ec.renda_mensal ? esc(ec.moeda) + ' ' + fmt(ec.renda_mensal) : '—'}</dd>
        <dt>Patrimônio</dt><dd>${esc(ec.patrimonio || '—')}</dd></dl>${ec.nota ? `<p class="suave" style="margin-bottom:0">${esc(ec.nota)}</p>` : ''}</div>
    </section>
    ${u ? `<section class="secao"><h2>Unidade</h2><a class="unidade-cartao" href="#militar/${u.forca}/unidade/${u.id}">${brasaoSVG(u.brasao, 64, { fita: true })}<div>
      <h3>${esc(u.nome)}</h3><div class="suave">${esc(u.sede)} · ${fmt(u.efetivo)} militares</div><div class="apagado">${esc(u.nota)}</div></div></a></section>` : ''}
    <section class="secao"><h2>Conexões <span class="rotulo">${de.length + para.length}</span></h2>
      <div class="grade g2">${[...de, ...para].map(c => `<a class="cartao-p" href="#personagens/${c.p.id}">${retratoSVG(c.p, 56)}<div>
        <span class="tag">${esc(c.tipo)}${c.volta ? ' (de lá)' : ''}</span><div class="nome">${esc(c.p.nome)}</div><div class="oficio">${esc(c.nota || c.p.oficio)}</div></div></a>`).join('') || '<span class="apagado">Ninguém ainda.</span>'}</div>
      <div class="painel rede" style="margin-top:14px">${rede(PERS, p.id)}</div></section>
  </div>`;
  el.querySelector('.segredo').onclick = e => e.currentTarget.classList.toggle('aberto');
}

// ---------- criar / editar ----------
const CAMPOS = [
  ['nome', 'Nome'], ['oficio', 'Ofício'], ['cidade', 'Cidade'], ['idade_bio', 'Idade', 'number'],
  ['resumo', 'Quem é', 'area'], ['retrato_falado', 'Retrato falado (aparência)', 'area'], ['quer', 'O que quer', 'area'], ['medo', 'Do que tem medo', 'area'],
  ['segredo', 'Segredo', 'area'], ['macro', 'Como o mundo de 2040 o afeta', 'area'],
];
function editar(el, p) {
  const novo = !p;
  p = p ? structuredClone(p) : { id: 'meu-' + Date.now().toString(36), povo: 'H', pais: 'PE', papel: 'coadjuvante', idade_bio: 30, genero: 'f', estilo_cabelo: 'curto', roupa: 'tunica', conexoes: [], tracos: [], economia: {} };
  const cidades = M.cidades;
  el.innerHTML = `<div class="miolo"><a href="${novo ? '#personagens' : '#personagens/' + p.id}" class="apagado">← voltar</a>
    <h1 style="margin:10px 0 18px">${novo ? 'Novo personagem' : 'Editar ' + esc(p.nome)}</h1>
    <div class="grade" style="grid-template-columns:240px 1fr;align-items:start">
      <div class="painel" style="position:sticky;top:10px"><div id="prev"></div><p class="apagado" style="font-size:12px">O retrato muda com o nome, o país, a idade, a pele, o cabelo e a roupa.</p></div>
      <form class="grade g2" id="form">
        <label class="campo">País<select name="pais">${ORDEM.map(id => `<option value="${id}" ${p.pais === id ? 'selected' : ''}>${esc(pais(id).nome)}</option>`).join('')}</select></label>
        <label class="campo">Papel<select name="papel">${['coadjuvante', 'protagonista', 'antagonista'].map(x => `<option ${p.papel === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        ${CAMPOS.map(([k, t, tipo]) => tipo === 'area' ? `<label class="campo" style="grid-column:1/-1">${t}<textarea name="${k}">${esc(p[k] || '')}</textarea></label>`
          : `<label class="campo">${t}<input name="${k}" type="${tipo || 'text'}" value="${esc(p[k] ?? '')}"></label>`).join('')}
        <label class="campo">Onde vive no mapa<select name="lugar"><option value="">(perto da cidade escrita)</option>${cidades.map((c, i) => `<option value="${i}" ${c.lon === p.lon && c.lat === p.lat ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
        <label class="campo">Unidade militar<select name="unidade"><option value="">nenhuma</option>${M.forcas.map(f => `<optgroup label="${esc(f.pais)}">${f.unidades.map(u => `<option value="${u.id}" ${p.unidade === u.id ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="campo">Gênero (retrato)<select name="genero"><option value="f" ${p.genero === 'f' ? 'selected' : ''}>feminino</option><option value="m" ${p.genero === 'm' ? 'selected' : ''}>masculino</option></select></label>
        <label class="campo">Roupa<select name="roupa">${['farda', 'trabalho', 'jaleco', 'nobre', 'aventura', 'tunica', 'manto'].map(x => `<option ${p.roupa === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="campo">Pele<input name="pele" type="color" value="${p.pele || '#a56d4a'}"></label>
        <label class="campo">Cabelo<input name="cabelo" type="color" value="${p.cabelo || '#16110e'}"></label>
        <label class="campo">Penteado<select name="estilo_cabelo">${['curto', 'penteado', 'longo', 'tranca', 'franja', 'coque', 'raspado', 'cacheado', 'careca'].map(x => `<option ${p.estilo_cabelo === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="campo">Traços (separados por vírgula)<input name="tracos" value="${esc((p.tracos || []).join(', '))}"></label>
        <label class="campo">Classe social<input name="classe" value="${esc(p.economia?.classe || '')}"></label>
        <label class="campo">Renda por mês<input name="renda" type="number" value="${p.economia?.renda_mensal ?? ''}"></label>
        <label class="campo" style="grid-column:1/-1">Conexões (uma por linha: id-do-personagem | tipo | nota)<textarea name="conexoes">${esc((p.conexoes || []).map(c => [c.id, c.tipo, c.nota].join(' | ')).join('\n'))}</textarea>
          <span class="apagado">ids: ${PERS.map(x => x.id).join(', ')}</span></label>
        <div style="grid-column:1/-1" class="barra-ferr"><button class="botao ouro" type="submit">Salvar</button>
          ${!novo && p.editado ? `<button class="botao" type="button" id="desfazer">${p.canonico ? 'Voltar ao original' : 'Apagar'}</button>` : ''}</div>
      </form></div></div>`;
  const form = el.querySelector('#form'), prev = el.querySelector('#prev');
  const ler = () => {
    const f = Object.fromEntries(new FormData(form));
    const q = { ...p, ...f, idade_bio: +f.idade_bio || p.idade_bio, civ: f.pais, tracos: f.tracos.split(',').map(s => s.trim()).filter(Boolean),
      economia: { ...p.economia, classe: f.classe, renda_mensal: +f.renda || null, moeda: p.economia?.moeda || ({ PE: 'L$', BR: 'R$', GB: '£' }[f.pais] || 'US$') },
      conexoes: f.conexoes.split('\n').map(l => l.split('|').map(s => s.trim())).filter(c => c[0] && idx.pers.has(c[0])).map(([id, tipo, nota]) => ({ id, tipo: tipo || 'contato', nota: nota || '' })) };
    if (f.lugar !== '') { const c = M.cidades[+f.lugar]; q.lon = c.lon; q.lat = c.lat; if (!q.cidade) q.cidade = c.nome; }
    for (const k of ['lugar', 'classe', 'renda']) delete q[k];
    if (!q.unidade) delete q.unidade;
    return q;
  };
  const atualizar = () => { prev.innerHTML = retratoSVG(ler(), 200); };
  form.addEventListener('input', atualizar); atualizar();
  form.onsubmit = async e => {
    e.preventDefault();
    const q = ler(); delete q.editado;
    if (!q.nome) return aviso('Falta o nome.');
    try { await salvar('personagens', q); await recarregarPersonagens(); aviso('Salvo.'); location.hash = '#personagens/' + q.id; }
    catch (err) { aviso('Não salvou: a API está no ar? (docker compose up -d) · ' + err.message); }
  };
  el.querySelector('#desfazer')?.addEventListener('click', async () => {
    try { await apagar('personagens', p.id); await recarregarPersonagens(); aviso(p.canonico ? 'Voltou ao original.' : 'Apagado.'); location.hash = p.canonico ? '#personagens/' + p.id : '#personagens'; }
    catch (err) { aviso('Erro: ' + err.message); }
  });
}
