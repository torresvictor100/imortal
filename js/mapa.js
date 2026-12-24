// Mapa de 2040. Três vistas (Nordeste, América do Sul, mundo) e camadas: províncias, estados do Brasil, rio,
// ferrovias, cidades, lugares da crise, bases e unidades militares de cada país e onde vive cada personagem.
// Arrastar move, roda do mouse dá zoom; clicar em qualquer coisa abre a ficha ao lado.
import { M, G, PERS, idx, esc, fmt, pais, projetar } from './dados.js';
import { retratoSVG } from './retrato.js';
import { brasaoSVG } from './brasao.js';

const VISTAS = { regiao: 'Nordeste', sul: 'América do Sul', mundo: 'Mundo' };
const CAMADAS = { provincias: 'Províncias', estados: 'Estados do Brasil', rio: 'Rio São Francisco', rodovias: 'Rodovias', ferrovias: 'Ferrovias', fabricas: 'Fábricas militares', cidades: 'Cidades', crise: 'Linha do armistício', bases: 'Bases', unidades: 'Unidades', pessoas: 'Personagens' };
const COR_FERROVIA = { guerra: '#fb923c', transnordestina: '#f5c542', urbana: '#e879f9' };
const NOME_FERROVIA = { guerra: 'Plano Ferroviário de Guerra (2035–2040)', transnordestina: 'Transnordestina, terminada na guerra', urbana: 'Arco Ferroviário da Grande Recife' };
const DRONE_SVG = cor => `<g stroke="#050b16" stroke-width=".7"><path d="M-4 -4 L4 4 M4 -4 L-4 4" stroke="${cor}" stroke-width="1.6"/><circle cx="-4" cy="-4" r="2.2" fill="${cor}"/><circle cx="4" cy="-4" r="2.2" fill="${cor}"/><circle cx="-4" cy="4" r="2.2" fill="${cor}"/><circle cx="4" cy="4" r="2.2" fill="${cor}"/><rect x="-1.8" y="-1.8" width="3.6" height="3.6" fill="#0b1426" stroke="${cor}"/></g>`;
const ICONE_BASE = { naval: '⚓', aerea: '✈', exercito: '▲', comando: '★', espacial: '🚀', escola: '◆', porto: '⚓' };
let estado = { vista: 'regiao', camadas: new Set(['provincias', 'estados', 'rio', 'rodovias', 'ferrovias', 'fabricas', 'cidades', 'crise', 'bases', 'pessoas']), forcas: new Set(M?.forcas?.map(f => f.id) || []) };

