// Pedido de exames — compartilhado entre painel e área do paciente
const EXAM_GROUPS=[
  ['Hemograma e ferro',['Hemograma completo','Ferritina','Ferro sérico','Transferrina','Índice de saturação da transferrina']],
  ['Glicose e insulina',['Glicemia de jejum','Hemoglobina glicada (HbA1c)','Insulina de jejum','Índice HOMA-IR']],
  ['Perfil lipídico',['Colesterol total','HDL colesterol','LDL colesterol','VLDL colesterol','Triglicerídeos','Lipoproteína (a)','Apolipoproteína B']],
  ['Fígado',['TGO (AST)','TGP (ALT)','Gama GT','Fosfatase alcalina','Bilirrubinas total e frações']],
  ['Rins e eletrólitos',['Ureia','Creatinina','Ácido úrico','Sódio','Potássio','Magnésio','Cálcio total','Cálcio iônico','Fósforo']],
  ['Proteínas',['Proteínas totais e frações','Albumina']],
  ['Tireoide',['TSH','T4 livre','T3 livre','Anti-TPO']],
  ['Vitaminas e minerais',['Vitamina D (25-hidroxivitamina D)','Vitamina B12','Ácido fólico','Zinco','Vitamina A','Vitamina E','Selênio','Homocisteína']],
  ['Inflamação',['PCR ultrassensível','VHS']],
  ['Hormônios',['Testosterona total','Testosterona livre','SHBG','Estradiol','Progesterona','LH','FSH','Prolactina','Cortisol (manhã)','DHEA-S','IGF-1']],
  ['Muscular',['CPK (creatinoquinase)']],
  ['Urina e fezes',['Urina tipo 1 (EAS)','Parasitológico de fezes']],
];
const EXAM_PACKS={
  'Check-up básico':['Hemograma completo','Glicemia de jejum','Hemoglobina glicada (HbA1c)','Colesterol total','HDL colesterol','LDL colesterol','Triglicerídeos','TGO (AST)','TGP (ALT)','Creatinina','Ureia','TSH','Vitamina D (25-hidroxivitamina D)','Vitamina B12','Ferritina','PCR ultrassensível'],
  'Resistência à insulina':['Glicemia de jejum','Insulina de jejum','Índice HOMA-IR','Hemoglobina glicada (HbA1c)','Triglicerídeos','HDL colesterol'],
  'Hormonal masculino':['Testosterona total','Testosterona livre','SHBG','Estradiol','LH','FSH','Prolactina'],
  'Atleta':['Hemograma completo','Ferritina','CPK (creatinoquinase)','Creatinina','Ureia','Vitamina D (25-hidroxivitamina D)','Magnésio','Cortisol (manhã)','Testosterona total'],
};
const exEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function examDocHtml(r,patientName,prof){
  const d=new Date(r.requested_on+'T12:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'long',year:'numeric'});
  const name=prof?.name||'Felipe Rocha';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Pedido de exames · ${exEsc(patientName)}</title>
<style>@page{size:A4;margin:22mm 20mm}*{box-sizing:border-box}body{font:12pt/1.5 Georgia,'Times New Roman',serif;color:#1b1a17;margin:0}
header{border-bottom:1.5px solid #8a6d2f;padding-bottom:10px;margin-bottom:26px}header b{font-size:17pt;letter-spacing:.02em}header div{font-size:10.5pt;color:#555}
h1{font-size:15pt;margin:0 0 18px;font-weight:normal;letter-spacing:.04em}p{margin:4px 0}.lbl{color:#555;font-size:10.5pt}
ol{margin:10px 0 0 0;padding-left:22px;columns:2;column-gap:28px}li{break-inside:avoid;padding:2px 0}
.box{margin-top:18px}.sign{margin-top:70px;text-align:center}.sign .line{width:280px;border-top:1px solid #333;margin:0 auto 6px}
.bar{position:fixed;top:0;left:0;right:0;background:#111;color:#eee;font:14px sans-serif;padding:10px;text-align:center}.bar button{font:inherit;margin-left:10px;padding:6px 14px;border-radius:8px;border:0;cursor:pointer}
@media print{.bar{display:none}}@media screen{body{max-width:780px;margin:70px auto 40px;padding:0 24px}}</style></head><body>
<div class="bar">Use "Imprimir" e escolha "Salvar como PDF" para guardar o arquivo.<button onclick="print()">Imprimir</button></div>
<header><b>${exEsc(name)}</b><div>Nutricionista${prof?.crn?` · CRN ${exEsc(prof.crn)}`:''}${prof?.phone?` · ${exEsc(prof.phone)}`:''}</div></header>
<h1>SOLICITAÇÃO DE EXAMES</h1>
<p><span class="lbl">Paciente:</span> ${exEsc(patientName)}</p>
<div class="box"><span class="lbl">Solicito:</span><ol>${r.exams.map(e=>`<li>${exEsc(e)}</li>`).join('')}</ol></div>
${r.indication?`<div class="box"><span class="lbl">Indicação clínica:</span><p>${exEsc(r.indication)}</p></div>`:''}
${r.notes?`<div class="box"><span class="lbl">Orientações:</span><p style="white-space:pre-line">${exEsc(r.notes)}</p></div>`:''}
<p class="box">${exEsc(prof?.city?prof.city+', ':'')}${d}.</p>
<div class="sign"><div class="line"></div>${exEsc(name)}<br><span class="lbl">Nutricionista${prof?.crn?` · CRN ${exEsc(prof.crn)}`:''}</span></div>
</body></html>`;
}
function openExamDoc(r,patientName,prof,win){
  const w=win||window.open('','_blank'); if(!w){alert('Permita janelas pop-up para abrir o pedido.');return}
  w.document.open(); w.document.write(examDocHtml(r,patientName,prof)); w.document.close();
}
