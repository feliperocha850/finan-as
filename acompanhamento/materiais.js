// ---------- Materiais: e-books, guias, vídeos e links para os pacientes ----------
const MAT_CATS=['Guias e e-books','Receitas','Treino','Suplementação','Vídeos','Organização e rotina'];
const matKind=m=>m.kind==='link'?(/youtu\.?be/i.test(m.url||'')?'Vídeo':'Link'):/pdf/i.test(m.mime||m.file_name||'')?'PDF':/^image/i.test(m.mime||'')?'Imagem':'Arquivo';
const fmtSize=b=>b>=1048576?`${(b/1048576).toLocaleString('pt-BR',{maximumFractionDigits:1})} MB`:`${Math.round(b/1024)} KB`;

async function materiais(){
  const [ms,links]=await Promise.all([q(sb.from('materials').select('*').order('created_at',{ascending:false})),q(sb.from('material_patients').select('material_id,patients(full_name)'))]);
  const who={}; for(const l of links)(who[l.material_id] ||= []).push(l.patients?.full_name);
  const groups={}; for(const m of ms)(groups[m.category||'Sem categoria'] ||= []).push(m);
  view().innerHTML=`<h1>Materiais</h1><p class="sub">PDFs, imagens e links que aparecem na aba "Materiais" do link do paciente. Cada material vai para todos os pacientes ativos ou só para os que você escolher. Os arquivos ficam privados e o paciente abre por um link temporário.</p>
   <div class="row"><button class="btn gold" id="mn">Novo material</button></div>
   ${ms.length?Object.keys(groups).sort((a,b)=>a.localeCompare(b,'pt')).map(g=>`<h2>${esc(g)}</h2><div class="list">${groups[g].map(m=>`<div class="item"><div>
      <div class="name" data-m="${m.id}">${esc(m.title)}</div>
      <div class="meta">${matKind(m)} · ${m.audience==='all'?'todos os pacientes':`${(who[m.id]||[]).length} ${(who[m.id]||[]).length===1?'paciente':'pacientes'}: ${esc((who[m.id]||[]).slice(0,3).join(', '))}${(who[m.id]||[]).length>3?'…':''}`}${m.description?` · ${esc(m.description.length>80?m.description.slice(0,80)+'…':m.description)}`:''}</div></div>
      <button class="btn ghost" data-mo="${m.id}">Abrir</button></div>`).join('')}</div>`).join('')
     :'<div class="empty">Nenhum material ainda. Comece pelo que você mais manda no WhatsApp.</div>'}`;
  mn.onclick=()=>materialForm(null);
  view().querySelectorAll('[data-m]').forEach(n=>n.onclick=()=>materialForm(ms.find(m=>m.id===n.dataset.m)));
  view().querySelectorAll('[data-mo]').forEach(b=>b.onclick=async()=>{const m=ms.find(x=>x.id===b.dataset.mo);
    if(m.kind==='link'){window.open(m.url,'_blank','noopener');return}
    const w=window.open('','_blank'); const {data,error}=await sb.storage.from('materiais').createSignedUrl(m.file_path,600);
    if(error||!data){w&&w.close();toast('Não consegui abrir o arquivo');return} w.location=data.signedUrl});
}

