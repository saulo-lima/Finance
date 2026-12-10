/* ====== CONFIGURE AQUI (Supabase > Project Settings > API) ====== */
const SUPABASE_URL = "https://ecupxeickyqwnnoqxmbp.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_ta0YsXH0oYNfSyIJ7nDx6w_meT0GqOc";
/* ================================================================ */
let db;
function fatal(m){document.getElementById('app').innerHTML='<div class="wrap"><div class="card"><h2>Não foi possível iniciar</h2><p>'+String(m).replace(/</g,'&lt;')+'</p></div></div>'}
addEventListener('error',e=>fatal(e.message));
addEventListener('unhandledrejection',e=>fatal((e.reason&&e.reason.message)||e.reason));
try{
  if(SUPABASE_URL.startsWith('COLE')||SUPABASE_ANON_KEY.startsWith('COLE')) throw new Error('Falta colar a URL e a chave do Supabase no index.html (veja o LEIA-ME).');
  if(typeof supabase==='undefined') throw new Error('A biblioteca do Supabase não carregou. Verifique a internet ou desative bloqueadores de anúncio para este site.');
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(SUPABASE_URL.trim())) throw new Error('A SUPABASE_URL parece errada. Ela deve ser como https://abcdefgh.supabase.co, sem nada depois de .co');
  db = supabase.createClient(SUPABASE_URL.trim(), SUPABASE_ANON_KEY.trim());
}catch(e){ fatal(e.message) }
const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
const DEF = {goal:10000, accent:'#0b8f6a', theme:'auto', cats:['Alimentação','Educação','Eletrônicos','Lazer','Pessoal','Outros'], budgets:{}, goals:null, colors:{}};
const S = {tx:[], cfg:{...DEF}, uid:null, view:'home', month:new Date().toISOString().slice(0,7), msg:'',chat:[{h:'Oi! Me conta o que aconteceu e eu lanço. Ex.: <i>comprei um pastel de 10 reais hoje</i>, <i>recebi meu salário ontem</i> ou <i>guardei 200 no cofrinho</i>. Também respondo perguntas, como <i>quanto posso gastar?</i>'}]};
const brl = n => (n<0?'-':'') + 'R$ ' + Math.abs(n).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mlabel = (m,long) => new Date(+m.slice(0,4), +m.slice(5)-1, 1).toLocaleDateString('pt-BR',{month:long?'long':'short',year:long?'numeric':'2-digit'}).replace('.','');
const dlabel = d => d.slice(8)+'/'+d.slice(5,7);
const sum = (f) => Math.round(S.tx.filter(f).reduce((a,t)=>a+ +t.amount,0)*100)/100;
const K = (k,fn=()=>1) => sum(t=>t.kind===k && fn(t));

/* ---------- dados ---------- */
async function load(){
  let all=[], from=0;
  for(;;){ const {data,error}=await db.from('transactions').select('*').order('date',{ascending:false}).range(from,from+999);
    if(error){S.msg=error.message;break} all=all.concat(data); if(data.length<1000)break; from+=1000 }
  S.tx=all;
  const {data:st}=await db.from('settings').select('data').maybeSingle();
  S.cfg={...DEF,...(st?.data||{})};
  applyTheme(); render();
}
async function saveCfg(){ await db.from('settings').upsert({user_id:S.uid,data:S.cfg}); applyTheme(); }
function applyTheme(){ const r=document.documentElement, C=S.cfg.colors||{}; r.style.setProperty('--acc',S.cfg.accent);
  ['bg','card','ink','bad','gold'].forEach(k=>C[k]?r.style.setProperty('--'+k,C[k]):r.style.removeProperty('--'+k));
  if(C.bg||C.card||C.ink){ r.style.setProperty('--mut','color-mix(in srgb,var(--ink) 62%,var(--bg))'); r.style.setProperty('--line','color-mix(in srgb,var(--ink) 16%,var(--bg))') } else { r.style.removeProperty('--mut'); r.style.removeProperty('--line') }
  if(C.bg){ const h=hex(C.bg); r.style.colorScheme=(parseInt(h.slice(1,3),16)*.3+parseInt(h.slice(3,5),16)*.59+parseInt(h.slice(5,7),16)*.11)<128?'dark':'light' } else r.style.removeProperty('color-scheme');
  S.cfg.theme==='auto'?r.removeAttribute('data-t'):r.dataset.t=S.cfg.theme; }
const ml = () => S.month==='all'?'todo o período':mlabel(S.month);
const months = () => [...new Set([...(S.month==='all'?[]:[S.month]), ...S.tx.map(t=>t.date.slice(0,7))])].sort().reverse();

/* ---------- cálculos ---------- */
function calc(){
  const total = K('in')-K('out')+K('yield'), coff = K('save')+K('yield');
  const m = S.month==='all'?'':S.month, inM=K('in',t=>t.date.startsWith(m)), outM=K('out',t=>t.date.startsWith(m)&&!t.asset), yM=K('yield',t=>t.date.startsWith(m));
  const ms=[...new Set(S.tx.map(t=>t.date.slice(0,7)))].sort();
  const series=ms.map(k=>({k, in:K('in',t=>t.date.startsWith(k)), out:K('out',t=>t.date.startsWith(k)&&!t.asset),
    bal:sum(t=>t.kind!=='save'&&t.date.slice(0,7)<=k&&(t.kind==='in'||t.kind==='yield'||t.kind==='out')? (t.kind==='out'?-t.amount:+t.amount):0)}));
  const cats={}; S.tx.filter(t=>t.kind==='out'&&!t.asset&&t.date.startsWith(m)).forEach(t=>{cats[t.category||'Outros']=(cats[t.category||'Outros']||0)+ +t.amount});
  return {total,coff,free:total-coff,asset:K('out',t=>t.asset),inM,outM,yM,series,cats,spent:K('out',t=>!t.asset)};
}
function insights(c){
  const out=[], past=c.series.filter(s=>s.k<new Date().toISOString().slice(0,7));
  const last3=past.slice(-3), net=last3.length?last3.reduce((a,s)=>a+s.in-s.out,0)/last3.length:0;
  if(G0()>0){ const left=G0()-c.total;
    out.push(left<=0?['Meta de '+brl(G0())+' atingida. Que tal definir uma nova?']:
      net>0?['No ritmo dos últimos meses (+'+brl(net)+'/mês), você chega na meta em cerca de '+Math.ceil(left/net)+' meses.']
           :['Nos últimos meses sobrou pouco ou nada por mês. Reduzir gastos pequenos ajuda a retomar o caminho da meta.','w']); }
  const prev=S.month==='all'?'':new Date(+S.month.slice(0,4),+S.month.slice(5)-2,1).toISOString().slice(0,7), prevOut=K('out',t=>t.date.startsWith(prev)&&!t.asset);
  if(S.month!=='all'&&prevOut>0&&c.outM>0){ const p=Math.round((c.outM/prevOut-1)*100);
    out.push([p>10?'Você gastou '+p+'% a mais que no mês anterior.':p<-10?'Você gastou '+Math.abs(p)+'% a menos que no mês anterior. Bom sinal.':'Seus gastos estão parecidos com os do mês anterior.',p>10?'w':'']); }
  const top=Object.entries(c.cats).sort((a,b)=>b[1]-a[1])[0];
  if(top) out.push([top[0]+' é onde mais saiu dinheiro no mês ('+Math.round(top[1]/c.outM*100)+'%).']);
  Object.entries(S.cfg.budgets).forEach(([k,v])=>{ if(v>0&&(c.cats[k]||0)>v) out.push(['Orçamento de '+k+' estourado: '+brl(c.cats[k])+' de '+brl(v)+'.','w']) });
  const y=S.tx.filter(t=>t.kind==='yield').slice(0,7); if(y.length) out.push(['O cofrinho rendeu em média '+brl(y.reduce((a,t)=>a+ +t.amount,0)/y.length)+' por dia na última semana.']);
  return out;
}

