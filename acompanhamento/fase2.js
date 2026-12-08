// Fase 2 — plano alimentar, cardápios prontos, alimentos, metas
// Usa globais de index.html: sb, q, esc, toast, dlg, view, dt, waLink, render, tab, patientView

const R=(n,d=0)=>{const f=10**d;return Math.round((+n||0)*f)/f};
const fmt=(n,d=0)=>R(n,d).toLocaleString('pt-BR',{maximumFractionDigits:d});
const nutr=(f,g)=>({kcal:f.kcal*g/100,p:f.protein*g/100,c:f.carbs*g/100,g:f.fat*g/100});
const addN=(a,b)=>({kcal:a.kcal+b.kcal,p:a.p+b.p,c:a.c+b.c,g:a.g+b.g});
const ZERO={kcal:0,p:0,c:0,g:0};
const MEALS_DEFAULT=[['Café da manhã','07:00'],['Lanche da manhã','10:00'],['Almoço','12:30'],['Lanche da tarde','16:00'],['Jantar','20:00']];
const patientUrl=(token)=>new URL(`paciente.html?t=${token}`,location.href).href;

// ---------- Busca de alimentos (componente) ----------
const SRC_LBL={taco:'TACO',ibge:'IBGE',proprio:'Meu'};
let FOOD_SRC=(()=>{try{return localStorage.getItem('foodSrc')||''}catch{return ''}})();
function foodPicker(onPick,placeholder='Buscar alimento (ex.: arroz, frango, banana)'){
  const wrap=document.createElement('div'); wrap.className='picker';
  wrap.innerHTML=`<div class="row" style="gap:6px;flex-wrap:nowrap"><input placeholder="${placeholder}" autocomplete="off" style="flex:1">
    <select class="pk-src" aria-label="Tabela" style="width:auto">${[['','Todas as tabelas'],['taco','TACO'],['ibge','IBGE (POF)'],['proprio','Meus alimentos']].map(([v,l])=>`<option value="${v}" ${v===FOOD_SRC?'selected':''}>${l}</option>`).join('')}</select></div><div class="pk-list" hidden></div>`;
  const inp=wrap.querySelector('input'), list=wrap.querySelector('.pk-list'), src=wrap.querySelector('.pk-src'); let t, res=[];
  const run=()=>{clearTimeout(t); const v=inp.value.trim(); if(v.length<2){list.hidden=true;return}
    t=setTimeout(async()=>{const {data}=await sb.rpc('search_foods',{p_q:v,p_limit:30,p_source:src.value||null}); res=data||[];
      list.innerHTML=res.length?res.map((f,k)=>`<button type="button" data-k="${k}"><span>${esc(f.name)} <em>${SRC_LBL[f.source]||''}</em></span><small>${fmt(f.kcal)} kcal · P ${fmt(f.protein,1)} · C ${fmt(f.carbs,1)} · G ${fmt(f.fat,1)} /100 g</small></button>`).join(''):'<p class="meta" style="padding:10px">Nada encontrado. Tente outra tabela ou cadastre em Alimentos.</p>';
      list.hidden=false;
      list.querySelectorAll('button').forEach(b=>b.onclick=()=>{list.hidden=true;inp.value='';onPick(res[+b.dataset.k])});
    },220)};
  inp.oninput=run;
  src.onchange=()=>{FOOD_SRC=src.value; try{localStorage.setItem('foodSrc',FOOD_SRC)}catch{} run()};
  inp.onkeydown=e=>{if(e.key==='Escape')list.hidden=true};
  return wrap;
}

// ---------- Seção na ficha do paciente ----------
async function planSection(p){
  const box=document.getElementById('planSec'); if(!box) return;
  const [plans,goals]=await Promise.all([
    q(sb.from('meal_plans').select('id,name,status,starts_on,published_at,target_kcal,updated_at').eq('patient_id',p.id).order('created_at',{ascending:false})),
    q(sb.from('patient_goals').select('*').eq('patient_id',p.id).neq('status','dropped').order('created_at'))]);
  const ST={draft:'Rascunho',published:'Publicado',archived:'Arquivado'};
  box.innerHTML=`<h2>Plano alimentar</h2>
  <div class="row" style="margin-bottom:12px"><button class="btn gold" id="npl">Novo plano</button><button class="btn" id="fpl">Usar cardápio pronto</button><span class="spacer"></span>
   <button class="btn ghost" id="cpl">Copiar link da área do paciente</button></div>
  <div class="list">${plans.length?plans.map(x=>`<div class="item"><div><div class="name" data-plan="${x.id}">${esc(x.name)}</div><div class="meta">${ST[x.status]}${x.published_at?` em ${dt(x.published_at)}`:''}${x.target_kcal?` · meta ${fmt(x.target_kcal)} kcal`:''}</div></div>
   <div class="row"><button class="btn ghost" data-dupl="${x.id}">Duplicar</button>${x.status==='published'?`<a class="btn" target="_blank" rel="noopener" href="${waLink(p,`Oi, ${p.full_name.split(' ')[0]}! Seu plano alimentar está aqui: ${patientUrl(p.access_token)}`)}">Enviar no WhatsApp</a>`:''}</div></div>`).join(''):'<div class="empty">Nenhum plano ainda. Comece do zero ou a partir de um cardápio pronto.</div>'}</div>
  <h2>Metas</h2><div class="list">${goals.length?goals.map(g=>`<div class="item"><div><div style="${g.status==='done'?'text-decoration:line-through;color:var(--mute)':''}">${esc(g.title)}</div><div class="meta">${esc(g.details||'')}${g.due_on?` · até ${new Date(g.due_on+'T12:00').toLocaleDateString('pt-BR')}`:''}</div></div>
   <div class="row">${g.status==='active'?`<button class="btn ghost" data-gdone="${g.id}">Concluída</button>`:''}<button class="btn ghost" data-gdrop="${g.id}">Remover</button></div></div>`).join(''):'<div class="empty">Nenhuma meta.</div>'}</div>
  <form id="gform" class="row" style="margin-top:12px"><input name="title" placeholder="Nova meta (ex.: beber 2,5 L de água por dia)" required style="flex:2;min-width:220px"><input name="due" type="date" style="width:auto"><button class="btn">Adicionar meta</button></form>`;
  npl.onclick=async()=>{const id=await createBlankPlan({patient_id:p.id,name:`Plano ${new Date().toLocaleDateString('pt-BR',{month:'long',year:'numeric'})}`});planEditor(id)};
  fpl.onclick=()=>pickTemplate(async t=>{const id=await q(sb.rpc('copy_meal_plan',{p_plan:t.id,p_patient:p.id,p_name:t.name}));planEditor(id)});
  cpl.onclick=()=>{navigator.clipboard.writeText(patientUrl(p.access_token));toast('Link copiado')};
  box.querySelectorAll('[data-plan]').forEach(n=>n.onclick=()=>planEditor(n.dataset.plan));
  box.querySelectorAll('[data-dupl]').forEach(b=>b.onclick=async()=>{const id=await q(sb.rpc('copy_meal_plan',{p_plan:b.dataset.dupl,p_patient:p.id}));toast('Plano duplicado');planEditor(id)});
  box.querySelectorAll('[data-gdone]').forEach(b=>b.onclick=async()=>{await q(sb.from('patient_goals').update({status:'done'}).eq('id',b.dataset.gdone));planSection(p)});
  box.querySelectorAll('[data-gdrop]').forEach(b=>b.onclick=async()=>{await q(sb.from('patient_goals').update({status:'dropped'}).eq('id',b.dataset.gdrop));planSection(p)});
  gform.onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(gform));
    await q(sb.from('patient_goals').insert({patient_id:p.id,title:f.title.trim(),due_on:f.due||null}));toast('Meta adicionada');planSection(p)};
}

