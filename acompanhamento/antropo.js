// Antropometria — circunferências, dobras cutâneas (vários protocolos), bioimpedância e evolução
// Usa globais: sb, q, esc, toast, view, patientView, fmt, R, charts, Chart, ageYears

const FOLDS=[['tr','Tríceps'],['bi','Bíceps'],['se','Subescapular'],['pe','Peitoral'],['ax','Axilar média'],['si','Suprailíaca'],['ab','Abdominal'],['cx','Coxa'],['pm','Panturrilha medial']];
const CIRCS=[['pescoco','Pescoço'],['torax','Tórax'],['braco_rel','Braço relaxado'],['braco_con','Braço contraído'],['antebraco','Antebraço'],['cintura','Cintura'],['abdomen','Abdômen'],['quadril','Quadril'],['coxa','Coxa'],['panturrilha','Panturrilha']];
const BIAF=[['bf_pct','% de gordura'],['massa_magra','Massa magra (kg)'],['massa_muscular','Massa muscular (kg)'],['agua_pct','Água corporal (%)'],['visceral','Gordura visceral (nível)'],['tmb','TMB do aparelho (kcal)'],['angulo_fase','Ângulo de fase (°)']];
const siri=D=>(4.95/D-4.50)*100;
const sum=(f,ks)=>ks.reduce((a,k)=>a+f[k],0);
const lg=Math.log10;

// Cada protocolo: sites por sexo; calc → {D} (densidade, converte por Siri) ou {bf} direto
const PROTOCOLS=[
  {id:'jp7',name:'Jackson & Pollock 7 dobras',ref:'Jackson & Pollock (1978) e Jackson, Pollock & Ward (1980). Adultos 18–61 anos.',
   sites:{M:['pe','ax','tr','se','ab','si','cx'],F:['pe','ax','tr','se','ab','si','cx']},
   calc:(f,s,a)=>{const S=sum(f,['pe','ax','tr','se','ab','si','cx']);return {D:s==='M'?1.112-0.00043499*S+0.00000055*S*S-0.00028826*a:1.097-0.00046971*S+0.00000056*S*S-0.00012828*a}}},
  {id:'jp3',name:'Jackson & Pollock 3 dobras',ref:'Homens: peitoral, abdominal, coxa. Mulheres: tríceps, suprailíaca, coxa.',
   sites:{M:['pe','ab','cx'],F:['tr','si','cx']},
   calc:(f,s,a)=>{if(s==='M'){const S=sum(f,['pe','ab','cx']);return {D:1.10938-0.0008267*S+0.0000016*S*S-0.0002574*a}}
     const S=sum(f,['tr','si','cx']);return {D:1.0994921-0.0009929*S+0.0000023*S*S-0.0001392*a}}},
  {id:'dw',name:'Durnin & Womersley 4 dobras',ref:'Durnin & Womersley (1974). Bíceps, tríceps, subescapular, suprailíaca. A partir de 17 anos.',
   sites:{M:['bi','tr','se','si'],F:['bi','tr','se','si']},
   calc:(f,s,a)=>{const L=lg(sum(f,['bi','tr','se','si']));
     const t=s==='M'?[[20,1.1620,0.0630],[30,1.1631,0.0632],[40,1.1422,0.0544],[50,1.1620,0.0700],[999,1.1715,0.0779]]:[[20,1.1549,0.0678],[30,1.1599,0.0717],[40,1.1423,0.0632],[50,1.1333,0.0612],[999,1.1339,0.0645]];
     const [,c,m]=t.find(r=>a<r[0]);return {D:c-m*L}}},
  {id:'petroski',name:'Petroski 4 dobras',ref:'Petroski (1995), população brasileira, 18–66 anos. Homens: subescapular, tríceps, suprailíaca, panturrilha. Mulheres: axilar média, suprailíaca, coxa, panturrilha.',
   sites:{M:['se','tr','si','pm'],F:['ax','si','cx','pm']},
   calc:(f,s,a)=>{if(s==='M'){const S=sum(f,['se','tr','si','pm']);return {D:1.10726863-0.00081201*S+0.00000212*S*S-0.00041761*a}}
     return {D:1.19547130-0.07513507*lg(sum(f,['ax','si','cx','pm']))-0.00041072*a}}},
  {id:'guedes',name:'Guedes 3 dobras',ref:'Guedes (1985), universitários brasileiros. Homens: tríceps, suprailíaca, abdominal. Mulheres: coxa, suprailíaca, subescapular.',
   sites:{M:['tr','si','ab'],F:['cx','si','se']},
   calc:(f,s)=>s==='M'?{D:1.17136-0.06706*lg(sum(f,['tr','si','ab']))}:{D:1.16650-0.07063*lg(sum(f,['cx','si','se']))}},
  {id:'faulkner',name:'Faulkner 4 dobras',ref:'Faulkner (1968). Tríceps, subescapular, suprailíaca, abdominal. Muito usada em atletas.',
   sites:{M:['tr','se','si','ab'],F:['tr','se','si','ab']},
   calc:f=>({bf:sum(f,['tr','se','si','ab'])*0.153+5.783})},
];
const PROTO_NAME=id=>id==='bia'?'Bioimpedância':id==='manual'?'Informado manualmente':(PROTOCOLS.find(p=>p.id===id)?.name||id||'—');

