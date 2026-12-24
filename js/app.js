// Roteador. Cada tela é um módulo com export function montar(el, args).
import { carregar } from './dados.js';

const TELAS = {
  inicio: () => import('./inicio.js'),
  mapa: () => import('./mapa.js'),
  bandeira: () => import('./bandeira.js'),
  historia: () => import('./historia.js'),
  personagens: () => import('./personagens.js'),
  militar: () => import('./militar.js'),
};

const tela = document.getElementById('tela');
let desmontar = null;

async function navegar() {
  const [nome, ...resto] = (location.hash.slice(1) || 'inicio').split('/');
  const chave = TELAS[nome] ? nome : 'inicio';
  document.querySelectorAll('#abas a').forEach(a => a.classList.toggle('ativa', a.getAttribute('href') === '#' + chave));
  if (desmontar) { try { desmontar(); } catch (e) { console.error(e); } desmontar = null; }
  tela.innerHTML = '<div class="carregando">carregando…</div>';
  const mod = await TELAS[chave]();
  tela.innerHTML = '';
  tela.scrollTop = 0;
  desmontar = await mod.montar(tela, resto.map(decodeURIComponent)) || null;
}

await carregar();
window.addEventListener('hashchange', navegar);
navegar();
