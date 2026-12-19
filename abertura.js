// Abertura do app: a logo em 3D aparece uma vez por visita e sai sozinha. Um toque pula.
// Ninguém precisa entrar: quem é master só vê o próprio nome. Não aparece com partida ao vivo neste aparelho.
(() => {
  const ver = k => { try { return k(); } catch (e) { return null; } };
  if (!window.customElements?.get('entrada-3d') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (ver(() => sessionStorage.getItem('capelota:abriu')) || ver(() => localStorage.getItem('capelota:live'))) return;
  ver(() => sessionStorage.setItem('capelota:abriu', '1'));
  const s = document.createElement('entrada-3d');
  for (const [k, v] of Object.entries({ fixa: '', logo: 'icons/logo-512.png', nome: 'Cape', destaque: 'lota', faixa: 'Terças, 19h', frase: 'A resenha de toda terça.' })) s.setAttribute(k, v);
  s.classList.add('abertura');
  s.shadowRoot.querySelector('.acoes').style.display = 'none';
  let saiu = false, nome = '';
  const sai = () => {
    if (saiu) return; saiu = true; document.body.style.overflow = '';
    s.style.pointerEvents = 'none';
    s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => s.remove(), 340);
  };
  s.addEventListener('click', sai);
  document.body.append(s); document.body.style.overflow = 'hidden';
  setTimeout(() => { if (!saiu && nome) { s.setAttribute('frase', 'Bola pra frente.'); s.setAttribute('ola', `Fala, ${nome}!`); s.setAttribute('fase', 'feito'); } }, 1500);
  setTimeout(sai, 2900);
  window.abertura = { master: n => { nome = String(n || '').trim().split(/\s+/)[0]; } };
})();
