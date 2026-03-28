/* ═══════════════════════════════════════════════════════════
   Anna Browneria. – app.js  v5
   NEW: CRUD Produtos, Vendas do Dia, PIX
═══════════════════════════════════════════════════════════ */

let G = null;
let charts = {};
let calDate = new Date();
let corEvento = '#e8502a';
let _loading = false;

const C = {
  brown:'#7b3a10', caramel:'#c8732a', gold:'#c9850a',
  green:'#1b5e20', greenL:'#2e7d32',
  rose:'#b71c1c',  roseL:'#c62828',
  blue:'#0d47a1',  purple:'#4a148c',
  teal:'#00695c',  orange:'#e64a19',
  pix:'#32a84e',
};
const PALETTE = [C.caramel,C.gold,C.greenL,C.roseL,C.blue,C.purple,C.brown,'#00695c'];

Chart.defaults.color       = '#3d2000';
Chart.defaults.borderColor = '#d6c8b8';
Chart.defaults.font.family = "'DM Sans', sans-serif";
Chart.defaults.font.size   = 13;
Chart.defaults.font.weight = '600';

const TITLES = {
  overview:    ['Visão Geral','Resumo financeiro do mês'],
  ingredientes:['Ingredientes','Estoque e custo dos ingredientes'],
  despesas:    ['Despesas','Controle de gastos fixos e variáveis'],
  vendas:      ['Vendas','Ranking e evolução de vendas'],
  produtos:    ['Produtos','Catálogo com margens de lucro'],
  agenda:      ['Agenda','Calendário de eventos e entregas'],
  projecao:    ['Projeção','Estimativas para os próximos meses'],
  lancamentos: ['Registrar','Lançar vendas e despesas'],
  vendas_dia:  ['Vendas do Dia','Fechamento diário de caixa'],
  pix:         ['PIX','Recebimentos via PIX'],
};

// ── Boot ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const hoje = new Date();
  el('selMes').value  = hoje.getMonth() + 1;
  el('selAno').value  = hoje.getFullYear();
  el('dataHoje').textContent =
    hoje.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  el('vData').value   = hoje.toISOString().split('T')[0];
  el('evData').value  = hoje.toISOString().split('T')[0];

  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      const sec = item.dataset.section;
      document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
      el('section-'+sec).classList.add('active');
      el('pageTitle').textContent = TITLES[sec][0];
      el('pageSub').textContent   = TITLES[sec][1];
      if (sec === 'vendas_dia') renderVendasDia();
      if (sec === 'pix')        renderPix();
    });
  });

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) fecharModal(overlay.id);
    });
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay').forEach(m => {
        if (m.style.display !== 'none') fecharModal(m.id);
      });
    }
  });

  selecionarCor('#e8502a', document.querySelector('[data-cor="#e8502a"]'));
  carregar();
});

// ── API Helper ────────────────────────────────────────────────
async function apiCall(url, opts = {}) {
  const defaults = { headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' } };
  const options = { ...defaults, ...opts };
  if (opts.headers) options.headers = { ...defaults.headers, ...opts.headers };
  try {
    const res = await fetch(url, options);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const texto = await res.text();
      throw new Error(`Servidor retornou HTML (status ${res.status}). Verifique se o Flask está rodando.`);
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.erro || `Erro HTTP ${res.status}`);
    return data;
  } catch (err) {
    if (err.name === 'TypeError' && err.message.includes('fetch')) {
      throw new Error('Não foi possível conectar ao servidor. Verifique se o Flask está rodando na porta 5000.');
    }
    throw err;
  }
}

async function apiGet(url)        { return apiCall(url, { method: 'GET' }); }
async function apiPost(url, body) { return apiCall(url, { method: 'POST',   body: JSON.stringify(body) }); }
async function apiPut(url, body)  { return apiCall(url, { method: 'PUT',    body: JSON.stringify(body) }); }
async function apiDelete(url)     { return apiCall(url, { method: 'DELETE' }); }

// ── Toast ─────────────────────────────────────────────────────
function toast(msg, tipo = 'ok') {
  const container = el('toastContainer') || criarToastContainer();
  const t = document.createElement('div');
  t.className = `toast toast-${tipo}`;
  t.innerHTML = `<span class="toast-icon">${tipo==='ok'?'✅':tipo==='err'?'❌':'⚠️'}</span><span>${msg}</span>`;
  container.appendChild(t);
  requestAnimationFrame(() => t.classList.add('toast-show'));
  setTimeout(() => { t.classList.remove('toast-show'); setTimeout(() => t.remove(), 400); }, 3500);
}

function criarToastContainer() {
  const c = document.createElement('div');
  c.id = 'toastContainer';
  c.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9999;display:flex;flex-direction:column;gap:10px;pointer-events:none';
  document.body.appendChild(c);
  return c;
}

// ── Confirmação ───────────────────────────────────────────────
function confirmar(msg) {
  return new Promise(resolve => {
    el('confirmMsg').textContent = msg;
    el('modalConfirm').style.display = 'flex';
    el('btnConfirmOk').onclick  = () => { fecharModal('modalConfirm'); resolve(true);  };
    el('btnConfirmNo').onclick  = () => { fecharModal('modalConfirm'); resolve(false); };
  });
}

// ── Loading ───────────────────────────────────────────────────
function setLoading(on) {
  _loading = on;
  const spinner = el('loadingSpinner');
  if (spinner) spinner.style.display = on ? 'flex' : 'none';
}

// ── Fetch principal ───────────────────────────────────────────
async function carregar() {
  setLoading(true);
  try {
    const mes = el('selMes').value;
    const ano = el('selAno').value;
    G = await apiGet(`/api/dashboard?mes=${mes}&ano=${ano}`);
    renderTudo();
  } catch (err) {
    toast(err.message, 'err');
  } finally {
    setLoading(false);
  }
}