async function createBlankPlan(row){
  const pl=await q(sb.from('meal_plans').insert(row).select('id').single());
  await q(sb.from('plan_meals').insert(MEALS_DEFAULT.map(([n,t],k)=>({plan_id:pl.id,position:k+1,name:n,time_hint:t}))));
  return pl.id;
}

async function pickTemplate(onPick){
  const ts=await q(sb.from('meal_plans').select('id,name,target_kcal').eq('is_template',true).order('name'));
  dlg.innerHTML=`<form method="dialog"><h2 style="margin:0 0 12px">Escolher cardápio pronto</h2><div class="list">${ts.length?ts.map(t=>`<div class="item"><div><div class="name" data-t="${t.id}">${esc(t.name)}</div><div class="meta">${t.target_kcal?fmt(t.target_kcal)+' kcal':''}</div></div></div>`).join(''):'<div class="empty">Nenhum cardápio pronto. Crie na aba Cardápios ou salve um plano como cardápio.</div>'}</div>
   <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost">Cancelar</button></div></form>`;
  dlg.showModal();
  dlg.querySelectorAll('[data-t]').forEach(n=>n.onclick=()=>{dlg.close();onPick(ts.find(t=>t.id===n.dataset.t))});
}

// ---------- Editor do plano ----------
let PE=null; // estado do editor
async function planEditor(planId){
  const plan=await q(sb.from('meal_plans').select('*, patients(id,full_name,whatsapp,access_token)').eq('id',planId).single());
  const meals=await q(sb.from('plan_meals').select('*').eq('plan_id',planId).order('position'));
  const mids=meals.map(m=>m.id);
  const items=mids.length?await q(sb.from('plan_items').select('*, foods(*)').in('meal_id',mids).order('option_no').order('position')):[];
  const iids=items.map(i=>i.id);
  const subs=iids.length?await q(sb.from('plan_item_substitutes').select('*, foods(*)').in('item_id',iids).order('position')):[];
  const fids=[...new Set(items.map(i=>i.food_id).concat(subs.map(s=>s.food_id)))];
  const measures=fids.length?await q(sb.from('food_measures').select('*').in('food_id',fids)):[];
  const sups=await q(sb.from('plan_supplements').select('*').eq('plan_id',planId).order('position'));
  PE={plan,meals,items,subs,measures,sups,opt:{}};
  drawEditor();
}

function measureOf(id){return PE.measures.find(m=>m.id===id)}
function qtyLabel(x){const m=measureOf(x.measure_id); return m?`${fmt(x.measure_qty,2)} ${esc(m.name)} (${fmt(x.grams)} g)`:`${fmt(x.grams)} g`}

