// Gasto energético — fórmulas de criança a idoso, gestação/lactação, atletas e estética
// Usa globais de index.html/fase2.js: sb, q, esc, toast, view, patientView, fmt, R

// ---------- Fórmulas ----------
// x = {sex:'F'|'M', age (anos, decimal), w (kg), h (cm), ffm (kg|null), pa (0..3), stage:{type:'none'|'preg'|'lact', weeks, bmiPre, lactPhase:1|2}}
const PA_LBL=['Inativo','Pouco ativo','Ativo','Muito ativo'];
const IOM_PA={boy:[1,1.13,1.26,1.42],girl:[1,1.16,1.31,1.56],man:[1,1.11,1.25,1.48],woman:[1,1.12,1.27,1.45]};
const IOM_PA_OB={boy:[1,1.12,1.24,1.45],girl:[1,1.18,1.35,1.60],man:[1,1.12,1.29,1.59],woman:[1,1.16,1.27,1.44]};

function dri2023(x){
  const {sex:s,age:a,w,h,pa}=x;
  const kid=(s==='M')?[[-447.51,13.01,13.15],[19.12,8.62,20.28],[-388.19,12.66,20.46],[-671.75,15.38,23.25]][pa]:[[55.59,8.43,17.07],[-297.54,12.77,14.73],[-189.55,11.74,18.34],[-709.59,18.22,14.25]][pa];
  const kidEq=()=>kid[0]+(s==='M'?3.68:-22.25)*a+kid[1]*h+kid[2]*w;
  if(a<3){ // 0–3 anos (sem categoria de atividade)
    const base=s==='M'?-716.45-1.00*a+17.82*h+15.06*w:-69.15+80.0*a+2.65*h+54.15*w;
    const g=a<0.25?(s==='M'?200:180):a<0.5?(s==='M'?50:60):a<1?20:(s==='M'?20:15);
    return base+g;
  }
  if(a<19 && x.stage.type!=='preg'){
    const g=x.stage.type==='lact'?(x.stage.lactPhase===1?400:380):(a<4?(s==='M'?20:15):a<9?15:a<14?(s==='M'?25:30):20);
    return kidEq()+g;
  }
  if(s==='M'){const k=[[753.07,6.50,14.10],[581.47,8.30,14.94],[1004.82,6.52,15.91],[-517.88,15.61,19.11]][pa]; return k[0]-10.83*a+k[1]*h+k[2]*w}
  if(x.stage.type==='preg'){
    const k=[[1131.20,0.34,12.15],[693.35,5.73,10.20],[-223.84,13.23,8.15],[-779.72,18.45,8.73]][pa];
    const b=x.stage.bmiPre; const add=b<18.5?300:b<25?200:b<30?150:-50;
    return k[0]-2.04*a+k[1]*h+k[2]*w+9.16*(x.stage.weeks||0)+add;
  }
  const k=[[584.90,5.72,11.71],[575.77,6.60,12.14],[710.25,6.54,12.34],[511.83,9.07,12.56]][pa];
  const lact=x.stage.type==='lact'?(x.stage.lactPhase===1?400:380):0;
  return k[0]-7.01*a+k[1]*h+k[2]*w+lact;
}
function iom2005(x,obese){
  const {sex:s,age:a,w}=x, hm=x.h/100, pa=x.pa;
  if(a<3){ if(obese) return null; const m=a*12; return (89*w-100)+(m<=3?175:m<=6?56:m<=12?22:20)}
  let v;
  if(a<19){
    if(obese) v=s==='M'?114-50.9*a+IOM_PA_OB.boy[pa]*(19.5*w+1161.4*hm):389-41.2*a+IOM_PA_OB.girl[pa]*(15.0*w+701.6*hm);
    else v=s==='M'?88.5-61.9*a+IOM_PA.boy[pa]*(26.7*w+903*hm)+(a<9?20:25):135.3-30.8*a+IOM_PA.girl[pa]*(10.0*w+934*hm)+(a<9?20:25);
  } else {
    if(obese) v=s==='M'?1086-10.1*a+IOM_PA_OB.man[pa]*(13.7*w+416*hm):448-7.95*a+IOM_PA_OB.woman[pa]*(11.4*w+619*hm);
    else v=s==='M'?662-9.53*a+IOM_PA.man[pa]*(15.91*w+539.6*hm):354-6.91*a+IOM_PA.woman[pa]*(9.36*w+726*hm);
  }
  if(s==='F'&&x.stage.type==='preg'){const wk=x.stage.weeks||0; v+=wk<14?0:wk<28?340:452}
  if(s==='F'&&x.stage.type==='lact') v+=x.stage.lactPhase===1?330:400;
  return v;
}
function byAge(tbl,a){return a<3?tbl[0]:a<10?tbl[1]:a<18?tbl[2]:a<30?tbl[3]:a<60?tbl[4]:tbl[5]}
const FAO85={M:[[60.9,-54],[22.7,495],[17.5,651],[15.3,679],[11.6,879],[13.5,487]],F:[[61.0,-51],[22.5,499],[12.2,746],[14.7,496],[8.7,829],[10.5,596]]};
const HENRY={M:[[61.0,-33.7],[23.3,514],[18.4,581],[16.0,545],[14.2,593],[13.5,514]],F:[[58.9,-23.1],[20.1,507],[11.1,761],[13.1,558],[9.74,694],[10.1,569]]};

