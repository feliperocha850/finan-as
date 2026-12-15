const test = require('node:test');
const assert = require('node:assert');
const { interpretar } = require('../comando.js');

const IDS = ['alimentacao', 'saude', 'educacao', 'moradia', 'transporte', 'lazer', 'familia', 'empresarial', 'pessoal', 'outros'];
const categorias = IDS.map((id) => ({ id, nome: id }));
const ctx = (extra) => Object.assign({ hoje: '2026-12-15', categorias, cartoes: ['Nubank'] }, extra);

test('gasto simples no mercado', () => {
  const r = interpretar('gastei 45 no mercado', ctx());
  assert.deepStrictEqual(r.campos, {
    tipo: 'saida', valor: '45,00', data: '2026-12-15', descricao: 'Mercado',
    categoriaId: 'alimentacao', forma: 'debito', cartao: '', parcelas: 1,
  });
  assert.strictEqual(r.completo, true);
});

test('valor com milhar e vírgula, pix e ontem', () => {
  const r = interpretar('paguei 1.234,56 de aluguel no pix ontem', ctx());
  assert.strictEqual(r.campos.valor, '1234,56');
  assert.strictEqual(r.campos.categoriaId, 'moradia');
  assert.strictEqual(r.campos.forma, 'pix');
  assert.strictEqual(r.campos.data, '2026-12-14');
  assert.strictEqual(r.completo, true);
});

test('valor com R$ e crédito parcelado usa o único cartão conhecido', () => {
  const r = interpretar('gastei R$ 600 na farmácia no cartão em 3x', ctx());
  assert.strictEqual(r.campos.valor, '600,00');
  assert.strictEqual(r.campos.forma, 'credito');
  assert.strictEqual(r.campos.cartao, 'Nubank');
  assert.strictEqual(r.campos.parcelas, 3);
  assert.strictEqual(r.campos.categoriaId, 'saude');
  assert.strictEqual(r.completo, true);
});

test('entrada de salário', () => {
  const r = interpretar('recebi 3000 de salário', ctx());
  assert.strictEqual(r.campos.tipo, 'entrada');
  assert.strictEqual(r.campos.valor, '3000,00');
  assert.strictEqual(r.campos.forma, 'pix');
  assert.strictEqual(r.campos.categoriaId, 'outros');
  assert.strictEqual(r.completo, true);
});

test('dia N do mês atual', () => {
  const r = interpretar('gastei 20 no uber dia 3', ctx());
  assert.strictEqual(r.campos.data, '2026-12-03');
  assert.strictEqual(r.campos.categoriaId, 'transporte');
});

test('ontem na virada de mês', () => {
  const r = interpretar('gastei 10 no mercado ontem', ctx({ hoje: '2026-03-01' }));
  assert.strictEqual(r.campos.data, '2026-02-28');
});

test('ontem em ano bissexto', () => {
  const r = interpretar('gastei 10 no mercado ontem', ctx({ hoje: '2028-03-01' }));
  assert.strictEqual(r.campos.data, '2028-02-29');
});

test('data DD/MM usa o ano de hoje', () => {
  const r = interpretar('gastei 10 no mercado 05/12', ctx());
  assert.strictEqual(r.campos.data, '2026-12-05');
});

test('sem valor não fica completo', () => {
  const r = interpretar('comprei pão', ctx());
  assert.strictEqual(r.campos.valor, '');
  assert.strictEqual(r.completo, false);
});

test('crédito com dois cartões e nenhum citado não fica completo', () => {
  const dois = ctx({ cartoes: ['Nubank', 'Itaú'] });
  const r = interpretar('gastei 80 no mercado no cartão', dois);
  assert.strictEqual(r.campos.forma, 'credito');
  assert.strictEqual(r.campos.cartao, '');
  assert.strictEqual(r.completo, false);
});

test('crédito com cartão citado', () => {
  const dois = ctx({ cartoes: ['Nubank', 'Itaú'] });
  const r = interpretar('gastei 80 no mercado no cartão itaú', dois);
  assert.strictEqual(r.campos.cartao, 'Itaú');
  assert.strictEqual(r.completo, true);
});