function drawEditor(){
  const {plan,meals,items,subs,sups}=PE;
  const isT=plan.is_template, pat=plan.patients;
  let total=ZERO;
  const mealHtml=meals.map(m=>{
    const its=items.filter(i=>i.meal_id===m.id);
    const opts=[...new Set(its.map(i=>i.option_no))].sort(); if(!opts.length) opts.push(1);
    const cur=PE.opt[m.id]&&opts.includes(PE.opt[m.id])?PE.opt[m.id]:opts[0]; PE.opt[m.id]=cur;
    const shown=its.filter(i=>i.option_no===cur);
    const mt=its.filter(i=>i.option_no===opts[0]).reduce((a,i)=>addN(a,nutr(i.foods,i.grams)),ZERO);
    total=addN(total,mt);
    const st=shown.reduce((a,i)=>addN(a,nutr(i.foods,i.grams)),ZERO);
    return `<section class="meal" data-m="${m.id}">
     <div class="meal-h"><input class="mn" value="${esc(m.name)}" aria-label="Nome da refeição"><input class="mt" value="${esc(m.time_hint||'')}" placeholder="horário" aria-label="Horário">
      <span class="spacer"></span><span class="meta">${fmt(st.kcal)} kcal · P ${fmt(st.p)} · C ${fmt(st.c)} · G ${fmt(st.g)}</span>
      <button class="btn ghost sm" data-mmenu="${m.id}" aria-label="Mais ações">⋯</button></div>
     <div class="opts-tabs">${opts.map(o=>`<button class="otab" aria-current="${o===cur}" data-o="${o}">Opção ${o}</button>`).join('')}<button class="otab add" data-newopt="${Math.max(...opts)+1}">+ Opção</button>
      ${opts.length>1?`<button class="otab rm" data-rmopt="${cur}">Remover opção ${cur}</button>`:''}</div>
     <table class="items"><thead><tr><th>Alimento</th><th>Quantidade</th><th class="num">kcal</th><th class="num">P</th><th class="num">C</th><th class="num">G</th><th></th></tr></thead><tbody>
     ${shown.map(i=>{const n=nutr(i.foods,i.grams); const ss=subs.filter(s=>s.item_id===i.id);
       return `<tr data-i="${i.id}"><td><div class="fname">${esc(i.foods.name)}</div>
         <div class="subs">${ss.map(s=>`<span class="chip" title="${fmt(nutr(s.foods,s.grams).kcal)} kcal">ou ${esc(s.foods.name)} · ${qtyLabel(s)} <button data-rmsub="${s.id}" aria-label="Remover substituição">×</button></span>`).join('')}
         <button class="linkbtn" data-addsub="${i.id}">+ substituição</button></div>
         ${i.notes?`<div class="meta">${esc(i.notes)}</div>`:''}</td>
         <td><button class="qtybtn" data-qty="${i.id}">${qtyLabel(i)}</button></td>
         <td class="num">${fmt(n.kcal)}</td><td class="num">${fmt(n.p,1)}</td><td class="num">${fmt(n.c,1)}</td><td class="num">${fmt(n.g,1)}</td>
         <td><button class="linkbtn" data-note="${i.id}">obs.</button> <button class="linkbtn danger" data-rmi="${i.id}" aria-label="Remover alimento">remover</button></td></tr>`}).join('')}
     </tbody></table><div class="addfood" data-add="${m.id}" data-o="${cur}"></div>
     ${m.notes?`<p class="meta" style="margin-top:6px">${esc(m.notes)}</p>`:''}</section>`}).join('');

  const tg=plan, pct=(v,t)=>t?Math.min(100,v/t*100):0;
  const bar=(lbl,v,t,u)=>`<div class="tbar"><div class="row"><span>${lbl}</span><span class="spacer"></span><b>${fmt(v)}${t?` / ${fmt(t)}`:''} ${u}</b></div><div class="track"><i style="width:${t?pct(v,t):0}%" class="${t&&v>t*1.05?'over':''}"></i></div></div>`;
  const wkg=null;
  view().innerHTML=`<span class="back" id="bk">← ${isT?'Cardápios':esc(pat.full_name)}</span>
  <div class="row"><input id="pname" class="title-input" value="${esc(plan.name)}" aria-label="Nome do plano"><span class="spacer"></span>
   <span class="pill ${plan.status==='published'?'answered':''}">${isT?'Cardápio pronto':({draft:'Rascunho',published:'Publicado',archived:'Arquivado'})[plan.status]}</span></div>
  <div class="row" style="margin:14px 0 6px">${isT?'':`<button class="btn gold" id="pub">${plan.status==='published'?'Republicar alterações':'Publicar para o paciente'}</button>`}
   <button class="btn" id="prt">Imprimir / PDF</button><button class="btn" id="shp">Lista de compras</button>${isT?'':'<button class="btn" id="svt">Salvar como cardápio pronto</button>'}<button class="btn ghost" id="addm">Adicionar refeição</button><button class="btn ghost" id="insm">Inserir refeição pronta</button><span class="spacer"></span><button class="btn ghost danger" id="delp">Excluir plano</button></div>
  <div class="totals box"><div class="grid" style="grid-template-columns:repeat(4,1fr)">
   ${bar('Energia',total.kcal,tg.target_kcal,'kcal')}${bar('Proteína',total.p,tg.target_protein,'g')}${bar('Carboidrato',total.c,tg.target_carbs,'g')}${bar('Gordura',total.g,tg.target_fat,'g')}</div>
   <div class="row meta" style="margin-top:10px">Metas: <input class="tg" data-t="target_kcal" value="${tg.target_kcal??''}" placeholder="kcal"><input class="tg" data-t="target_protein" value="${tg.target_protein??''}" placeholder="P g"><input class="tg" data-t="target_carbs" value="${tg.target_carbs??''}" placeholder="C g"><input class="tg" data-t="target_fat" value="${tg.target_fat??''}" placeholder="G g">
   <span>· Distribuição: P ${fmt(total.kcal?total.p*4/total.kcal*100:0)}% · C ${fmt(total.kcal?total.c*4/total.kcal*100:0)}% · G ${fmt(total.kcal?total.g*9/total.kcal*100:0)}% · Total conta a Opção 1 de cada refeição</span></div></div>
  ${mealHtml}
  <h2>Suplementos</h2><div class="list">${sups.length?sups.map(s=>`<div class="item"><div><b>${esc(s.name)}</b>${s.dose?` · ${esc(s.dose)}`:''}<div class="meta">${esc(s.timing||'')}${s.notes?` · ${esc(s.notes)}`:''}</div></div><button class="btn ghost" data-rmsup="${s.id}">Remover</button></div>`).join(''):'<div class="empty">Nenhum suplemento.</div>'}</div>
  <form id="supf" class="row" style="margin-top:10px"><input name="name" placeholder="Suplemento (ex.: creatina)" required style="flex:2;min-width:180px"><input name="dose" placeholder="Dose (ex.: 3 g)" style="flex:1;min-width:110px"><input name="timing" placeholder="Quando tomar" style="flex:2;min-width:160px"><button class="btn">Adicionar</button></form>
  <h2>Orientações gerais</h2><textarea id="pnotes" placeholder="Aparecem no topo do plano do paciente">${esc(plan.notes||'')}</textarea>`;
  bindEditor();
}

