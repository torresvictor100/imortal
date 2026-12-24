// Capa: a premissa, a bandeira, os números da República e quem são os protagonistas.
import { M, G, PERS, esc, fmt, fmt1, pais } from './dados.js';
import { bandeiraSVG } from './bandeira.js';
import { retratoSVG } from './retrato.js';

export function montar(el) {
  const N = M.nacao;
  const destaque = PERS.filter(p => p.papel === 'protagonista' || p.papel === 'antagonista');
  const pe = M.forcas.find(f => f.id === 'PE'), br = M.forcas.find(f => f.id === 'BR');
  el.innerHTML = `<div class="miolo">
    <div class="capa">
      <div>
        <div class="linha-fina">Uma história de 2040 · ${esc(M.titulo)}</div>
        <h1 style="margin:10px 0 18px">Perdemos em 1817. Ganhamos em 2040.</h1>
        <p class="premissa">${esc(M.premissa)}</p>
        <div class="barra-ferr" style="margin-top:20px">
          <a class="botao ouro" href="#mapa">Ver o mapa</a>
          <a class="botao" href="#personagens">Personagens</a>
          <a class="botao" href="#militar">Militares</a>
          <a class="botao fantasma" href="#historia">O Livro</a>
        </div>
      </div>
      <a class="bandeira-grande" href="#bandeira" title="A bandeira das seis estrelas">${bandeiraSVG(M.bandeira.versoes.at(-1).estrelas, 560)}</a>
    </div>

    <section class="secao grade g4">
      <div class="painel cifra"><b>${fmt1(N.populacao_mi)} mi</b><span>habitantes em 6 províncias</span></div>
      <div class="painel cifra"><b>${fmt(G.area_km2.republica)} km²</b><span>maior que a França metropolitana</span></div>
      <div class="painel cifra"><b>1,3 milhão</b><span>mortos na Guerra da Independência (2035–2040): ${fmt(N.guerra.mortos_pe)} pernambucanos e ${fmt(N.guerra.mortos_br)} brasileiros</span></div>
      <div class="painel cifra"><b>${fmt(pe.efetivo_ativo)} × ${fmt(br.efetivo_ativo)}</b><span>militares da República × do Brasil</span></div>
    </section>

    <section class="secao">
      <h2>Quem move a história <span class="rotulo">protagonista e antagonistas</span></h2>
      <div class="elenco">${destaque.map(p => `<a class="cartao-p" href="#personagens/${p.id}">
        ${retratoSVG(p, 72)}
        <div><span class="tag ${p.papel === 'protagonista' ? 'prot' : 'anta'}">${p.papel}</span>
          <div class="nome">${esc(p.nome)}</div><div class="oficio">${esc(p.oficio)}</div>
          <div class="apagado" style="font-size:11.5px">${esc(pais(p.pais).nome)}</div></div></a>`).join('')}</div>
    </section>

    <section class="secao grade g2">
      <div class="painel faixa"><span class="rotulo">A linha do armistício e o que está em jogo</span>
        ${M.crise.map(c => `<div style="padding:7px 0;border-bottom:1px solid var(--linha)"><b>${esc(c.nome)}</b><br><span class="suave" style="font-size:13px">${esc(c.nota)}</span></div>`).join('')}
      </div>
      <div class="painel"><span class="rotulo">A República em uma ficha</span>
        <dl class="par">
          <dt>Nome</dt><dd>${esc(N.nome)}</dd><dt>Capital</dt><dd>${esc(N.capital)}</dd><dt>Fundação</dt><dd>${esc(N.fundacao)}</dd>
          <dt>Governo</dt><dd>${esc(N.governo)}</dd><dt>Chefe</dt><dd>${esc(N.chefe)}</dd><dt>Línguas</dt><dd>${esc(N.linguas)}</dd>
          <dt>Religião</dt><dd>${esc(N.religiao)}</dd><dt>Economia</dt><dd>${esc(N.economia)}</dd><dt>Moeda</dt><dd>${esc(N.moeda.nome)} (${esc(N.moeda.simbolo)})</dd>
        </dl>
      </div>
    </section>
  </div>`;
}