// kind: 'get' = gasto total direto (já inclui atividade) · 'tmb' = basal/repouso (multiplica pelo fator)
const FORMULAS=[
  {id:'dri2023',group:'Gasto total direto (já inclui atividade)',name:'DRI 2023 (NASEM)',kind:'get',usesPA:true,ok:x=>true,
   note:'Equações atuais do Institute of Medicine/NASEM, por água duplamente marcada. Todas as idades, inclui sobrepeso/obesidade, gestação e lactação.',f:dri2023},
  {id:'iom2005',group:'Gasto total direto (já inclui atividade)',name:'IOM/DRI 2005 (EER)',kind:'get',usesPA:true,ok:x=>true,
   note:'Equações clássicas de EER para eutróficos. Gestação: +340 kcal (2º tri) e +452 kcal (3º tri). Lactação: +330 kcal (0–6 m) e +400 kcal (7–12 m).',f:x=>iom2005(x,false)},
  {id:'iom2005ob',group:'Gasto total direto (já inclui atividade)',name:'IOM 2005 sobrepeso/obesidade',kind:'get',usesPA:true,ok:x=>x.age>=3,
   note:'Gasto total para crianças (3–18 anos) e adultos com sobrepeso ou obesidade.',f:x=>iom2005(x,true)},
  {id:'fao85',group:'Taxa metabólica basal',name:'FAO/OMS/ONU 1985 (Schofield)',kind:'tmb',ok:x=>true,
   note:'Só peso, por faixa etária (0–3, 3–10, 10–18, 18–30, 30–60, 60+). Muito usada em crianças e idosos.',f:x=>{const [k,c]=byAge(FAO85[x.sex],x.age);return k*x.w+c}},
  {id:'henry',group:'Taxa metabólica basal',name:'Henry/Oxford 2005',kind:'tmb',ok:x=>true,
   note:'Revisão da base de Schofield sem o excesso de italianos. Tende a dar valores menores que a FAO 1985 em adultos.',f:x=>{const [k,c]=byAge(HENRY[x.sex],x.age);return k*x.w+c}},
  {id:'hb1919',group:'Taxa metabólica basal',name:'Harris-Benedict 1919',kind:'tmb',ok:x=>x.age>=18,
   note:'Clássica. Costuma superestimar em pessoas com obesidade.',f:x=>x.sex==='M'?66.47+13.75*x.w+5.003*x.h-6.755*x.age:655.1+9.563*x.w+1.850*x.h-4.676*x.age},
  {id:'hb1984',group:'Taxa metabólica basal',name:'Harris-Benedict revisada (Roza e Shizgal 1984)',kind:'tmb',ok:x=>x.age>=18,
   note:'Recalculada com os dados originais.',f:x=>x.sex==='M'?88.362+13.397*x.w+4.799*x.h-5.677*x.age:447.593+9.247*x.w+3.098*x.h-4.330*x.age},
  {id:'mifflin',group:'Taxa metabólica basal',name:'Mifflin-St Jeor 1990',kind:'tmb',ok:x=>x.age>=18,
   note:'Das mais precisas para adultos em geral, inclusive com sobrepeso.',f:x=>9.99*x.w+6.25*x.h-4.92*x.age+(x.sex==='M'?5:-161)},
  {id:'cunningham',group:'Atletas, estética e composição corporal',name:'Cunningham 1980',kind:'tmb',needFFM:true,ok:x=>x.age>=18,
   note:'Baseada em massa livre de gordura. Boa para quem treina e tem baixo percentual de gordura.',f:x=>500+22*x.ffm},
  {id:'katch',group:'Atletas, estética e composição corporal',name:'Katch-McArdle',kind:'tmb',needFFM:true,ok:x=>x.age>=18,
   note:'Baseada em massa livre de gordura (370 + 21,6 × MLG).',f:x=>370+21.6*x.ffm},
  {id:'tinsleyW',group:'Atletas, estética e composição corporal',name:'Tinsley 2019 (peso)',kind:'tmb',ok:x=>x.age>=18,
   note:'Desenvolvida em atletas de fisiculturismo/physique (24,8 × peso + 10).',f:x=>24.8*x.w+10},
  {id:'tinsleyF',group:'Atletas, estética e composição corporal',name:'Tinsley 2019 (massa livre de gordura)',kind:'tmb',needFFM:true,ok:x=>x.age>=18,
   note:'Atletas de physique (25,9 × MLG + 284).',f:x=>25.9*x.ffm+284},
  {id:'tenhaaf',group:'Atletas, estética e composição corporal',name:'ten Haaf 2014 (peso, altura, idade)',kind:'tmb',ok:x=>x.age>=18,
   note:'Atletas. Foi a mais precisa na meta-análise de O’Neill et al. (2023).',f:x=>11.936*x.w+5.87728*x.h-8.129*x.age+(x.sex==='M'?191.027:0)+29.279},
  {id:'tenhaafF',group:'Atletas, estética e composição corporal',name:'ten Haaf 2014 (massa livre de gordura)',kind:'tmb',needFFM:true,ok:x=>x.age>=18,
   note:'Atletas (22,771 × MLG + 484,264).',f:x=>22.771*x.ffm+484.264},
  {id:'delorenzo',group:'Atletas, estética e composição corporal',name:'De Lorenzo 1999',kind:'tmb',ok:x=>x.age>=18&&x.sex==='M',
   note:'Atletas homens (−857 + 9 × peso + 11,7 × altura).',f:x=>-857+9.0*x.w+11.7*x.h},
  {id:'bolso',group:'Prática clínica',name:'Fórmula de bolso (kcal/kg)',kind:'get',usesKgk:true,ok:x=>true,
   note:'Valor por quilo definido por você (ex.: 20–25 kcal/kg para perda de peso, 30–35 para ganho).',f:x=>x.kgk*x.w},
];

