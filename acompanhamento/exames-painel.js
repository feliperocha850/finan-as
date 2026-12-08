// Pedido de exames — painel (ficha do paciente)
const EXAM_NOTES_DEFAULT='Jejum de 8 a 12 horas (água liberada).\nEvitar treino intenso nas 24 horas anteriores e bebida alcoólica nas 72 horas anteriores.\nManter a alimentação habitual nos dias anteriores.';
let PROF=null;
async function loadProf(){ if(PROF) return PROF; const {data}=await sb.from('professional_settings').select('*').maybeSingle(); PROF=data||{}; return PROF }
const profForDoc=()=>({name:PROF?.display_name,crn:PROF?.crn,phone:PROF?.phone,city:PROF?.city});

async function examSection(p){
  const box=document.getElementById('examSec'); if(!box) return;
  const [rs]=await Promise.all([q(sb.from('exam_requests').select('*').eq('patient_id',p.id).order('requested_on',{ascending:false}).order('created_at',{ascending:false})),loadProf()]);
  box.innerHTML=`<div class="row" style="margin-top:34px"><h2 style="margin:0">Pedidos de exames</h2><span class="spacer"></span>${PROF?.crn?'<button class="btn ghost" id="exprof">Meus dados no pedido</button>':''}<button class="btn" id="exn">Novo pedido</button></div>
   <div class="list" style="margin-top:12px">${rs.length?rs.map(r=>`<div class="item"><div><div class="name" data-exo="${r.id}">${new Date(r.requested_on+'T12:00').toLocaleDateString('pt-BR')} · ${r.exams.length} ${r.exams.length===1?'exame':'exames'}</div>
      <div class="meta">${esc(r.exams.slice(0,5).join(', '))}${r.exams.length>5?'…':''}${r.visible_to_patient?'':' · oculto para o paciente'}</div></div>
      <div class="row"><button class="btn ghost" data-exe="${r.id}">Editar</button><button class="btn ghost" data-exw="${r.id}">WhatsApp</button><button class="btn" data-exo="${r.id}">Abrir para imprimir</button></div></div>`).join('')
     :'<div class="empty">Nenhum pedido ainda.</div>'}</div>`;
  exn.onclick=()=>examForm(p,null);
  const ep=document.getElementById('exprof'); if(ep) ep.onclick=()=>profForm(()=>examSection(p));
  box.querySelectorAll('[data-exo]').forEach(b=>b.onclick=()=>{const r=rs.find(x=>x.id===b.dataset.exo);openExamDoc(r,p.full_name,profForDoc())});
  box.querySelectorAll('[data-exe]').forEach(b=>b.onclick=()=>examForm(p,rs.find(x=>x.id===b.dataset.exe)));
  box.querySelectorAll('[data-exw]').forEach(b=>b.onclick=()=>{const first=p.full_name.split(' ')[0];
    const url=new URL(`paciente.html?t=${p.access_token}&v=exames`,location.href).href;
    window.open(waLink(p,`Oi, ${first}! Seu pedido de exames está aqui: ${url}\n\nNa aba "Exames" você abre o pedido para imprimir ou salvar em PDF e ver as orientações de preparo. Quando sair o resultado, me manda por aqui.`),'_blank','noopener')});
}

