/* =========================================================
   Tutorial interativo de primeiro acesso
   - Aparece só no primeiro acesso de cada conta (marcado no usuário, salvo no servidor: primeiroAcesso / tutorialVisto).
   - Destaca o elemento real da tela; em alguns passos a pessoa toca no destaque para seguir.
   - Passos diferentes para gestor, encarregado, funcionário e cliente.
   - Pode ser visto de novo em Ajustes → "Ver tutorial do app".
   ========================================================= */
(function () {
  // empresas (clientes) pelo nome completo; pessoas pelo primeiro nome
  const nome = () => { const n = (eu() && eu().nome || '').trim(); return role() === 'cli' ? n : n.split(' ')[0]; };
  const FIM = { sel: '.nav a[href="#/ajustes"]', titulo: 'Pronto, é isso!', texto: 'Se quiser ver este passo a passo de novo, abra <b>Ajustes</b> e toque em <b>Ver tutorial do app</b>.', fim: true };

  const PASSOS = {
    admin: () => [
      { rota: '#/', titulo: `Bem-vindo, ${nome()}!`, texto: 'Em 1 minuto você aprende o principal do Diário de Obra. Use <b>Próximo</b> ou toque nos destaques.' },
      { rota: '#/', sel: '.kpis', titulo: 'Visão rápida', texto: 'Quantas obras estão em andamento e quantas estão atrasadas.' },
      { sel: '.lanc', opcional: true, titulo: 'Diário de hoje', texto: 'Cada obra aparece aqui com a foto mais recente. <b>Pendente</b> quer dizer que o diário de hoje ainda não foi lançado.' },
      { sel: '.lanc-pri', opcional: true, titulo: 'Lançar o diário', texto: 'Registre a equipe, as horas, os serviços, as etapas e as ocorrências do dia.' },
      { sel: '.lanc-acts label', opcional: true, titulo: 'Fotos da obra', texto: 'Tire uma foto com a câmera ou escolha da galeria. Ela vai direto para o diário de hoje.' },
      { sel: '.nav a[href="#/obras"]', toque: true, titulo: 'Suas obras', texto: 'Toque em <b>Obras</b> para ver todas as obras.' },
      { rota: '#/obras', sel: '.ocard', opcional: true, titulo: 'Cada obra', texto: 'Foto, avanço e prazo de cada obra. Abrindo uma obra você vê as fotos, as etapas e todos os diários.' },
      { rota: '#/obras', sel: '.oc-hero-act .btn, .oc-fab', opcional: true, titulo: 'Nova obra', texto: 'Cadastre uma obra com cliente, prazo, horas orçadas e as etapas.' },
      { sel: '.nav a[href="#/equipe"]', titulo: 'Equipe', texto: 'Cadastre os funcionários e acompanhe as horas de cada um.' },
      { sel: '.nav a[href="#/acessos"]', titulo: 'Acessos', texto: 'Crie usuário e senha para encarregados, funcionários e clientes. Cada um vê só o que precisa.' },
      FIM
    ],
    enc: () => [
      { rota: '#/', titulo: `Bem-vindo, ${nome()}!`, texto: 'Vou te mostrar como lançar o diário e as fotos das obras. Use <b>Próximo</b> ou toque nos destaques.' },
      { rota: '#/', sel: '.lanc', opcional: true, titulo: 'Diário de hoje', texto: 'Suas obras aparecem aqui. <b>Pendente</b> quer dizer que o diário de hoje ainda não foi lançado.' },
      { sel: '.lanc-pri', opcional: true, titulo: 'Lançar o diário', texto: 'Marque quem trabalhou, os horários e o que foi feito. Nas etapas, escolha <b>não iniciada</b>, <b>em andamento</b> ou <b>concluída</b>: o % da obra é calculado sozinho.' },
      { sel: '.lanc-acts label', opcional: true, titulo: 'Tirar foto', texto: 'Abre a câmera do celular. A foto entra direto no diário de hoje.' },
      { sel: '.lanc-acts label + label', opcional: true, titulo: 'Galeria', texto: 'Escolha uma ou várias fotos que já estão no celular.' },
      { sel: '.nav a[href="#/obras"]', toque: true, titulo: 'Suas obras', texto: 'Toque em <b>Obras</b> para ver as obras que você acompanha.' },
      { rota: '#/obras', sel: '.ocard', opcional: true, titulo: 'Cada obra', texto: 'Abrindo uma obra você vê as fotos, as etapas e os diários de todos os dias.' },
      FIM
    ],
    func: () => [
      { rota: '#/', titulo: `Bem-vindo, ${nome()}!`, texto: 'Aqui você acompanha as horas que o encarregado lançou para você em cada obra.' },
      { rota: '#/', sel: '.kpis', opcional: true, titulo: 'Resumo do mês', texto: 'Total de horas, dias trabalhados e horas além da jornada.' },
      { sel: '.mes-nav', opcional: true, titulo: 'Trocar o mês', texto: 'Use as setas para ver os meses anteriores.' },
      FIM
    ],
    cli: () => [
      { titulo: `Bem-vindo, ${nome()}!`, texto: 'Aqui você acompanha a sua obra: fotos, avanço e o diário de cada dia.' },
      { sel: '.ocard', opcional: true, toque: true, titulo: 'Sua obra', texto: 'Toque na obra para abrir.' },
      { sel: '.cli-prog', opcional: true, titulo: 'Andamento', texto: 'Quanto da obra já está pronto, a etapa que está sendo feita agora e a previsão de entrega.' },
      { sel: '.gal-card', opcional: true, titulo: 'Fotos da obra', texto: 'Todas as fotos tiradas na obra, das mais novas para as mais antigas. Toque numa foto para ver grande.' },
      { sel: '.cli-etapas', opcional: true, titulo: 'Etapas', texto: 'Cada etapa da obra: concluída, em andamento ou ainda por fazer.' },
      { sel: '.cli-atual', opcional: true, titulo: 'Últimas atualizações', texto: 'O que foi feito em cada dia, com as fotos daquele dia.' },
      FIM
    ]
  };

  let T = null, raiz = null, ultimoAlvo = null;
  const espera = ms => new Promise(r => setTimeout(r, ms));
  function achar(sel) {
    if (!sel) return null;
    return [...document.querySelectorAll(sel)].find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }) || null;
  }
  async function aguardar(sel, ms) {
    for (let t = 0; t < ms; t += 100) { const e = achar(sel); if (e) return e; await espera(100); }
    return null;
  }

  function montar() {
    raiz = document.createElement('div'); raiz.id = 'tut';
    raiz.innerHTML = `<div class="tut-b"></div><div class="tut-b"></div><div class="tut-b"></div><div class="tut-b"></div><div class="tut-b tut-tampa"></div>
      <div class="tut-luz"></div><div class="tut-card tut-saindo" role="dialog" aria-live="polite"><div class="tut-prog"><i></i></div><div class="tut-corpo"></div></div>`;
    document.body.appendChild(raiz);
    requestAnimationFrame(() => raiz && raiz.classList.add('tut-on')); // escurece a tela suavemente
    raiz.querySelector('.tut-card').addEventListener('click', e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'prox') proximo(true); else if (a.dataset.a === 'volta') voltar(); else fechar();
    });
  }

  window.iniciarTutorial = function () {
    const r = role(), lista = PASSOS[r] && PASSOS[r]();
    if (!lista) return;
    fechar(true);
    T = { ps: lista, i: 0 }; montar(); mostrar();
  };
  // primeiro acesso: chamado depois do login e ao abrir o app já logado
  window.tutorialAuto = async function () {
    const u = eu(); if (!u || u.tutorialVisto || T) return;
    for (let t = 0; t < 6000 && document.getElementById('abertura'); t += 200) await espera(200); // espera a abertura terminar
    await espera(400);
    const v = eu(); if (!v || v.tutorialVisto || T) return;
    v.tutorialVisto = new Date().toISOString(); salvar(); // marca já no início: não repete nem se o app for fechado no meio
    iniciarTutorial();
  };

  async function mostrar(dir = 1) {
    if (!T) return;
    const p = T.ps[T.i], n = T.i, card = raiz.querySelector('.tut-card');
    // troca suave: o cartão some, o destaque desliza até o próximo ponto e o cartão volta já no lugar novo
    if (!card.classList.contains('tut-saindo')) { card.classList.add('tut-saindo'); await espera(180); if (!T || T.i !== n) return; }
    if (p.rota && location.hash !== p.rota && !(p.rota === '#/' && !location.hash)) { location.hash = p.rota; await espera(350); }
    let el = p.sel ? await aguardar(p.sel, 1500) : null;
    if (!T || T.i !== n) return;
    if (p.sel && !el && p.opcional) { T.i += dir; if (T.i < 0 || T.i >= T.ps.length) return fechar(); return mostrar(dir); }
    ultimoAlvo = el;
    if (el) {
      const r = el.getBoundingClientRect(), visivel = r.top >= 70 && r.bottom <= innerHeight - 90;
      if (!visivel) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); await espera(420); }
    }
    if (!T || T.i !== n) return;
    raiz.classList.toggle('tut-toque', !!(p.toque && el));
    const tot = T.ps.length;
    card.querySelector('.tut-prog i').style.width = Math.round(100 * (n + 1) / tot) + '%';
    card.querySelector('.tut-corpo').innerHTML = `<small class="tut-n">Passo ${n + 1} de ${tot}</small>
      <h3>${p.titulo}</h3><p>${p.texto}</p>
      ${p.toque && el ? '<p class="tut-dica"><span class="tut-dedo"></span>Toque no destaque para continuar</p>' : ''}
      <div class="tut-bt">${p.fim ? '' : '<button class="tut-pular" data-a="fechar">Pular</button>'}<span class="grow"></span>
        ${n > 0 ? '<button class="btn sm sec2" data-a="volta">Voltar</button>' : ''}
        <button class="btn sm" data-a="prox">${p.fim ? 'Começar a usar' : p.toque && el ? 'Abrir' : 'Próximo'}</button></div>`;
    posicionar();
    void card.offsetWidth; card.classList.remove('tut-saindo');
    card.querySelector('[data-a="prox"]').focus({ preventScroll: true });
  }

  function posicionar() {
    if (!raiz || !T) return;
    if (!raiz || !document.contains(raiz) || !raiz.querySelector('.tut-luz')) return;
    const el = ultimoAlvo && document.contains(ultimoAlvo) ? ultimoAlvo : null;
    const luz = raiz.querySelector('.tut-luz'), card = raiz.querySelector('.tut-card'), [b1, b2, b3, b4, tampa] = raiz.querySelectorAll('.tut-b');
    const W = innerWidth, H = innerHeight, m = 8;
    if (!el) {
      raiz.classList.add('tut-centro');
      luz.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0`;
      [b1, b2, b3, b4].forEach(b => b.style.cssText = 'display:none'); tampa.style.cssText = 'left:0;top:0;width:100%;height:100%';
      card.style.cssText = `left:${Math.max(12, (W - card.offsetWidth) / 2)}px;top:${Math.max(12, (H - card.offsetHeight) / 2)}px`;
      return;
    }
    raiz.classList.remove('tut-centro');
    const r = el.getBoundingClientRect();
    const x = Math.max(4, r.left - m), y = Math.max(4, r.top - m), w = Math.min(W - 8, r.width + 2 * m), h = r.height + 2 * m;
    luz.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    b1.style.cssText = `left:0;top:0;width:100%;height:${y}px`;
    b2.style.cssText = `left:0;top:${y + h}px;width:100%;height:${Math.max(0, H - y - h)}px`;
    b3.style.cssText = `left:0;top:${y}px;width:${x}px;height:${h}px`;
    b4.style.cssText = `left:${x + w}px;top:${y}px;width:${Math.max(0, W - x - w)}px;height:${h}px`;
    tampa.style.cssText = raiz.classList.contains('tut-toque') ? 'display:none' : `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    const cw = Math.min(360, W - 24), ch = card.offsetHeight, gap = 14;
    let top = y + h + gap; if (top + ch > H - 12) top = y - gap - ch; if (top < 12) top = Math.max(12, Math.min(H - ch - 12, y + h + gap));
    const left = Math.max(12, Math.min(W - cw - 12, x + w / 2 - cw / 2));
    card.style.cssText = `left:${left}px;top:${top}px;width:${cw}px`;
  }

  function proximo(doBotao) {
    if (!T) return;
    const p = T.ps[T.i];
    if (p.fim) return fechar();
    // o clique no destaque já avança pelo ouvinte de toque abaixo
    if (doBotao && p.toque && ultimoAlvo && raiz.classList.contains('tut-toque')) return ultimoAlvo.click();
    T.i++; if (T.i >= T.ps.length) return fechar(); mostrar(1);
  }
  function voltar() { if (!T || T.i === 0) return; T.i--; mostrar(-1); }
  function fechar(semMarcar) {
    if (raiz) { const r = raiz; r.classList.remove('tut-on'); r.style.pointerEvents = 'none'; r.querySelectorAll('.tut-b').forEach(b => b.style.pointerEvents = 'none'); setTimeout(() => r.remove(), 260); }
    raiz = null; const tinha = !!T; T = null; ultimoAlvo = null;
    if (semMarcar || !tinha) return;
    const u = eu(); if (u && !u.tutorialVisto) { u.tutorialVisto = new Date().toISOString(); salvar(); }
  }

  // toque no elemento destacado (passos interativos)
  document.addEventListener('click', e => {
    if (!T || !raiz || !raiz.classList.contains('tut-toque') || !ultimoAlvo) return;
    if (!ultimoAlvo.contains(e.target)) return;
    T.i++; setTimeout(() => mostrar(1), 150);
  }, true);
  addEventListener('resize', () => posicionar());
  addEventListener('scroll', () => posicionar(), { passive: true });
  addEventListener('keydown', e => {
    if (!T) return;
    if (e.key === 'Escape') fechar(); else if (e.key === 'ArrowRight') proximo(true); else if (e.key === 'ArrowLeft') voltar();
  });

  const css = document.createElement('style');
  css.textContent = `
#tut{position:fixed;inset:0;z-index:9000;pointer-events:none;opacity:0;transition:opacity .25s ease}
#tut.tut-on{opacity:1}
#tut .tut-b{position:fixed;pointer-events:auto;background:transparent}
#tut .tut-luz{position:fixed;border-radius:14px;box-shadow:0 0 0 9999px rgba(8,10,14,.68),0 0 0 2px var(--accent);transition:left .45s cubic-bezier(.22,1,.36,1),top .45s cubic-bezier(.22,1,.36,1),width .45s cubic-bezier(.22,1,.36,1),height .45s cubic-bezier(.22,1,.36,1);will-change:left,top,width,height;pointer-events:none}
#tut.tut-centro .tut-luz{box-shadow:0 0 0 9999px rgba(8,10,14,.72)}
#tut.tut-toque .tut-luz{animation:tutPulsa 1.4s ease-in-out infinite}
@keyframes tutPulsa{50%{box-shadow:0 0 0 9999px rgba(8,10,14,.68),0 0 0 6px color-mix(in srgb,var(--accent) 55%,transparent)}}
#tut .tut-card{position:fixed;pointer-events:auto;width:min(360px,calc(100vw - 24px));background:var(--card);color:var(--ink);border-radius:16px;padding:16px 18px 14px;box-shadow:0 18px 50px rgba(0,0,0,.4);border:1px solid var(--line);transition:opacity .28s ease .12s,transform .34s cubic-bezier(.22,1,.36,1) .12s;will-change:opacity,transform}
#tut .tut-card.tut-saindo{opacity:0;transform:translateY(6px) scale(.985);transition:opacity .16s ease,transform .16s ease;pointer-events:none}
#tut .tut-prog{height:4px;border-radius:99px;background:var(--track);overflow:hidden;margin-bottom:10px}
#tut .tut-prog i{display:block;width:0;height:100%;background:var(--accent);border-radius:99px;transition:width .5s cubic-bezier(.22,1,.36,1)}
#tut .tut-n{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
#tut h3{margin:4px 0 6px;font-size:17px;font-weight:800;letter-spacing:-.01em}
#tut p{margin:0 0 12px;font-size:14px;line-height:1.45;color:var(--ink2)}
#tut .tut-dica{display:flex;align-items:center;gap:8px;font-weight:700;color:var(--accent);font-size:13px}
#tut .tut-dedo{width:10px;height:10px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 0 var(--accent);animation:tutDedo 1.2s ease-out infinite}
@keyframes tutDedo{to{box-shadow:0 0 0 10px transparent}}
#tut .tut-bt{display:flex;align-items:center;gap:8px}
#tut .tut-pular{border:0;background:none;color:var(--muted);font:inherit;font-size:13px;font-weight:600;cursor:pointer;padding:6px 2px}
#tut .tut-pular:hover{color:var(--ink)}
@media (prefers-reduced-motion:reduce){#tut,#tut .tut-luz,#tut .tut-card,#tut .tut-card.tut-saindo{transition:none}#tut.tut-toque .tut-luz,#tut .tut-dedo{animation:none}}`;
  document.head.appendChild(css);

  // abriu o app já logado e ainda não viu o tutorial
  setTimeout(() => { if (typeof eu === 'function') tutorialAuto(); }, 600);
})();
