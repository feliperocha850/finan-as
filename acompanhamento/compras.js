// Lista de compras a partir do plano — usado no painel e na área do paciente
// meals: [{items:[{option_no, food_id, food, category, grams, unit_g}]}]
const SHOP_SECTIONS=[
  ['Hortifrúti',/verdura|hortali|fruta|tuber|legume/i],
  ['Açougue, aves e peixaria',/carne|aves|pescad|vísce|visce/i],
  ['Laticínios e ovos',/leite|latic|ovo/i],
  ['Padaria',/panific/i],
  ["Mercearia",/cerea|leguminosa|farinha|f[ée]cula|massa|nozes|castanha|semente|coco|óleo|oleo|gordura|açúcar|açucar|confeit|enlatad|conserva|sais|condimento|industrializad|miscel/i],
  ['Bebidas',/bebida/i],
];
function shopSection(it){
  if(/^ovo\b/i.test(it.food)) return 'Laticínios e ovos';
  if(/^(p[ãa]o|torrada|bisnaguinha)\b/i.test(it.food)) return 'Padaria';
  for(const [n,re] of SHOP_SECTIONS) if(re.test(it.category||'')) return n;
  return 'Outros';
}
function shoppingList(meals,days){
  const by=new Map();
  for(const m of meals){
    const opts=[...new Set((m.items||[]).map(i=>i.option_no||1))], n=opts.length||1;
    const flat=(m.items||[]).flatMap(i=>i.recipe&&i.recipe.ingredients?.length
      ?i.recipe.ingredients.map(x=>({...x,option_no:i.option_no,grams:(+x.grams||0)*(+i.grams||0)/(+i.recipe.yield_g||1)}))
      :[i]);
    for(const i of flat){
      const k=i.food_id||i.food; const g=(+i.grams||0)*days/n;
      const cur=by.get(k)||{food:i.food,category:i.category,unit_g:i.unit_g?+i.unit_g:null,g:0,opt:false};
      cur.g+=g; if(n>1) cur.opt=true; by.set(k,cur);
    }
  }
  const secs={};
  for(const it of by.values()){(secs[shopSection(it)] ||= []).push(it)}
  const order=SHOP_SECTIONS.map(s=>s[0]).concat('Outros');
  return order.filter(s=>secs[s]).map(s=>({section:s,items:secs[s].sort((a,b)=>a.food.localeCompare(b.food,'pt'))}));
}
function shopQty(it){
  const g=it.g, q=g>=1000?`${(Math.round(g/100)/10).toLocaleString('pt-BR')} kg`:`${Math.max(10,Math.round(g/10)*10)} g`;
  const u=it.unit_g&&it.unit_g>0?Math.ceil(g/it.unit_g):null;
  return u?`${q} · ≈ ${u} un.`:q;
}
const shopCooked=name=>/cozid|assad|grelhad|refogad|frit|ensopad/i.test(name);
function shoppingText(list,days,title){
  return `${title||'Lista de compras'} (${days} dias)\n`+list.map(s=>`\n*${s.section}*\n`+s.items.map(i=>`• ${i.food} — ${shopQty(i)}`).join('\n')).join('\n');
}