/* ---------- gráficos (SVG simples) ---------- */
function chart(series){
  if(!series.length) return '<p class="mut">Sem dados ainda.</p>';
  const s=series.slice(-8), W=520,H=190,p=26, mx=Math.max(0,...s.map(x=>Math.max(x.in,x.out,x.bal)),1), bw=(W-p*2)/s.length;
  const y=v=>H-p-(Math.max(v,0)/mx)*(H-p*2), pts=s.map((x,i)=>`${p+bw*i+bw/2},${y(x.bal)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Entradas, saídas e saldo por mês">`+
   s.map((x,i)=>{const X=p+bw*i, w=bw*.28;return `<rect x="${X+bw*.14}" y="${y(x.in)}" width="${w}" height="${H-p-y(x.in)}" rx="3" fill="var(--acc)" opacity=".85"/><rect x="${X+bw*.14+w+2}" y="${y(x.out)}" width="${w}" height="${H-p-y(x.out)}" rx="3" fill="var(--bad)" opacity=".85"/><text x="${X+bw/2}" y="${H-8}" text-anchor="middle">${mlabel(x.k)}</text>`}).join('')+
   `<polyline points="${pts}" fill="none" stroke="var(--gold)" stroke-width="2.5"/>`+s.map((x,i)=>`<circle cx="${p+bw*i+bw/2}" cy="${y(x.bal)}" r="3.5" fill="var(--gold)"/>`).join('')+`</svg>
   <p class="sm mut" style="margin:4px 0 0"><span class="pos">■</span> entradas &nbsp;<span class="neg">■</span> saídas &nbsp;<span style="color:var(--gold)">●</span> saldo acumulado</p>`;
}

/* ---------- telas ---------- */
const tabs=[['home','🏠','Painel'],['list','🧾','Lançar'],['chat','💬','Chat'],['coff','🐷','Cofrinho'],['yld','📈','Rende'],['mon','📅','Mensal'],['cfg','⚙️','Ajustes']];
function shell(body){
  const ms=`<option value="all" ${S.month==='all'?'selected':''}>Todo o período</option>`+months().map(m=>`<option value="${m}" ${m===S.month?'selected':''}>${mlabel(m,1)}</option>`).join('');
  app.innerHTML=`<div class="wrap"><header><h1>Meu Financeiro</h1>${S.view==='home'||S.view==='list'?`<select id="mon" style="width:auto">${ms}</select>`:'<span></span>'}</header>
  <nav>${tabs.map(([v,i,l])=>`<button data-v="${v}" class="${S.view===v?'on':''}"><span>${i}</span>${l}</button>`).join('')}</nav>
  ${S.msg?`<div class="tip w">${esc(S.msg)}</div>`:''}${body}</div>${S.view==='chat'?'':'<button class="fab pri" data-add aria-label="Novo lançamento">+</button>'}`;
}
function home(){
  const c=calc(), net=c.inM-c.outM+c.yM;
  const cats=pie(Object.entries(c.cats).sort((a,b)=>b[1]-a[1]));
  const goalPct=G0()>0?Math.max(0,Math.min(100,c.total/G0()*100)):0;
  shell(`<div class="grid">
  <div class="card hero"><div class="mut">Reserva para gastar</div><div class="big">${brl(c.free)}</div><div class="mut" style="margin-top:8px">Saldo total ${brl(c.total)}, dos quais ${brl(c.coff)} estão no cofrinho</div></div>
  ${quickCard()}
  <div class="grid g3">
   <div class="card kpi"><span class="mut sm">Entrou em ${ml()}</span><b class="pos">${brl(c.inM)}</b></div>
   <div class="card kpi"><span class="mut sm">Saiu em ${ml()}</span><b class="neg">${brl(c.outM)}</b></div>
   <div class="card kpi"><span class="mut sm">Rendeu</span><b>${brl(c.yM)}</b></div>
   <div class="card kpi"><span class="mut sm">Patrimônio (bens)</span><b>${brl(c.asset)}</b></div></div>
  <div class="card"><h2>Divisão do dinheiro</h2>${pie([['Para gastar',Math.max(c.free,0)],['Cofrinho',Math.max(c.coff,0)]])}</div>
  <div class="card"><h2>Metas</h2>${goalsCard(c)}</div>
  <div class="grid g2"><div class="card"><h2>Evolução</h2>${chart(c.series)}</div>
  <div class="card"><h2>Gastos por categoria</h2>${cats}</div></div>
  <div class="card"><h2>Dicas do mês</h2>${insights(c).map(([t,w])=>`<div class="tip ${w?'w':''}">${esc(t)}</div>`).join('')||'<p class="mut">Adicione lançamentos para receber dicas.</p>'}</div></div>`);
}
function rows(list){
  const ico={in:'⬆️',out:'⬇️',save:'🐷',yield:'✨'};
  return list.map(t=>`<div class="row" data-edit="${t.id}" style="cursor:pointer"><span>${ico[t.kind]}</span><div class="t"><div>${esc(t.description||t.category)}</div><div class="mut sm">${dlabel(t.date)} · ${esc(t.category||'')}${t.asset?' · bem':''}</div></div><b class="${t.kind==='out'?'neg':'pos'}">${t.kind==='out'?'-':''}${brl(+t.amount)}</b></div>`).join('')||'<p class="mut">Nada por aqui ainda.</p>';
}
function list(){
  const f=S.filter||'all', l=S.tx.filter(t=>t.date.startsWith(S.month==='all'?'':S.month)&&t.kind!=='yield'&&(f==='all'||t.kind===f));
  shell(`<div class="card"><div class="seg" style="margin-bottom:8px">${[['all','Tudo'],['in','Entradas'],['out','Saídas'],['save','Cofrinho']].map(([k,l])=>`<button data-f="${k}" class="${f===k?'on':''}">${l}</button>`).join('')}</div>${rows(l.slice(0,300))}</div>`);
}
function coff(){
  const c=calc(), sv=S.tx.filter(t=>t.kind==='save'), ys=S.tx.filter(t=>t.kind==='yield');
  shell(`<div class="grid"><div class="card hero"><div class="mut">Saldo do cofrinho</div><div class="big">${brl(c.coff)}</div><div class="mut" style="margin-top:8px">${brl(K('save'))} guardados + ${brl(K('yield'))} de rendimento</div></div>
  <div class="card"><h2>Aportes e resgates</h2>${rows(sv)}</div>
  <div class="card"><h2>Rendimento diário</h2><p class="mut sm">Últimos registros. Use o + para anotar o rendimento de hoje.</p>${rows(ys.slice(0,15))}</div></div>`);
}
function cfg(){
  const c=S.cfg;
  shell(`<div class="grid g2"><div class="card"><h2>Preferências</h2>
  <label>Tema</label><select id="theme">${[['auto','Automático'],['light','Claro'],['dark','Escuro']].map(([v,l])=>`<option value="${v}" ${c.theme===v?'selected':''}>${l}</option>`).join('')}</select>
  <label>Chave do OpenRouter (só se não usar a função do Supabase)</label><input id="ork" type="password" autocomplete="off" placeholder="sk-or-v1-..." value="${esc(c.orKey||'')}">
  <label>Modelo</label><input id="orm" value="${esc(c.orModel||'openrouter/free')}">
  <p class="mut sm">O jeito recomendado é a função do Supabase (veja o LEIA-ME), que deixa a chave só no servidor.</p>
  <label>Categorias de saída (separadas por vírgula)</label><input id="cats" value="${esc(c.cats.join(', '))}"></div>
  <div class="card"><h2>Orçamento mensal por categoria</h2><p class="mut sm">Deixe em branco para não limitar.</p>
  ${c.cats.map(k=>`<label>${esc(k)}</label><input data-b="${esc(k)}" type="number" step="0.01" value="${c.budgets[k]||''}">`).join('')}</div></div>
  <div class="grid g2" style="margin-top:12px"><div class="card"><h2>Metas</h2>
  ${goals().map(g=>`<div class="goal" data-gid="${g.id}" style="border-bottom:1px solid var(--line);padding:8px 0"><input data-gf="name" value="${esc(g.name)}" placeholder="Nome (ex.: Celular novo)"><div style="display:flex;gap:8px;margin-top:6px"><input data-gf="target" type="number" step="0.01" value="${g.target}" placeholder="Valor"><select data-gf="base"><option value="total" ${g.base!=='coff'?'selected':''}>Usa o saldo total</option><option value="coff" ${g.base==='coff'?'selected':''}>Usa só o cofrinho</option></select><button data-rg="${g.id}" aria-label="Remover">✕</button></div></div>`).join('')}
  <button data-ag style="width:100%;margin-top:10px">+ Adicionar meta</button></div>
  <div class="card"><h2>Cores</h2><div class="chips" style="margin-bottom:6px">${Object.entries(PRE).map(([k,p])=>`<button data-pre="${k}">${p.n}</button>`).join('')}</div>
  ${[['bg','Fundo'],['card','Cartões'],['ink','Texto e faixa de destaque'],['acc','Botões e destaque'],['bad','Saídas'],['gold','Linha de saldo']].map(([k,l])=>`<label>${l}</label><input type="color" data-col="${k}" value="${colv(k)}" style="height:40px;padding:3px">`).join('')}
  <button data-rc style="width:100%;margin-top:10px">Restaurar cores padrão</button><p class="mut sm">Depois de escolher, toque em Salvar ajustes.</p></div></div>
  <div class="grid g2" style="margin-top:12px"><div class="card"><h2>Dados</h2><p class="mut sm">${S.tx.length} lançamentos guardados na nuvem.</p>
  <input type="file" id="xf" accept=".xlsx,.xls" hidden>
  <button class="pri" id="ix" style="width:100%;margin-bottom:8px">Importar planilha (.xlsx)</button>
  ${S.tx.length?'':'<button id="imp" style="width:100%;margin-bottom:8px">Importar dados prontos (seed.json)</button>'}
  <input type="file" id="bf" accept=".json" hidden>
  <button id="bk" style="width:100%;margin-bottom:8px">Baixar backup (.json)</button><button id="rsb" style="width:100%;margin-bottom:8px">Restaurar backup</button>
  <button id="csv" style="width:100%;margin-bottom:8px">Baixar tudo em CSV</button><button id="out" style="width:100%">Sair</button></div>
  <div class="card"><button class="pri" id="save" style="width:100%">Salvar ajustes</button></div></div>`);
}

/* ---------- pizza, rendimento, mensal ---------- */
const PC=['#0b8f6a','#e6a21f','#d9482b','#4b7bec','#8e5bd6','#17a2b8','#e0529c','#7f8c8d'];
function pie(d){ d=d.filter(x=>x[1]>0); const T=d.reduce((a,x)=>a+x[1],0); if(!T) return '<p class="mut">Sem dados neste mês.</p>';
  let a=-Math.PI/2; const R=70,C=80;
  const sl=d.map((x,i)=>{const f=x[1]/T; if(f>.9999) return `<circle cx="${C}" cy="${C}" r="${R}" fill="${PC[i%8]}"/>`;
    const b=a+f*2*Math.PI, p=`M${C},${C}L${C+R*Math.cos(a)},${C+R*Math.sin(a)}A${R},${R} 0 ${f>.5?1:0} 1 ${C+R*Math.cos(b)},${C+R*Math.sin(b)}Z`; a=b; return `<path d="${p}" fill="${PC[i%8]}"/>`}).join('');
  return `<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 160 160" width="150" height="150" role="img" aria-label="Gráfico de pizza">${sl}<circle cx="80" cy="80" r="38" fill="var(--card)"/></svg><div style="flex:1;min-width:150px">${d.map((x,i)=>`<div class="row" style="padding:5px 0;gap:8px"><i style="width:10px;height:10px;border-radius:3px;background:${PC[i%8]}"></i><span class="t">${esc(x[0])}</span><span class="sm mut">${Math.round(x[1]/T*100)}%</span><b class="sm">${brl(x[1])}</b></div>`).join('')}</div></div>`;
}
function rise(p){ if(p.length<2) return '<p class="mut">Lance o rendimento de pelo menos 2 dias para ver o gráfico.</p>';
  const W=520,H=200,a=30,mx=p[p.length-1].c||1, X=i=>a+i*(W-a*2)/(p.length-1), Y=v=>H-26-(v/mx)*(H-50), line=p.map((q,i)=>`${X(i)},${Y(q.c)}`).join(' ');
  const nt=Math.min(7,p.length), tk=[...new Set(Array.from({length:nt},(_,k)=>Math.round(k*(p.length-1)/(nt-1))))],
    ticks=tk.map(i=>`<line x1="${X(i)}" x2="${X(i)}" y1="12" y2="${H-26}" stroke="var(--line)"/><text x="${X(i)}" y="${H-8}" text-anchor="${i===0?'start':i===p.length-1?'end':'middle'}">${dlabel(p[i].d)}</text>`).join('')+
      `<line x1="${a}" x2="${W-a}" y1="${Y(mx/2)}" y2="${Y(mx/2)}" stroke="var(--line)"/><text x="${a}" y="${Y(mx/2)-4}">${brl(mx/2)}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Rendimento acumulado">${ticks}<polygon points="${X(0)},${H-26} ${line} ${X(p.length-1)},${H-26}" fill="var(--acc)" opacity=".15"/><polyline points="${line}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round"/><text x="${W-a}" y="${Y(mx)-6}" text-anchor="end">${brl(mx)}</text></svg>`;
}
function yld(){
  const ys=S.tx.filter(t=>t.kind==='yield').sort((a,b)=>a.date<b.date?-1:1); let acc=0;
  const pts=ys.map(t=>({d:t.date,v:+t.amount,c:(acc+=+t.amount)})), avg=pts.length?acc/pts.length:0, best=pts.reduce((m,p)=>p.v>(m?m.v:0)?p:m,null);
  shell(`<div class="grid"><div class="card hero"><div class="mut">Rendimento acumulado</div><div class="big">${brl(acc)}</div><div class="mut" style="margin-top:8px">Média de ${brl(avg)} por dia${best?'. Melhor dia: '+dlabel(best.d)+' ('+brl(best.v)+')':''}</div></div>
  <div class="card"><h2>Subindo dia a dia</h2>${rise(pts)}</div>
  <div class="card"><h2>Por dia</h2>${rows(ys.slice().reverse().slice(0,60))}</div></div>`);
}
function mon(){
  const ms=[...new Set(S.tx.map(t=>t.date.slice(0,7)))].sort(); let bal=0;
  const r=ms.map(k=>{const f=x=>K(x,t=>t.date.startsWith(k)), i=f('in'),o=f('out'),y=f('yield'); bal+=i-o+y; return {k,i,o,y,sv:f('save'),bal}});
  shell(`<div class="grid"><div class="card"><h2>Entradas, saídas e saldo</h2>${chart(calc().series)}</div>
  <div class="card"><h2>Controle mensal</h2><div class="tbl"><table><tr><th>Mês</th><th>Entrada</th><th>Saída</th><th>Rendimento</th><th>Guardado</th><th>Saldo final</th><th>Meta</th></tr>
  ${r.map(x=>`<tr><td>${mlabel(x.k,1)}</td><td class="pos">${brl(x.i)}</td><td class="neg">${brl(x.o)}</td><td>${brl(x.y)}</td><td>${brl(x.sv)}</td><td><b>${brl(x.bal)}</b></td><td>${G0()>0?Math.round(x.bal/G0()*100)+'%':'-'}</td></tr>`).join('')}</table></div></div></div>`);
}

/* ---------- chat que lança sozinho ---------- */
const dayStr=o=>{const d=new Date(Date.now()-new Date().getTimezoneOffset()*6e4); d.setUTCDate(d.getUTCDate()+o); return d.toISOString().slice(0,10)};
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const CATK={'Alimentação':'pastel salgado pizza lanche acai mercado brigadeiro refrigerante refri almoco jantar cafe doce leite pao sorvete feira hamburguer ifood milkshake bolo suco agua padaria',
 'Educação':'escola trabalho curso livro apostila enem prova mensalidade xerox','Eletrônicos':'celular internet carregador fone mouse teclado cabo notebook capinha pelicula',
 'Lazer':'cinema jogo bola festa passeio tiktok netflix spotify','Pessoal':'cabelo academia racao corte roupa tenis perfume remedio farmacia'};
const KN={out:'Saída',in:'Entrada',save:'Cofrinho',yield:'Rendimento'};
function parseMsg(t){
  const n=norm(t); let date=dayStr(0);
  if(/anteontem/.test(n)) date=dayStr(-2); else if(/ontem/.test(n)) date=dayStr(-1);
  const m=n.match(/\b(\d{1,2})\/(\d{1,2})\b/), m2=n.match(/\bdia (\d{1,2})\b/);
  if(m) date=dayStr(0).slice(0,4)+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'); else if(m2) date=dayStr(0).slice(0,8)+m2[1].padStart(2,'0');
  let r=t.replace(/anteontem|ontem|hoje|\bdia \d{1,2}\b|\b\d{1,2}\/\d{1,2}\b/gi,' ').replace(/(\d)\.(\d{3})(?!\d)/g,'$1$2');
  const a=r.match(/(?:r\$\s*)?(\d+(?:[.,]\d{1,2})?)(?:\s*(?:reais|real|conto|contos|pila|pilas))?/i);
  let amount=a?parseFloat(a[1].replace(',','.')):null; if(a) r=r.replace(a[0],' ');
  const neg=/resgat|tirei do cofrinho|saquei/.test(n);
  const kind=/rendeu|rendimento/.test(n)?'yield':neg||/guardei|guardar|aporte|cofrinho|investi/.test(n)?'save':/recebi|ganhei|salario|caiu|entrou|me pagaram|decimo|mesada|me deram/.test(n)?'in':'out';
  let desc=r.replace(/\b(eu|comprei|paguei|gastei|gasto|um|uma|uns|umas|de|do|da|dos|das|no|na|em|por|com|meu|minha|o|a|os|as|reais|real|recebi|ganhei|caiu|entrou|guardei|coloquei|cofrinho|rendeu|rendimento|resgatei|tirei|foi|que|para|pra|pix|me|deram|pagaram|hoje)\b/gi,' ').replace(/[^\p{L}\p{N} ]/gu,' ').replace(/\s+/g,' ').trim();
  desc=desc.charAt(0).toUpperCase()+desc.slice(1);
  const key=norm(desc).split(' ').find(w=>w.length>2);
  if(amount==null&&key&&kind!=='yield'){ const h=S.tx.find(x=>x.kind===kind&&norm(x.description||'').includes(key)); if(h) amount=+h.amount; }
  let cat=kind==='in'?'Entrada':kind==='save'?'Cofrinho':kind==='yield'?'Rendimento':'Outros';
  if(kind==='out'){ const h=key&&S.tx.find(x=>x.kind==='out'&&x.category&&norm(x.description||'').includes(key));
    if(h) cat=h.category; else for(const [c,w] of Object.entries(CATK)) if(S.cfg.cats.includes(c)&&norm(desc).split(' ').some(x=>x&&w.split(' ').includes(x))){cat=c;break} }
  if(!desc) desc=kind==='in'?'Entrada':kind==='out'?'Gasto':kind==='yield'?'Rendimento':'Aporte';
  return {kind,neg,date,amount,desc,cat};
}
function answer(n){ const c=calc();
  if(/pequen|besteira|miudez/.test(n)){ const p=S.month==='all'?'':S.month, sm=S.tx.filter(t=>t.kind==='out'&&!t.asset&&+t.amount<=15&&t.date.startsWith(p)), g={};
    sm.forEach(t=>{ const k=t.description||'?'; g[k]=g[k]||[0,0]; g[k][0]+=+t.amount; g[k][1]++ });
    const top=Object.entries(g).sort((a,b)=>b[1][0]-a[1][0]).slice(0,4);
    return sm.length?`Gastos pequenos (até R$ 15) somaram ${brl(sm.reduce((a,t)=>a+ +t.amount,0))} em ${sm.length} compras. Os maiores: ${top.map(([k,v])=>k+' '+brl(v[0])+' ('+v[1]+'x)').join(', ')}.`:'Nenhum gasto pequeno neste período.'; }
  if(/rend/.test(n)) return `Neste mês o cofrinho rendeu ${brl(c.yM)}. No total: ${brl(K('yield'))}.`;
  if(/cofrinho|guardado/.test(n)) return `Você tem ${brl(c.coff)} no cofrinho.`;
  if(/gast/.test(n)&&/mes|esse|este/.test(n)) return `Neste mês você gastou ${brl(c.outM)}.`;
  if(/pode|posso|sobr|reserva|dispon/.test(n)) return `Você pode gastar ${brl(c.free)} sem mexer no cofrinho.`;
  return `Seu saldo total é ${brl(c.total)}: ${brl(c.free)} para gastar e ${brl(c.coff)} no cofrinho.`;
}
async function askAI(text,img){
  try{ const c=calc();
    const sys=`Você lança finanças pessoais em português. Hoje é ${dayStr(0)}. Categorias de saída: ${S.cfg.cats.join(', ')}. Responda SOMENTE JSON: {"tx":[{"kind":"out|in|save|yield","date":"AAAA-MM-DD","description":"curto","category":"uma das categorias","amount":numero_positivo,"neg":false}],"reply":"texto curto opcional","q":false}. kind: out=gasto, in=dinheiro recebido, save=guardado no cofrinho (neg:true se resgate), yield=rendimento do cofrinho. Se for pergunta: tx vazio, q:true e responda em reply usando saldo total ${brl(c.total)}, para gastar ${brl(c.free)}, cofrinho ${brl(c.coff)}, gasto no mês ${brl(c.outM)}. Cite valores no formato R$ 1.234,56 e responda de forma curta e amigável. Se faltar o valor, tx vazio e peça o valor em reply. Se receber foto de comprovante, lance o total como UMA saída com o nome do local e a data do comprovante. Dados do usuário: ${ctx()}`;
    const messages=[{role:'system',content:sys},{role:'user',content:img?[{type:'text',text:text||'Leia este comprovante.'},{type:'image_url',image_url:{url:img}}]:text}]; let j=null;
    if(!S.noFn){ const {data,error}=await db.functions.invoke('ai',{body:{model:S.cfg.orModel,messages}}); if(error) S.noFn=true; else j=data }
    if(!j&&S.cfg.orKey){ const r=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{'Authorization':'Bearer '+S.cfg.orKey,'Content-Type':'application/json'},body:JSON.stringify({model:S.cfg.orModel||'openrouter/free',temperature:0,messages})}); j=await r.json() }
    if(!j) return null;
    const t=j.choices[0].message.content; return JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1));
  }catch(e){ return null }
}
async function say(text,img){
  if(!img) S.chat.push({u:1,h:esc(text)}); const n=norm(text||'');
  if(!img){ const cm=await command(text,n); if(cm){ S.chat.push({h:cm}); return render() } }
  if(!img&&(/\?/.test(text)||/^(quanto|qual|como)/.test(n))&&!/\d/.test(n)){ const qa=await askAI(text), tag=m=>`<div class="mut sm" style="margin-top:4px">${m}</div>`;
    S.chat.push({h:qa&&qa.reply?esc(qa.reply)+tag('🤖 respondido pela IA'):esc(answer(n))+tag('⚙️ modo local (sem IA)')}); return render(); }
  let rows=[], miss=[], note='';
  const bk=[...(text||'').matchAll(/(.*?)R\$\s*([\d.]+,\d{2})\s+(\d{2})\/(\d{2})\/(\d{4})/gs)], isOut=/sa[ií]das?|gastos?|despesas?/i.test(text||'');
  if(bk.length>=2) rows=bk.map(m=>({kind:isOut?'out':'in',date:`${m[5]}-${m[4]}-${m[3]}`,description:(m[1].replace(/^.*?(entradas?|sa[ií]das?|gastos?|despesas?)\s*[-–:]?\s*/is,'').replace(/\s+/g,' ').trim()||'Lançamento'),
    category:isOut?'Outros':'Entrada',amount:parseFloat(m[2].replace(/\./g,'').replace(',','.')),asset:false}));
  const ai=img?await askAI(text,img):bk.length>=2?null:await askAI(text);
  if(ai){ rows=(ai.tx||[]).filter(x=>+x.amount>0&&KN[x.kind]).map(x=>({kind:x.kind,date:/^\d{4}-\d\d-\d\d$/.test(x.date)?x.date:dayStr(0),description:String(x.description||'').slice(0,80),
      category:x.kind==='out'?(S.cfg.cats.includes(x.category)?x.category:'Outros'):x.kind==='in'?'Entrada':x.kind==='save'?'Cofrinho':'Rendimento',amount:x.kind==='save'&&x.neg?-Math.abs(x.amount):Math.abs(x.amount),asset:false})); note=ai.reply||''; }
  if(!img&&!rows.length&&!(ai&&ai.q)){ note='';
    for(const c of text.split(/;|\s+e\s+(?=.*\d)|,\s+/).map(x=>x.trim()).filter(Boolean)){ const p=parseMsg(c);
      if(!(p.amount>0)){miss.push(c);continue}
      rows.push({kind:p.kind,date:p.date,description:p.desc,category:p.cat,amount:p.kind==='save'&&p.neg?-p.amount:p.amount,asset:false}); } }
  let h='';
  if(rows.length){ const {data,error}=await db.from('transactions').insert(rows).select();
    if(error) h='Não consegui salvar: '+esc(error.message);
    else { S.tx=[...data,...S.tx].sort((a,b)=>a.date<b.date?1:-1);
      h=data.map(t=>`✅ <b>${KN[t.kind]}</b>: ${esc(t.description)}${t.kind==='out'?' ('+esc(t.category)+')':''}, ${brl(+t.amount)}, ${t.date===dayStr(0)?'hoje':dlabel(t.date)}${tipOf(t)}`).join('<br>')+`<br><button data-undo="${data.map(t=>t.id).join(',')}">Desfazer</button>`; } }
  if(img&&!ai) h='Não consegui ler a foto. Nem todo modelo grátis lê imagens; tente outro modelo em Ajustes ou digite o valor.';
  if(note) h+=(h?'<br>':'')+esc(note);
  if(miss.length) h+=(h?'<br>':'')+'Não achei o valor de “'+esc(miss.join('; '))+'”. Escreva com o valor, por exemplo: pastel 10 reais.';
  h+=`<div class="mut sm" style="margin-top:4px">${ai?'🤖 respondido pela IA':'⚙️ modo local (sem IA)'}</div>`; S.chat.push({h}); render();
}
function chat(){
  shell(`<div class="card chat" id="cb">${S.chat.map(m=>`<div class="bub ${m.u?'u':''}">${m.h}</div>`).join('')}</div>
  ${qbar()}<div style="display:flex;gap:8px;margin-top:10px"><input id="ci" placeholder="Ex.: comprei um pastel de 10 reais hoje" autocomplete="off"><button id="cp" aria-label="Foto do comprovante">📷</button><input type="file" id="pf" accept="image/*" hidden><button class="pri" id="cs">Enviar</button></div>
  <p class="mut sm">Entendo frases do dia a dia e aprendo as categorias pelos seus lançamentos antigos. Se faltar o valor de algo repetido (como o salário), uso o último.</p>`);
  const b=$('#cb'); b.scrollTop=b.scrollHeight;
}
function send(){ const i=$('#ci'), v=i.value.trim(); if(v){ i.value=''; say(v) } }

