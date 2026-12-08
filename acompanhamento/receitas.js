// ---------- Receitas: banco de receitas, nutrição por porção, foto e uso no plano ----------
const REC_CATS=['Café da manhã','Lanches','Pratos principais','Acompanhamentos','Saladas','Sopas','Sobremesas','Bebidas e shakes','Molhos e pastas'];
let REC_FILTER='';

async function receitas(){
  const rs=await q(sb.from('recipes').select('id,name,category,servings,yield_g,photo_url,food_id,foods(kcal,protein,carbs,fat)').order('name'));
  const portion=r=>{const f=r.foods; if(!f) return ''; const pg=(r.yield_g||0)/r.servings; return pg?`${fmt(f.kcal*pg/100)} kcal · P ${fmt(f.protein*pg/100,1)} · C ${fmt(f.carbs*pg/100,1)} · G ${fmt(f.fat*pg/100,1)} por porção`:''};
  view().innerHTML=`<h1>Receitas</h1><p class="sub">Monte a receita com alimentos da TACO, do IBGE ou seus. O sistema calcula os valores por porção e a receita passa a aparecer na busca do plano (em "Meus alimentos"), já com a medida "Porção". O paciente vê foto, ingredientes e modo de preparo na área dele.</p>
  <div class="row"><button class="btn gold" id="nr">Nova receita</button><input id="rf" placeholder="Filtrar receitas" value="${esc(REC_FILTER)}" style="flex:1;max-width:320px"></div>
  <div id="rlist"></div>`;
  const draw=()=>{const v=REC_FILTER.toLowerCase(), list=rs.filter(r=>!v||r.name.toLowerCase().includes(v)||(r.category||'').toLowerCase().includes(v));
    const groups={}; for(const r of list)(groups[r.category||'Sem categoria'] ||= []).push(r);
    rlist.innerHTML=list.length?Object.keys(groups).sort((a,b)=>a.localeCompare(b,'pt')).map(g=>`<h2>${esc(g)}</h2><div class="list">${groups[g].map(r=>`<div class="item" style="gap:14px;justify-content:flex-start">
        ${r.photo_url?`<img src="${esc(r.photo_url)}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:10px;flex:none">`:`<div style="width:56px;height:56px;border-radius:10px;border:1px dashed var(--line);flex:none"></div>`}
        <div><div class="name" data-r="${r.id}">${esc(r.name)}</div><div class="meta">${fmt(r.servings,1)} ${+r.servings===1?'porção':'porções'}${portion(r)?' · '+portion(r):''}</div></div></div>`).join('')}</div>`).join('')
      :`<div class="empty">${rs.length?'Nenhuma receita com esse filtro.':'Nenhuma receita ainda. Comece pela que você mais passa aos pacientes.'}</div>`;
    rlist.querySelectorAll('[data-r]').forEach(n=>n.onclick=()=>recipeEditor(n.dataset.r))};
  draw();
  rf.oninput=()=>{REC_FILTER=rf.value;draw()};
  nr.onclick=()=>recipeEditor(null);
}