// MET: Compêndio de Atividades Físicas (Ainsworth et al., 2011)
const METS=[['Musculação moderada',3.5],['Musculação intensa',6.0],['Treino em circuito / funcional intenso',8.0],['Caminhada 4,8 km/h',3.5],['Caminhada rápida 5,6 km/h',4.3],['Caminhada 6,4 km/h',5.0],
 ['Corrida 8 km/h',8.3],['Corrida 9,7 km/h',9.8],['Corrida 11,3 km/h',11.0],['Corrida 12,9 km/h',11.8],['Bicicleta ergométrica moderada',6.8],['Bicicleta ergométrica intensa',11.0],
 ['Natação crawl moderada',5.8],['Natação crawl intensa',9.8],['Dança aeróbica',7.3],['Futebol recreativo',7.0],['Tênis simples',8.0],['Artes marciais (ritmo moderado)',10.3],['Pilates',3.0],['Yoga (hatha)',2.5]];
const FA_PRESETS=[[1.2,'Sedentário'],[1.375,'Leve'],[1.55,'Moderado'],[1.725,'Intenso'],[1.9,'Muito intenso']];

// ---------- Seção na ficha ----------
async function energySection(p){
  const box=document.getElementById('energySec'); if(!box) return;
  const list=await q(sb.from('energy_assessments').select('*').eq('patient_id',p.id).order('assessed_on',{ascending:false}).order('created_at',{ascending:false}));
  const fname=id=>FORMULAS.find(f=>f.id===id)?.name||id;
  box.innerHTML=`<h2>Gasto energético</h2>
   <div class="row" style="margin-bottom:12px"><button class="btn gold" id="nge">Novo cálculo</button></div>
   <div class="list">${list.length?list.map((e,k)=>`<div class="item"><div><div class="name" data-ge="${e.id}">${fmt(e.target_kcal)} kcal/dia${k===0?' <span class="pill answered">atual</span>':''}</div>
     <div class="meta">${new Date(e.assessed_on+'T12:00').toLocaleDateString('pt-BR')} · ${esc(fname(e.formula))} · GET ${fmt(e.get)} kcal${+e.adjust_kcal?` · ajuste ${e.adjust_kcal>0?'+':''}${fmt(e.adjust_kcal)}`:''} · ${fmt(e.weight_kg,1)} kg${e.target_protein?` · P ${fmt(e.target_protein)} g · C ${fmt(e.target_carbs)} g · G ${fmt(e.target_fat)} g`:''}</div></div></div>`).join(''):'<div class="empty">Nenhum cálculo ainda. Use "Novo cálculo" para definir a meta de kcal e macros do plano.</div>'}</div>`;
  nge.onclick=()=>energyCalc(p,list[0]);
  box.querySelectorAll('[data-ge]').forEach(n=>n.onclick=()=>energyCalc(p,list.find(e=>e.id===n.dataset.ge),true));
}