/* ---------- importar planilha .xlsx no navegador ---------- */
async function importRows(rows){
  if(S.tx.length){ if(!confirm('Isto vai substituir os '+S.tx.length+' lançamentos atuais pelos da planilha. Continuar?')) return false;
    const {error}=await db.from('transactions').delete().eq('user_id',S.uid); if(error) throw error }
  for(let i=0;i<rows.length;i+=100){ const {error}=await db.from('transactions').insert(rows.slice(i,i+100)); if(error) throw error }
  S.view='home'; await load(); S.month=S.tx[0]?S.tx[0].date.slice(0,7):S.month; S.msg=rows.length+' lançamentos importados.'; render(); S.msg=''; return true;
}
async function importX(file){
  if(!file) return;
  try{
    const wb=XLSX.read(await file.arrayBuffer(),{cellDates:true});
    const g=n=>{ const ws=wb.Sheets[n]; if(!ws) return []; const c0=XLSX.utils.decode_range(ws['!ref']).s.c; return XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null}).map(r=>Array(c0).fill(null).concat(r)); };
    const dt=v=>v instanceof Date?new Date(v.getTime()+432e5).toISOString().slice(0,10):(typeof v==='number'&&v>40000?new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10):null);
    const num=v=>typeof v==='number'&&isFinite(v), out=[];
    const sa=g('Saida').filter(r=>r[2]&&num(r[4])&&!/Refência|Valor Total/.test(r[2])).map(r=>({d:dt(r[1]),r}));
    let nx=null; for(let i=sa.length-1;i>=0;i--){ if(sa[i].d) nx=sa[i].d; else sa[i].d=nx }
    sa.forEach(({d,r})=>out.push({kind:'out',date:d||dayStr(0),description:String(r[2]).trim(),category:r[3]||'Outros',amount:Math.round(r[4]*100)/100,asset:String(r[2]).trim()==='Celular'}));
    const en=g('Entrada').filter(r=>r[2]&&num(r[3])&&!/Refência/.test(r[2])), ds=en.map(r=>dt(r[1])).filter(Boolean).sort(), first=(ds[0]||dayStr(0)).slice(0,7)+'-01';
    en.forEach(r=>out.push({kind:'in',date:dt(r[1])||first,description:String(r[2]).trim(),category:'Entrada',amount:Math.round(r[3]*100)/100,asset:false}));
    g('Redimento').forEach(r=>{ if(dt(r[1])&&num(r[3])&&r[3]>0) out.push({kind:'yield',date:dt(r[1]),description:'Rendimento',category:'Rendimento',amount:Math.round(r[3]*100)/100,asset:false}) });
    g('Cofrinho').forEach(r=>{ if(dt(r[1])&&num(r[4])) out.push({kind:'save',date:dt(r[1]),description:'Aporte',category:'Cofrinho',amount:Math.round(r[4]*100)/100,asset:false}) });
    if(!out.length) throw new Error('Não encontrei lançamentos. Use a planilha com as abas Saida, Entrada, Redimento e Cofrinho.');
    await importRows(out);
  }catch(err){ S.msg='Falha ao importar: '+err.message; render(); S.msg='' }
}