function renderTudo() {
  renderKPIs();
  renderMeta();
  renderChartDiario();
  renderChartPizza();
  renderIngredientes();
  renderDespesas();
  renderVendas();
  renderProdutos();
  renderCalendario();
  renderEventos();
  renderProjecao();
  popularVendaProduto();
  // Renderiza seções ativas
  const secAtiva = document.querySelector('.section.active');
  if (secAtiva) {
    if (secAtiva.id === 'section-vendas_dia') renderVendasDia();
    if (secAtiva.id === 'section-pix') renderPix();
  }
}

// ── KPIs ──────────────────────────────────────────────────────
function renderKPIs() {
  const k = G.kpis;
  t('kReceita', fmt(k.receita));
  t('kLucro',   fmt(k.lucro));
  t('kMargem',  k.margem + '%');
  t('kItens',   k.total_itens + ' un.');
  t('kTicket',  fmt(k.ticket_medio) + '/dia');
  t('kDesp',    fmt(k.despesas_fixas));
  // KPIs de hoje
  if (el('kHojeReceita')) t('kHojeReceita', fmt(k.receita_hoje));
  if (el('kHojeLucro'))   t('kHojeLucro',   fmt(k.lucro_hoje));
  if (el('kHojePix'))     t('kHojePix',      fmt(k.pix_hoje));
}

// ── Meta ──────────────────────────────────────────────────────
function renderMeta() {
  const k = G.kpis;
  const pct = Math.min(k.progresso_meta, 100);
  el('progFill').style.width = pct + '%';
  t('metaPct',   k.progresso_meta + '% da meta atingida');
  t('metaTexto', `Meta: ${fmt(k.meta_mensal)}  ·  Receita: ${fmt(k.receita)}`);
}

// ── Charts ────────────────────────────────────────────────────
function renderChartDiario() {
  const vpd = G.vendas_por_dia;
  const labels = Object.keys(vpd).map(d => { const [,m,di]=d.split('-'); return `${di}/${m}`; });
  kill('cDiario');
  charts.cDiario = new Chart(el('cDiario'), {
    type: 'line',
    data: { labels,
      datasets: [
        { label:'Receita', data:Object.values(vpd).map(v=>v.receita),
          borderColor:C.brown, backgroundColor:rgba(C.brown,.12), tension:.4, fill:true, pointRadius:3, borderWidth:2 },
        { label:'Lucro',   data:Object.values(vpd).map(v=>v.lucro),
          borderColor:C.greenL, backgroundColor:rgba(C.greenL,.10), tension:.4, fill:true, pointRadius:3, borderWidth:2 },
      ]
    },
    options: { responsive:true, interaction:{mode:'index',intersect:false},
      plugins:{ legend:{ position:'top', labels:{ color:'#3d2000', font:{size:13,weight:'600'} } } },
      scales: {
        y:{ ticks:{ callback:v=>'R$'+v, color:'#3d2000', font:{weight:'600'} }, grid:{color:'#e8ddd0'} },
        x:{ ticks:{ color:'#3d2000', font:{weight:'500'} }, grid:{display:false} }
      }
    }
  });
}

function renderChartPizza() {
  const k = G.kpis;
  kill('cPizza');
  charts.cPizza = new Chart(el('cPizza'), {
    type: 'doughnut',
    data: { labels:['Custo Variável','Despesas','Lucro'],
      datasets:[{ data:[k.custo_variavel, k.despesas_fixas, Math.max(k.lucro,0)],
        backgroundColor:[C.roseL, C.purple, C.greenL], borderWidth:0, hoverOffset:6 }]
    },
    options: { cutout:'62%', plugins:{
      legend:{ position:'bottom', labels:{ color:'#3d2000', font:{size:13,weight:'600'}, padding:12 } }
    }}
  });
}

function renderChartLucro() {
  const hist = G.historico;
  kill('cGraficoLucro');
  charts.cGraficoLucro = new Chart(el('cGraficoLucro'), {
    type: 'bar',
    data: {
      labels: hist.map(h => h.label),
      datasets: [
        { label:'Receita',        data:hist.map(h=>h.receita),        backgroundColor:rgba(C.brown,.85), borderRadius:6, borderSkipped:false },
        { label:'Lucro Líquido',  data:hist.map(h=>h.lucro),          backgroundColor:rgba(C.greenL,.85),borderRadius:6, borderSkipped:false },
        { label:'Custo Variável', data:hist.map(h=>h.custo_variavel), backgroundColor:rgba(C.roseL,.75), borderRadius:6, borderSkipped:false },
      ]
    },
    options: { responsive:true, interaction:{mode:'index',intersect:false},
      plugins:{ legend:{ position:'top', labels:{ color:'#3d2000', font:{size:13,weight:'600'}, padding:14 } },
        tooltip:{ callbacks:{ label: ctx => ` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}` } } },
      scales:{
        x:{ ticks:{ color:'#3d2000', font:{weight:'600',size:13} }, grid:{display:false} },
        y:{ ticks:{ callback:v=>'R$'+v.toLocaleString('pt-BR'), color:'#3d2000', font:{weight:'600'} }, grid:{color:'#e8ddd0'} }
      }
    }
  });
}

function renderChartDespesasBarra() {
  const cats   = {};
  G.despesas.forEach(d => { cats[d.categoria] = (cats[d.categoria]||0) + d.valor; });
  const sorted = Object.entries(cats).sort((a,b)=>b[1]-a[1]);
  kill('cGraficoDespesas');
  charts.cGraficoDespesas = new Chart(el('cGraficoDespesas'), {
    type: 'bar',
    data: {
      labels: sorted.map(x=>x[0]),
      datasets:[{ label:'Total (R$)', data:sorted.map(x=>x[1]),
        backgroundColor:PALETTE.map(c=>rgba(c,.85)), borderRadius:7, borderSkipped:false }]
    },
    options: { indexAxis:'y', responsive:true,
      plugins:{ legend:{display:false}, tooltip:{ callbacks:{ label: ctx => ` ${fmt(ctx.parsed.x)}` } } },
      scales:{
        x:{ ticks:{ callback:v=>'R$'+v, color:'#3d2000', font:{weight:'600',size:13} }, grid:{color:'#e8ddd0'} },
        y:{ ticks:{ color:'#3d2000', font:{weight:'700',size:14} }, grid:{display:false} }
      }
    }
  });
}