// ---------- Seção na ficha ----------
async function anthroSection(p){
  const box=document.getElementById('anthroSec'); if(!box) return;
  const list=await q(sb.from('anthropometry').select('*').eq('patient_id',p.id).order('measured_on',{ascending:false}).order('created_at',{ascending:false}));
  const d=(a,b,k,dec=1,inv=false)=>{if(a?.[k]==null||b?.[k]==null)return '';const v=a[k]-b[k];if(Math.abs(v)<10**-dec/2)return '';
    return ` <span class="${(v<0)!==inv?'up':'down'}">${v>0?'+':''}${fmt(v,dec)}</span>`};
  box.innerHTML=`<h2>Antropometria</h2>
   <div class="row" style="margin-bottom:12px"><button class="btn gold" id="nan">Nova avaliação</button></div>
   ${list.length>1?'<div class="charts"><div class="box"><canvas id="anCh"></canvas></div></div>':''}
   <div class="list">${list.length?list.map((e,k)=>{const prev=list[k+1];const c=e.circumferences||{},pc=prev?.circumferences||{};
     return `<div class="item"><div><div class="name" data-an="${e.id}">${new Date(e.measured_on+'T12:00').toLocaleDateString('pt-BR')}${k===0?' <span class="pill answered">última</span>':''}</div>
     <div class="meta">${e.weight_kg!=null?`${fmt(e.weight_kg,1)} kg${d(e,prev,'weight_kg')}`:''}${e.body_fat_pct!=null?` · ${fmt(e.body_fat_pct,1)}% gordura${d(e,prev,'body_fat_pct')}`:''}${e.lean_mass_kg!=null?` · massa magra ${fmt(e.lean_mass_kg,1)} kg${d(e,prev,'lean_mass_kg',1,true)}`:''}${c.cintura!=null?` · cintura ${fmt(c.cintura,1)} cm${d(c,pc,'cintura')}`:''}${e.protocol?` · ${esc(PROTO_NAME(e.protocol))}`:''}</div></div></div>`}).join(''):'<div class="empty">Nenhuma avaliação ainda.</div>'}</div>`;
  nan.onclick=()=>anthroForm(p,null,list[0]);
  box.querySelectorAll('[data-an]').forEach(n=>n.onclick=()=>anthroForm(p,list.find(e=>e.id===n.dataset.an)));
  if(list.length>1&&window.Chart){const asc=[...list].reverse();
    const ch=new Chart(document.getElementById('anCh'),{type:'line',data:{labels:asc.map(e=>new Date(e.measured_on+'T12:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})),
      datasets:[{label:'Peso (kg)',data:asc.map(e=>e.weight_kg),borderColor:'#c9a45c',backgroundColor:'#c9a45c',yAxisID:'y',tension:.3,spanGaps:true},
        {label:'% gordura',data:asc.map(e=>e.body_fat_pct),borderColor:'#f5f1e8',backgroundColor:'#f5f1e8',yAxisID:'y1',tension:.3,spanGaps:true},
        {label:'Cintura (cm)',data:asc.map(e=>e.circumferences?.cintura??null),borderColor:'#8a7a5a',backgroundColor:'#8a7a5a',borderDash:[4,4],yAxisID:'y',tension:.3,spanGaps:true}]},
      options:{maintainAspectRatio:false,plugins:{legend:{labels:{color:'#cfc8b8'}}},scales:{x:{ticks:{color:'#8f887a'},grid:{color:'#2a2620'}},y:{ticks:{color:'#8f887a'},grid:{color:'#2a2620'}},y1:{position:'right',ticks:{color:'#8f887a'},grid:{display:false}}}}});
    if(typeof charts!=='undefined') charts.push(ch)}
}

// ---------- Formulário ----------
function anthroForm(p,ev,last){
  const sex0=ev?.sex||last?.sex||(p.sex==='masculino'?'M':p.sex==='feminino'?'F':'');
  const on=ev?.measured_on||new Date().toISOString().slice(0,10);
  const age0=ev?.age_years??ageYears(p.birth_date,on);
  const S={on,sex:sex0,age:age0!=null?R(age0,1):'',w:ev?.weight_kg??'',h:ev?.height_cm??last?.height_cm??'',
    c:{...(ev?.circumferences||{})},f:{...(ev?.skinfolds||{})},bia:{...(ev?.bia||{})},
    protocol:ev?.protocol||null,manual:ev?.protocol==='manual'?ev.body_fat_pct:'',notes:ev?.notes||''};
  const num=v=>{const n=+String(v??'').replace(',','.');return String(v??'').trim()!==''&&isFinite(n)?n:null};

  function compute(){
    const s=S.sex,a=num(S.age),w=num(S.w),h=num(S.h);
    const f=Object.fromEntries(FOLDS.map(([k])=>[k,num(S.f[k])]));
    const rows=PROTOCOLS.map(pr=>{const need=s?pr.sites[s]:[]; const miss=need.filter(k=>f[k]==null);
      if(!s) return {pr,why:'informe o sexo'}; if(miss.length) return {pr,miss,why:'faltam: '+miss.map(k=>FOLDS.find(x=>x[0]===k)[1].toLowerCase()).join(', ')};
      if(a==null&&pr.id!=='faulkner'&&pr.id!=='guedes') return {pr,why:'informe a idade'};
      const r=pr.calc(f,s,a); const bf=r.bf??siri(r.D); return {pr,D:r.D??null,bf,sum:sum(f,need)}});
    const biaBf=num(S.bia.bf_pct), manual=num(S.manual);
    let chosen=S.protocol;
    const avail=id=>id==='bia'?biaBf!=null:id==='manual'?manual!=null:rows.some(r=>r.pr.id===id&&r.bf!=null);
    if(!chosen||!avail(chosen)) chosen=rows.find(r=>r.bf!=null)?.pr.id||(biaBf!=null?'bia':manual!=null?'manual':null);
    const bf=chosen==='bia'?biaBf:chosen==='manual'?manual:rows.find(r=>r.pr.id===chosen)?.bf??null;
    const D=rows.find(r=>r.pr.id===chosen)?.D??null;
    const fm=bf!=null&&w?w*bf/100:null, lm=fm!=null?w-fm:(num(S.bia.massa_magra));
    const c=Object.fromEntries(CIRCS.map(([k])=>[k,num(S.c[k])]));
    const bmi=w&&h?w/((h/100)**2):null, rcq=c.cintura&&c.quadril?c.cintura/c.quadril:null, rce=c.cintura&&h?c.cintura/h:null;
    return {s,a,w,h,f,rows,chosen,bf,D,fm,lm,c,bmi,rcq,rce};
  }
  const bmiLbl=b=>b<18.5?'baixo peso':b<25?'eutrofia':b<30?'sobrepeso':b<35?'obesidade grau I':b<40?'obesidade grau II':'obesidade grau III';

  function draw(){
    const r=compute();
    const inp=(grp,k,l,ph='')=>`<label class="f">${l}<input data-g="${grp}" data-k="${k}" inputmode="decimal" value="${esc(grp?S[grp][k]??'':S[k]??'')}" placeholder="${ph}"></label>`;
    const needSet=new Set(r.s?PROTOCOLS.flatMap(pr=>pr.sites[r.s]):[]);
    view().innerHTML=`<span class="back" id="bk">← ${esc(p.full_name)}</span>
    <div class="row"><h1>${ev?'Avaliação antropométrica':'Nova avaliação antropométrica'}</h1><span class="spacer"></span>${ev?'<button class="btn ghost danger" id="adel">Excluir</button>':''}</div>
    <h2 style="margin-top:8px">Dados gerais</h2>
    <div class="box"><div class="grid" style="grid-template-columns:repeat(5,1fr)">
      <label class="f">Data<input type="date" data-g="" data-k="on" value="${S.on}"></label>
      <label class="f">Sexo<select data-g="" data-k="sex"><option value="">—</option><option value="F" ${S.sex==='F'?'selected':''}>Feminino</option><option value="M" ${S.sex==='M'?'selected':''}>Masculino</option></select></label>
      ${inp('','age','Idade (anos)')}${inp('','w','Peso (kg)')}${inp('','h','Altura (cm)')}</div>
     <p class="meta" style="margin:10px 0 0">${r.bmi?`IMC ${fmt(r.bmi,1)} kg/m² (${bmiLbl(r.bmi)})`:''}${r.rcq?` · RCQ ${fmt(r.rcq,2)}`:''}${r.rce?` · cintura/estatura ${fmt(r.rce,2)}${r.rce>=0.5?' <span class="risk">(≥ 0,5)</span>':''}`:''}</p></div>

    <h2>Circunferências (cm)</h2>
    <div class="box"><div class="grid" style="grid-template-columns:repeat(5,1fr)">${CIRCS.map(([k,l])=>inp('c',k,l)).join('')}</div></div>

    <h2>Dobras cutâneas (mm)</h2>
    <div class="box"><div class="grid" style="grid-template-columns:repeat(5,1fr)">${FOLDS.map(([k,l])=>inp('f',k,l)).join('')}</div>
     <p class="meta" style="margin:10px 0 0">Preencha só as dobras do protocolo que for usar. ${r.s?'Usadas em algum protocolo para este sexo: '+FOLDS.filter(([k])=>needSet.has(k)).map(x=>x[1].toLowerCase()).join(', ')+'.':''}</p></div>

    <h2>Bioimpedância (opcional)</h2>
    <div class="box"><div class="grid" style="grid-template-columns:repeat(4,1fr)">${BIAF.map(([k,l])=>inp('bia',k,l)).join('')}</div></div>

    <h2>Percentual de gordura</h2>
    <div class="fxlist">${r.rows.map(o=>{const on=r.chosen===o.pr.id;
      return `<div class="fx${on?' open':''}"><button type="button" class="fxh" data-pr="${o.pr.id}" ${o.bf==null?'aria-disabled="true"':''}><span class="fxn">${esc(o.pr.name)}<div class="meta" style="font-weight:400">${o.bf!=null?`soma ${fmt(o.sum,1)} mm${o.D?` · densidade ${fmt(o.D,4)}`:''}`:esc(o.why)}</div></span>${o.bf!=null?`<span class="fxk">${fmt(o.bf,1)}%</span>`:'<span class="meta">—</span>'}<span class="chev">${on?'✓':''}</span></button>
       ${on?`<div class="fxb"><p class="meta" style="margin:0">${esc(o.pr.ref)}${o.D?' Conversão de densidade para % de gordura por Siri (1961).':''}</p></div>`:''}</div>`}).join('')}
     <div class="fx${r.chosen==='bia'?' open':''}"><button type="button" class="fxh" data-pr="bia"><span class="fxn">Bioimpedância<div class="meta" style="font-weight:400">${num(S.bia.bf_pct)!=null?'valor do aparelho':'preencha o % de gordura da bioimpedância'}</div></span>${num(S.bia.bf_pct)!=null?`<span class="fxk">${fmt(num(S.bia.bf_pct),1)}%</span>`:'<span class="meta">—</span>'}<span class="chev">${r.chosen==='bia'?'✓':''}</span></button></div>
     <div class="fx${r.chosen==='manual'?' open':''}"><div class="fxh" style="cursor:default"><span class="fxn">Outro método (DEXA, pesagem hidrostática…)</span><input data-g="" data-k="manual" inputmode="decimal" value="${S.manual??''}" placeholder="%" style="width:80px;padding:4px 8px"><span class="chev">${r.chosen==='manual'?'✓':''}</span></div></div>
    </div>
    ${r.bf!=null?`<div class="box" style="margin-top:12px"><div class="row"><div><div class="meta">Resultado (${esc(PROTO_NAME(r.chosen))})</div><div class="score" style="text-align:left;color:var(--gold2)">${fmt(r.bf,1)}<small style="font-size:16px">% de gordura</small></div></div>
      <span class="spacer"></span><div class="meta" style="text-align:right">${r.fm!=null?`Massa gorda ${fmt(r.fm,1)} kg<br>Massa magra ${fmt(r.lm,1)} kg`:''}</div></div></div>`:''}

    <label class="f" style="margin-top:16px">Observações<textarea data-g="" data-k="notes">${esc(S.notes)}</textarea></label>
    <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn ghost" id="acan">Cancelar</button><button class="btn gold" id="asave">${ev?'Salvar alterações':'Salvar avaliação'}</button></div>`;
    bind();
  }

  function bind(){
    bk.onclick=acan.onclick=()=>patientView(p.id);
    view().querySelectorAll('[data-k]').forEach(el=>{const g=el.dataset.g,k=el.dataset.k, tgt=g?S[g]:S;
      if(el.tagName==='SELECT'||el.type==='date') el.onchange=()=>{tgt[k]=el.value; if(k==='on'&&p.birth_date) S.age=R(ageYears(p.birth_date,el.value),1); draw()};
      else if(k==='notes') el.oninput=()=>{S.notes=el.value};
      else el.oninput=()=>{tgt[k]=el.value; if(k==='manual'&&num(el.value)!=null) S.protocol='manual'; clearTimeout(el._t); el._t=setTimeout(()=>{const pos=el.selectionStart; draw();
        const n=view().querySelector(`[data-g="${g}"][data-k="${k}"]`); if(n){n.focus(); try{n.setSelectionRange(pos,pos)}catch{}}},450)}});
    view().querySelectorAll('[data-pr]').forEach(b=>b.onclick=()=>{if(b.getAttribute('aria-disabled')){toast('Este protocolo precisa de mais dados');return} S.protocol=b.dataset.pr; draw()});
    if(window.adel) adel.onclick=async()=>{if(!confirm('Excluir esta avaliação? Não dá para desfazer.'))return; await q(sb.from('anthropometry').delete().eq('id',ev.id)); toast('Avaliação excluída'); patientView(p.id)};
    asave.onclick=async()=>{const r=compute(); asave.disabled=true;
      const clean=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,num(v)]).filter(([,v])=>v!=null));
      const row={patient_id:p.id,measured_on:S.on,sex:r.s||null,age_years:r.a,weight_kg:r.w,height_cm:r.h,circumferences:clean(S.c),skinfolds:clean(S.f),bia:clean(S.bia),
        protocol:r.bf!=null?r.chosen:null,body_density:r.D!=null?R(r.D,5):null,body_fat_pct:r.bf!=null?R(r.bf,1):null,fat_mass_kg:r.fm!=null?R(r.fm,1):null,lean_mass_kg:r.lm!=null?R(r.lm,1):null,notes:S.notes||null};
      try{ if(ev) await q(sb.from('anthropometry').update(row).eq('id',ev.id)); else await q(sb.from('anthropometry').insert(row));
        toast('Avaliação salva'); patientView(p.id) }catch{asave.disabled=false}};
  }
  draw();
}