/* ---------- metas, cores, atalhos, comandos, backup ---------- */
const goals=()=>S.cfg.goals||[{id:'g0',name:'Meta principal',target:S.cfg.goal||0,base:'total'}];
const G0=()=>(goals()[0]||{}).target||0;
const PRE={preto:{n:'Preto total',bg:'#000000',card:'#0d0d0d',ink:'#f4f4f4',bad:'#ff6b6b',gold:'#f2c14e',acc:'#22c55e'},
 claro:{n:'Claro limpo',bg:'#f5f5f4',card:'#ffffff',ink:'#111827',bad:'#dc2626',gold:'#d97706',acc:'#0b8f6a'},
 roxo:{n:'Roxo noturno',bg:'#140f23',card:'#1d1635',ink:'#ece8ff',bad:'#ff7a90',gold:'#f5c26b',acc:'#a78bfa'},
 mar:{n:'Azul oceano',bg:'#0a1628',card:'#112240',ink:'#e6f1ff',bad:'#ff8a6b',gold:'#ffd166',acc:'#38bdf8'}};
const hex=v=>{const c=document.createElement('canvas').getContext('2d'); c.fillStyle='#000000'; c.fillStyle=v; return c.fillStyle};
const colv=k=>k==='acc'?hex(S.cfg.accent):((S.cfg.colors||{})[k]||hex(getComputedStyle(document.documentElement).getPropertyValue('--'+k).trim()||'#000'));
function readCfg(){ const c=S.cfg; c.theme=$('#theme').value; c.orKey=$('#ork').value.trim(); c.orModel=$('#orm').value.trim()||'openrouter/free';
  c.cats=$('#cats').value.split(',').map(x=>x.trim()).filter(Boolean); c.budgets={}; document.querySelectorAll('[data-b]').forEach(i=>{if(+i.value>0)c.budgets[i.dataset.b]=+i.value});
  c.goals=[...document.querySelectorAll('.goal')].map(el=>({id:el.dataset.gid,name:el.querySelector('[data-gf=name]').value.trim()||'Meta',target:+el.querySelector('[data-gf=target]').value||0,base:el.querySelector('[data-gf=base]').value})); c.goal=c.goals[0]?c.goals[0].target:0; }