async function recipeEditor(id){
  let r, items=[];
  if(id){
    r=await q(sb.from('recipes').select('*').eq('id',id).single());
    items=await q(sb.from('recipe_items').select('*, foods(id,name,kcal,protein,carbs,fat,source)').eq('recipe_id',id).order('position'));
  }else r={id:crypto.randomUUID(),name:'',category:'',servings:1,yield_g:null,prep_min:null,instructions:'',notes:'',photo_url:null,_new:true};
  const fids=[...new Set(items.map(i=>i.food_id))];
  let measures=fids.length?await q(sb.from('food_measures').select('*').in('food_id',fids).order('name')):[];
  let S={...r}, its=items.map(i=>({food_id:i.food_id,food:i.foods,grams:+i.grams,measure_id:i.measure_id,measure_qty:i.measure_qty!=null?+i.measure_qty:null})), dirty=false;
  const num=v=>v===''||v==null?null:+String(v).replace(',','.');
  const mOf=mid=>measures.find(m=>m.id===mid);

  const totals=()=>{let t={kcal:0,p:0,c:0,g:0},w=0; for(const i of its){t=addN(t,nutr(i.food,i.grams));w+=i.grams} return {t,w}};
  const drawTotals=()=>{const {t,w}=totals(), y=num(S.yield_g)||w, sv=num(S.servings)||1, k=1/sv, pg=y/sv;
    rtot.innerHTML=its.length?`<div class="row" style="gap:22px;flex-wrap:wrap">
      <div><div class="meta">Por porção (${fmt(pg)} g)</div><b style="font-size:20px;color:var(--gold2)">${fmt(t.kcal*k)} kcal</b><div class="meta">P ${fmt(t.p*k,1)} g · C ${fmt(t.c*k,1)} g · G ${fmt(t.g*k,1)} g</div></div>
      <div><div class="meta">Receita inteira</div><b>${fmt(t.kcal)} kcal</b><div class="meta">${fmt(w)} g de ingredientes${num(S.yield_g)?` · rende ${fmt(y)} g pronta`:''}</div></div>
      <div><div class="meta">Por 100 g pronta</div><b>${fmt(t.kcal*100/y)} kcal</b><div class="meta">P ${fmt(t.p*100/y,1)} · C ${fmt(t.c*100/y,1)} · G ${fmt(t.g*100/y,1)}</div></div></div>`
      :'<p class="meta">Adicione os ingredientes para ver os valores.</p>'};

  const drawItems=()=>{
    ritems.innerHTML=its.length?its.map((i,k)=>{const ms=measures.filter(m=>m.food_id===i.food_id), n=nutr(i.food,i.grams);
      return `<div class="item" style="gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:200px"><b>${esc(i.food.name)}</b><div class="meta">${fmt(n.kcal)} kcal · P ${fmt(n.p,1)} · C ${fmt(n.c,1)} · G ${fmt(n.g,1)}</div></div>
        <input data-q="${k}" inputmode="decimal" value="${i.measure_id?fmt(i.measure_qty,2):fmt(i.grams)}" style="width:80px" aria-label="Quantidade">
        <select data-u="${k}" style="width:auto;max-width:220px" aria-label="Unidade"><option value="">g</option>${ms.map(m=>`<option value="${m.id}" ${m.id===i.measure_id?'selected':''}>${esc(m.name)} (${fmt(m.grams,1)} g)</option>`).join('')}</select>
        <span class="meta" style="width:64px;text-align:right">${fmt(i.grams)} g</span>
        <button type="button" class="btn ghost" data-x="${k}" aria-label="Remover ${esc(i.food.name)}">✕</button></div>`}).join('')
      :'<div class="empty">Nenhum ingrediente ainda. Busque acima.</div>';
    const setQ=k=>{const i=its[k], qn=num(ritems.querySelector(`[data-q="${k}"]`).value)||0, mid=ritems.querySelector(`[data-u="${k}"]`).value||null;
      i.measure_id=mid; i.measure_qty=mid?qn:null; i.grams=R(mid?qn*mOf(mid).grams:qn,1); dirty=true};
    ritems.querySelectorAll('[data-q]').forEach(x=>x.onchange=()=>{setQ(+x.dataset.q);drawItems()});
    ritems.querySelectorAll('[data-u]').forEach(x=>x.onchange=()=>{const k=+x.dataset.u,i=its[k],mid=x.value||null;
      const qi=ritems.querySelector(`[data-q="${k}"]`); qi.value=mid?String(Math.max(0.5,Math.round(i.grams/mOf(mid).grams*2)/2)).replace('.',','):fmt(i.grams); setQ(k);drawItems()});
    ritems.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{its.splice(+b.dataset.x,1);dirty=true;drawItems()});
    drawTotals()};

  view().innerHTML=`<p><button class="btn ghost" id="rback">← Receitas</button></p>
   <h1>${r._new?'Nova receita':esc(r.name)}</h1>
   <div class="grid" style="grid-template-columns:repeat(4,1fr);gap:12px;max-width:900px">
    <label class="f" style="grid-column:1/-1">Nome<input name="name" value="${esc(S.name)}" placeholder="Panqueca de banana com aveia"></label>
    <label class="f" style="grid-column:span 2">Categoria<input name="category" list="rcats" value="${esc(S.category||'')}" placeholder="Café da manhã"><datalist id="rcats">${REC_CATS.map(c=>`<option value="${c}">`).join('')}</datalist></label>
    <label class="f">Rende (porções)<input name="servings" inputmode="decimal" value="${fmt(S.servings,2)}"></label>
    <label class="f">Preparo (min)<input name="prep_min" inputmode="numeric" value="${S.prep_min??''}"></label>
    <label class="f" style="grid-column:span 2">Peso final pronto (g) <span class="meta">opcional</span><input name="yield_g" inputmode="decimal" value="${S.yield_g!=null?fmt(S.yield_g):''}" placeholder="Em branco = soma dos ingredientes"></label>
    <p class="meta" style="grid-column:span 2;align-self:end;margin:0">Pese a receita pronta quando houver perda ou ganho de água (assados, cozidos). Isso corrige os valores por 100 g e o tamanho da porção.</p>
   </div>
   <h2>Foto</h2><div class="row" style="gap:14px;align-items:center"><div id="rph"></div><label class="btn ghost" style="cursor:pointer">Escolher foto<input type="file" id="rfile" accept="image/*" hidden></label><button type="button" class="btn ghost" id="rphx" ${S.photo_url?'':'hidden'}>Remover foto</button></div>
   <h2>Ingredientes</h2><div id="rpick" style="max-width:900px"></div><div class="list" id="ritems" style="max-width:900px"></div>
   <div class="box" id="rtot" style="margin-top:14px;max-width:900px"></div>
   <h2>Modo de preparo</h2><textarea name="instructions" rows="8" style="width:100%;max-width:900px" placeholder="1. Amasse a banana…">${esc(S.instructions||'')}</textarea>
   <h2>Observações</h2><textarea name="notes" rows="2" style="width:100%;max-width:900px" placeholder="Dicas, variações, como armazenar">${esc(S.notes||'')}</textarea>
   <div class="row" style="margin:20px 0 40px;max-width:900px">${r._new?'':'<button type="button" class="btn ghost danger" id="rdel">Excluir receita</button>'}<span class="spacer"></span><button type="button" class="btn ghost" id="rcancel">Cancelar</button><button type="button" class="btn gold" id="rsave">Salvar receita</button></div>`;

  const v=view();
  v.querySelectorAll('[name]').forEach(x=>x.oninput=()=>{S[x.name]=x.value;dirty=true; if(['servings','yield_g'].includes(x.name)) drawTotals()});
  const drawPhoto=()=>{rph.innerHTML=S.photo_url?`<img src="${esc(S.photo_url)}" alt="Foto da receita" style="width:140px;height:105px;object-fit:cover;border-radius:12px">`:'<div class="meta">Sem foto</div>'; rphx.hidden=!S.photo_url};
  drawPhoto();
  rfile.onchange=async()=>{const file=rfile.files[0]; if(!file) return; toast('Enviando foto…');
    try{const blob=await shrinkImage(file,1200), {data:{user}}=await sb.auth.getUser();
      const path=`${user.id}/${S.id}-${Date.now()}.jpg`;
      const {error}=await sb.storage.from('receitas').upload(path,blob,{contentType:'image/jpeg',upsert:true}); if(error) throw error;
      S.photo_url=sb.storage.from('receitas').getPublicUrl(path).data.publicUrl; dirty=true; drawPhoto(); toast('Foto pronta. Salve a receita para manter.')}
    catch(e){console.error(e);toast('Não consegui enviar a foto')}};
  rphx.onclick=()=>{S.photo_url=null;dirty=true;drawPhoto()};
  rpick.append(foodPicker(async f=>{
    if(f.extra?.recipe_id===S.id){toast('A receita não pode conter ela mesma');return}
    if(!measures.some(m=>m.food_id===f.id)) measures=measures.concat(await q(sb.from('food_measures').select('*').eq('food_id',f.id).order('name')));
    its.push({food_id:f.id,food:f,grams:100,measure_id:null,measure_qty:null}); dirty=true; drawItems();
    ritems.querySelector(`[data-q="${its.length-1}"]`)?.select()},'Adicionar ingrediente (ex.: aveia, ovo, banana)'));
  drawItems();

  const leave=()=>{if(dirty&&!confirm('Sair sem salvar as alterações?'))return; receitas()};
  rback.onclick=leave; rcancel.onclick=leave;
  rsave.onclick=async()=>{
    const name=(S.name||'').trim(); if(!name){toast('Dê um nome à receita');return}
    const sv=num(S.servings); if(!(sv>0)){toast('Informe quantas porções rende');return}
    if(!its.length){toast('Adicione ao menos um ingrediente');return}
    rsave.disabled=true;
    try{
      const row={id:S.id,name,category:(S.category||'').trim()||null,servings:sv,yield_g:num(S.yield_g),prep_min:num(S.prep_min),instructions:(S.instructions||'').trim()||null,notes:(S.notes||'').trim()||null,photo_url:S.photo_url||null};
      if(r._new) await q(sb.from('recipes').insert(row)); else await q(sb.from('recipes').update(row).eq('id',S.id));
      await q(sb.from('recipe_items').delete().eq('recipe_id',S.id));
      await q(sb.from('recipe_items').insert(its.map((i,k)=>({recipe_id:S.id,position:k,food_id:i.food_id,grams:i.grams,measure_id:i.measure_id,measure_qty:i.measure_qty}))));
      const {error}=await sb.rpc('recipe_sync',{p_recipe:S.id}); if(error) throw error;
      dirty=false; toast('Receita salva'); recipeEditor(S.id);
    }catch(e){console.error(e);toast('Não foi possível salvar: '+(e.message||e));rsave.disabled=false}
  };
  if(!r._new) rdel.onclick=async()=>{if(!confirm(`Excluir a receita "${r.name}"?`))return;
    await q(sb.from('recipes').delete().eq('id',r.id));
    let kept=false;
    if(r.food_id){await sb.from('food_measures').delete().eq('food_id',r.food_id); const {error}=await sb.from('foods').delete().eq('id',r.food_id); kept=!!error}
    toast(kept?'Receita excluída. Ela continua nos planos onde já estava, só com os valores nutricionais.':'Receita excluída'); receitas()};
}