function bindEditor(){
  const {plan}=PE, pid=plan.id, reload=()=>planEditor(pid);
  bk.onclick=()=>plan.is_template?(tab='cardapios',render()):patientView(plan.patient_id);
  pname.onchange=async()=>{await q(sb.from('meal_plans').update({name:pname.value.trim()||plan.name}).eq('id',pid));toast('Nome salvo')};
  pnotes.onchange=async()=>{await q(sb.from('meal_plans').update({notes:pnotes.value||null}).eq('id',pid));toast('Orientações salvas')};
  view().querySelectorAll('.tg').forEach(i=>i.onchange=async()=>{const v=i.value.replace(',','.');await q(sb.from('meal_plans').update({[i.dataset.t]:v?+v:null}).eq('id',pid));reload()});
  if(window.pub) pub.onclick=async()=>{await q(sb.rpc('publish_meal_plan',{p_plan:pid}));toast('Plano publicado');
    const pat=plan.patients; if(confirmSend(pat)) window.open(waLink(pat,`Oi, ${pat.full_name.split(' ')[0]}! Seu plano alimentar ${plan.status==='published'?'foi atualizado':'está pronto'}: ${patientUrl(pat.access_token)}`),'_blank','noopener'); reload()};
  prt.onclick=()=>printPlan(); shp.onclick=()=>shoppingDialog();
  if(window.svt) svt.onclick=async()=>{const n=prompt('Nome do cardápio pronto',plan.name.replace(/^Plano /,'Cardápio '));if(!n)return;await q(sb.rpc('copy_meal_plan',{p_plan:pid,p_patient:null,p_name:n}));toast('Salvo em Cardápios')};
  addm.onclick=async()=>{const pos=(PE.meals.at(-1)?.position||0)+1;await q(sb.from('plan_meals').insert({plan_id:pid,position:pos,name:'Nova refeição'}));reload()};
  insm.onclick=()=>insertSavedMeal(pid);
  delp.onclick=async()=>{if(!confirm('Excluir este plano? Não dá para desfazer.'))return;await q(sb.from('meal_plans').delete().eq('id',pid));toast('Plano excluído');plan.is_template?(tab='cardapios',render()):patientView(plan.patient_id)};
  supf.onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(supf));await q(sb.from('plan_supplements').insert({plan_id:pid,position:PE.sups.length+1,name:f.name,dose:f.dose||null,timing:f.timing||null}));reload()};
  view().querySelectorAll('[data-rmsup]').forEach(b=>b.onclick=async()=>{await q(sb.from('plan_supplements').delete().eq('id',b.dataset.rmsup));reload()});

  view().querySelectorAll('section.meal').forEach(sec=>{
    const mid=sec.dataset.m;
    sec.querySelector('.mn').onchange=e=>sb.from('plan_meals').update({name:e.target.value}).eq('id',mid).then(()=>toast('Salvo'));
    sec.querySelector('.mt').onchange=e=>sb.from('plan_meals').update({time_hint:e.target.value||null}).eq('id',mid).then(()=>toast('Salvo'));
    sec.querySelectorAll('[data-o]:not(.addfood)').forEach(b=>b.onclick=()=>{PE.opt[mid]=+b.dataset.o;drawEditor()});
    sec.querySelector('[data-newopt]').onclick=e=>{PE.opt[mid]=+e.target.dataset.newopt;PE._emptyOpt=mid;drawEditorWithEmpty(mid,+e.target.dataset.newopt)};
    const rmo=sec.querySelector('[data-rmopt]'); if(rmo) rmo.onclick=async()=>{if(!confirm(`Remover a Opção ${rmo.dataset.rmopt} desta refeição?`))return;
      await q(sb.from('plan_items').delete().eq('meal_id',mid).eq('option_no',+rmo.dataset.rmopt));PE.opt[mid]=1;reload()};
    sec.querySelector('[data-mmenu]').onclick=()=>mealMenu(PE.meals.find(m=>m.id===mid));
    const add=sec.querySelector('.addfood');
    add.append(foodPicker(async f=>{const opt=+add.dataset.o;const pos=PE.items.filter(i=>i.meal_id===mid&&i.option_no===opt).length+1;
      let g=f.kcal>250?30:100, por=null;
      if(f.category==='Receitas'){const {data}=await sb.from('food_measures').select('id,grams').eq('food_id',f.id).eq('name','Porção').maybeSingle(); if(data){por=data;g=+data.grams}}
      const ni=await q(sb.from('plan_items').insert({meal_id:mid,option_no:opt,position:pos,food_id:f.id,grams:g,measure_id:por?.id||null,measure_qty:por?1:null}).select('id').single());PE.opt[mid]=opt;
      await planEditor(pid); const it=PE.items.find(i=>i.id===ni.id); if(it) qtyDialog(it,'plan_items')},'Adicionar alimento nesta opção'));
  });
  view().querySelectorAll('[data-rmi]').forEach(b=>b.onclick=async()=>{await q(sb.from('plan_items').delete().eq('id',b.dataset.rmi));reload()});
  view().querySelectorAll('[data-rmsub]').forEach(b=>b.onclick=async()=>{await q(sb.from('plan_item_substitutes').delete().eq('id',b.dataset.rmsub));reload()});
  view().querySelectorAll('[data-qty]').forEach(b=>b.onclick=()=>qtyDialog(PE.items.find(i=>i.id===b.dataset.qty),'plan_items'));
  view().querySelectorAll('[data-note]').forEach(b=>b.onclick=async()=>{const it=PE.items.find(i=>i.id===b.dataset.note);const n=prompt('Observação do alimento (aparece para o paciente)',it.notes||'');if(n===null)return;await q(sb.from('plan_items').update({notes:n||null}).eq('id',it.id));reload()});
  view().querySelectorAll('[data-addsub]').forEach(b=>b.onclick=()=>subDialog(PE.items.find(i=>i.id===b.dataset.addsub)));
}
function confirmSend(pat){return pat&&confirm('Plano publicado. Abrir o WhatsApp para avisar o paciente?')}
function drawEditorWithEmpty(mid,opt){
  // mostra a nova opção vazia (só existe no banco quando receber o 1º alimento)
  const fake={id:'__new',meal_id:mid,option_no:opt,position:0,foods:{kcal:0,protein:0,carbs:0,fat:0,name:''},grams:0};
  PE.items.push(fake); drawEditor(); PE.items=PE.items.filter(i=>i.id!=='__new');
  const sec=view().querySelector(`section.meal[data-m="${mid}"]`); sec.querySelector(`tr[data-i="__new"]`)?.remove();
  sec.querySelector('.addfood input')?.focus();
}

