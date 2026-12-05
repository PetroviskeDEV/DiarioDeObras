/* =========================================================
   Gráficos do Diário de Obra (SVG desenhado na largura real da tela)
   Cores por função, iguais em todo o app:
     --s1 azul  = horas    --s2 verde-água = avanço físico
     --s3 laranja = horas além da jornada   cinza tracejado = planejado/prazo
   ========================================================= */
const G = { specs: {}, n: 0 };
const REDUZ = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Marca o lugar do gráfico; o desenho acontece depois que a tela existe (precisa da largura).
function grafico(fn, altura, rotulo) {
  const id = 'g' + (++G.n);
  G.specs[id] = fn;
  return `<div class="chart" id="${id}" style="height:${altura}px" role="img" aria-label="${esc(rotulo || '')}"></div>`;
}
function desenharGraficos(semAnim) {
  for (const id in G.specs) {
    const el = document.getElementById(id);
    if (!el) { delete G.specs[id]; continue; }
    el.classList.toggle('sem-anim', !!semAnim);
    try { el.innerHTML = G.specs[id](el.clientWidth, el.clientHeight); } catch (e) { console.error(e); }
  }
  if (!semAnim) animarNumeros();
}
let _rz; window.addEventListener('resize', () => { clearTimeout(_rz); _rz = setTimeout(() => desenharGraficos(true), 150); });