async function materialForm(m){
  const pats=await q(sb.from('patients').select('id,full_name').eq('status','active').order('full_name'));
  const chosen=new Set(m?(await q(sb.from('material_patients').select('patient_id').eq('material_id',m.id))).map(x=>x.patient_id):[]);
  let kind=m?.kind||'file', file=null;
  dlg.innerHTML=`<form method="dialog" id="mf" class="grid" style="max-width:640px"><h2 style="margin:0">${m?'Editar material':'Novo material'}</h2>
   <label class="f">Título<input name="title" required value="${esc(m?.title||'')}" placeholder="Guia de substituições"></label>
   <label class="f">Descrição (opcional)<textarea name="desc" rows="2" placeholder="Para que serve e quando usar">${esc(m?.description||'')}</textarea></label>
   <label class="f">Categoria<input name="cat" list="mcats" value="${esc(m?.category||'')}" placeholder="Guias e e-books"><datalist id="mcats">${MAT_CATS.map(c=>`<option value="${c}">`).join('')}</datalist></label>
   <div class="row" style="gap:6px">${[['file','Arquivo (PDF, imagem…)'],['link','Link (YouTube, Drive…)']].map(([k,l])=>`<button type="button" class="otab" data-k="${k}" aria-current="${kind===k}">${l}</button>`).join('')}</div>
   <div id="mfk"></div>
   <div><div class="meta" style="margin-bottom:6px">Quem vê</div>
    <label class="row meta" style="color:inherit"><input type="radio" name="aud" value="all" ${m?.audience!=='selected'?'checked':''} style="width:auto"> Todos os pacientes ativos</label>
    <label class="row meta" style="color:inherit"><input type="radio" name="aud" value="selected" ${m?.audience==='selected'?'checked':''} style="width:auto"> Só pacientes escolhidos</label>
    <div id="mpk" ${m?.audience==='selected'?'':'hidden'} style="margin-top:8px"><input id="mps" placeholder="Buscar paciente" style="margin-bottom:6px">
     <div id="mpl" style="max-height:200px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:6px 10px"></div></div></div>
   <p class="meta" id="mfm"></p>
   <div class="row" style="justify-content:flex-end">${m?'<button type="button" class="btn ghost danger" id="mdel">Excluir</button><span class="spacer"></span>':''}<button class="btn ghost" value="cancel" formnovalidate>Cancelar</button><button class="btn gold" value="ok" id="mok">Salvar material</button></div></form>`;
  dlg.showModal();
  const drawKind=()=>{dlg.querySelectorAll('[data-k]').forEach(b=>b.setAttribute('aria-current',b.dataset.k===kind));
    mfk.innerHTML=kind==='file'?`<label class="btn" style="cursor:pointer">${m?.kind==='file'||file?'Trocar arquivo':'Escolher arquivo'}<input type="file" id="mff" hidden></label> <span class="meta" id="mfn">${file?`${esc(file.name)} (${fmtSize(file.size)})`:m?.kind==='file'?esc(m.file_name||''):'Até 50 MB.'}</span>`
      :`<label class="f">Endereço do link<input name="url" id="mfu" inputmode="url" value="${esc(m?.kind==='link'?m.url:'')}" placeholder="https://…"></label>`;
    const ff=document.getElementById('mff'); if(ff) ff.onchange=()=>{file=ff.files[0]||null; if(file&&file.size>52428800){toast('Arquivo acima de 50 MB');file=null} if(file&&!mf.title.value.trim()) mf.title.value=file.name.replace(/\.[^.]+$/,'').replace(/[-_]+/g,' '); drawKind()}};
  dlg.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{kind=b.dataset.k;drawKind()}); drawKind();
  const drawPats=()=>{const v=(mps.value||'').toLowerCase();
    mpl.innerHTML=pats.length?pats.filter(p=>!v||p.full_name.toLowerCase().includes(v)||chosen.has(p.id)).map(p=>`<label class="row meta" style="color:inherit;gap:8px;padding:3px 0;cursor:pointer"><input type="checkbox" data-pp="${p.id}" ${chosen.has(p.id)?'checked':''} style="width:auto">${esc(p.full_name)}</label>`).join(''):'<p class="meta">Nenhum paciente ativo.</p>';
    mpl.querySelectorAll('[data-pp]').forEach(c=>c.onchange=()=>{c.checked?chosen.add(c.dataset.pp):chosen.delete(c.dataset.pp)})};
  mps.oninput=drawPats; drawPats();
  mf.querySelectorAll('[name=aud]').forEach(r=>r.onchange=()=>{mpk.hidden=mf.aud.value!=='selected'});
  if(m) mdel.onclick=async()=>{if(!confirm(`Excluir "${m.title}"? Os pacientes deixam de ver.`))return;
    await q(sb.from('materials').delete().eq('id',m.id)); if(m.file_path) await sb.storage.from('materiais').remove([m.file_path]); dlg.close(); toast('Material excluído'); materiais()};
  mf.onsubmit=async e=>{if(e.submitter?.value!=='ok')return; e.preventDefault();
    const title=mf.title.value.trim(), aud=mf.aud.value;
    if(!title){toast('Dê um título');return}
    if(kind==='file'&&!file&&!(m?.kind==='file')){toast('Escolha o arquivo');return}
    let url=null; if(kind==='link'){url=(mfu.value||'').trim(); if(url&&!/^https?:\/\//i.test(url)) url='https://'+url; if(!/^https?:\/\/\S+\.\S+/.test(url||'')){toast('Coloque um link válido');return}}
    if(aud==='selected'&&!chosen.size){toast('Escolha pelo menos um paciente');return}
    mok.disabled=true;
    try{
      const row={title,description:mf.desc.value.trim()||null,category:mf.cat.value.trim()||null,kind,audience:aud,url:kind==='link'?url:null};
      let oldPath=null;
      if(kind==='file'&&file){mfm.textContent='Enviando arquivo…';
        const {data:{user}}=await sb.auth.getUser(); const safe=file.name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w.-]+/g,'-').slice(-80);
        const path=`${user.id}/${crypto.randomUUID()}-${safe}`;
        const {error}=await sb.storage.from('materiais').upload(path,file,{contentType:file.type||'application/octet-stream'}); if(error) throw error;
        Object.assign(row,{file_path:path,file_name:file.name,mime:file.type||null}); if(m?.file_path) oldPath=m.file_path}
      else if(kind==='link'){Object.assign(row,{file_path:null,file_name:null,mime:null}); if(m?.file_path) oldPath=m.file_path}
      const saved=m?await q(sb.from('materials').update(row).eq('id',m.id).select().single()):await q(sb.from('materials').insert(row).select().single());
      await q(sb.from('material_patients').delete().eq('material_id',saved.id));
      if(aud==='selected') await q(sb.from('material_patients').insert([...chosen].map(pid=>({material_id:saved.id,patient_id:pid}))));
      if(oldPath) await sb.storage.from('materiais').remove([oldPath]);
      dlg.close(); toast('Material salvo'); materiais();
    }catch(err){console.error(err); mfm.textContent=''; toast('Não foi possível salvar: '+(err.message||err)); mok.disabled=false}
  };
}