function goalsCard(c){
  const ms=c.series.filter(x=>x.k<new Date().toISOString().slice(0,7)).slice(-3), net=ms.length?ms.reduce((a,x)=>a+x.in-x.out,0)/ms.length:0;
  return goals().map(g=>{ const cur=g.base==='coff'?c.coff:c.total, p=g.target>0?Math.max(0,Math.min(100,cur/g.target*100)):0, left=g.target-cur;
    return `<div style="margin:12px 0"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(g.name)}</b><span>${brl(cur)} de ${brl(g.target)}</span></div><div class="bar" style="margin:6px 0"><i style="width:${p}%"></i></div><span class="sm mut">${p.toFixed(0)}%${left<=0?'. Meta atingida 🎉':net>0&&g.base!=='coff'?'. Previsão: cerca de '+Math.ceil(left/net)+' meses':''}</span></div>`}).join('')||'<p class="mut">Nenhuma meta. Crie em Ajustes.</p>';
}
function topItems(){ const m={};
  S.tx.filter(t=>t.kind==='out'&&!t.asset&&t.description).forEach(t=>{ const k=norm(t.description), e=m[k]||(m[k]={d:t.description,c:t.category,n:0,a:{}}); e.n++; e.a[t.amount]=(e.a[t.amount]||0)+1 });
  return Object.values(m).filter(e=>e.n>=2).sort((x,y)=>y.n-x.n).slice(0,8).map(e=>({d:e.d,c:e.c,n:e.n,a:+Object.entries(e.a).sort((x,y)=>y[1]-x[1])[0][0]})); }