function renderChartProjecaoArea() {
  const hist = G.historico;
  const proj = G.projecao;
  const labelsHist = hist.map(h=>h.label);
  const labelsFut  = proj.map(p=>p.mes);
  const allLabels  = [...labelsHist, ...labelsFut];
  const recHist    = hist.map(h=>h.receita);
  const lucHist    = hist.map(h=>h.lucro);
  const recProj    = proj.map(p=>p.receita_proj);
  const lucProj    = proj.map(p=>p.lucro_proj);

  kill('cGraficoProjecao');
  charts.cGraficoProjecao = new Chart(el('cGraficoProjecao'), {
    type: 'line',
    data: {
      labels: allLabels,
      datasets: [
        { label:'Receita (histórico)', data:[...recHist, ...Array(labelsFut.length).fill(null)],
          borderColor:C.brown, backgroundColor:rgba(C.brown,.13), tension:.4, fill:true, pointRadius:5, borderWidth:2.5 },
        { label:'Receita (projeção)',
          data:[...Array(labelsHist.length-1).fill(null), recHist[recHist.length-1], ...recProj],
          borderColor:C.caramel, backgroundColor:rgba(C.caramel,.08), tension:.4, fill:true, pointRadius:5, borderWidth:2.5, borderDash:[6,4] },
        { label:'Lucro (histórico)', data:[...lucHist, ...Array(labelsFut.length).fill(null)],
          borderColor:C.greenL, backgroundColor:rgba(C.greenL,.10), tension:.4, fill:true, pointRadius:5, borderWidth:2.5 },
        { label:'Lucro (projeção)',
          data:[...Array(labelsHist.length-1).fill(null), lucHist[lucHist.length-1], ...lucProj],
          borderColor:'#43a047', backgroundColor:rgba('#43a047',.05), tension:.4, fill:true, pointRadius:5, borderWidth:2.5, borderDash:[6,4] },
      ]
    },
    options: { responsive:true, interaction:{mode:'index',intersect:false},
      plugins:{ legend:{ position:'top', labels:{ color:'#3d2000', font:{size:13,weight:'600'}, padding:14 } },
        tooltip:{ callbacks:{ label: ctx => ctx.parsed.y !== null ? ` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}` : null } } },
      scales:{
        x:{ ticks:{ color:'#3d2000', font:{weight:'600',size:13} }, grid:{display:false} },
        y:{ ticks:{ callback:v=>'R$'+v.toLocaleString('pt-BR'), color:'#3d2000', font:{weight:'600'} }, grid:{color:'#e8ddd0'} }
      }
    }
  });
}

// ── INGREDIENTES ──────────────────────────────────────────────
function renderIngredientes() {
  const list  = G.ingredientes;
  const total = list.reduce((s,i) => s + i.quantidade * i.preco_unit, 0);
  const mais  = list.length ? list.reduce((a,b) => (a.preco_unit > b.preco_unit ? a : b)) : {};

  t('igTotal', list.length + ' tipos');
  t('igCusto', fmt(total));
  t('igQtd',   list.length);
  t('igCaro',  mais.nome ? `${mais.nome} (${fmt(mais.preco_unit)})` : '—');

  el('bodyIng').innerHTML = list.map(i => {
    const sub  = i.quantidade * i.preco_unit;
    const pct  = total > 0 ? (sub/total*100).toFixed(0) : 0;
    const warn = i.quantidade <= 1 ? '⚠️ ' : '';
    return `<tr>
      <td><strong>${warn}${i.nome}</strong></td>
      <td><span class="tbl-tag ${i.categoria}">${i.categoria}</span></td>
      <td class="${i.quantidade <= 1 ? 'text-warn' : ''}">${i.quantidade} ${i.unidade}</td>
      <td>${i.unidade}</td>
      <td>${fmt(i.preco_unit)}</td>
      <td>
        <strong>${fmt(sub)}</strong>
        <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct}%"></div></div>
      </td>
      <td>
        <button class="btn btn-sm" onclick="abrirIngrediente(${i.id})" title="Editar">✏️</button>
        <button class="btn btn-danger" onclick="deletarIngrediente(${i.id})" title="Remover">🗑️</button>
      </td>
    </tr>`;
  }).join('');

  el('footIng').innerHTML = `<tr>
    <td colspan="5" style="font-weight:700;color:var(--text2);padding:10px 14px">Total do Estoque</td>
    <td style="font-weight:700;color:var(--brown);padding:10px 14px">${fmt(total)}</td><td></td>
  </tr>`;

  kill('cIngredientes');
  charts.cIngredientes = new Chart(el('cIngredientes'), {
    type: 'bar',
    data: { labels:list.map(i=>i.nome),
      datasets:[{ label:'Custo Total (R$)', data:list.map(i=>+(i.quantidade*i.preco_unit).toFixed(2)),
        backgroundColor:PALETTE.map(c=>rgba(c,.85)), borderRadius:5 }]
    },
    options: { responsive:true, plugins:{legend:{display:false}},
      scales:{
        y:{ ticks:{callback:v=>'R$'+v, color:'#3d2000', font:{weight:'600'}}, grid:{color:'#e8ddd0'} },
        x:{ ticks:{color:'#3d2000', font:{weight:'600'}, maxRotation:30}, grid:{display:false} }
      }
    }
  });
}