function examForm(p,r){
  const sel=new Set(r?.exams||[]), known=new Set(EXAM_GROUPS.flatMap(g=>g[1]));
  const others=(r?.exams||[]).filter(e=>!known.has(e));
  const needProf=!PROF?.crn;
  dlg.innerHTML=`<form method="dialog" id="exf" class="grid" style="max-width:760px"><h2 style="margin:0">${r?'Editar pedido de exames':'Novo pedido de exames'}</h2>
   ${needProf?`<div class="box"><b>Seus dados no cabeçalho do pedido</b><p class="meta" style="margin:4px 0 8px">Preencha uma vez; ficam salvos para os próximos pedidos.</p>
     <div class="row" style="flex-wrap:wrap;gap:8px"><input name="pn" placeholder="Nome no pedido" value="${esc(PROF?.display_name||'Felipe Rocha')}" style="flex:2;min-width:180px"><input name="pc" placeholder="CRN (ex.: 4-12345)" value="${esc(PROF?.crn||'')}" style="flex:1;min-width:120px">
     <input name="pp" placeholder="Telefone (opcional)" value="${esc(PROF?.phone||'')}" style="flex:1;min-width:140px"><input name="pci" placeholder="Cidade" value="${esc(PROF?.city||'')}" style="flex:1;min-width:120px"></div></div>`:''}
   <div class="row" style="gap:10px"><label class="f">Data<input type="date" name="dt" value="${r?.requested_on||new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'})}"></label><span class="spacer"></span><span class="meta" id="exc"></span></div>
   <div><div class="meta" style="margin-bottom:6px">Pacotes prontos (somam aos marcados)</div><div class="subs">${Object.keys(EXAM_PACKS).map(k=>`<button type="button" class="chip" data-pack="${esc(k)}" style="cursor:pointer;padding-right:10px">${esc(k)}</button>`).join('')}<button type="button" class="chip" id="exclr" style="cursor:pointer;padding-right:10px">Desmarcar tudo</button></div></div>
   <div id="exg" style="max-height:42vh;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:4px 12px"></div>
   <label class="f">Outros exames (um por linha)<textarea name="oth" rows="2">${esc(others.join('\n'))}</textarea></label>
   <label class="f">Indicação clínica (opcional)<input name="ind" value="${esc(r?.indication||'')}" placeholder="Ex.: avaliação do estado nutricional"></label>
   <label class="f">Orientações de preparo<textarea name="nts" rows="3">${esc(r?r.notes||'':EXAM_NOTES_DEFAULT)}</textarea></label>
   <label class="row meta"><input type="checkbox" name="vis" ${r?.visible_to_patient===false?'':'checked'} style="width:auto"> Mostrar na área do paciente</label>
   <div class="row" style="justify-content:flex-end">${r?'<button type="button" class="btn ghost danger" id="exdel">Excluir</button><span class="spacer"></span>':''}<button class="btn ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn" value="save">Salvar</button><button class="btn gold" value="print">Salvar e abrir para imprimir</button></div></form>`;
  dlg.showModal();
  const drawGroups=()=>{exg.innerHTML=EXAM_GROUPS.map(([g,xs])=>{const n=xs.filter(x=>sel.has(x)).length;
    return `<details ${n?'open':''} style="padding:6px 0;border-bottom:1px solid var(--line)"><summary style="cursor:pointer;font-weight:700">${esc(g)}${n?` <span class="meta">(${n})</span>`:''}</summary>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:2px 14px;margin:6px 0 4px">${xs.map(x=>`<label class="row meta" style="gap:8px;color:inherit;cursor:pointer"><input type="checkbox" data-ex="${esc(x)}" ${sel.has(x)?'checked':''} style="width:auto">${esc(x)}</label>`).join('')}</div></details>`}).join('');
    exg.querySelectorAll('[data-ex]').forEach(c=>c.onchange=()=>{c.checked?sel.add(c.dataset.ex):sel.delete(c.dataset.ex);count()}); count()};
  const list=()=>{const oth=exf.oth.value.split('\n').map(s=>s.trim()).filter(Boolean); const ord=EXAM_GROUPS.flatMap(g=>g[1]).filter(x=>sel.has(x)); return [...ord,...oth.filter(o=>!sel.has(o))]};
  const count=()=>{const n=list().length; exc.textContent=n?`${n} ${n===1?'exame marcado':'exames marcados'}`:''};
  exf.oth.oninput=count; drawGroups();
  dlg.querySelectorAll('[data-pack]').forEach(b=>b.onclick=()=>{EXAM_PACKS[b.dataset.pack].forEach(x=>sel.add(x));drawGroups()});
  exclr.onclick=()=>{sel.clear();drawGroups()};
  if(r) exdel.onclick=async()=>{if(!confirm('Excluir este pedido de exames?'))return; await q(sb.from('exam_requests').delete().eq('id',r.id)); dlg.close(); toast('Pedido excluído'); examSection(p)};
  exf.onsubmit=async e=>{const act=e.submitter?.value; if(act==='cancel') return; e.preventDefault();
    const exams=list(); if(!exams.length){toast('Marque pelo menos um exame');return}
    if(needProf&&!exf.pc.value.trim()){toast('Informe seu CRN para o cabeçalho');return}
    const win=act==='print'?window.open('','_blank'):null;
    if(needProf){const crn=exf.pc.value.trim();
      PROF=await q(sb.from('professional_settings').upsert({display_name:exf.pn.value.trim()||'Felipe Rocha',crn,phone:exf.pp.value.trim()||null,city:exf.pci.value.trim()||null,updated_at:new Date().toISOString()}).select().single())}
    const row={patient_id:p.id,requested_on:exf.dt.value,exams,indication:exf.ind.value.trim()||null,notes:exf.nts.value.trim()||null,visible_to_patient:exf.vis.checked};
    const saved=r?await q(sb.from('exam_requests').update(row).eq('id',r.id).select().single()):await q(sb.from('exam_requests').insert(row).select().single());
    dlg.close(); toast('Pedido salvo'); if(act==='print') openExamDoc(saved,p.full_name,profForDoc(),win); examSection(p)};
}

function profForm(done){
  dlg.innerHTML=`<form method="dialog" id="pff" class="grid"><h2 style="margin:0">Meus dados no pedido de exames</h2>
   <label class="f">Nome<input name="pn" value="${esc(PROF?.display_name||'Felipe Rocha')}"></label><label class="f">CRN<input name="pc" required value="${esc(PROF?.crn||'')}"></label>
   <label class="f">Telefone (opcional)<input name="pp" value="${esc(PROF?.phone||'')}"></label><label class="f">Cidade<input name="pci" value="${esc(PROF?.city||'')}"></label>
   <div class="row" style="justify-content:flex-end"><button class="btn ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn gold" value="ok">Salvar</button></div></form>`;
  dlg.showModal();
  pff.onsubmit=async e=>{if(e.submitter?.value!=='ok')return;e.preventDefault();
    PROF=await q(sb.from('professional_settings').upsert({display_name:pff.pn.value.trim()||'Felipe Rocha',crn:pff.pc.value.trim(),phone:pff.pp.value.trim()||null,city:pff.pci.value.trim()||null,updated_at:new Date().toISOString()}).select().single());
    dlg.close();toast('Dados salvos');done&&done()};
}