function shrinkImage(file,max){return new Promise((ok,bad)=>{const img=new Image(), u=URL.createObjectURL(file);
  img.onload=()=>{const s=Math.min(1,max/Math.max(img.width,img.height)), c=document.createElement('canvas'); c.width=Math.round(img.width*s); c.height=Math.round(img.height*s);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(u); c.toBlob(b=>b?ok(b):bad(new Error('imagem')),'image/jpeg',0.85)};
  img.onerror=()=>{URL.revokeObjectURL(u);bad(new Error('imagem inválida'))}; img.src=u})}

// Lista de compras do painel: traz os ingredientes das receitas usadas no plano
async function recipeIngredientsFor(foodIds){
  if(!foodIds.length) return {};
  const rs=await q(sb.from('recipes').select('food_id,yield_g,recipe_items(food_id,grams,position,foods(name,category))').in('food_id',foodIds));
  const ids=[...new Set(rs.flatMap(r=>r.recipe_items.map(i=>i.food_id)))];
  const ms=ids.length?await q(sb.from('food_measures').select('food_id,name,grams').in('food_id',ids).ilike('name','unidade%')):[];
  const unit=fid=>{const m=ms.filter(x=>x.food_id===fid).sort((a,b)=>(b.name==='Unidade')-(a.name==='Unidade'))[0];return m?+m.grams:null};
  const out={};
  for(const r of rs){const tot=r.recipe_items.reduce((s,i)=>s+ +i.grams,0);
    out[r.food_id]={yield_g:+r.yield_g||tot||100,ingredients:r.recipe_items.sort((a,b)=>a.position-b.position).map(i=>({food_id:i.food_id,food:i.foods.name,category:i.foods.category,grams:+i.grams,unit_g:unit(i.food_id)}))}}
  return out;
}