// ── DESPESAS ──────────────────────────────────────────────────
function renderDespesas() {
  const list  = G.despesas;
  const total = list.reduce((s,d)=>s+d.valor, 0);
  const pagas = list.filter(d=>d.pago).reduce((s,d)=>s+d.valor, 0);
  const pend  = total - pagas;

  t('dTotal', fmt(total));
  t('dPagas', fmt(pagas));
  t('dPend',  fmt(pend));
  t('dQtd',   list.length + ' itens');

  el('bodyDesp').innerHTML = list.map(d => `<tr>
    <td><strong>${d.nome}</strong></td>
    <td><span class="tbl-tag">${d.categoria}</span></td>
    <td><strong>${fmt(d.valor)}</strong></td>
    <td>${d.vencimento ? 'Dia ' + d.vencimento : '—'}</td>
    <td>
      <span class="badge ${d.pago?'badge-pago':'badge-pendente'}" style="cursor:pointer"
        onclick="togglePago(${d.id},${!d.pago})">
        ${d.pago ? '✅ Pago' : '⏳ Pendente'}
      </span>
    </td>
    <td>
      <button class="btn btn-sm" onclick="abrirDespesa(${d.id})" title="Editar">✏️</button>
      <button class="btn btn-danger" onclick="deletarDespesa(${d.id})" title="Remover">🗑️</button>
    </td>
  </tr>`).join('');

  const cats = G.despesas_cats;
  kill('cDespCat');
  charts.cDespCat = new Chart(el('cDespCat'), {
    type: 'pie',
    data: { labels:Object.keys(cats),
      datasets:[{ data:Object.values(cats), backgroundColor:PALETTE, borderWidth:0 }]
    },
    options: { plugins:{ legend:{ position:'bottom', labels:{ color:'#3d2000', font:{size:13,weight:'600'}, padding:10 } } } }
  });

  renderChartDespesasBarra();
}

// ── VENDAS ────────────────────────────────────────────────────
function renderVendas() {
  const vpd = G.vendas_por_dia;
  kill('cVendasDia');
  charts.cVendasDia = new Chart(el('cVendasDia'), {
    type: 'bar',
    data: { labels:Object.keys(vpd).map(d=>{ const[,m,di]=d.split('-'); return `${di}/${m}`; }),
      datasets:[{ label:'Itens Vendidos', data:Object.values(vpd).map(v=>v.itens),
        backgroundColor:rgba(C.brown,.8), borderRadius:4 }]
    },
    options: { responsive:true, plugins:{legend:{display:false}},
      scales:{ x:{grid:{display:false}, ticks:{color:'#3d2000',font:{weight:'600'}}},
               y:{ticks:{color:'#3d2000',font:{weight:'600'}}, grid:{color:'#e8ddd0'}} }
    }
  });

  const rank = G.ranking;
  const maxQ = rank[0]?.quantidade || 1;

  el('rankMais').innerHTML = rank.map((p,i) => `<div class="rank-item">
    <div class="rank-pos">#${i+1}</div>
    <div class="rank-info"><div class="rank-name">${p.nome}</div><div class="rank-cat">${p.categoria}</div></div>
    <div class="rank-bar-wrap"><div class="rank-bar" style="width:${(p.quantidade/maxQ*100).toFixed(0)}%"></div></div>
    <div class="rank-nums"><div class="rank-qtd">${p.quantidade} un.</div><div class="rank-receita">${fmt(p.receita)}</div></div>
  </div>`).join('');

  const menos = [...rank].sort((a,b)=>a.quantidade-b.quantidade);
  el('rankMenos').innerHTML = menos.map((p,i) => `<div class="rank-item">
    <div class="rank-pos" style="color:var(--rose)">#${i+1}</div>
    <div class="rank-info"><div class="rank-name">${p.nome}</div><div class="rank-cat">${p.categoria}</div></div>
    <div class="rank-nums"><div class="rank-qtd" style="color:var(--rose)">${p.quantidade} un.</div><div class="rank-receita">${fmt(p.receita)}</div></div>
  </div>`).join('');
}

// ── PRODUTOS (com CRUD) ───────────────────────────────────────
function renderProdutos() {
  const prods = G.produtos;
  el('prodGrid').innerHTML = prods.map(p => {
    const mg = (((p.preco - p.custo) / p.preco) * 100).toFixed(0);
    const mgColor = mg >= 60 ? 'var(--green)' : mg >= 40 ? 'var(--gold)' : 'var(--rose)';
    return `<div class="prod-card">
      <div class="prod-actions">
        <button class="prod-edit-btn" onclick="abrirProduto(${p.id})" title="Editar produto">✏️</button>
        <button class="prod-del-btn"  onclick="deletarProduto(${p.id})" title="Remover produto">🗑️</button>
      </div>
      <div class="prod-nome">${p.nome}</div>
      <div class="prod-cat">${p.categoria}</div>
      <div class="prod-row"><span>Preço venda</span><span>${fmt(p.preco)}</span></div>
      <div class="prod-row"><span>Custo</span><span>${fmt(p.custo)}</span></div>
      <div class="prod-row"><span>Lucro unit.</span><span>${fmt(p.preco-p.custo)}</span></div>
      <div class="prod-margem" style="color:${mgColor}">📈 Margem: ${mg}%</div>
    </div>`;
  }).join('');

  kill('cProdutos');
  charts.cProdutos = new Chart(el('cProdutos'), {
    type: 'bar',
    data: { labels:prods.map(p=>p.nome),
      datasets:[
        { label:'Preço Venda', data:prods.map(p=>p.preco), backgroundColor:rgba(C.brown,.8), borderRadius:4 },
        { label:'Custo',       data:prods.map(p=>p.custo), backgroundColor:rgba(C.roseL,.7), borderRadius:4 },
      ]
    },
    options: { responsive:true,
      scales:{
        y:{ ticks:{callback:v=>'R$'+v, color:'#3d2000', font:{weight:'600'}}, grid:{color:'#e8ddd0'} },
        x:{ ticks:{color:'#3d2000', font:{weight:'600'}, maxRotation:30}, grid:{display:false} }
      },
      plugins:{ legend:{ position:'top', labels:{ color:'#3d2000', font:{size:13,weight:'600'} } } }
    }
  });
}

