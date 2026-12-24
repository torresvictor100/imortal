// A bandeira da República: a de 1817 (azul, arco-íris, sol, cruz) com a estrela de Pernambuco no alto e,
// à volta dela, uma estrela por província irmã (Paraíba, Rio Grande do Norte, Ceará, Alagoas, São Francisco).
import { M, esc } from './dados.js';

const COR = { azul: '#1d4ed8', azulEsc: '#173ea8', branco: '#f8fafc', vermelho: '#e23b3b', amarelo: '#facc15', verde: '#16a34a' };
const NOMES = { PE: 'Pernambuco', PB: 'Paraíba', RN: 'Rio Grande do Norte', CE: 'Ceará', AL: 'Alagoas', SF: 'São Francisco' };

function estrela(cx, cy, r, cor, extra = '') {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.4 : r;
    d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(2) + ' ' + (cy + rr * Math.sin(a)).toFixed(2);
  }
  return `<path d="${d}Z" fill="${cor}" ${extra}/>`;
}

// posição de cada estrela: Pernambuco no centro; as outras num anel à volta, começando do alto, em ordem de admissão
export function posicoes(estrelas) {
  const cx = 150, cy = 33, outras = estrelas.filter(e => e !== 'PE'), n = outras.length, R = 19;
  const pos = [{ id: 'PE', x: cx, y: cy, r: 10 }];
  outras.forEach((id, i) => {
    const a = -Math.PI / 2 + (i + (n % 2 ? 0 : 0.5)) * 2 * Math.PI / n;
    pos.push({ id, x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) * 0.92, r: 4.6 });
  });
  return pos;
}

export function bandeiraSVG(estrelas = ['PE', 'PB', 'RN', 'CE', 'AL', 'SF'], largura = 300, op = {}) {
  const W = 300, H = 200, azulH = 133;
  const ax = 150, ay = 116; // centro do arco-íris
  const arco = (r, cor, w) => `<path d="M${ax - r} ${ay} A${r} ${r} 0 0 1 ${ax + r} ${ay}" fill="none" stroke="${cor}" stroke-width="${w}"/>`;
  let raios = '';
  for (let i = 0; i < 16; i++) { // 16 raios à volta do sol
    const a = i * Math.PI / 8, r1 = 12, r2 = i % 2 ? 16 : 19.5;
    raios += `M${(ax + r1 * Math.cos(a)).toFixed(1)} ${(ay - 8 + r1 * Math.sin(a)).toFixed(1)}L${(ax + r2 * Math.cos(a)).toFixed(1)} ${(ay - 8 + r2 * Math.sin(a)).toFixed(1)}`;
  }
  const pos = posicoes(estrelas);
  return `<svg viewBox="0 0 ${W} ${H}" width="${largura}" height="${largura * H / W}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bandeira da República de Pernambuco">
    <rect width="${W}" height="${H}" fill="${COR.branco}"/>
    <rect width="${W}" height="${azulH}" fill="${COR.azul}"/>
    ${arco(52, COR.vermelho, 8)}${arco(44, COR.amarelo, 8)}${arco(36, COR.verde, 8)}
    <circle cx="${ax}" cy="${ay - 8}" r="9" fill="${COR.amarelo}"/>
    <path d="${raios}" stroke="${COR.amarelo}" stroke-width="2.2" stroke-linecap="round"/>
    ${pos.map(p => estrela(p.x, p.y, p.r, COR.amarelo, op.ids ? `data-estrela="${p.id}" class="estrela-b"` : '')).join('')}
    <rect x="${ax - 5}" y="${azulH + 9}" width="10" height="${H - azulH - 18}" fill="${COR.vermelho}"/>
    <rect x="${ax - 20}" y="${azulH + 22}" width="40" height="10" fill="${COR.vermelho}"/>
  </svg>`;
}