// Quantidade: gramas ou medida caseira (cria medida nova se precisar)
function qtyDialog(it,table){
  const f=it.foods, ms=PE.measures.filter(m=>m.food_id===it.food_id);
  dlg.innerHTML=`<form method="dialog" id="qd" class="grid"><h2 style="margin:0">${esc(f.name)}</h2>
   <div class="row"><label class="f" style="flex:1">Quantidade<input name="qty" inputmode="decimal" value="${it.measure_id?fmt(it.measure_qty,2):fmt(it.grams)}"></label>
   <label class="f" style="flex:2">Unidade<select name="unit"><option value="">gramas (g)</option>${ms.map(m=>`<option value="${m.id}" ${m.id===it.measure_id?'selected':''}>${esc(m.name)} (${fmt(m.grams,1)} g)</option>`).join('')}<option value="__new">+ nova medida caseira…</option></select></label></div>
   <div class="row" id="nm" hidden><input name="mname" placeholder="Nome (ex.: colher de sopa cheia)" style="flex:2"><input name="mgrams" inputmode="decimal" placeholder="g por unidade" style="flex:1"></div>
   <div id="sugg"></div>
   <p class="meta" id="qprev"></p>
   <div class="row" style="justify-content:flex-end"><button class="btn ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn gold" value="ok">Salvar quantidade</button></div></form>`;
  dlg.showModal();
  const fm=qd, sel=fm.unit, prev=()=>{const qn=+fm.qty.value.replace(',','.')||0; let g=qn;
    if(sel.value==='__new') g=qn*(+fm.mgrams.value.replace(',','.')||0); else if(sel.value) g=qn*measureOf(sel.value).grams;
    const n=nutr(f,g); qprev.textContent=`${fmt(g)} g · ${fmt(n.kcal)} kcal · P ${fmt(n.p,1)} · C ${fmt(n.c,1)} · G ${fmt(n.g,1)}`; return g};
  let lastG=it.grams;
  sel.onchange=()=>{nm.hidden=sel.value!=='__new';
    if(sel.value==='') fm.qty.value=fmt(lastG); else if(sel.value!=='__new'){const mg=measureOf(sel.value).grams; fm.qty.value=String(Math.max(0.5,Math.round(lastG/mg*2)/2)).replace('.',',')} else fm.qty.value='1';
    prev()};
  fm.qty.oninput=()=>{lastG=prev()}; fm.mgrams.oninput=prev; prev();
  if(!ms.length) sb.rpc('suggest_measures',{p_food:it.food_id}).then(({data})=>{ if(!data?.length||!dlg.open) return;
    sugg.innerHTML=`<div class="box" style="padding:12px 14px"><div class="meta" style="margin-bottom:6px">Este alimento não tem medidas caseiras na tabela. Medidas de alimentos parecidos do IBGE (toque para usar):</div>
      ${data.map(s=>`<div style="margin:6px 0"><b style="font-size:13px">${esc(s.food)}</b><div class="subs">${s.measures.map(m=>`<button type="button" class="chip" data-mn="${esc(m.name)}" data-mg="${m.grams}" style="cursor:pointer;padding-right:10px">${esc(m.name)} · ${fmt(m.grams,1)} g</button>`).join('')}</div></div>`).join('')}</div>`;
    sugg.querySelectorAll('[data-mn]').forEach(b=>b.onclick=()=>{sel.value='__new';nm.hidden=false;fm.mname.value=b.dataset.mn;fm.mgrams.value=String(b.dataset.mg).replace('.',',');if(!fm.qty.value||+fm.qty.value.replace(',','.')>20)fm.qty.value='1';prev()})});
  fm.onsubmit=async e=>{if(e.submitter?.value!=='ok')return;e.preventDefault();
    const qn=+fm.qty.value.replace(',','.'); if(!(qn>0)){toast('Informe uma quantidade');return}
    let mid=sel.value||null;
    if(mid==='__new'){const g=+fm.mgrams.value.replace(',','.');if(!fm.mname.value.trim()||!(g>0)){toast('Preencha nome e gramas da medida');return}
      const m=await q(sb.from('food_measures').upsert({food_id:it.food_id,name:fm.mname.value.trim(),grams:g},{onConflict:'owner_id,food_id,name'}).select().single()); mid=m.id; PE.measures.push(m)}
    const grams=R(mid?qn*measureOf(mid).grams:qn,1);
    await q(sb.from(table).update({grams,measure_id:mid,measure_qty:mid?qn:null}).eq('id',it.id));
    dlg.close(); planEditor(PE.plan.id)};
}