// ── Modal Produto ─────────────────────────────────────────────
function abrirProduto(id) {
  t('modalProdTitle', id ? '✏️ Editar Produto' : '🍫 Novo Produto');
  el('prodId').value = '';
  ['prodNome','prodPreco','prodCusto'].forEach(i => el(i).value = '');
  el('prodCat').value = 'Clássico';

  if (id) {
    const p = G.produtos.find(x=>x.id===id);
    if (p) {
      el('prodId').value    = id;
      el('prodNome').value  = p.nome;
      el('prodPreco').value = p.preco;
      el('prodCusto').value = p.custo;
      el('prodCat').value   = p.categoria;
    }
  }
  el('msgModalProd').textContent = '';
  el('modalProd').style.display = 'flex';
  setTimeout(() => el('prodNome').focus(), 50);
}

async function salvarProduto() {
  const id    = el('prodId').value;
  const nome  = el('prodNome').value.trim();
  const preco = parseFloat(el('prodPreco').value);
  const custo = parseFloat(el('prodCusto').value);
  const cat   = el('prodCat').value;

  if (!nome)        { showMsg('msgModalProd','⚠️ Informe o nome.','err');         return; }
  if (isNaN(preco)) { showMsg('msgModalProd','⚠️ Informe o preço de venda.','err'); return; }
  if (isNaN(custo)) { showMsg('msgModalProd','⚠️ Informe o custo.','err');         return; }
  if (preco <= 0)   { showMsg('msgModalProd','⚠️ Preço deve ser maior que zero.','err'); return; }
  if (custo < 0)    { showMsg('msgModalProd','⚠️ Custo não pode ser negativo.','err'); return; }
  if (custo >= preco) { showMsg('msgModalProd','⚠️ Custo deve ser menor que o preço.','err'); return; }

  const body   = { nome, preco, custo, categoria: cat };
  const url    = id ? `/api/produtos/${id}` : '/api/produtos';
  const method = id ? 'PUT' : 'POST';

  try {
    showMsg('msgModalProd','⏳ Salvando...','');
    await apiCall(url, { method, body: JSON.stringify(body) });
    fecharModal('modalProd');
    toast(id ? 'Produto atualizado! ✅' : 'Produto adicionado! ✅');
    await carregar();
  } catch (err) {
    showMsg('msgModalProd', '❌ ' + err.message, 'err');
  }
}

async function deletarProduto(id) {
  const p = G.produtos.find(x=>x.id===id);
  const ok = await confirmar(`Remover "${p?.nome || 'este produto'}"?`);
  if (!ok) return;
  try {
    await apiDelete(`/api/produtos/${id}`);
    toast('Produto removido');
    await carregar();
  } catch (err) { toast(err.message, 'err'); }
}

