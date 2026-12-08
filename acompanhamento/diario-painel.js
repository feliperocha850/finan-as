// Diário alimentar e hidratação — painel (ficha do paciente)
const dLit=ml=>`${(ml/1000).toLocaleString('pt-BR',{maximumFractionDigits:2})} L`;
const dSpDay=d=>new Date(d).toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
const dSpTime=d=>new Date(d).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});

async function diarySection(p,days=14){
  const box=document.getElementById('diarySec'); if(!box) return;
  const since=new Date(Date.now()-(days-1)*864e5); since.setHours(0,0,0,0);
  const [es,ws,an]=await Promise.all([
    q(sb.from('food_diary').select('*').eq('patient_id',p.id).gte('eaten_at',since.toISOString()).order('eaten_at',{ascending:false})),
    q(sb.from('water_log').select('logged_at,ml').eq('patient_id',p.id).gte('logged_at',since.toISOString())),
    q(sb.from('anthropometry').select('weight_kg').eq('patient_id',p.id).order('measured_on',{ascending:false}).limit(1))]);
  const paths=es.map(e=>e.photo_path).filter(Boolean);
  const urls={}; if(paths.length){const {data}=await sb.storage.from('diario').createSignedUrls(paths,3600); for(const x of data||[]) if(x.signedUrl) urls[x.path]=x.signedUrl}
  const water={}; for(const w of ws){const k=dSpDay(w.logged_at); water[k]=(water[k]||0)+w.ml}
  const byDay={}; for(const e of es)(byDay[dSpDay(e.eaten_at)] ||= []).push(e);
  const keys=[...new Set(Object.keys(byDay).concat(Object.keys(water)))].sort().reverse();
  const goal=p.water_goal_ml, kg=an[0]?.weight_kg, sug=kg?Math.round(kg*35/50)*50:null;
  const unseen=es.filter(e=>!e.seen_at).length;
  const dLbl=k=>{const t=dSpDay(Date.now()),y=dSpDay(Date.now()-864e5);return k===t?'Hoje':k===y?'Ontem':new Date(k+'T12:00').toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit'})};
  const wDays=Object.keys(water).length, wAvg=wDays?Object.values(water).reduce((a,b)=>a+b,0)/wDays:0;
  box.innerHTML=`<h2>Diário e água${unseen?` <span class="pill open">${unseen} ${unseen===1?'novo':'novos'}</span>`:''}</h2>
   <div class="box"><div class="row" style="flex-wrap:wrap;gap:16px;align-items:flex-end">
     <div><div class="meta">Meta de água por dia</div><div class="row" style="gap:6px"><input id="wg" inputmode="numeric" value="${goal||''}" placeholder="${sug||2500}" style="width:100px"><span class="meta">ml</span><button class="btn" id="wgs">Salvar meta</button></div>
       <div class="meta" style="margin-top:4px">${sug?`Referência de 35 ml/kg com ${fmtKg(kg)} kg: ${sug.toLocaleString('pt-BR')} ml.`:'Com uma antropometria registrada, aparece a referência de 35 ml/kg.'}</div></div>
     <span class="spacer"></span>
     <div><div class="meta">Média dos dias registrados</div><b>${wDays?dLit(wAvg):'—'}</b>${goal&&wDays?` <span class="meta">(${Math.round(wAvg/goal*100)}% da meta)</span>`:''}</div>
     <div><div class="meta">Refeições registradas em ${days} dias</div><b>${es.length}</b></div></div></div>
   ${keys.length?keys.map(k=>`<div class="box" style="margin-top:10px"><div class="row"><h3 style="margin:0;text-transform:capitalize">${dLbl(k)}</h3><span class="spacer"></span><span class="meta">água ${water[k]?dLit(water[k]):'não registrada'}${goal&&water[k]?` · ${Math.round(water[k]/goal*100)}%`:''}</span></div>
     ${(byDay[k]||[]).map(e=>`<div style="display:flex;gap:14px;padding:12px 0;border-top:1px solid var(--line);margin-top:10px;flex-wrap:wrap">
       ${e.photo_path&&urls[e.photo_path]?`<a href="${esc(urls[e.photo_path])}" target="_blank" rel="noopener"><img src="${esc(urls[e.photo_path])}" alt="Foto da refeição" style="width:150px;height:150px;object-fit:cover;border-radius:12px"></a>`:''}
       <div style="flex:1;min-width:220px"><div><b>${esc(e.meal||'Refeição')}</b> <span class="meta">${dSpTime(e.eaten_at)}${!e.seen_at?' · novo':''}</span></div>
         ${e.description?`<div style="white-space:pre-line;margin-top:4px">${esc(e.description)}</div>`:''}
         <textarea data-cn="${e.id}" rows="2" placeholder="Comentário para o paciente (ele vê no diário)" style="margin-top:8px">${esc(e.coach_note||'')}</textarea>
         <div class="row" style="margin-top:6px"><span class="meta">${e.coach_note_at?`Comentado ${dth(e.coach_note_at)}`:''}</span><span class="spacer"></span><button class="btn ghost" data-cs="${e.id}">Salvar comentário</button></div></div></div>`).join('')||'<p class="meta" style="margin:8px 0 0">Sem refeições registradas.</p>'}</div>`).join('')
     :'<p class="meta">O paciente ainda não registrou nada no diário. Ele acessa pela aba "Diário" no link do plano.</p>'}`;
  wgs.onclick=async()=>{const v=wg.value.trim()?+wg.value.replace(/\D/g,''):null;
    if(v!=null&&(v<500||v>8000)){toast('Use um valor entre 500 e 8000 ml');return}
    await q(sb.from('patients').update({water_goal_ml:v}).eq('id',p.id)); p.water_goal_ml=v; toast(v?'Meta de água salva':'Meta de água removida'); diarySection(p,days)};
  box.querySelectorAll('[data-cs]').forEach(b=>b.onclick=async()=>{const t=box.querySelector(`[data-cn="${b.dataset.cs}"]`).value.trim();
    await q(sb.from('food_diary').update({coach_note:t||null,coach_note_at:t?new Date().toISOString():null}).eq('id',b.dataset.cs)); toast(t?'Comentário salvo':'Comentário removido'); diarySection(p,days)});
  if(unseen) await sb.from('food_diary').update({seen_at:new Date().toISOString()}).eq('patient_id',p.id).is('seen_at',null);
}
const fmtKg=v=>(+v).toLocaleString('pt-BR',{maximumFractionDigits:1});