const qbar=()=>{ const t=topItems(); return t.length?`<div class="chips" style="margin-top:10px">${t.map((x,i)=>`<button data-q="${i}">${esc(x.d)} ${brl(x.a)}</button>`).join('')}</div>`:'' };
const quickCard=()=>topItems().length?`<div class="card"><h2>Lançar rápido</h2><p class="mut sm" style="margin:2px 0 8px">Os gastos que você mais repete. Um toque lança com o valor de sempre.</p>${qbar().replace(' style="margin-top:10px"','')}</div>`:'';
function toast(h){ const t=$('#tt'); t.innerHTML=h; t.style.display='block'; clearTimeout(t._t); t._t=setTimeout(()=>t.style.display='none',7000) }
$('#tt').addEventListener('click',async e=>{ const b=e.target.closest('[data-undo]'); if(!b) return; const ids=b.dataset.undo.split(','); await db.from('transactions').delete().in('id',ids); S.tx=S.tx.filter(t=>!ids.includes(t.id)); $('#tt').style.display='none'; render() });
async function quick(i){ const q=topItems()[i]; if(!q) return;
  const {data,error}=await db.from('transactions').insert({kind:'out',date:dayStr(0),description:q.d,category:q.c,amount:q.a,asset:false}).select();
  if(error) return toast(esc(error.message)); S.tx=[...data,...S.tx].sort((a,b)=>a.date<b.date?1:-1); render();
  toast(`✅ ${esc(q.d)} ${brl(q.a)}<button data-undo="${data[0].id}">Desfazer</button>`+tipOf(data[0])); }