function ageYears(birth,on){if(!birth) return null; const b=new Date(birth+'T12:00'), d=new Date((on||new Date().toISOString().slice(0,10))+'T12:00');
  return (d-b)/(365.2425*864e5)}

// ---------- Calculadora ----------
async function energyCalc(p,base,viewOnly){
  const [plans,an]=await Promise.all([q(sb.from('meal_plans').select('id,name,status').eq('patient_id',p.id).neq('status','archived').order('created_at',{ascending:false})),
    viewOnly?[]:q(sb.from('anthropometry').select('*').eq('patient_id',p.id).order('measured_on',{ascending:false}).limit(1))]);
  const A=an[0]||null;
  const sex0=base?.sex||(p.sex==='masculino'?'M':p.sex==='feminino'?'F':'');
  const today=viewOnly?base.assessed_on:new Date().toISOString().slice(0,10);
  const age0=base&&viewOnly?base.age_years:(ageYears(p.birth_date,today)??base?.age_years??'');
  const st0=base?.life_stage||{};
  const S={
    on:today, sex:sex0||A?.sex||'', age:age0===''?'':R(age0,age0<3?2:1), w:A?.weight_kg??base?.weight_kg??'', h:A?.height_cm??base?.height_cm??'', bf:A?A.body_fat_pct??'':base?.body_fat_pct??'', ffmIn:!A&&base&&base.body_fat_pct==null?base.ffm_kg??'':'',
    stage:st0.type||'none', weeks:st0.weeks||'', wPre:st0.wPre||'', lactPhase:st0.lactPhase||1,
    open:viewOnly?base.formula:null,
    pa:viewOnly&&base.pa!=null&&!isNaN(+base.pa)?+base.pa:null,
    fa:viewOnly?base.pa_factor??null:null,
    kgk:viewOnly&&base.formula==='bolso'?R(base.get/base.weight_kg,1):'',
    ex:viewOnly?(base.exercises||[]):[], adjMode:'kcal', adj:viewOnly?+base.adjust_kcal:0,
    pgk:base?.protein_gkg??1.8, fgk:base?.fat_gkg??0.8, notes:viewOnly?base.notes||'':''};

  const num=v=>{const n=+String(v).replace(',','.');return isFinite(n)&&String(v??'').trim()!==''?n:null};
  const input=()=>{const w=num(S.w),h=num(S.h),age=num(S.age),bf=num(S.bf),ffmIn=num(S.ffmIn);
    const ffm=bf!=null&&w?w*(1-bf/100):ffmIn; const hm=h?h/100:null, wPre=num(S.wPre);
    return {sex:S.sex,age,w,h,ffm,pa:S.pa??0,kgk:num(S.kgk)||0,
      stage:{type:S.sex==='F'?S.stage:'none',weeks:num(S.weeks)||0,lactPhase:+S.lactPhase,bmiPre:wPre&&hm?wPre/(hm*hm):(w&&hm?w/(hm*hm):22)}}};
  const exKcal=x=>S.ex.reduce((a,e)=>a+Math.max(0,(+e.met-1))*(x.w||0)*((+e.min||0)/60)*((+e.days||0)/7),0);

  function compute(){
    const x=input(); const ready=!!(x.sex&&x.age!=null&&x.w&&x.h);
    const rows=ready?FORMULAS.filter(f=>f.ok(x)).map(f=>{
      if(f.needFFM&&!x.ffm) return {f,v:null,why:'informe o % de gordura ou a massa magra nos dados acima'};
      if(f.usesKgk&&!num(S.kgk)) return {f,v:null,why:'',needs:true};
      return {f,v:f.f(x),why:x.stage.type!=='none'&&f.kind==='tmb'?'esta fórmula não ajusta gestação/lactação; prefira DRI 2023 ou IOM 2005':''}}):[];
    const sel=rows.find(o=>o.f.id===S.open)||null;
    let tmb=null,get=null,ex=0;
    if(sel&&sel.v!=null){
      if(sel.f.kind==='tmb'){tmb=sel.v; if(num(S.fa)){ex=exKcal(x); get=tmb*num(S.fa)+ex}}
      else if(sel.f.usesPA){ if(S.pa!=null) get=sel.v }
      else get=sel.v;
    }
    const adj=S.adjMode==='pct'?(get||0)*(num(S.adj)||0)/100:(num(S.adj)||0);
    const target=get!=null?get+adj:null;
    const P=x.w?(num(S.pgk)||0)*x.w:null, G=x.w?(num(S.fgk)||0)*x.w:null;
    const C=target!=null&&P!=null&&G!=null?(target-P*4-G*9)/4:null;
    return {x,ready,rows,sel,tmb,get,ex,adj,target,P,G,C};
  }

  const kc=v=>`${fmt(v)} kcal`;
  function panel(o,r){
    const f=o.f, x=r.x;
    let h=`<p class="meta" style="margin:0 0 12px">${esc(f.note)}</p>`;
    if(o.why) h+=`<p class="risk" style="margin:0 0 12px">${o.why.charAt(0).toUpperCase()+o.why.slice(1)}.</p>`;
    if(o.v==null&&!f.usesKgk) return h;
    if(f.usesPA){
      h+=`<div class="meta" style="margin-bottom:6px">Nível de atividade</div><div class="row" style="gap:6px">${PA_LBL.map((l,k)=>`<button type="button" class="otab" data-pa="${k}" aria-current="${S.pa===k}">${l}</button>`).join('')}</div>
        <p class="meta" style="margin:8px 0 0">Inativo: só atividades do dia a dia. Pouco ativo: + 60–80 min de caminhada/dia. Ativo: + cerca de 2 h de atividade moderada/dia. Muito ativo: + treino intenso diário.</p>`;
      h+=S.pa!=null?`<div class="fxres">Gasto energético total <b>${kc(r.get)}</b></div>`:`<p class="meta" style="margin:12px 0 0;color:var(--gold)">Escolha o nível de atividade para ver as calorias.</p>`;
    } else if(f.usesKgk){
      h+=`<div class="row"><label class="f" style="width:160px">kcal por kg<input data-s="kgk" inputmode="decimal" value="${S.kgk}" placeholder="ex.: 25"></label>
        <div class="row" style="align-self:end;gap:6px">${[20,25,30,35].map(v=>`<button type="button" class="otab" data-kgk="${v}" aria-current="${num(S.kgk)===v}">${v}</button>`).join('')}</div></div>`;
      h+=r.get!=null?`<div class="fxres">Gasto energético total <b>${kc(r.get)}</b> <span class="meta">(${S.kgk} × ${fmt(x.w,1)} kg)</span></div>`:'';
    } else {
      h+=`<div class="fxres" style="margin-top:0">Taxa metabólica basal <b>${kc(r.tmb)}</b></div>
        <div class="meta" style="margin:12px 0 6px">Fator de atividade</div>
        <div class="row" style="gap:6px">${FA_PRESETS.map(([v,l])=>`<button type="button" class="otab" data-fa="${v}" aria-current="${num(S.fa)===v}">${l} ${String(v).replace('.',',')}</button>`).join('')}
         <input data-s="fa" inputmode="decimal" value="${S.fa??''}" placeholder="outro" style="width:80px;padding:4px 8px" aria-label="Fator de atividade"></div>`;
      if(num(S.fa)){
        h+=`<details ${S.ex.length?'open':''} style="margin-top:12px"><summary class="meta" style="cursor:pointer">Somar treinos (opcional)${S.ex.length?` · ${S.ex.length}`:''}</summary>
         <p class="meta">Se for somar os treinos, use um fator que não inclua o exercício (1,2 a 1,4). Cada treino entra como gasto líquido: (MET − 1) × peso × horas, distribuído na semana.</p>
         <table class="items"><thead><tr><th>Atividade</th><th>MET</th><th>Min</th><th>x/sem</th><th class="num">kcal/dia</th><th></th></tr></thead><tbody>
         ${S.ex.map((e,k)=>`<tr><td><select data-ex="${k}" data-k="name">${METS.map(([n,m])=>`<option ${n===e.name?'selected':''} data-met="${m}">${n}</option>`).join('')}<option ${METS.some(([n])=>n===e.name)?'':'selected'}>Outra</option></select></td>
           <td><input data-ex="${k}" data-k="met" inputmode="decimal" value="${e.met}" style="width:64px"></td><td><input data-ex="${k}" data-k="min" inputmode="numeric" value="${e.min}" style="width:64px"></td><td><input data-ex="${k}" data-k="days" inputmode="numeric" value="${e.days}" style="width:56px"></td>
           <td class="num">${fmt(Math.max(0,e.met-1)*(x.w||0)*(e.min/60)*(e.days/7))}</td><td><button type="button" class="linkbtn danger" data-rmex="${k}">remover</button></td></tr>`).join('')}
         </tbody></table><button type="button" class="linkbtn" id="addex" style="margin-top:8px">+ adicionar treino</button>
         <p class="meta">MET: Compêndio de Atividades Físicas (Ainsworth et al., 2011).</p></details>`;
        h+=`<div class="fxres">Gasto energético total <b>${kc(r.get)}</b> <span class="meta">(${fmt(r.tmb)} × ${String(num(S.fa)).replace('.',',')}${r.ex?` + treinos ${fmt(r.ex)}`:''})</span></div>`;
      } else h+=`<p class="meta" style="margin:12px 0 0;color:var(--gold)">Escolha o fator de atividade para ver o gasto total.</p>`;
    }
    return h;
  }

  function draw(){
    const r=compute(), x=r.x, bmi=x.w&&x.h?x.w/((x.h/100)**2):null;
    const groups=[...new Set(r.rows.map(o=>o.f.group))];
    const missing=[!S.sex&&'sexo',num(S.age)==null&&'idade',!num(S.w)&&'peso',!num(S.h)&&'altura'].filter(Boolean);
    view().innerHTML=`<span class="back" id="bk">← ${esc(p.full_name)}</span>
    <h1>Gasto energético</h1><p class="sub">${viewOnly?'Cálculo salvo em '+new Date(base.assessed_on+'T12:00').toLocaleDateString('pt-BR')+'. Se mudar algo, salva como um cálculo novo.':'1. Dados do paciente · 2. Fórmula e nível de atividade · 3. Objetivo e macros'}</p>
    <h2 style="margin-top:8px">Dados</h2>
    <div class="box"><div class="grid" style="grid-template-columns:repeat(4,1fr)">
      <label class="f">Sexo<select data-s="sex"><option value="">—</option><option value="F" ${S.sex==='F'?'selected':''}>Feminino</option><option value="M" ${S.sex==='M'?'selected':''}>Masculino</option></select></label>
      <label class="f">Idade (anos)<input data-s="age" inputmode="decimal" value="${S.age}" placeholder="ex.: 34 ou 0,5"></label>
      <label class="f">Peso (kg)<input data-s="w" inputmode="decimal" value="${S.w}"></label>
      <label class="f">Altura (cm)<input data-s="h" inputmode="decimal" value="${S.h}"></label>
      <label class="f">% de gordura<input data-s="bf" inputmode="decimal" value="${S.bf}" placeholder="opcional"></label>
      <label class="f">ou massa magra (kg)<input data-s="ffmIn" inputmode="decimal" value="${S.ffmIn}" placeholder="opcional" ${num(S.bf)!=null?'disabled':''}></label>
      ${S.sex==='F'&&(num(S.age)??0)>=10?`<label class="f">Fase<select data-s="stage"><option value="none">—</option><option value="preg" ${S.stage==='preg'?'selected':''}>Gestante</option><option value="lact" ${S.stage==='lact'?'selected':''}>Lactante</option></select></label>`:''}
      ${S.sex==='F'&&S.stage==='preg'?`<label class="f">Semanas de gestação<input data-s="weeks" inputmode="numeric" value="${S.weeks}"></label><label class="f">Peso pré-gestacional (kg)<input data-s="wPre" inputmode="decimal" value="${S.wPre}"></label>`:''}
      ${S.sex==='F'&&S.stage==='lact'?`<label class="f">Pós-parto<select data-s="lactPhase"><option value="1">0 a 6 meses</option><option value="2" ${+S.lactPhase===2?'selected':''}>7 a 12 meses</option></select></label>`:''}
    </div>
    <p class="meta" style="margin:10px 0 0">${bmi?`IMC ${fmt(bmi,1)} kg/m²`:''}${x.ffm?` · massa magra ${fmt(x.ffm,1)} kg`:''}${A&&!viewOnly?`${bmi?' · ':''}Peso, altura e % de gordura da avaliação antropométrica de ${new Date(A.measured_on+'T12:00').toLocaleDateString('pt-BR')}.`:''}${!p.birth_date&&!viewOnly?`${bmi?' · ':''}Cadastre a data de nascimento do paciente para a idade vir preenchida.`:''}</p></div>

    <h2>Fórmula</h2>
    ${!r.ready?`<div class="empty">Preencha ${missing.join(', ')} para ver as fórmulas.</div>`:
    `<div class="fxlist">${groups.map(g=>`<div class="fxg">${g}</div>`+r.rows.filter(o=>o.f.group===g).map(o=>{const open=o.f.id===S.open;
      const res=open&&r.get!=null?`<span class="fxk">${kc(r.get)}</span>`:`<span class="meta">${o.f.kind==='tmb'?'basal':'gasto total'}</span>`;
      return `<div class="fx${open?' open':''}"><button type="button" class="fxh" data-fxh="${o.f.id}" aria-expanded="${open}"><span class="fxn">${esc(o.f.name)}</span>${res}<span class="chev" aria-hidden="true">${open?'−':'+'}</span></button>
        ${open?`<div class="fxb">${panel(o,r)}</div>`:''}</div>`}).join('')).join('')}</div>`}

    ${r.get!=null?`<h2>Objetivo e macronutrientes</h2>
    <div class="box"><div class="row"><div><div class="meta">Gasto energético total</div><div class="score" style="text-align:left">${fmt(r.get)}<small style="font-size:16px"> kcal</small></div><div class="meta">${esc(r.sel.f.name)}</div></div>
     <span class="spacer"></span>
     <div class="row"><label class="f" style="width:120px">Ajuste<input data-s="adj" inputmode="decimal" value="${S.adj}" placeholder="ex.: -500"></label>
      <label class="f" style="width:110px">em<select data-s="adjMode"><option value="kcal">kcal</option><option value="pct" ${S.adjMode==='pct'?'selected':''}>% do GET</option></select></label>
      <div class="row" style="align-self:end;gap:6px"><button type="button" class="otab" data-adj="-20">Déficit 20%</button><button type="button" class="otab" data-adj="0">Manter</button><button type="button" class="otab" data-adj="10">Superávit 10%</button></div></div>
     <div><div class="meta">Meta do plano</div><div class="score" style="text-align:left;color:var(--gold2)">${fmt(r.target)}<small style="font-size:16px"> kcal</small></div></div></div>
     <div class="row" style="margin-top:14px"><label class="f" style="width:150px">Proteína (g/kg)<input data-s="pgk" inputmode="decimal" value="${S.pgk}"></label><label class="f" style="width:150px">Gordura (g/kg)<input data-s="fgk" inputmode="decimal" value="${S.fgk}"></label>
      <div class="meta" style="align-self:end;flex:1">Proteína ${fmt(r.P)} g (${fmt(r.P*4/r.target*100)}%) · Gordura ${fmt(r.G)} g (${fmt(r.G*9/r.target*100)}%) · Carboidrato ${fmt(r.C)} g (${fmt(r.C*4/r.target*100)}%, ${fmt(r.C/x.w,1)} g/kg)${r.C<0?' <span class="risk">· proteína + gordura passam da meta</span>':''}</div></div>
     <label class="f" style="margin-top:12px">Observações<textarea data-s="notes" placeholder="Ex.: fórmula escolhida por ser atleta com bioimpedância recente">${esc(S.notes)}</textarea></label>
     <div class="row" style="margin-top:14px;justify-content:flex-end">
      ${plans.length?`<label class="f" style="width:auto">Aplicar no plano<select id="gplan"><option value="">— só salvar —</option>${plans.map((pl,k)=>`<option value="${pl.id}" ${k===0?'selected':''}>${esc(pl.name)}</option>`).join('')}</select></label>`:''}
      <button class="btn gold" id="gsave" style="align-self:end">Salvar cálculo</button></div></div>`:''}`;
    bind();
  }

  function bind(){
    bk.onclick=()=>patientView(p.id);
    const redraw=el=>{const id=el.dataset.s, pos=el.selectionStart; draw(); const n=view().querySelector(`[data-s="${id}"]`); if(n){n.focus(); try{n.setSelectionRange(pos,pos)}catch{}}};
    view().querySelectorAll('[data-s]').forEach(el=>{
      if(el.tagName==='SELECT') el.onchange=()=>{S[el.dataset.s]=el.value; draw()};
      else if(el.dataset.s==='notes') el.oninput=()=>{S.notes=el.value};
      else el.oninput=()=>{S[el.dataset.s]=el.value; clearTimeout(el._t); el._t=setTimeout(()=>redraw(el),400)}});
    view().querySelectorAll('[data-fxh]').forEach(b=>b.onclick=()=>{const id=b.dataset.fxh;
      if(S.open===id){S.open=null}else{S.open=id; S.pa=null; S.fa=null; S.ex=[]}
      draw(); view().querySelector(`[data-fxh="${id}"]`)?.scrollIntoView({block:'nearest'})});
    view().querySelectorAll('[data-pa]').forEach(b=>b.onclick=()=>{S.pa=+b.dataset.pa;draw()});
    view().querySelectorAll('[data-fa]').forEach(b=>b.onclick=()=>{S.fa=+b.dataset.fa;draw()});
    view().querySelectorAll('[data-kgk]').forEach(b=>b.onclick=()=>{S.kgk=+b.dataset.kgk;draw()});
    view().querySelectorAll('[data-adj]').forEach(b=>b.onclick=()=>{S.adjMode='pct';S.adj=+b.dataset.adj;draw()});
    const ax=document.getElementById('addex'); if(ax) ax.onclick=()=>{S.ex.push({name:METS[1][0],met:METS[1][1],min:60,days:4});draw()};
    view().querySelectorAll('[data-rmex]').forEach(b=>b.onclick=()=>{S.ex.splice(+b.dataset.rmex,1);draw()});
    view().querySelectorAll('[data-ex]').forEach(el=>{const k=+el.dataset.ex, f=el.dataset.k;
      if(el.tagName==='SELECT') el.onchange=()=>{S.ex[k].name=el.value; const m=el.selectedOptions[0].dataset.met; if(m) S.ex[k].met=+m; draw()};
      else el.oninput=()=>{clearTimeout(el._t); el._t=setTimeout(()=>{S.ex[k][f]=+el.value.replace(',','.')||0; draw(); view().querySelector(`[data-ex="${k}"][data-k="${f}"]`)?.focus()},400)}});
    const gs=document.getElementById('gsave'); if(gs) gs.onclick=async()=>{const r2=compute(), x=r2.x; if(r2.target==null) return; gs.disabled=true;
      const row={patient_id:p.id,assessed_on:S.on,sex:x.sex,age_years:R(x.age,2),weight_kg:x.w,height_cm:x.h,body_fat_pct:num(S.bf),ffm_kg:x.ffm?R(x.ffm,1):null,
        life_stage:x.stage.type==='none'?{}:{type:x.stage.type,weeks:x.stage.weeks||null,wPre:num(S.wPre),lactPhase:x.stage.lactPhase},
        formula:r2.sel.f.id,pa:r2.sel.f.usesPA?String(S.pa):null,pa_factor:r2.sel.f.kind==='tmb'?num(S.fa):null,
        exercises:r2.sel.f.kind==='tmb'?S.ex:[],tmb:r2.tmb!=null?R(r2.tmb):null,get:R(r2.get),adjust_kcal:R(r2.adj),target_kcal:R(r2.target),
        protein_gkg:num(S.pgk),fat_gkg:num(S.fgk),target_protein:r2.P!=null?R(r2.P):null,target_carbs:r2.C!=null?R(r2.C):null,target_fat:r2.G!=null?R(r2.G):null,notes:S.notes||null};
      try{
        await q(sb.from('energy_assessments').insert(row));
        const pl=document.getElementById('gplan')?.value;
        if(pl) await q(sb.from('meal_plans').update({target_kcal:row.target_kcal,target_protein:row.target_protein,target_carbs:row.target_carbs,target_fat:row.target_fat}).eq('id',pl));
        toast(pl?'Cálculo salvo e metas aplicadas no plano':'Cálculo salvo'); patientView(p.id);
      }catch{gs.disabled=false}};
  }
  draw();
}
