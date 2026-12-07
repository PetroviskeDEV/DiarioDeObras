/* =========================================================
   Sincronização entre aparelhos (Supabase / PostgREST)
   - Cada registro (usuário, funcionário, obra, diário) vira uma linha
     na tabela "registros" do servidor.
   - O app continua funcionando sem internet: as mudanças ficam numa
     fila e são enviadas quando a conexão volta.
   - A cada 10 s (e ao voltar para o app) ele baixa o que mudou.
   - Conflito: vale a última gravação de cada registro.
   ========================================================= */
const COLECOES = ['usuarios', 'funcionarios', 'obras', 'diarios'];
const SYNC_KEY = 'diarioObra.sync', SRV_KEY = 'diarioObra.servidor';
let sync = JSON.parse(localStorage.getItem(SYNC_KEY) || 'null') || { iniciado: false, enviado: {}, fila: {}, ultimo: null, quando: null };
let sincronizando = false, estadoSync = 'off', timerSync = null, pendenteRender = false;

function servidor() {
  let c = null;
  try { c = JSON.parse(localStorage.getItem(SRV_KEY) || 'null'); } catch (e) {}
  c = c || window.SERVIDOR || {};
  return c.url && c.key ? { url: c.url.replace(/\/+$/, ''), key: c.key } : null;
}
const salvarSync = () => localStorage.setItem(SYNC_KEY, JSON.stringify(sync));
const hashStr = s => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const ch = s.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };

function registrosLocais() {
  const m = {};
  COLECOES.forEach(c => (db[c] || []).forEach(r => { m[c + '|' + r.id] = r; }));
  m['config|config'] = { id: 'config', empresa: db.empresa, demo: !!db.demo, jornada: +db.jornada || 9, cargos: db.cargos || null };
  return m;
}
// compara o banco local com o que já foi enviado e coloca na fila o que mudou
function detectarMudancas() {
  if (!servidor() || !sync.iniciado) return;
  const m = registrosLocais();
  for (const k in m) if (sync.enviado[k] !== hashStr(JSON.stringify(m[k]))) sync.fila[k] = 1;
  for (const k in sync.enviado) if (!m[k]) sync.fila[k] = 1;
  salvarSync();
}
function aoSalvar() { if (!servidor()) return; detectarMudancas(); pintarSync(); clearTimeout(timerSync); timerSync = setTimeout(sincronizar, 400); }