export function montar(el, args) {
  if (!estado.forcas.size) estado.forcas = new Set(M.forcas.map(f => f.id));
  if (args[0] && VISTAS[args[0]]) estado.vista = args[0];
  el.innerHTML = `<div class="mapa-tela">
    <div class="mapa-palco" id="palco">
      <div class="mapa-ferr">
        <div class="barra-ferr" id="vistas">${Object.entries(VISTAS).map(([k, v]) => `<span class="chip ${k === estado.vista ? 'ativo' : ''}" data-v="${k}">${v}</span>`).join('')}</div>
        <div class="barra-ferr" id="camadas" style="margin-left:auto">${Object.entries(CAMADAS).map(([k, v]) => `<span class="chip ${estado.camadas.has(k) ? 'ativo' : 'desligado'}" data-c="${k}">${v}</span>`).join('')}</div>
        <div class="barra-ferr" id="forcas" style="width:100%;justify-content:flex-end">${M.forcas.map(f => `<span class="chip ${estado.forcas.has(f.id) ? 'ativo' : 'desligado'}" data-f="${f.id}"><span class="bola" style="background:${f.cor}"></span>${esc(f.pais)}</span>`).join('')}</div>
      </div>
      <div id="svg"></div>
      <div class="mapa-zoom"><button data-z="1.4">+</button><button data-z="0.7">−</button><button data-z="0">⟲</button></div>
      <div class="legenda-mapa" id="legenda"></div>
    </div>
    <aside class="mapa-lado" id="lado"></aside>
  </div>`;
  const svgBox = el.querySelector('#svg'), lado = el.querySelector('#lado');

  el.querySelector('#vistas').onclick = e => { const v = e.target.closest('[data-v]')?.dataset.v; if (v) { estado.vista = v; history.replaceState(null, '', '#mapa/' + v); montar(el, []); } };
  el.querySelector('#camadas').onclick = e => { const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return; estado.camadas.has(c) ? estado.camadas.delete(c) : estado.camadas.add(c); e.target.closest('.chip').className = 'chip ' + (estado.camadas.has(c) ? 'ativo' : 'desligado'); desenhar(); };
  el.querySelector('#forcas').onclick = e => { const f = e.target.closest('[data-f]')?.dataset.f; if (!f) return; estado.forcas.has(f) ? estado.forcas.delete(f) : estado.forcas.add(f); e.target.closest('.chip').className = 'chip ' + (estado.forcas.has(f) ? 'ativo' : 'desligado'); desenhar(); };

  let vb = null;
  function desenhar() {
    const mp = G[estado.vista], W = mp.largura, H = mp.altura;
    if (!vb || vb.vista !== estado.vista) vb = { vista: estado.vista, x: 0, y: 0, w: W, h: H };
    const z = W / vb.w; // escala para manter ícones do mesmo tamanho na tela
    const k = Math.pow(z, -0.8) * (estado.vista === 'mundo' ? 1.3 : 1); // linhas e nomes grandes quase do mesmo tamanho na tela
    // ícones e rótulos dos pontos: diminuem na tela quando se dá zoom, para não ficarem um em cima do outro
    const ki = 0.8 / z * (estado.vista === 'mundo' ? 1.3 : 1);
    const P = (lon, lat) => projetar(mp, lon, lat);
    const L = [];
    const C = estado.camadas;
    L.push(`<rect x="-5000" y="-5000" width="12000" height="12000" fill="transparent" data-fundo="1"/>`);
    // terra
    if (estado.vista === 'regiao') {
      if (C.has('estados')) for (const [uf, d] of Object.entries(mp.estados_br)) L.push(`<path d="${d}" fill="#173a2a" stroke="#2f6b4d" stroke-width="${0.6 * k}" class="prov" data-br="${uf}"/>`);
      else L.push(`<path d="${mp.brasil}" fill="#173a2a" stroke="#2f6b4d" stroke-width="${0.8 * k}"/>`);
      for (const pv of M.provincias) L.push(`<path d="${mp.provincias[pv.id]}" fill="${C.has('provincias') ? pv.cor + '55' : '#1d4ed866'}" stroke="${C.has('provincias') ? pv.cor : '#3b82f6'}" stroke-width="${0.7 * k}" class="prov" data-prov="${pv.id}"/>`);
      if (mp.paulo_afonso) L.push(`<path d="${mp.paulo_afonso}" fill="${C.has('provincias') ? '#3b82f655' : '#1d4ed866'}" stroke="#3b82f6" stroke-width="${0.6 * k}" class="prov" data-prov="PE"/>`);
      if (C.has('rodovias')) for (const r of M.rodovias || []) {
        const d = r.pontos.map((pt, i) => (i ? 'L' : 'M') + P(pt[0], pt[1]).map(v => v.toFixed(1)).join(' ')).join('');
        const meio = r.pontos[Math.floor(r.pontos.length / 2)], [mx, my] = P(meio[0], meio[1]);
        L.push(`<path d="${d}" fill="none" stroke="#cbd5e1" stroke-width="${0.8 * k}" opacity=".55" pointer-events="none"/>
          <g transform="translate(${mx.toFixed(1)} ${my.toFixed(1)}) scale(${ki})" pointer-events="none" opacity=".8"><rect x="-11" y="-4.5" width="22" height="9" rx="2" fill="#0b1426" stroke="#94a3b8" stroke-width=".5"/><text y="2.6" text-anchor="middle" style="font:700 6px var(--mono);fill:#cbd5e1">${r.id}</text></g>`);
      }
      L.push(`<path d="${mp.republica}" fill="none" stroke="#f5c542" stroke-width="${2.2 * k}" pointer-events="none"/>`);
      if (C.has('rio')) L.push(`<path d="${mp.rio}" fill="none" stroke="#7dd3fc" stroke-width="${2.6 * k}" stroke-linecap="round" pointer-events="none" opacity=".95"/>`);
      if (C.has('ferrovias')) for (const fv of M.ferrovias || []) {
        const d = fv.pontos.map((pt, i) => (i ? 'L' : 'M') + P(pt[0], pt[1]).map(v => v.toFixed(1)).join(' ')).join('');
        const cor = COR_FERROVIA[fv.tipo] || '#fb923c';
        L.push(`<g class="alvo-mapa" data-ferrovia="${fv.id}"><path d="${d}" fill="none" stroke="transparent" stroke-width="${9 * k}"/>
          <path d="${d}" fill="none" stroke="#050b16" stroke-width="${4.4 * k}" stroke-linejoin="round" stroke-linecap="round"/>
          <path d="${d}" fill="none" stroke="${cor}" stroke-width="${2.6 * k}" stroke-linejoin="round" stroke-linecap="round"/>
          <path d="${d}" fill="none" stroke="#050b16" stroke-width="${1 * k}" stroke-dasharray="${1.2 * k} ${3.2 * k}"/></g>`);
      }
      if (C.has('estados')) for (const [uf, c] of Object.entries(mp.centros_br)) L.push(`<text x="${c[0]}" y="${c[1]}" class="rot-mapa" text-anchor="middle" style="font-size:${10 * k}px;opacity:.55">${uf}</text>`);
      for (const pv of M.provincias) { const c = mp.centros[pv.id]; L.push(`<text x="${c[0]}" y="${c[1] + (pv.id === 'PE' ? 14 : 0)}" class="rot-mapa grande" text-anchor="middle" style="font-size:${12 * k}px">${esc(pv.nome)}</text>`); }
      L.push(`<text x="${P(-46.5, -8)[0]}" y="${P(-46.5, -8)[1]}" class="rot-mapa pais" text-anchor="middle" style="font-size:${26 * k}px">BRASIL</text>`);
      L.push(`<text x="${P(-37.5, -1.6)[0]}" y="${P(-37.5, -1.6)[1]}" class="rot-mapa pais" text-anchor="middle" style="font-size:${18 * k}px;fill:#93c5fd40">OCEANO ATLÂNTICO</text>`);
    } else {
      for (const p of mp.paises) {
        const pe = p.iso === 'PER_PE', br = p.iso === 'BRA';
        const f = M.forcas.find(fz => ({ USA: 'US', UKR: 'UA', CHN: 'CN', RUS: 'RU', IND: 'IN', FRA: 'FR', GBR: 'GB' })[p.iso] === fz.id);
        const cor = pe ? '#1d4ed8' : br ? '#1f7a46' : f ? f.cor + '55' : '#1a2a42';
        L.push(`<path d="${p.d}" fill="${cor}" stroke="${pe ? '#f5c542' : '#2c4670'}" stroke-width="${(pe ? 1.4 : 0.4) * k}" class="prov" data-pais="${esc(p.nome)}"/>`);
      }
      if (mp.republica && estado.vista === 'sul') {
        L.push(`<path d="${mp.brasil}" fill="#1f7a46" stroke="#2f6b4d" stroke-width="${0.6 * k}" class="prov" data-pais="Brasil"/>`);
        L.push(`<path d="${mp.republica}" fill="#1d4ed8" stroke="#f5c542" stroke-width="${1.5 * k}" class="prov" data-prov="PE"/>`);
      }
    }
    // pontos
    const ponto = (lon, lat, html) => { const [x, y] = P(lon, lat); return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${ki})">${html}</g>`; };
    if (C.has('cidades') && estado.vista !== 'mundo') for (const [i, c] of M.cidades.entries()) {
      if (estado.vista === 'sul' && !c.capital) continue;
      const r = c.capital ? 4.5 : c.prov ? 3.4 : 2.4;
      L.push(ponto(c.lon, c.lat, `<g class="alvo-mapa" data-cidade="${i}">${c.capital ? `<rect x="-4" y="-4" width="8" height="8" fill="#f5c542" transform="rotate(45)"/>` : `<circle r="${r}" fill="${c.pais === 'PE' ? '#e6edf7' : '#86efac'}" stroke="#050b16" stroke-width="1"/>`}
        <text x="6" y="3.5" class="rot-mapa" style="font-size:${c.capital ? 12 : 10.5}px">${esc(c.nome)}</text></g>`));
    }
    if (C.has('crise') && estado.vista === 'regiao') for (const [i, c] of M.crise.entries()) L.push(ponto(c.lon, c.lat, `<g class="alvo-mapa" data-crise="${i}"><circle r="11" fill="#e23b3b22" stroke="#e23b3b" stroke-width="1.5"><animate attributeName="r" values="8;13;8" dur="2.4s" repeatCount="indefinite"/></circle><text y="4" text-anchor="middle" style="font-size:10px" fill="#fca5a5">!</text></g>`));
    if (C.has('fabricas') && estado.vista === 'regiao') for (const [i, fb] of (M.cronologia.fabricas || []).entries()) {
      const cor = fb.drones ? '#fb923c' : fb.civil ? '#4ade80' : '#f97316';
      L.push(ponto(fb.lon + .07, fb.lat - .05, `<g class="alvo-mapa" data-fabrica="${i}">${fb.drones ? DRONE_SVG(cor) : `<path d="M-5 4 V-1 L-2.5 -3.5 V-1 L0 -3.5 V-1 L2.5 -3.5 V-6 H5 V4 Z" fill="${cor}" stroke="#050b16" stroke-width=".8"/>`}</g>`));
    }
    if (C.has('bases')) for (const f of M.forcas) { if (!estado.forcas.has(f.id)) continue; for (const [i, b] of f.bases.entries()) {
      if (b.ate) continue; // quartel que caiu na guerra
      if (estado.vista === 'regiao' && (b.lon < -51 || b.lon > -31 || b.lat > 1 || b.lat < -19)) continue;
      const r = b.nome.startsWith('Quartel') ? 5 : 7;
      L.push(ponto(b.lon, b.lat, `<g class="alvo-mapa" data-base="${f.id}:${i}"><circle r="${r}" fill="${f.cor}" stroke="#050b16" stroke-width="1.2"/><text y="${r * .45}" text-anchor="middle" style="font-size:${r + 1}px" fill="#050b16">${ICONE_BASE[b.tipo] || '•'}</text></g>`));
    } }
    if (C.has('unidades')) for (const f of M.forcas) { if (!estado.forcas.has(f.id)) continue; for (const u of f.unidades) {
      if (estado.vista === 'regiao' && (u.lon < -51 || u.lon > -31 || u.lat > 1 || u.lat < -19)) continue;
      L.push(ponto(u.lon, u.lat, `<g class="alvo-mapa" data-unidade="${u.id}" transform="translate(-9 -9)">${brasaoSVG(u.brasao, 18)}</g>`));
    } }
    if (C.has('pessoas')) for (const p of PERS) { if (p.lon == null) continue;
      L.push(ponto(p.lon, p.lat, `<g class="alvo-mapa" data-pessoa="${p.id}"><circle r="8.5" fill="#050b16" stroke="${p.papel === 'protagonista' ? '#f5c542' : p.papel === 'antagonista' ? '#e23b3b' : pais(p.pais).cor}" stroke-width="2"/><text y="3.6" text-anchor="middle" style="font:700 9px Inter,sans-serif" fill="#e6edf7">${esc(p.nome.replace(/^(General|Coronel|Capitão de fragata|Sir)\s+/, '').split(' ').map(s => s[0]).slice(0, 2).join(''))}</text></g>`));
    }
    svgBox.innerHTML = `<svg viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" preserveAspectRatio="xMidYMid meet">${L.join('')}</svg>`;
    legenda();
  }

  function legenda() {
    const leg = el.querySelector('#legenda');
    leg.innerHTML = estado.vista === 'regiao'
      ? `<div><i style="background:#1d4ed8;outline:2px solid #f5c542"></i>República de Pernambuco · ${fmt(G.area_km2.republica)} km²</div><div><i style="background:#173a2a"></i>Brasil</div><div><i style="background:#7dd3fc;height:3px"></i>Rio São Francisco (fronteira)</div><div><i style="background:#e23b3b"></i>Ponto quente do armistício</div>${Object.entries(NOME_FERROVIA).map(([t, n]) => `<div><i style="background:${COR_FERROVIA[t]};height:3px"></i>${n}</div>`).join('')}<div class="apagado" style="font-size:10.5px">${esc(G.nota)}</div>`
      : `<div><i style="background:#1d4ed8"></i>República de Pernambuco</div><div><i style="background:#1f7a46"></i>Brasil</div>${M.forcas.filter(f => !['PE', 'BR'].includes(f.id)).map(f => `<div><i style="background:${f.cor}"></i>${esc(f.pais)}</div>`).join('')}`;
  }

  // ---------- painel lateral ----------
  function mostrar(html) { lado.innerHTML = html; }
  function padrao() {
    const N = M.nacao;
    mostrar(`<div class="rotulo">Mapa de 2040</div><h2 style="margin:6px 0 10px">${esc(N.nome)}</h2>
      <p class="suave">Pernambuco depois da Guerra da Independência (2035–2040), com o tamanho que tinha antes dos castigos de 1817 e 1824: Alagoas, a Paraíba, o Rio Grande do Norte, o Ceará e a margem esquerda do São Francisco, tomada na Marcha para o Cerrado de 2040, e as usinas de Paulo Afonso; o Ceará e o Rio Grande do Norte entraram em 2038. Laranja e amarelo: as ferrovias feitas na guerra. A linha é a do armistício de 17 de novembro; a paz ainda não foi assinada.</p>
      <table class="tab">${M.provincias.map(p => `<tr><td><span style="color:${p.cor}">■</span> ${esc(p.nome)}</td><td class="n">${fmt(G.area_km2[p.id])} km²</td><td class="n">${p.pop_mi} mi</td></tr>`).join('')}
      <tr><td><b>Total</b></td><td class="n"><b>${fmt(G.area_km2.republica)} km²</b></td><td class="n"><b>${N.populacao_mi} mi</b></td></tr></table>
      <p class="apagado" style="font-size:12px;margin-top:14px">Clique numa província, cidade, base, unidade ou personagem. Arraste para mover; a roda do mouse dá zoom.</p>`);
  }
  function clicar(alvo) {
    const d = alvo.dataset;
    if (d.prov) { const p = M.provincias.find(x => x.id === d.prov);
      const mp = G[estado.vista], caminho = svgBox.querySelector(`[data-prov="${d.prov}"]`);
      const gente = estado.vista === 'regiao' && caminho?.isPointInFill ? PERS.filter(x => x.lon != null && caminho.isPointInFill(new DOMPoint(...projetar(mp, x.lon, x.lat)))) : [];
      return mostrar(`<div class="rotulo">Província · estrela de ${p.estrela}</div><h2 style="margin:6px 0"><span style="color:${p.cor}">■</span> ${esc(p.nome)}</h2>
        <dl class="par"><dt>Capital</dt><dd>${esc(p.capital)}</dd><dt>População</dt><dd>${p.pop_mi} mi</dd><dt>Área</dt><dd>${fmt(G.area_km2[p.id])} km²</dd></dl>
        <p class="suave">${esc(p.resumo)}</p>${gente.length ? `<div class="rotulo" style="margin-top:12px">Quem vive aqui</div>${gente.map(cartao).join('')}` : ''}`); }
    if (d.br) return mostrar(`<div class="rotulo">Brasil</div><h2 style="margin:6px 0">${esc(d.br)}</h2><p class="suave">${d.br === 'BA' ? 'A Bahia perdeu Paulo Afonso no terceiro dia da guerra e a margem esquerda do São Francisco na Marcha para o Cerrado, em 2040. Juazeiro e Sobradinho ficam aqui, de frente para Pernambuco, do outro lado da linha do armistício.' : 'Estado do Brasil.'}</p>`);
    if (d.pais) return mostrar(`<div class="rotulo">País</div><h2 style="margin:6px 0">${esc(d.pais)}</h2>`);
    if (d.cidade != null) { const c = M.cidades[+d.cidade];
      return mostrar(`<div class="rotulo">${c.capital ? 'Capital' : 'Cidade'} · ${esc(pais(c.pais).nome)}</div><h2 style="margin:6px 0">${esc(c.nome)}</h2>
        ${c.pop_mil ? `<div class="num suave">${fmt(c.pop_mil)} mil habitantes</div>` : ''}<p class="suave">${esc(c.nota || '')}</p>
        ${PERS.filter(p => p.cidade?.startsWith(c.nome)).map(cartao).join('')}`); }
    if (d.ferrovia) { const fv = M.ferrovias.find(x => x.id === d.ferrovia);
      return mostrar(`<div class="rotulo" style="color:${COR_FERROVIA[fv.tipo]}">Ferrovia · ${esc(NOME_FERROVIA[fv.tipo])}</div><h2 style="margin:6px 0">${esc(fv.nome)}</h2>
        <dl class="par"><dt>Extensão</dt><dd>${fmt(fv.km)} km</dd><dt>Inaugurada</dt><dd>${fv.ano}</dd></dl><p class="suave">${esc(fv.nota)}</p>
        <p class="apagado" style="font-size:12px">Em três anos de guerra, ${fmt(M.ferrovias.reduce((s, x) => s + x.km, 0))} km de trilhos. Os impostos que iam para Brasília pagaram a obra.</p>`); }
    if (d.fabrica != null) { const fb = M.cronologia.fabricas[+d.fabrica];
      return mostrar(`<div class="rotulo" style="color:#fb923c">${fb.drones ? 'Fábrica militar · drones' : 'Fábrica do Plano Engenho'}</div><h2 style="margin:6px 0">${esc(fb.nome)}</h2><p class="suave">${esc(fb.cidade)}, desde ${esc(fb.de.split('-').reverse().join('/'))}.${fb.drones && fb.nome === 'Oficina de drones' ? ' Uma das dezenas de oficinas espalhadas depois dos foguetes de 2036, para que nenhum míssil parasse a produção.' : ''}${fb.civil && fb.civil !== fb.de ? ` Passou para o civil em ${esc(fb.civil.slice(0, 4))}: ${esc(fb.depois)}.` : ''}</p>`); }
    if (d.crise != null) { const c = M.crise[+d.crise]; return mostrar(`<div class="rotulo" style="color:var(--cruz)">Linha do armistício</div><h2 style="margin:6px 0">${esc(c.nome)}</h2><p class="suave">${esc(c.nota)}</p>`); }
    if (d.base) { const [fid, i] = d.base.split(':'); const f = idx.forca.get(fid), b = f.bases[+i];
      const us = f.unidades.filter(u => Math.hypot(u.lon - b.lon, u.lat - b.lat) < 0.15);
      return mostrar(`<div class="rotulo">Base · ${esc(f.pais)}</div><h2 style="margin:6px 0">${ICONE_BASE[b.tipo] || ''} ${esc(b.nome)}</h2><p class="suave">${esc(b.nota || b.tipo)}</p>
        ${us.map(u => `<a class="unidade-cartao" href="#militar/${f.id}/unidade/${u.id}" style="margin-top:8px">${brasaoSVG(u.brasao, 40)}<div><b>${esc(u.nome)}</b><br><span class="apagado">${fmt(u.efetivo)} militares</span></div></a>`).join('')}
        <p><a href="#militar/${f.id}">Ver as forças de ${esc(f.pais)} →</a></p>`); }
    if (d.unidade) { const u = idx.unidade.get(d.unidade), f = idx.forca.get(u.forca);
      return mostrar(`<div class="rotulo">${esc(f.pais)} · ${esc(u.ramo)}</div><div style="display:flex;gap:12px;align-items:center;margin:8px 0">${brasaoSVG(u.brasao, 64, { fita: true })}<h2>${esc(u.nome)}</h2></div>
        <dl class="par"><dt>Sede</dt><dd>${esc(u.sede)}</dd><dt>Tipo</dt><dd>${esc(u.tipo)}</dd><dt>Efetivo</dt><dd class="num">${fmt(u.efetivo)}</dd></dl><p class="suave">${esc(u.nota)}</p>
        <a href="#militar/${f.id}/unidade/${u.id}">Ficha completa →</a>`); }
    if (d.pessoa) { const p = idx.pers.get(d.pessoa); return mostrar(`${cartao(p)}<p class="suave">${esc(p.resumo)}</p><a href="#personagens/${p.id}">Ficha completa →</a>`); }
    padrao();
  }
  const cartao = p => `<a class="cartao-p" href="#personagens/${p.id}" style="margin:8px 0">${retratoSVG(p, 56)}<div><div class="nome">${esc(p.nome)}</div><div class="oficio">${esc(p.oficio)}</div></div></a>`;

  // ---------- arrastar e zoom ----------
  let arr = null, moveu = false;
  svgBox.addEventListener('pointerdown', e => { arr = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y }; moveu = false; });
  window.addEventListener('pointermove', mover);
  window.addEventListener('pointerup', soltar);
  function escala() { const r = svgBox.getBoundingClientRect(); return Math.max(vb.w / r.width, vb.h / r.height); }
  function mover(e) { if (!arr) return; const s = escala(), dx = e.clientX - arr.x, dy = e.clientY - arr.y; if (Math.abs(dx) + Math.abs(dy) > 3) moveu = true;
    vb.x = arr.vx - dx * s; vb.y = arr.vy - dy * s; svgBox.querySelector('svg').setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`); }
  function soltar(e) { if (arr && !moveu) { const alvo = e.target.closest?.('[data-prov],[data-br],[data-pais],[data-cidade],[data-ferrovia],[data-fabrica],[data-crise],[data-base],[data-unidade],[data-pessoa]'); if (alvo && svgBox.contains(alvo)) clicar(alvo); else if (svgBox.contains(e.target)) padrao(); } arr = null; }
  function zoom(f, cx, cy) {
    const mp = G[estado.vista];
    if (!f) { vb = null; return desenhar(); }
    const nw = Math.min(mp.largura * 1.5, Math.max(mp.largura / 40, vb.w / f)), nh = nw * vb.h / vb.w;
    cx ??= vb.x + vb.w / 2; cy ??= vb.y + vb.h / 2;
    vb.x = cx - (cx - vb.x) * nw / vb.w; vb.y = cy - (cy - vb.y) * nh / vb.h; vb.w = nw; vb.h = nh; desenhar();
  }
  svgBox.addEventListener('wheel', e => { e.preventDefault(); const r = svgBox.getBoundingClientRect(), s = escala();
    const cx = vb.x + (e.clientX - r.left - (r.width - vb.w / s) / 2) * s, cy = vb.y + (e.clientY - r.top - (r.height - vb.h / s) / 2) * s;
    zoom(e.deltaY < 0 ? 1.25 : 0.8, cx, cy); }, { passive: false });
  el.querySelector('.mapa-zoom').onclick = e => { const z = e.target.dataset.z; if (z != null) zoom(+z); };

  desenhar(); padrao();
  return () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); };
}