const tipOf=t=>{ if(t.kind!=='out'||t.asset) return ''; const k=norm(t.description||''), m=t.date.slice(0,7), l=S.tx.filter(x=>x.kind==='out'&&x.date.startsWith(m)&&norm(x.description||'')===k), tot=l.reduce((a,x)=>a+ +x.amount,0);
  return l.length>=3?`<br>💡 ${esc(t.description)} já somou ${brl(tot)} em ${mlabel(m,1)} (${l.length}x)`:'' };
function ctx(){ const m=S.month==='all'?'':S.month, o=S.tx.filter(t=>t.kind==='out'&&!t.asset&&t.date.startsWith(m)), g={}, it={};
  o.forEach(t=>{ g[t.category]=[(g[t.category]||[0])[0]+ +t.amount,0]; const k=t.description||'?'; it[k]=[(it[k]||[0,0])[0]+ +t.amount,(it[k]||[0,0])[1]+1] });
  const f=(d,n)=>Object.entries(d).sort((a,b)=>b[1][0]-a[1][0]).slice(0,n).map(([k,v])=>`${k} ${brl(v[0])}${v[1]?' ('+v[1]+'x)':''}`).join('; ');
  return `Período: ${m||'todo o período'}. Gastos por categoria: ${f(g,8)}. Itens: ${f(it,14)}. Saídas por mês: ${calc().series.map(x=>mlabel(x.k)+' '+brl(x.out)).join('; ')}. Metas: ${goals().map(x=>x.name+' '+brl(x.target)).join('; ')}.` }
async function command(t,n){ let m;
  if(/^(apaga|apague|apagar|remove|remova|remover|exclui|exclua|excluir|desfaz|desfaca|desfazer)\b/.test(n)&&/ultim|esse|essa|isso|acabei/.test(n)){
    const l=[...S.tx].sort((a,b)=>(a.created_at||'')<(b.created_at||'')?1:-1)[0]; if(!l) return 'Não há lançamentos para apagar.';
    const {error}=await db.from('transactions').delete().eq('id',l.id); if(error) return 'Não consegui apagar: '+esc(error.message);
    S.tx=S.tx.filter(x=>x.id!==l.id); S.del=l; return `🗑️ Apaguei: ${esc(l.description||l.category)}, ${brl(+l.amount)}, ${dlabel(l.date)}. <button data-rs="1">Restaurar</button>`; }
  if((m=n.match(/^(?:muda|mude|troca|troque|passa|passe|coloca|bota)\s+(?:o|a|os|as)?\s*(.+?)\s+(?:para|pra|em)\s+(.+)$/))&&!/\d/.test(m[1])){
    const cat=S.cfg.cats.find(c=>norm(c).includes(m[2].trim())||m[2].includes(norm(c)));
    if(!cat) return 'Não achei a categoria “'+esc(m[2])+'”. As suas são: '+esc(S.cfg.cats.join(', '))+'.';
    const l=S.tx.find(x=>x.kind==='out'&&norm(x.description||'').includes(m[1].trim())); if(!l) return 'Não achei um gasto chamado “'+esc(m[1])+'”.';
    const {error}=await db.from('transactions').update({category:cat}).eq('id',l.id); if(error) return 'Não consegui mudar: '+esc(error.message);
    l.category=cat; return `✅ ${esc(l.description)} agora está em ${esc(cat)}.`; }
  return null; }
async function photo(f){ if(!f) return; S.chat.push({u:1,h:'📷 comprovante enviado'}); render();
  const url=await new Promise(res=>{ const im=new Image(); im.onload=()=>{ const k=Math.min(1,1000/Math.max(im.width,im.height)), c=document.createElement('canvas'); c.width=im.width*k; c.height=im.height*k; c.getContext('2d').drawImage(im,0,0,c.width,c.height); res(c.toDataURL('image/jpeg',.7)) }; im.src=URL.createObjectURL(f) });
  await say('Leia este comprovante e lance o total como uma saída.',url); }
const dl=(name,txt,type)=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([txt],{type})); a.download=name; a.click() };
function backup(){ const cfg={...S.cfg}; delete cfg.orKey; dl('backup-financeiro-'+dayStr(0)+'.json',JSON.stringify({v:1,cfg,tx:S.tx.map(({id,user_id,created_at,...r})=>r)}),'application/json'); }
async function restore(f){ if(!f) return;
  try{ const b=JSON.parse(await f.text()); if(!Array.isArray(b.tx)) throw new Error('Arquivo de backup inválido.');
    if(await importRows(b.tx.map(t=>({kind:t.kind,date:t.date,description:t.description,category:t.category,amount:t.amount,asset:!!t.asset})))){ S.cfg={...DEF,...b.cfg,orKey:S.cfg.orKey}; await saveCfg(); render() }
  }catch(err){ S.msg='Falha ao restaurar: '+err.message; render(); S.msg='' } }

function render(){ ({home,list,chat,coff,yld,mon,cfg})[S.view](); }