async function api(caminho, opts = {}) {
  const s = servidor();
  // Chave nova (sb_publishable_…) vai só no header apikey; a antiga (anon, JWT "eyJ…") também no Authorization.
  const auth = s.key.startsWith('eyJ') ? { Authorization: 'Bearer ' + s.key } : {};
  const r = await fetch(s.url + '/rest/v1/' + caminho, { ...opts, headers: { apikey: s.key, ...auth, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 200));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}

async function enviar() {
  const chaves = Object.keys(sync.fila); if (!chaves.length) return;
  const m = registrosLocais();
  for (let i = 0; i < chaves.length; i += 25) {
    const lote = chaves.slice(i, i + 25);
    const linhas = lote.map(k => { const [colecao, ...resto] = k.split('|'); const r = m[k]; return { colecao, id: resto.join('|'), dados: r || null, excluido: !r }; });
    await api('registros?on_conflict=colecao,id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(linhas) });
    lote.forEach(k => { const r = m[k]; if (r) sync.enviado[k] = hashStr(JSON.stringify(r)); else delete sync.enviado[k]; delete sync.fila[k]; });
    salvarSync();
  }
}
function aplicar(r) {
  if (r.colecao === 'config') {
    if (r.excluido || !r.dados) return false;
    const cg = Array.isArray(r.dados.cargos) ? r.dados.cargos : null;
    const mud = db.empresa !== r.dados.empresa || !!db.demo !== !!r.dados.demo || (+db.jornada || 9) !== (+r.dados.jornada || 9) || (cg && JSON.stringify(cg) !== JSON.stringify(db.cargos));
    db.empresa = r.dados.empresa; db.demo = !!r.dados.demo; db.jornada = +r.dados.jornada || 9; if (cg) db.cargos = cg; return mud;
  }
  const arr = db[r.colecao]; if (!Array.isArray(arr)) return false;
  const i = arr.findIndex(x => x.id === r.id);
  if (r.excluido) { if (i >= 0) { arr.splice(i, 1); return true; } return false; }
  if (i >= 0) { if (JSON.stringify(arr[i]) === JSON.stringify(r.dados)) return false; arr[i] = r.dados; } else arr.push(r.dados);
  return true;
}
async function receber() {
  // volta 5 s para não perder gravações que terminaram fora de ordem (reaplicar é inofensivo)
  const desde = sync.ultimo ? new Date(Date.parse(sync.ultimo) - 5000).toISOString() : null;
  let mudou = false, off = 0;
  for (;;) {
    const rows = await api('registros?select=colecao,id,dados,excluido,atualizado_em&order=atualizado_em.asc&limit=500&offset=' + off + (desde ? '&atualizado_em=gt.' + encodeURIComponent(desde) : ''));
    for (const r of rows) {
      const k = r.colecao + '|' + r.id;
      if (!sync.ultimo || r.atualizado_em > sync.ultimo) sync.ultimo = r.atualizado_em;
      if (sync.fila[k]) continue; // alteração local ainda não enviada tem prioridade
      if (aplicar(r)) mudou = true;
      if (r.excluido) delete sync.enviado[k]; else sync.enviado[k] = hashStr(JSON.stringify(r.dados));
    }
    off += rows.length; if (rows.length < 500) break;
  }
  if (mudou) localStorage.setItem(DB_KEY, JSON.stringify(db));
  salvarSync(); return mudou;
}

// primeira conexão deste aparelho: servidor vazio recebe os dados daqui; senão o aparelho baixa tudo do servidor
async function primeiraConexao() {
  const tem = await api('registros?select=id&limit=1');
  sync = { iniciado: true, enviado: {}, fila: {}, ultimo: null, quando: null };
  if (!tem.length) { salvarSync(); detectarMudancas(); return 'enviando'; }
  db = { empresa: db.empresa, demo: false, usuarios: [], funcionarios: [], obras: [], diarios: [] };
  localStorage.setItem(DB_KEY, JSON.stringify(db)); salvarSync(); return 'baixando';
}

async function sincronizar() {
  if (!servidor() || sincronizando) return;
  if (!navigator.onLine) return setEstado('offline');
  sincronizando = true; setEstado('sync');
  try {
    if (!sync.iniciado) await primeiraConexao();
    detectarMudancas();
    await enviar();
    const mudou = await receber();
    sync.quando = new Date().toISOString(); salvarSync();
    setEstado(Object.keys(sync.fila).length ? 'pendente' : 'ok');
    if (mudou) aoReceber();
  } catch (e) {
    console.warn('Sincronização:', e);
    setEstado(navigator.onLine ? 'erro' : 'offline', e.message);
  } finally { sincronizando = false; }
}

const emFormulario = () => /^#\/(novo-diario|nova-obra|novo-usuario|usuario)|\/editar$/.test(location.hash) || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
function aoReceber() {
  if (!sess || !eu()) { if (sess && !eu()) toast('Seu acesso foi alterado pelo gestor'); return render(); }
  if (emFormulario()) { pendenteRender = true; return; } // não atrapalha quem está digitando
  const y = scrollY; render(); scrollTo(0, y);
}
window.addEventListener('hashchange', () => { pendenteRender = false; });

/* ---------- indicador e tela de configuração ---------- */
const ESTADOS = { off: ['#9aa4b2', 'Só neste aparelho'], ok: ['#1d8a4c', 'Sincronizado'], sync: ['#2f6fdf', 'Sincronizando…'], pendente: ['#b77d00', 'Alterações aguardando envio'], offline: ['#b77d00', 'Sem internet — salvo no aparelho'], erro: ['#cf3b3b', 'Erro ao sincronizar'] };
let erroSync = '';
function setEstado(e, msg) { estadoSync = e; erroSync = msg || ''; pintarSync(); }
function pintarSync() {
  const st = !servidor() ? 'off' : (estadoSync === 'ok' && Object.keys(sync.fila).length ? 'pendente' : estadoSync);
  const [cor, txt] = ESTADOS[st] || ESTADOS.off;
  document.querySelectorAll('.sync-dot').forEach(el => { el.style.setProperty('--c', cor); el.title = txt; el.dataset.st = st; const t = el.querySelector('span'); if (t) t.textContent = txt; });
  const b = document.getElementById('blocoSync'); if (b) b.innerHTML = conteudoSync();
}
function conteudoSync() {
  const s = servidor(), fila = Object.keys(sync.fila).length;
  if (!s) return `<div class="muted small">Os dados estão salvos <b>só neste aparelho</b>. Conecte a um servidor para que todos os aparelhos vejam as mesmas informações.</div>`;
  const [cor, txt] = ESTADOS[estadoSync] || ESTADOS.off;
  return `<div class="row small"><span class="dot" style="background:${cor}"></span><b>${txt}</b></div>
    <div class="muted small" style="margin-top:4px">${fila ? fila + ' alteração(ões) na fila · ' : ''}${sync.quando ? 'Última sincronização: ' + new Date(sync.quando).toLocaleString('pt-BR') : 'Ainda não sincronizou'}${erroSync ? '<br>' + esc(erroSync) : ''}</div>`;
}
function blocoSyncAjustes() {
  const s = servidor(), admin = role() === 'admin', fixo = !!(window.SERVIDOR && window.SERVIDOR.url);
  return `<div class="sec">Sincronização entre aparelhos</div>
    <div class="card"><div id="blocoSync">${conteudoSync()}</div>
      ${s ? `<button class="btn sm sec2" style="margin-top:12px" onclick="sincronizar()">Sincronizar agora</button>` : ''}
      ${admin && !fixo ? `<details style="margin-top:12px" ${s ? '' : 'open'}><summary class="small" style="cursor:pointer;font-weight:600">${s ? 'Trocar servidor' : 'Conectar servidor'}</summary>
        <form onsubmit="conectarServidor(event)" style="margin-top:10px">
          <label class="f"><span>URL do projeto Supabase</span><input class="in" name="url" placeholder="https://xxxx.supabase.co" value="${esc(s?.url || '')}" required></label>
          <label class="f"><span>Chave pública (anon key)</span><input class="in" name="key" value="${esc(s?.key || '')}" required></label>
          <button class="btn block">Conectar</button>
          ${s ? `<button type="button" class="btn danger block" style="margin-top:8px" onclick="desconectarServidor()">Desconectar este aparelho</button>` : ''}
        </form>
        <p class="muted small">Para todos os aparelhos já entrarem conectados, coloque esses dados no arquivo <b>config.js</b> ao publicar o app.</p></details>` : ''}
    </div>`;
}
async function conectarServidor(e) {
  e.preventDefault();
  const fd = new FormData(e.target), antigo = localStorage.getItem(SRV_KEY);
  localStorage.setItem(SRV_KEY, JSON.stringify({ url: fd.get('url').trim(), key: fd.get('key').trim() }));
  try {
    const tem = await api('registros?select=id&limit=1');
    if (tem.length && !confirm('O servidor já tem dados. Os dados deste aparelho serão substituídos pelos do servidor. Continuar?')) throw new Error('cancelado');
    sync = { iniciado: false, enviado: {}, fila: {}, ultimo: null, quando: null }; salvarSync();
    await sincronizar();
    toast(tem.length ? 'Conectado: dados baixados do servidor' : 'Conectado: dados enviados ao servidor');
    render();
  } catch (err) {
    if (antigo) localStorage.setItem(SRV_KEY, antigo); else localStorage.removeItem(SRV_KEY);
    if (err.message !== 'cancelado') alert('Não foi possível conectar: ' + err.message + '\n\nConfira a URL, a chave e se o script supabase.sql foi executado.');
  }
}
function desconectarServidor() {
  if (!confirm('Desconectar este aparelho? Os dados ficam salvos aqui, mas param de sincronizar.')) return;
  localStorage.removeItem(SRV_KEY); sync = { iniciado: false, enviado: {}, fila: {}, ultimo: null, quando: null }; salvarSync(); setEstado('off'); render();
}

/* ---------- ciclo ---------- */
window.addEventListener('online', sincronizar);
window.addEventListener('offline', () => setEstado('offline'));
document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
document.addEventListener('focusout', () => { if (pendenteRender) setTimeout(() => { if (pendenteRender && !emFormulario()) { pendenteRender = false; aoReceber(); } }, 300); });
setInterval(() => { if (!document.hidden) sincronizar(); }, 10000);
if (servidor()) { setEstado('sync'); sincronizar(); } else pintarSync();