export function montar(el) {
  const B = M.bandeira;
  const atual = B.versoes[B.versoes.length - 1].estrelas;
  const prov = Object.fromEntries(M.provincias.map(p => [p.id, p]));
  el.innerHTML = `<div class="miolo">
    <div class="rotulo">Símbolo nacional</div>
    <h1 style="margin:6px 0 18px">A bandeira das seis estrelas</h1>
    <div class="grade g2" style="align-items:start">
      <div class="bandeira-grande" id="bg">${bandeiraSVG(atual, 600, { ids: true })}</div>
      <div class="painel faixa">
        <span class="rotulo">O que cada parte quer dizer</span>
        <p style="margin-top:0">${esc(B.descricao)}</p>
        <div id="leg">${posicoes(atual).map(p => `<div class="estrela-leg" data-id="${p.id}">
          <svg width="22" height="22" viewBox="-11 -11 22 22">${estrela(0, 0, p.id === 'PE' ? 10 : 7, '#facc15')}</svg>
          <div style="flex:1"><b>${esc(NOMES[p.id])}</b> <span class="apagado">· estrela de ${prov[p.id]?.estrela}</span><br>
          <span class="suave" style="font-size:12.5px">${p.id === 'PE' ? 'A estrela grande, no alto: a província-mãe e capital.' : esc(prov[p.id]?.resumo || '')}</span></div>
        </div>`).join('')}</div>
      </div>
    </div>
    <section class="secao">
      <h2>De 1817 a 2040 <span class="rotulo">3 → 1 → 3 → 5 → 6 estrelas</span></h2>
      <div class="bandeiras-evolucao">${B.versoes.map(v => `<div class="painel">
        ${bandeiraSVG(v.estrelas, 280)}
        <div style="margin-top:10px"><b class="num" style="color:var(--ouro)">${v.ano}</b> · ${v.estrelas.length} ${v.estrelas.length > 1 ? 'estrelas' : 'estrela'}${v.real ? ' <span class="tag">real</span>' : ''}</div>
        <div class="suave" style="font-size:12.5px">${esc(v.nota)}</div></div>`).join('')}</div>
    </section>
    <section class="secao grade g2">
      <div class="painel"><span class="rotulo">Ficha</span>
        <dl class="par"><dt>Proporção</dt><dd>2 : 3</dd><dt>Azul</dt><dd class="num">#1D4ED8 (dois terços de cima)</dd><dt>Ouro</dt><dd class="num">#FACC15 (sol e estrelas)</dd>
        <dt>Arco-íris</dt><dd>vermelho, amarelo e verde, de fora para dentro</dd><dt>Cruz</dt><dd>vermelha, no campo branco</dd>
        <dt>Lema</dt><dd>${esc(M.nacao.lema)}</dd><dt>Data Magna</dt><dd>${esc(M.nacao.data_nacional)}</dd></dl></div>
      <div class="painel"><span class="rotulo">No mundo real</span>
        <p style="margin:0" class="suave">A bandeira de 1817 tinha mesmo 3 estrelas (Pernambuco, Paraíba e Rio Grande do Norte). Em 1917 o estado de Pernambuco a adotou com uma estrela só, que é a de hoje. As de 5 e 6 estrelas são da ficção: uma estrela por província, como os EUA fazem com os estados.</p>
        <p class="apagado" style="font-size:12px">Passe o mouse nas estrelas da bandeira grande para ver de quem é cada uma.</p></div>
    </section></div>`;
  const leg = el.querySelector('#leg');
  el.querySelectorAll('.estrela-b').forEach(s => {
    s.style.cursor = 'pointer';
    s.addEventListener('mouseenter', () => { leg.querySelectorAll('.estrela-leg').forEach(d => d.style.background = d.dataset.id === s.dataset.estrela ? '#f5c54218' : ''); s.setAttribute('fill', '#fff'); });
    s.addEventListener('mouseleave', () => { leg.querySelectorAll('.estrela-leg').forEach(d => d.style.background = ''); s.setAttribute('fill', '#facc15'); });
  });
}