/* ---------- lançamento ---------- */
function form(t){
  t=t||{kind:'out',date:new Date().toISOString().slice(0,10),description:'',category:S.cfg.cats[0],amount:'',asset:false};
  const kinds=[['out','Saída'],['in','Entrada'],['save','Cofrinho'],['yield','Rende']];
  dlg.innerHTML=`<h2>${t.id?'Editar':'Novo'} lançamento</h2><div class="seg" style="margin-top:12px">${kinds.map(([k,l])=>`<button type="button" data-k="${k}" class="${t.kind===k?'on':''}">${l}</button>`).join('')}</div>
  <label>Data</label><input id="f-date" type="date" value="${t.date}">
  <div id="f-d"><label>Descrição</label><input id="f-desc" value="${esc(t.description)}" placeholder="Ex.: Salgado"></div>
  <div id="f-c"><label>Categoria</label><select id="f-cat">${S.cfg.cats.map(c=>`<option ${c===t.category?'selected':''}>${esc(c)}</option>`).join('')}</select>
  <label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input id="f-asset" type="checkbox" style="width:auto" ${t.asset?'checked':''}> É um bem (conta como patrimônio, não como gasto)</label></div>
  <label id="f-l">Valor (R$)</label><input id="f-amt" type="number" step="0.01" inputmode="decimal" value="${t.amount}">
  <div style="display:flex;gap:8px;margin-top:16px">${t.id?'<button id="f-del" style="color:var(--bad)">Excluir</button>':''}<button id="f-x" style="margin-left:auto">Cancelar</button><button id="f-ok" class="pri">Salvar</button></div>`;
  dlg.dataset.id=t.id||''; dlg.dataset.kind=t.kind; sync(); dlg.showModal();
}
function sync(){ const k=dlg.dataset.kind; $('#f-c').style.display=k==='out'?'':'none'; $('#f-d').style.display=k==='yield'?'none':'';
  $('#f-l').textContent=k==='save'?'Valor (use negativo para resgate)':'Valor (R$)';
  dlg.querySelectorAll('[data-k]').forEach(b=>b.classList.toggle('on',b.dataset.k===k)); }

/* ---------- eventos ---------- */
dlg.addEventListener('click',async e=>{
  const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.k){dlg.dataset.kind=b.dataset.k;sync()}
  if(b.id==='f-x') dlg.close();
  if(b.id==='f-del'&&confirm('Excluir este lançamento?')){ await db.from('transactions').delete().eq('id',dlg.dataset.id); dlg.close(); load() }
  if(b.id==='f-ok'){ const k=dlg.dataset.kind, amt=parseFloat($('#f-amt').value);
    if(!amt||!$('#f-date').value){alert('Informe a data e o valor.');return}
    const row={kind:k,date:$('#f-date').value,amount:Math.abs(amt)*(k==='save'&&amt<0?-1:1),
      description:k==='yield'?'Rendimento':$('#f-desc').value.trim()||(k==='save'?'Aporte':''),
      category:k==='out'?$('#f-cat').value:k==='in'?'Entrada':k==='save'?'Cofrinho':'Rendimento',asset:k==='out'&&$('#f-asset').checked};
    const q=dlg.dataset.id?db.from('transactions').update(row).eq('id',dlg.dataset.id):db.from('transactions').insert(row);
    const {error}=await q; if(error){alert(error.message);return} S.month=row.date.slice(0,7); dlg.close(); load() }
});
app.addEventListener('click',async e=>{
  const b=e.target.closest('button,[data-edit]'); if(!b) return;
  if(b.dataset.undo){ const ids=b.dataset.undo.split(','); await db.from('transactions').delete().in('id',ids); S.tx=S.tx.filter(t=>!ids.includes(t.id)); S.chat.push({h:'Desfeito.'}); render() }
  else if(b.dataset.q) quick(+b.dataset.q);
  else if('ag' in b.dataset){ readCfg(); S.cfg.goals=[...goals(),{id:'g'+Date.now(),name:'',target:0,base:'total'}]; render() }
  else if(b.dataset.rg){ readCfg(); S.cfg.goals=goals().filter(g=>g.id!==b.dataset.rg); render() }
  else if(b.dataset.pre){ readCfg(); const p=PRE[b.dataset.pre]; S.cfg.accent=p.acc; S.cfg.colors={bg:p.bg,card:p.card,ink:p.ink,bad:p.bad,gold:p.gold}; applyTheme(); render() }
  else if('rc' in b.dataset){ readCfg(); S.cfg.colors={}; S.cfg.accent=DEF.accent; applyTheme(); render() }
  else if(b.dataset.rs&&S.del){ const {id,user_id,created_at,...r}=S.del; const {data}=await db.from('transactions').insert(r).select(); if(data){ S.tx=[...data,...S.tx].sort((a,b)=>a.date<b.date?1:-1); S.del=null; S.chat.push({h:'↩️ Restaurado.'}); render() } }
  else if(b.id==='bk') backup();
  else if(b.id==='rsb') $('#bf').click();
  else if(b.id==='cp') $('#pf').click();
  else if(b.id==='cs') send();
  else if(b.id==='ix') $('#xf').click();
  else if(b.dataset.v){S.view=b.dataset.v;render()}
  else if('add' in b.dataset) form(S.view==='coff'||S.view==='yld'?{kind:S.view==='coff'?'save':'yield',date:new Date().toISOString().slice(0,10),description:'',category:'',amount:'',asset:false}:null);
  else if(b.dataset.f){S.filter=b.dataset.f;render()}
  else if(b.dataset.edit) form(S.tx.find(t=>t.id===b.dataset.edit));
  else if(b.id==='out'){await db.auth.signOut()}
  else if(b.id==='save'){ readCfg(); await saveCfg(); S.msg='Ajustes salvos.'; render(); S.msg='' }
  else if(b.id==='csv'){ const h='tipo,data,descricao,categoria,valor,bem\n', body=S.tx.map(t=>[t.kind,t.date,'"'+(t.description||'').replace(/"/g,'""')+'"',t.category,t.amount,t.asset].join(',')).join('\n');
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob(['\ufeff'+h+body],{type:'text/csv'})); a.download='financeiro.csv'; a.click() }
  else if(b.id==='imp'){ try{ await importRows(await (await fetch('seed.json')).json()) }catch(err){ S.msg='Falha ao importar: '+err.message; render() } }
});
app.addEventListener('keydown',e=>{ if(e.target.id==='ci'&&e.key==='Enter'){e.preventDefault();send()} });
app.addEventListener('input',e=>{ const k=e.target.dataset.col; if(!k) return; if(k==='acc') S.cfg.accent=e.target.value; else (S.cfg.colors=S.cfg.colors||{})[k]=e.target.value; applyTheme() });
app.addEventListener('change',e=>{ if(e.target.id==='pf') photo(e.target.files[0]); if(e.target.id==='bf') restore(e.target.files[0]); if(e.target.id==='xf') importX(e.target.files[0]); if(e.target.id==='mon'){S.month=e.target.value;render()} });

/* ---------- login ---------- */
function loginView(err){
  app.innerHTML=`<div class="login"><form id="lf" class="card grid"><h1 style="font-size:32px">Meu Financeiro</h1><p class="mut" style="margin:0">Entre para ver seus dados.</p>
  <input id="em" type="email" placeholder="E-mail" autocomplete="username" required><input id="pw" type="password" placeholder="Senha" autocomplete="current-password" required>
  ${err?`<div class="tip w">${esc(err)}</div>`:''}<button class="pri">Entrar</button></form></div>`;
  $('#lf').onsubmit=async e=>{e.preventDefault(); const {error}=await db.auth.signInWithPassword({email:$('#em').value,password:$('#pw').value}); if(error)loginView('E-mail ou senha incorretos.')};
}
if(db) db.auth.onAuthStateChange((ev,s)=>{ if(s){ if(S.uid!==s.user.id){S.uid=s.user.id; setTimeout(load,0)} } else { S.uid=null; S.tx=[]; loginView() } });