function escala(max, n = 4) {
  if (!(max > 0)) return { max: n, passo: 1 };
  const bruto = max / n, p = Math.pow(10, Math.floor(Math.log10(bruto)));
  const passo = [1, 2, 2.5, 5, 10].find(k => k * p >= bruto) * p;
  return { max: passo * Math.ceil(max / passo - 1e-9), passo };
}
const fmtEixo = v => v >= 10000 ? Math.round(v / 1000) + ' mil' : (Math.round(v * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
// coluna com ponta arredondada (4px) e base reta
function barraV(x, y, w, h, r) {
  if (h <= 0.5) return '';
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/* ---------- colunas (uma série, ou base + excedente empilhado) ----------
   dados: [{ rot, v, v2, tip }]  opções: { fmt, ref, refRot, rotulos: 'todos'|'ultimo'|'max', cor, cor2 } */
function colunas(dados, o = {}) {
  return (W, H) => {
    const fmt = o.fmt || fmtN, mL = 40, mR = 8, mT = 20, mB = 24;
    const tot = dados.map(d => (d.v || 0) + (d.v2 || 0));
    const sc = escala(Math.max(o.ref || 0, ...tot, 1));
    const cw = W - mL - mR, ch = H - mT - mB, band = cw / dados.length, bw = Math.max(3, Math.min(24, band * 0.62));
    const Y = v => mT + ch - (v / sc.max) * ch;
    const c1 = o.cor || 'var(--s1)', c2 = o.cor2 || 'var(--s3)';
    let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
    for (let t = 0; t <= sc.max + 1e-9; t += sc.passo) s += `<line class="grid" x1="${mL}" x2="${W - mR}" y1="${Y(t)}" y2="${Y(t)}"/><text class="ax" x="${mL - 8}" y="${Y(t) + 4}" text-anchor="end">${fmtEixo(t)}</text>`;
    const larg = Math.max(...dados.map(d => String(d.rot).length)) * 6.6 + 6;
    const passoRot = Math.max(1, Math.ceil(larg / band));
    const imax = tot.indexOf(Math.max(...tot));
    dados.forEach((d, i) => {
      const cx = mL + band * i + band / 2, x = cx - bw / 2, v1 = d.v || 0, v2 = d.v2 || 0;
      const h1 = (v1 / sc.max) * ch, h2 = (v2 / sc.max) * ch;
      s += `<rect class="hit" x="${mL + band * i}" y="${mT}" width="${band}" height="${ch}" data-tip="${esc(d.tip || '')}"/>`;
      s += `<g class="col" style="--i:${i}">`;
      if (v1 > 0) s += v2 > 0 ? `<rect x="${x}" y="${Y(v1)}" width="${bw}" height="${h1}" style="fill:${c1}"/>` : `<path d="${barraV(x, Y(v1), bw, h1, 4)}" style="fill:${c1}"/>`;
      if (v2 > 0) s += `<path d="${barraV(x, Y(v1 + v2), bw, Math.max(0, h2 - 2), 4)}" style="fill:${c2}"/>`;
      s += '</g>';
      if ((dados.length - 1 - i) % passoRot === 0) s += `<text class="ax" x="${cx}" y="${H - 6}" text-anchor="middle">${esc(d.rot)}</text>`;
      const rotular = o.rotulos === 'todos' || (o.rotulos === 'ultimo' && i === dados.length - 1) || (o.rotulos === 'max' && i === imax);
      if (rotular && tot[i] > 0) s += `<text class="val" x="${cx}" y="${Y(tot[i]) - 7}" text-anchor="middle">${fmt(tot[i])}</text>`;
    });
    if (o.ref) s += `<line class="ref" x1="${mL}" x2="${W - mR}" y1="${Y(o.ref)}" y2="${Y(o.ref)}"/><text class="ax ref-t" x="${W - mR}" y="${Y(o.ref) - 6}" text-anchor="end">${esc(o.refRot || '')}</text>`;
    s += `<line class="base" x1="${mL}" x2="${W - mR}" y1="${mT + ch}" y2="${mT + ch}"/></svg>`;
    return s;
  };
}

/* ---------- linhas no tempo (mesma escala, uma só régua) ----------
   series: [{ nome, cor, pts: [[iso, v]], plano: true (linha de referência tracejada, interpolada) }]
   opções: { ymax, suf, hoje } */
function linhas(series, o = {}) {
  return (W, H) => {
    const mL = 40, mR = 50, mT = 16, mB = 26, suf = o.suf || '';
    const T = s => new Date(s + 'T12:00').getTime();
    const pts = series.flatMap(s => s.pts);
    if (!pts.length) return '';
    const x0 = Math.min(...pts.map(p => T(p[0]))), x1 = Math.max(...pts.map(p => T(p[0])), o.hoje ? T(o.hoje) : 0);
    const sc = escala(Math.max(o.ymax || 0, ...pts.map(p => p[1])), 4);
    const cw = W - mL - mR, ch = H - mT - mB;
    const X = s => mL + ((T(s) - x0) / Math.max(1, x1 - x0)) * cw, Y = v => mT + ch - (v / sc.max) * ch;
    const valorEm = (s, d) => {
      const ps = s.pts; if (!ps.length || d < ps[0][0]) return null;
      let k = 0; while (k + 1 < ps.length && ps[k + 1][0] <= d) k++;
      if (s.plano && k + 1 < ps.length) { const a = ps[k], b = ps[k + 1], f = (T(d) - T(a[0])) / (T(b[0]) - T(a[0])); return a[1] + (b[1] - a[1]) * f; }
      if (s.plano && d > ps[ps.length - 1][0]) return ps[ps.length - 1][1];
      return ps[k][1];
    };
    let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
    for (let t = 0; t <= sc.max + 1e-9; t += sc.passo) s += `<line class="grid" x1="${mL}" x2="${W - mR}" y1="${Y(t)}" y2="${Y(t)}"/><text class="ax" x="${mL - 8}" y="${Y(t) + 4}" text-anchor="end">${fmtEixo(t)}${suf}</text>`;
    const nT = W < 420 ? 3 : 5;
    for (let k = 0; k < nT; k++) {
      const d = iso(new Date(x0 + (x1 - x0) * k / (nT - 1)));
      s += `<text class="ax" x="${X(d)}" y="${H - 6}" text-anchor="${k === 0 ? 'start' : k === nT - 1 ? 'end' : 'middle'}">${d.slice(8)}/${d.slice(5, 7)}</text>`;
    }
    if (o.hoje && T(o.hoje) < x1) s += `<line class="hoje" x1="${X(o.hoje)}" x2="${X(o.hoje)}" y1="${mT}" y2="${mT + ch}"/><text class="ax" x="${X(o.hoje) + 4}" y="${mT + 10}">hoje</text>`;
    // dicas: uma faixa por data
    const datas = [...new Set(pts.map(p => p[0]))].sort();
    datas.forEach((d, i) => {
      const xa = i ? (X(datas[i - 1]) + X(d)) / 2 : mL, xb = i < datas.length - 1 ? (X(d) + X(datas[i + 1])) / 2 : W - mR;
      const linhasTip = series.map(se => { const v = valorEm(se, d); return v == null ? null : `${se.cor}~${se.nome}: ${fmtN(v)}${suf}`; }).filter(Boolean);
      s += `<rect class="hit" x="${xa}" y="${mT}" width="${Math.max(1, xb - xa)}" height="${ch}" data-gx="${X(d)}" data-tip="${esc(fmtData(d) + '|' + linhasTip.join('|'))}"/>`;
    });
    s += `<line class="guia" x1="0" x2="0" y1="${mT}" y2="${mT + ch}" style="display:none"/>`;
    // linhas
    const fins = [];
    series.forEach(se => {
      if (!se.pts.length) return;
      const d = se.pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join('');
      if (se.plano) { s += `<path class="ln-ref" d="${d}"/>`; return; }
      const ult = se.pts[se.pts.length - 1];
      s += `<path class="area" d="${d}L${X(ult[0]).toFixed(1)},${Y(0)}L${X(se.pts[0][0]).toFixed(1)},${Y(0)}Z" style="fill:${se.cor}"/>`;
      s += `<path class="ln" pathLength="1" d="${d}" style="stroke:${se.cor}"/>`;
      s += `<circle class="pt" cx="${X(ult[0])}" cy="${Y(ult[1])}" r="4.5" style="fill:${se.cor}"/>`;
      fins.push({ x: X(ult[0]), y: Y(ult[1]), v: ult[1] });
    });
    // rótulo no fim de cada linha, sem encavalar
    fins.sort((a, b) => a.y - b.y);
    for (let i = 1; i < fins.length; i++) if (fins[i].y - fins[i - 1].y < 15) fins[i].y = fins[i - 1].y + 15;
    fins.forEach(f => { s += `<text class="val" x="${f.x + 9}" y="${f.y + 4}">${fmtN(f.v)}${suf}</text>`; });
    s += `<line class="base" x1="${mL}" x2="${W - mR}" y1="${mT + ch}" y2="${mT + ch}"/></svg>`;
    return s;
  };
}

/* ---------- barras horizontais (HTML: nome, barra, valor) ---------- */
function barrasH(itens, o = {}) {
  if (!itens.length) return `<div class="empty">${o.vazio || 'Sem dados.'}</div>`;
  const max = o.max || Math.max(...itens.map(i => i.v), 1), fmt = o.fmt || fmtN;
  return `<div class="hb">${itens.map((it, k) => {
    const tag = it.href ? 'a' : 'div';
    return `<${tag} class="hb-r" ${it.href ? `href="${it.href}"` : ''} style="--i:${k}"><div class="hb-l"><b>${esc(it.rot)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</div>
      <div class="hb-t"><i style="--w:${Math.max(1.5, 100 * it.v / max)}%;background:${it.cor || o.cor || 'var(--s1)'}"></i></div><span class="hb-v">${fmt(it.v)}</span></${tag}>`;
  }).join('')}</div>`;
}

/* ---------- anel (um número em destaque) ---------- */
function anel(pct, cor, valor, rot, sub) {
  const p = Math.max(0, Math.min(100, pct || 0));
  return `<div class="anel"><div class="anel-g"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" class="anel-t"/>${p > 0 ? `<circle cx="60" cy="60" r="50" class="anel-v" pathLength="100" transform="rotate(-90 60 60)" style="stroke:${cor};stroke-dasharray:${p} 100"/>` : ''}</svg>
    <div class="anel-c"><b>${valor}</b></div></div><div class="anel-r">${rot}</div><small>${sub || ''}</small></div>`;
}

/* ---------- barra dupla da obra: avanço físico x horas, marca = prazo decorrido ---------- */
function bullet(o, s) {
  const mk = o.status !== 'concluida' ? `<em style="left:${Math.min(100, s.tempo)}%"></em>` : '';
  return `<div class="bul">
    <div class="bul-r"><span>Avanço físico</span><div class="bul-t"><i style="--w:${s.avanco}%;background:var(--s2)"></i>${mk}</div><b>${s.avanco}%</b></div>
    <div class="bul-r"><span>Horas</span><div class="bul-t"><i class="${s.pctH > 100 ? 'over' : ''}" style="--w:${Math.min(100, s.pctH)}%;background:var(--s1)"></i>${mk}</div><b>${s.pctH}%</b></div>
  </div>`;
}

/* ---------- números que sobem ---------- */
function animarNumeros() {
  if (REDUZ) return;
  document.querySelectorAll('[data-n]').forEach(el => {
    const alvo = +el.dataset.n, f = el.dataset.f, fim = el.innerHTML, t0 = performance.now(), dur = 900;
    if (!isFinite(alvo) || alvo <= 0) return;
    const fmt = v => f === 'h' ? fmtN(v) + ' h' : f === '%' ? Math.round(v) + '%' : fmtN(v);
    const passo = agora => {
      if (!el.isConnected) return;
      const k = Math.min(1, (agora - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      if (k < 1) { el.textContent = fmt(alvo * e); requestAnimationFrame(passo); } else el.innerHTML = fim;
    };
    requestAnimationFrame(passo);
  });
}

/* ---------- dica ao passar o dedo / mouse ---------- */
const tipEl = document.createElement('div'); tipEl.id = 'tip';
document.addEventListener('DOMContentLoaded', () => document.body.appendChild(tipEl));
let tipAlvo = null;
function esconderTip() {
  tipEl.style.display = 'none';
  if (tipAlvo) { tipAlvo.classList.remove('on'); const g = tipAlvo.ownerSVGElement?.querySelector('.guia'); if (g) g.style.display = 'none'; tipAlvo = null; }
}
function mostrarTip(alvo, x, y) {
  if (alvo !== tipAlvo) {
    esconderTip(); tipAlvo = alvo; alvo.classList.add('on');
    const [h, ...ls] = alvo.getAttribute('data-tip').split('|');
    tipEl.innerHTML = `<b>${esc(h)}</b>` + ls.map(l => { const [c, t] = l.includes('~') ? l.split('~') : [null, l]; return `<div>${c ? `<i style="background:${c}"></i>` : ''}${esc(t)}</div>`; }).join('');
    const gx = alvo.dataset.gx, g = alvo.ownerSVGElement?.querySelector('.guia');
    if (gx && g) { g.setAttribute('x1', gx); g.setAttribute('x2', gx); g.style.display = ''; }
  }
  tipEl.style.display = 'block';
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  tipEl.style.left = Math.max(8, Math.min(x + 14, innerWidth - w - 8)) + 'px';
  tipEl.style.top = (y - h - 14 < 8 ? y + 18 : y - h - 14) + 'px';
}
function aoMover(e) {
  const a = e.target.closest && e.target.closest('[data-tip]');
  if (a && a.getAttribute('data-tip')) mostrarTip(a, e.clientX, e.clientY); else if (tipAlvo) esconderTip();
}
document.addEventListener('pointermove', aoMover);
document.addEventListener('pointerdown', aoMover);
document.addEventListener('scroll', esconderTip, true);