// Substituição: escolhe alimento, calcula gramas equivalentes
function subDialog(it){
  const base=nutr(it.foods,it.grams);
  dlg.innerHTML=`<form method="dialog" id="sd" class="grid"><h2 style="margin:0">Substituir ${esc(it.foods.name)}</h2>
   <p class="meta">${qtyLabel(it)} · ${fmt(base.kcal)} kcal · P ${fmt(base.p,1)} · C ${fmt(base.c,1)} · G ${fmt(base.g,1)}</p>
   <label class="f">Equivalência por<select name="by"><option value="kcal">Calorias</option><option value="c">Carboidrato</option><option value="p">Proteína</option><option value="g">Gordura</option></select></label>
   <div id="sp"></div><div id="sres"></div>
   <div class="row" style="justify-content:flex-end"><button class="btn ghost" value="cancel" formnovalidate>Fechar</button></div></form>`;
  dlg.showModal();
  let picked=null, pms=[];
  const calc=()=>{if(!picked) return; const by=sd.by.value; const per=nutr(picked,100)[by];
    const gEq=per>0?base[by]/per*100:it.grams; const g=Math.max(5,Math.round(gEq/5)*5);
    sres.innerHTML=`<div class="box" style="margin-top:8px"><b>${esc(picked.name)}</b> <span class="meta">equivalente: ${fmt(gEq)} g</span>
      <div class="row" style="margin-top:8px"><label class="f" style="flex:1">Quantidade<input id="sq" inputmode="decimal" value="${g}"></label>
      <label class="f" style="flex:2">Unidade<select id="su"><option value="">gramas (g)</option>${pms.map(m=>`<option value="${m.id}">${esc(m.name)} (${fmt(m.grams,1)} g)</option>`).join('')}</select></label></div>
      <p class="meta" id="sn"></p>
     <div class="row" style="justify-content:flex-end;margin-top:10px"><button type="button" class="btn gold" id="sok">Adicionar substituição</button></div></div>`;
    const grams=()=>{const qn=+sq.value.replace(',','.')||0; const m=pms.find(x=>x.id===su.value); return m?qn*m.grams:qn};
    const upd=()=>{const gg=grams(), x=nutr(picked,gg);sn.textContent=`${fmt(gg)} g · ${fmt(x.kcal)} kcal · P ${fmt(x.p,1)} · C ${fmt(x.c,1)} · G ${fmt(x.g,1)}`};
    su.onchange=()=>{const m=pms.find(x=>x.id===su.value); sq.value=m?String(Math.max(0.5,Math.round(gEq/m.grams*2)/2)).replace('.',','):String(g); upd()};
    sq.oninput=upd; upd();
    sok.onclick=async()=>{const gg=R(grams(),1);if(!(gg>0))return; const m=pms.find(x=>x.id===su.value);
      await q(sb.from('plan_item_substitutes').insert({item_id:it.id,position:PE.subs.filter(s=>s.item_id===it.id).length+1,food_id:picked.id,grams:gg,measure_id:m?.id||null,measure_qty:m?+sq.value.replace(',','.'):null}));
      toast('Substituição adicionada'); dlg.close(); planEditor(PE.plan.id)}};
  sd.by.onchange=calc;
  sp.append(foodPicker(async f=>{picked=f; pms=await q(sb.from('food_measures').select('*').eq('food_id',f.id).order('name')); calc()},'Buscar o alimento substituto'));
}

function mealMenu(m){
  dlg.innerHTML=`<form method="dialog" id="mm" class="grid"><h2 style="margin:0">${esc(m.name)}</h2>
   <label class="f">Observação da refeição<textarea name="notes">${esc(m.notes||'')}</textarea></label>
   <div class="row"><button type="button" class="btn" id="mup">Mover para cima</button><button type="button" class="btn" id="mdn">Mover para baixo</button><button type="button" class="btn" id="msv">Salvar como refeição pronta</button><span class="spacer"></span><button type="button" class="btn ghost danger" id="mdel">Excluir refeição</button></div>
   <div class="row" style="justify-content:flex-end"><button class="btn ghost" value="cancel" formnovalidate>Fechar</button><button class="btn gold" value="ok">Salvar</button></div></form>`;
  dlg.showModal(); const pid=PE.plan.id;
  const swap=async d=>{const ms=PE.meals; const k=ms.findIndex(x=>x.id===m.id), o=ms[k+d]; if(!o) return;
    await q(sb.from('plan_meals').update({position:-1}).eq('id',m.id)); await q(sb.from('plan_meals').update({position:m.position}).eq('id',o.id)); await q(sb.from('plan_meals').update({position:o.position}).eq('id',m.id)); dlg.close(); planEditor(pid)};
  mup.onclick=()=>swap(-1); mdn.onclick=()=>swap(1);
  mdel.onclick=async()=>{if(!confirm('Excluir a refeição e todos os alimentos dela?'))return;await q(sb.from('plan_meals').delete().eq('id',m.id));dlg.close();planEditor(pid)};
  msv.onclick=async()=>{const n=prompt('Nome da refeição pronta',m.name);if(!n)return;
    const its=PE.items.filter(i=>i.meal_id===m.id).map(i=>({food_id:i.food_id,grams:i.grams,option_no:i.option_no,measure_id:i.measure_id,measure_qty:i.measure_qty,notes:i.notes,
      substitutes:PE.subs.filter(s=>s.item_id===i.id).map(s=>({food_id:s.food_id,grams:s.grams,measure_id:s.measure_id,measure_qty:s.measure_qty}))}));
    await q(sb.from('saved_meals').insert({name:n,items:its}));toast('Refeição pronta salva')};
  mm.onsubmit=async e=>{if(e.submitter?.value!=='ok')return;e.preventDefault();await q(sb.from('plan_meals').update({notes:mm.notes.value||null}).eq('id',m.id));dlg.close();planEditor(pid)};
}

async function insertSavedMeal(pid){
  const sm=await q(sb.from('saved_meals').select('*').order('name'));
  dlg.innerHTML=`<form method="dialog"><h2 style="margin:0 0 12px">Inserir refeição pronta</h2><div class="list">${sm.length?sm.map(s=>`<div class="item"><div class="name" data-s="${s.id}">${esc(s.name)}</div><span class="meta">${s.items.length} itens</span></div>`).join(''):'<div class="empty">Nenhuma refeição pronta. No menu ⋯ de uma refeição, use "Salvar como refeição pronta".</div>'}</div>
   <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost">Cancelar</button></div></form>`;
  dlg.showModal();
  dlg.querySelectorAll('[data-s]').forEach(n=>n.onclick=async()=>{const s=sm.find(x=>x.id===n.dataset.s);dlg.close();
    const m=await q(sb.from('plan_meals').insert({plan_id:pid,position:(PE.meals.at(-1)?.position||0)+1,name:s.name}).select().single());
    for(const [k,i] of s.items.entries()){const it=await q(sb.from('plan_items').insert({meal_id:m.id,option_no:i.option_no||1,position:k+1,food_id:i.food_id,grams:i.grams,measure_id:i.measure_id||null,measure_qty:i.measure_qty||null,notes:i.notes||null}).select('id').single());
      if(i.substitutes?.length) await q(sb.from('plan_item_substitutes').insert(i.substitutes.map((x,j)=>({item_id:it.id,position:j+1,...x}))))}
    toast('Refeição inserida'); planEditor(pid)});
}