// ── CALENDÁRIO ────────────────────────────────────────────────
function renderCalendario() {
  const hoje     = new Date();
  const ano      = calDate.getFullYear();
  const mes      = calDate.getMonth();
  t('calMes', calDate.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}));
  const primeiro = new Date(ano, mes, 1);
  const ultimo   = new Date(ano, mes+1, 0);
  const evDatas  = new Set((G.eventos||[]).map(e=>e.data));
  const cells    = [];

  for (let i=0; i < primeiro.getDay(); i++)
    cells.push(`<div class="cal-cell other-month"></div>`);
  for (let d=1; d <= ultimo.getDate(); d++) {
    const dateStr = `${ano}-${String(mes+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const isHoje  = hoje.getFullYear()===ano && hoje.getMonth()===mes && hoje.getDate()===d;
    const hasEv   = evDatas.has(dateStr);
    cells.push(`<div class="cal-cell${isHoje?' today':''}${hasEv?' has-event':''}"
      onclick="selecionarDia('${dateStr}',this)" title="${dateStr}">${d}${hasEv?'<span class="ev-dot"></span>':''}</div>`);
  }
  el('calGrid').innerHTML = cells.join('');
}

function calNav(dir) {
  calDate = new Date(calDate.getFullYear(), calDate.getMonth()+dir, 1);
  renderCalendario();
}

function selecionarDia(dateStr, elem) {
  document.querySelectorAll('.cal-cell').forEach(c=>c.classList.remove('selected'));
  elem.classList.add('selected');
  el('evData').value = dateStr;
}

// ── EVENTOS ───────────────────────────────────────────────────
function renderEventos() {
  const eventos = (G.eventos||[]).slice().sort((a,b)=>a.data.localeCompare(b.data));
  el('eventoList').innerHTML = eventos.length === 0
    ? '<div class="empty-state">📅 Nenhum evento cadastrado</div>'
    : eventos.map(e => `
      <div class="evento-item" style="border-left-color:${e.cor||C.caramel}">
        <div class="evento-dot" style="background:${e.cor||C.caramel}"></div>
        <div class="evento-info">
          <div class="evento-titulo">${e.titulo}</div>
          <div class="evento-data">📅 ${fmtData(e.data)}</div>
          ${e.desc?`<div class="evento-desc">${e.desc}</div>`:''}
        </div>
        <button class="evento-del" onclick="deletarEvento(${e.id})" title="Remover evento">✕</button>
      </div>`).join('');
}

function selecionarCor(cor, elem) {
  corEvento = cor;
  document.querySelectorAll('.cor-opt').forEach(c=>c.style.border='2px solid transparent');
  if (elem) elem.style.border = '2px solid #333';
}

async function addEvento() {
  const data   = el('evData').value;
  const titulo = el('evTitulo').value.trim();
  const desc   = el('evDesc').value.trim();
  if (!data || !titulo) { toast('Preencha data e título!', 'warn'); return; }
  try {
    await apiPost('/api/eventos', {data, titulo, desc, cor: corEvento});
    el('evTitulo').value = '';
    el('evDesc').value   = '';
    toast('Evento salvo com sucesso! 📅');
    await carregar();
  } catch (err) { toast(err.message, 'err'); }
}

async function deletarEvento(id) {
  const ok = await confirmar('Remover este evento?');
  if (!ok) return;
  try {
    await apiDelete(`/api/eventos/${id}`);
    toast('Evento removido');
    await carregar();
  } catch (err) { toast(err.message, 'err'); }
}

// ── PROJEÇÃO ──────────────────────────────────────────────────
function renderProjecao() {
  const proj = G.projecao;
  renderChartLucro();
  renderChartDespesasBarra();
  renderChartProjecaoArea();

  el('projCards').innerHTML = proj.map(p=>`
    <div class="proj-card">
      <div class="proj-mes">📅 ${p.mes}</div>
      <div class="proj-valor">${fmt(p.receita_proj)}</div>
      <div class="proj-lucro">Lucro est.: ${fmt(p.lucro_proj)}</div>
    </div>`).join('');

  el('insightsList').innerHTML = gerarInsights().map(i=>
    `<div class="insight-item"><span class="insight-icon">${i.icon}</span><span>${i.texto}</span></div>`
  ).join('');
}

function gerarInsights() {
  const k = G.kpis, rank = G.ranking, proj = G.projecao;
  const ins = [];
  if (k.margem < 20)       ins.push({icon:'⚠️', texto:`Margem de ${k.margem}% está baixa. Revise custos ou preços.`});
  else if (k.margem < 40)  ins.push({icon:'📊', texto:`Margem de ${k.margem}% é razoável. Tem espaço para crescer!`});
  else                     ins.push({icon:'✅', texto:`Margem de ${k.margem}% está excelente!`});
  if (rank[0]) ins.push({icon:'🏆', texto:`"${rank[0].nome}" é o campeão: ${rank[0].quantidade} unidades este mês.`});
  if (rank.length > 1) ins.push({icon:'💡', texto:`"${rank[rank.length-1].nome}" vende pouco. Considere promoções ou combos.`});
  if (k.progresso_meta >= 100)     ins.push({icon:'🎉', texto:'Meta do mês batida! Considere aumentar a meta.'});
  else if (k.progresso_meta >= 70) ins.push({icon:'📈', texto:`${k.progresso_meta}% da meta atingida. Falta pouco!`});
  else                             ins.push({icon:'🔥', texto:`Meta em ${k.progresso_meta}%. Intensifique as vendas!`});
  if (proj[0]) ins.push({icon:'🔮', texto:`Projeção para ${proj[0].mes}: ${fmt(proj[0].receita_proj)} de receita.`});
  const baixos = G.ingredientes.filter(i => i.quantidade <= 1);
  if (baixos.length) ins.push({icon:'📦', texto:`Estoque crítico: ${baixos.map(i=>i.nome).join(', ')}.`});
  return ins;
}

// ── VENDAS DO DIA ─────────────────────────────────────────────
async function renderVendasDia() {
  if (!G) return;
  const hoje = new Date().toISOString().split('T')[0];
  try {
    const res = await apiGet(`/api/vendas_dia?data=${hoje}`);
    const lista = res.vendas_dia || [];

    // Atualiza KPIs do dia
    const k = G.kpis;
    if (el('kHojeReceita')) t('kHojeReceita', fmt(k.receita_hoje));
    if (el('kHojeLucro'))   t('kHojeLucro',   fmt(k.lucro_hoje));
    if (el('kHojePix'))     t('kHojePix',      fmt(k.pix_hoje));

    const totalVd = lista.reduce((s,v)=>s+v.valor_total, 0);
    const lucroVd = lista.reduce((s,v)=>s+v.lucro, 0);
    if (el('vdTotal'))  t('vdTotal', fmt(totalVd));
    if (el('vdLucro'))  t('vdLucro', fmt(lucroVd));
    if (el('vdQtd'))    t('vdQtd',   lista.length + ' lançamentos');

    const cont = el('listaVendasDia');
    if (!cont) return;
    if (lista.length === 0) {
      cont.innerHTML = '<div class="empty-state">📋 Nenhuma venda lançada hoje ainda.</div>';
      return;
    }
    cont.innerHTML = lista.map(v => {
      const badgeClass = v.forma_pgto === 'PIX' ? 'badge-pix' :
                         v.forma_pgto === 'Cartão' ? 'badge-cartao' : 'badge-dinheiro';
      return `<div class="venda-dia-item">
        <div class="venda-dia-info">
          <div class="venda-dia-desc">${v.descricao}</div>
          <div class="venda-dia-meta">
            <span class="badge ${badgeClass}">${v.forma_pgto}</span>
            ${v.obs ? ` · ${v.obs}` : ''}
          </div>
        </div>
        <div>
          <div class="venda-dia-valor">${fmt(v.valor_total)}</div>
          <div class="venda-dia-lucro">Lucro: ${fmt(v.lucro)}</div>
        </div>
        <button class="venda-dia-del" onclick="deletarVendaDia(${v.id})">🗑️</button>
      </div>`;
    }).join('');
  } catch(err) { toast(err.message, 'err'); }
}

async function salvarVendaDia() {
  const descricao   = el('vdDesc').value.trim();
  const valor_total = parseFloat(el('vdValor').value);
  const custo       = parseFloat(el('vdCusto').value) || 0;
  const forma_pgto  = el('vdForma').value;
  const obs         = el('vdObs').value.trim();

  if (!descricao)       { toast('Informe a descrição!', 'warn'); return; }
  if (isNaN(valor_total) || valor_total <= 0) { toast('Informe o valor total.', 'warn'); return; }

  try {
    await apiPost('/api/vendas_dia', {descricao, valor_total, custo, forma_pgto, obs});
    el('vdDesc').value  = '';
    el('vdValor').value = '';
    el('vdCusto').value = '';
    el('vdObs').value   = '';
    toast('Venda do dia registrada! 📋');
    await carregar();
    renderVendasDia();
  } catch(err) { toast(err.message, 'err'); }
}

async function deletarVendaDia(id) {
  const ok = await confirmar('Remover este lançamento?');
  if (!ok) return;
  try {
    await apiDelete(`/api/vendas_dia/${id}`);
    toast('Lançamento removido');
    await carregar();
    renderVendasDia();
  } catch(err) { toast(err.message, 'err'); }
}

// ── PIX ────────────────────────────────────────────────────────
async function renderPix() {
  if (!G) return;
  const hoje = new Date().toISOString().split('T')[0];
  try {
    const res = await apiGet(`/api/pix?data=${hoje}`);
    const lista = res.pix || [];

    const totalPix = lista.reduce((s,p)=>s+p.valor, 0);
    if (el('pixTotalHoje')) t('pixTotalHoje', fmt(totalPix));
    if (el('pixQtdHoje'))   t('pixQtdHoje', lista.length + ' recebidos');

    const cont = el('listaPix');
    if (!cont) return;
    if (lista.length === 0) {
      cont.innerHTML = '<div class="empty-state">💚 Nenhum PIX registrado hoje.</div>';
      return;
    }
    cont.innerHTML = lista.map(p => `
      <div class="pix-item">
        <div class="pix-icon">💚</div>
        <div class="pix-info">
          <div class="pix-valor">${fmt(p.valor)}</div>
          <div class="pix-meta">
            ${p.remetente ? `De: <strong>${p.remetente}</strong> · ` : ''}
            ${p.hora} · ${p.status}
            ${p.descricao ? ` · ${p.descricao}` : ''}
          </div>
        </div>
        <button class="pix-del" onclick="deletarPix(${p.id})" title="Remover">🗑️</button>
      </div>`).join('');
  } catch(err) { toast(err.message, 'err'); }
}

async function salvarPix() {
  const valor     = parseFloat(el('pixValor').value);
  const remetente = el('pixRemetente').value.trim();
  const descricao = el('pixDesc').value.trim();

  if (isNaN(valor) || valor <= 0) { toast('Informe o valor do PIX.', 'warn'); return; }

  try {
    await apiPost('/api/pix', {valor, remetente, descricao, status: 'Recebido'});
    el('pixValor').value     = '';
    el('pixRemetente').value = '';
    el('pixDesc').value      = '';
    toast('PIX registrado! 💚');
    await carregar();
    renderPix();
  } catch(err) { toast(err.message, 'err'); }
}

async function deletarPix(id) {
  const ok = await confirmar('Remover este registro de PIX?');
  if (!ok) return;
  try {
    await apiDelete(`/api/pix/${id}`);
    toast('PIX removido');
    await carregar();
    renderPix();
  } catch(err) { toast(err.message, 'err'); }
}

// ─── MODAIS INGREDIENTE ───────────────────────────────────────
function abrirIngrediente(id) {
  t('modalIngTitle', id ? '✏️ Editar Ingrediente' : '🥚 Novo Ingrediente');
  el('ingId').value = '';
  ['ingNome','ingQtd','ingPreco'].forEach(i => el(i).value = '');
  el('ingUnidade').value = 'kg';
  el('ingCat').value     = 'Base';

  if (id) {
    const ig = G.ingredientes.find(i=>i.id===id);
    if (ig) {
      el('ingId').value      = id;
      el('ingNome').value    = ig.nome;
      el('ingQtd').value     = ig.quantidade;
      el('ingPreco').value   = ig.preco_unit;
      el('ingUnidade').value = ig.unidade;
      el('ingCat').value     = ig.categoria;
    }
  }
  el('msgModalIng').textContent = '';
  el('modalIng').style.display = 'flex';
  setTimeout(() => el('ingNome').focus(), 50);
}

async function salvarIngrediente() {
  const id    = el('ingId').value;
  const nome  = el('ingNome').value.trim();
  const qtd   = parseFloat(el('ingQtd').value);
  const preco = parseFloat(el('ingPreco').value);
  const und   = el('ingUnidade').value;
  const cat   = el('ingCat').value;

  if (!nome)        { showMsg('msgModalIng','⚠️ Informe o nome.','err');       return; }
  if (isNaN(qtd))   { showMsg('msgModalIng','⚠️ Informe a quantidade.','err'); return; }
  if (isNaN(preco)) { showMsg('msgModalIng','⚠️ Informe o preço.','err');      return; }

  const body   = { nome, quantidade: qtd, preco_unit: preco, unidade: und, categoria: cat };
  const url    = id ? `/api/ingredientes/${id}` : '/api/ingredientes';
  const method = id ? 'PUT' : 'POST';

  try {
    showMsg('msgModalIng','⏳ Salvando...','');
    await apiCall(url, { method, body: JSON.stringify(body) });
    fecharModal('modalIng');
    toast(id ? 'Ingrediente atualizado! ✅' : 'Ingrediente adicionado! ✅');
    await carregar();
  } catch (err) { showMsg('msgModalIng', '❌ ' + err.message, 'err'); }
}

async function deletarIngrediente(id) {
  const ig = G.ingredientes.find(i=>i.id===id);
  const ok = await confirmar(`Remover "${ig?.nome || 'este ingrediente'}"?`);
  if (!ok) return;
  try {
    await apiDelete(`/api/ingredientes/${id}`);
    toast('Ingrediente removido');
    await carregar();
  } catch (err) { toast(err.message, 'err'); }
}

// ─── MODAIS DESPESA ───────────────────────────────────────────
function abrirDespesa(id) {
  t('modalDespTitle', id ? '✏️ Editar Despesa' : '💸 Nova Despesa');
  el('despId').value = '';
  ['despNome','despValor','despVenc'].forEach(i=>el(i).value='');
  el('despCat').value = 'Fixa';

  if (id) {
    const d = G.despesas.find(d=>d.id===id);
    if (d) {
      el('despId').value    = id;
      el('despNome').value  = d.nome;
      el('despValor').value = d.valor;
      el('despVenc').value  = d.vencimento;
      el('despCat').value   = d.categoria;
    }
  }
  el('msgModalDesp').textContent = '';
  el('modalDesp').style.display = 'flex';
  setTimeout(() => el('despNome').focus(), 50);
}

async function salvarDespesa() {
  const id    = el('despId').value;
  const nome  = el('despNome').value.trim();
  const valor = parseFloat(el('despValor').value);
  const venc  = el('despVenc').value;
  const cat   = el('despCat').value;

  if (!nome)        { showMsg('msgModalDesp','⚠️ Informe o nome.','err');  return; }
  if (isNaN(valor)) { showMsg('msgModalDesp','⚠️ Informe o valor.','err'); return; }
  if (valor <= 0)   { showMsg('msgModalDesp','⚠️ Valor deve ser maior que zero.','err'); return; }

  const body   = { nome, valor, vencimento: venc, categoria: cat };
  const url    = id ? `/api/despesas/${id}` : '/api/despesas';
  const method = id ? 'PUT' : 'POST';

  try {
    showMsg('msgModalDesp','⏳ Salvando...','');
    await apiCall(url, { method, body: JSON.stringify(body) });
    fecharModal('modalDesp');
    toast(id ? 'Despesa atualizada! ✅' : 'Despesa adicionada! ✅');
    await carregar();
  } catch (err) { showMsg('msgModalDesp', '❌ ' + err.message, 'err'); }
}

async function deletarDespesa(id) {
  const dep = G.despesas.find(d=>d.id===id);
  const ok  = await confirmar(`Remover "${dep?.nome || 'esta despesa'}"?`);
  if (!ok) return;
  try {
    await apiDelete(`/api/despesas/${id}`);
    toast('Despesa removida');
    await carregar();
  } catch (err) { toast(err.message, 'err'); }
}

async function togglePago(id, pago) {
  try {
    await apiPut(`/api/despesas/${id}`, {pago});
    await carregar();
  } catch (err) { toast(err.message, 'err'); }
}

// ── META ──────────────────────────────────────────────────────
function abrirMeta() {
  el('inputMeta').value = G?.kpis?.meta_mensal || 3000;
  el('modalMeta').style.display = 'flex';
  setTimeout(() => el('inputMeta').focus(), 50);
}

async function salvarMeta() {
  const meta = parseFloat(el('inputMeta').value);
  if (isNaN(meta) || meta <= 0) { toast('Informe um valor válido para a meta.', 'warn'); return; }
  try {
    await apiPost('/api/meta', {meta});
    fecharModal('modalMeta');
    toast('Meta atualizada! 🎯');
    await carregar();
  } catch (err) { toast(err.message, 'err'); }
}

// ── REGISTRAR ─────────────────────────────────────────────────
function popularVendaProduto() {
  el('vProduto').innerHTML = G.produtos.map(p=>
    `<option value="${p.id}">${p.nome} — ${fmt(p.preco)}</option>`
  ).join('');
}

async function regVenda() {
  const produto_id = el('vProduto').value;
  const quantidade = parseInt(el('vQtd').value);
  const data       = el('vData').value;
  if (!produto_id || isNaN(quantidade) || quantidade < 1) {
    toast('Selecione o produto e informe a quantidade.', 'warn'); return;
  }
  try {
    await apiPost('/api/vendas', {produto_id, quantidade, data});
    toast('Venda registrada! 🛒');
    el('vQtd').value = '1';
    await carregar();
  } catch (err) { toast(err.message, 'err'); }
}

async function regDespesa() {
  const nome  = el('dNome').value.trim();
  const valor = parseFloat(el('dValor').value);
  const venc  = el('dVenc').value;
  const cat   = el('dCat').value;
  if (!nome || isNaN(valor) || valor <= 0) {
    toast('Preencha nome e valor corretamente.', 'warn'); return;
  }
  try {
    await apiPost('/api/despesas', {nome, valor, vencimento: venc, categoria: cat});
    el('dNome').value=''; el('dValor').value=''; el('dVenc').value='';
    toast('Despesa adicionada! 💸');
    await carregar();
  } catch (err) { toast(err.message, 'err'); }
}

// ── Utilitários ───────────────────────────────────────────────
const el      = id      => document.getElementById(id);
const t       = (id,v)  => { const e=el(id); if(e) e.textContent=v; };
const fmt     = v       => 'R$ '+(v||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtData = s       => { const[y,m,d]=s.split('-'); return `${d}/${m}/${y}`; };
const rgba    = (hex,a) => { const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16); return `rgba(${r},${g},${b},${a})`; };
const kill    = id      => { if(charts[id]){ charts[id].destroy(); delete charts[id]; } };
const fecharModal = id  => { const m=el(id); if(m) m.style.display='none'; };

const showMsg = (id, txt, tipo) => {
  const e = el(id); if(!e) return;
  e.className   = 'msg' + (tipo==='err' ? ' err' : '');
  e.textContent = txt;
  if (txt && tipo !== '') setTimeout(()=>{ if(e.textContent===txt) e.textContent=''; }, 3500);
};