function printPlan(){
  const {plan,meals,items,subs,sups}=PE;
  const w=window.open('','_blank'); if(!w){toast('Permita pop-ups para imprimir');return}
  const body=meals.map(m=>{const its=items.filter(i=>i.meal_id===m.id); const opts=[...new Set(its.map(i=>i.option_no))].sort();
    return `<section><h2>${esc(m.name)}${m.time_hint?` <small>${esc(m.time_hint)}</small>`:''}</h2>${opts.map(o=>`${opts.length>1?`<h3>Opção ${o}</h3>`:''}<ul>${its.filter(i=>i.option_no===o).map(i=>`<li><b>${esc(i.foods.name)}</b> — ${qtyLabel(i)}${i.notes?` <em>(${esc(i.notes)})</em>`:''}${subs.filter(s=>s.item_id===i.id).map(s=>`<div class="sub">ou ${esc(s.foods.name)} — ${qtyLabel(s)}</div>`).join('')}</li>`).join('')}</ul>`).join('')}${m.notes?`<p class="n">${esc(m.notes)}</p>`:''}</section>`}).join('');
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(plan.name)}</title><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Manrope:wght@400;700&display=swap" rel="stylesheet">
   <style>body{font:12pt/1.5 Manrope,sans-serif;color:#111;max-width:720px;margin:28px auto;padding:0 20px}h1{font:600 28pt "Cormorant Garamond",serif;margin:0}h2{font:600 17pt "Cormorant Garamond",serif;border-bottom:1px solid #c9a45c;padding-bottom:4px;margin:22px 0 8px}h2 small{font:11pt Manrope;color:#777}h3{font-size:11pt;color:#8a6d2f;margin:10px 0 4px}ul{margin:0;padding-left:18px}li{margin:4px 0}.sub{color:#555;font-size:11pt;margin-left:10px}.n,.or{color:#444}.top{display:flex;justify-content:space-between;align-items:end;border-bottom:2px solid #111;padding-bottom:10px}section{break-inside:avoid}</style></head><body>
   <div class="top"><div><div style="color:#8a6d2f;font-weight:700">Felipe Rocha Nutrição</div><h1>${esc(plan.name)}</h1></div><div>${plan.patients?esc(plan.patients.full_name):''}</div></div>
   ${plan.notes?`<p class="or">${esc(plan.notes).replace(/\n/g,'<br>')}</p>`:''}${body}
   ${sups.length?`<section><h2>Suplementos</h2><ul>${sups.map(s=>`<li><b>${esc(s.name)}</b>${s.dose?` — ${esc(s.dose)}`:''}${s.timing?` · ${esc(s.timing)}`:''}</li>`).join('')}</ul></section>`:''}
   <script>onload=()=>setTimeout(()=>print(),400)<\/script></body></html>`);
  w.document.close();
}

// ---------- Aba Cardápios (modelos) ----------
async function cardapios(){
  const [ts,sm]=await Promise.all([q(sb.from('meal_plans').select('id,name,target_kcal,updated_at').eq('is_template',true).order('name')),q(sb.from('saved_meals').select('id,name,items').order('name'))]);
  view().innerHTML=`<h1>Cardápios</h1><p class="sub">Cardápios prontos viram ponto de partida para o plano de qualquer paciente. Refeições prontas entram em qualquer plano.</p>
  <div class="row"><button class="btn gold" id="nt">Novo cardápio pronto</button></div>
  <h2>Cardápios prontos</h2><div class="list">${ts.length?ts.map(t=>`<div class="item"><div><div class="name" data-plan="${t.id}">${esc(t.name)}</div><div class="meta">${t.target_kcal?fmt(t.target_kcal)+' kcal':'sem meta'}</div></div></div>`).join(''):'<div class="empty">Nenhum cardápio pronto ainda.</div>'}</div>
  <h2>Refeições prontas</h2><div class="list">${sm.length?sm.map(s=>`<div class="item"><div>${esc(s.name)}<div class="meta">${s.items.length} itens</div></div><button class="btn ghost" data-rms="${s.id}">Remover</button></div>`).join(''):'<div class="empty">Nenhuma refeição pronta. Salve uma pelo menu ⋯ de qualquer refeição no editor.</div>'}</div>`;
  nt.onclick=async()=>{const n=prompt('Nome do cardápio pronto','Cardápio 1.800 kcal');if(!n)return;const id=await createBlankPlan({is_template:true,name:n});planEditor(id)};
  view().querySelectorAll('[data-plan]').forEach(n=>n.onclick=()=>planEditor(n.dataset.plan));
  view().querySelectorAll('[data-rms]').forEach(b=>b.onclick=async()=>{if(!confirm('Remover esta refeição pronta?'))return;await q(sb.from('saved_meals').delete().eq('id',b.dataset.rms));cardapios()});
}

// ---------- Aba Alimentos (próprios + medidas) ----------
async function alimentos(){
  const own=(await q(sb.from('foods').select('*').not('owner_id','is',null).order('name'))).filter(f=>f.category!=='Receitas');
  view().innerHTML=`<h1>Alimentos</h1><p class="sub">Duas tabelas já estão no sistema: TACO 4ª ed. (NEPA-UNICAMP, 597 alimentos) e IBGE POF 2008-2009 (1.971 alimentos e preparações, com medidas caseiras). Cadastre aqui os seus (whey, pastas, industrializados) com os valores do rótulo, por 100 g. Receitas ficam na aba Receitas.</p>
  <div class="row"><button class="btn gold" id="nf">Cadastrar alimento</button></div>
  <h2>Seus alimentos</h2><div class="list">${own.length?own.map(f=>`<div class="item"><div><div class="name" data-f="${f.id}">${esc(f.name)}</div><div class="meta">${fmt(f.kcal)} kcal · P ${fmt(f.protein,1)} · C ${fmt(f.carbs,1)} · G ${fmt(f.fat,1)} por 100 g</div></div></div>`).join(''):'<div class="empty">Nenhum alimento próprio ainda.</div>'}</div>
  <h2>Consultar as tabelas</h2><div id="tq"></div><div id="tqr"></div>`;
  nf.onclick=()=>foodForm();
  view().querySelectorAll('[data-f]').forEach(n=>n.onclick=()=>foodForm(own.find(f=>f.id==n.dataset.f)));
  tq.append(foodPicker(async f=>{const ms=await q(sb.from('food_measures').select('*').eq('food_id',f.id).order('name'));
    tqr.innerHTML=`<div class="box" style="margin-top:10px"><b>${esc(f.name)}</b> <span class="meta">${SRC_LBL[f.source]||''} · ${esc(f.category||'')}</span><p class="meta">Por 100 g: ${fmt(f.kcal)} kcal · P ${fmt(f.protein,1)} g · C ${fmt(f.carbs,1)} g · G ${fmt(f.fat,1)} g${f.fiber!=null?` · fibra ${fmt(f.fiber,1)} g`:''}${f.sodium!=null?` · sódio ${fmt(f.sodium)} mg`:''}</p>
     <p class="meta">Medidas caseiras: ${ms.length?ms.map(m=>`${esc(m.name)} = ${fmt(m.grams,1)} g`).join(' · '):'nenhuma (cadastre ao usar no plano)'}</p></div>`}));
}
function foodForm(f){
  dlg.innerHTML=`<form method="dialog" id="ff" class="grid" style="grid-template-columns:repeat(4,1fr)"><h2 style="grid-column:1/-1;margin:0">${f?'Editar alimento':'Cadastrar alimento'}</h2>
   <label class="f" style="grid-column:1/-1">Nome<input name="name" required value="${esc(f?.name)}" placeholder="Whey protein concentrado (marca)"></label>
   <p class="meta" style="grid-column:1/-1;margin:0">Valores por 100 g (no rótulo, use a coluna de 100 g ou converta a porção).</p>
   <label class="f">kcal<input name="kcal" inputmode="decimal" required value="${f?.kcal??''}"></label><label class="f">Proteína (g)<input name="protein" inputmode="decimal" required value="${f?.protein??''}"></label>
   <label class="f">Carboidrato (g)<input name="carbs" inputmode="decimal" required value="${f?.carbs??''}"></label><label class="f">Gordura (g)<input name="fat" inputmode="decimal" required value="${f?.fat??''}"></label>
   <label class="f">Fibra (g)<input name="fiber" inputmode="decimal" value="${f?.fiber??''}"></label><label class="f">Sódio (mg)<input name="sodium" inputmode="decimal" value="${f?.sodium??''}"></label>
   <div class="row" style="grid-column:1/-1;justify-content:flex-end">${f?'<button type="button" class="btn ghost danger" id="fdel">Excluir</button><span class="spacer"></span>':''}<button class="btn ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn gold" value="ok">Salvar alimento</button></div></form>`;
  dlg.showModal();
  const n=v=>v===''?null:+String(v).replace(',','.');
  if(f) fdel.onclick=async()=>{const {error}=await sb.from('foods').delete().eq('id',f.id); if(error){toast('Este alimento está em algum plano e não pode ser excluído');return} dlg.close();alimentos()};
  ff.onsubmit=async e=>{if(e.submitter?.value!=='ok')return;e.preventDefault();const d=Object.fromEntries(new FormData(ff));
    const row={name:d.name.trim(),kcal:n(d.kcal),protein:n(d.protein),carbs:n(d.carbs),fat:n(d.fat),fiber:n(d.fiber),sodium:n(d.sodium)};
    if(f) await q(sb.from('foods').update(row).eq('id',f.id)); else await q(sb.from('foods').insert({...row,source:'proprio'}));
    dlg.close();toast('Alimento salvo');alimentos()};
}

// ---------- Lista de compras (a partir do plano) ----------
async function shoppingDialog(days=7){
  const {plan,meals,items,measures}=PE;
  const rec=PE._rec||(PE._rec=await recipeIngredientsFor([...new Set(items.filter(i=>i.foods?.category==='Receitas').map(i=>i.food_id))]));
  const unitG=fid=>{const m=measures.filter(x=>x.food_id===fid&&/^unidade/i.test(x.name)).sort((a,b)=>(b.name==='Unidade')-(a.name==='Unidade'))[0];return m?+m.grams:null};
  const data=meals.map(m=>({items:items.filter(i=>i.meal_id===m.id).map(i=>({option_no:i.option_no,food_id:i.food_id,food:i.foods.name,category:i.foods.category,grams:i.grams,unit_g:unitG(i.food_id),recipe:rec[i.food_id]||null}))}));
  const list=shoppingList(data,days);
  const pat=plan.patients;
  dlg.innerHTML=`<form method="dialog" class="grid"><div class="row"><h2 style="margin:0">Lista de compras</h2><span class="spacer"></span>
     ${[7,15,30].map(d=>`<button type="button" class="otab" data-d="${d}" aria-current="${d===days}">${d} dias</button>`).join('')}</div>
   <p class="meta" style="margin:0">Soma as opções de cada refeição em partes iguais (sem as substituições). Itens "pronto" estão em peso preparado. O paciente também vê esta lista na área dele.</p>
   <div style="max-height:55vh;overflow:auto">${list.length?list.map(sec=>`<h3 style="color:var(--gold);margin:14px 0 4px">${esc(sec.section)}</h3>${sec.items.map(i=>`<div class="row" style="padding:5px 0;border-bottom:1px solid var(--line)"><span>${esc(i.food)}${shopCooked(i.food)?' <span class="meta">(pronto)</span>':''}</span><span class="spacer"></span><b>${esc(shopQty(i))}</b></div>`).join('')}`).join(''):'<div class="empty">O plano ainda não tem alimentos.</div>'}</div>
   <div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="shc">Copiar texto</button>${pat?`<a class="btn" target="_blank" rel="noopener" href="${waLink(pat,shoppingText(list,days,'Sua lista de compras'))}">Enviar no WhatsApp</a>`:''}<button class="btn ghost">Fechar</button></div></form>`;
  if(!dlg.open) dlg.showModal();
  dlg.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>shoppingDialog(+b.dataset.d));
  shc.onclick=()=>{navigator.clipboard.writeText(shoppingText(list,days,plan.name));toast('Lista copiada')};
}
