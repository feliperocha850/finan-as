// Leitor simples de comandos: transforma "gastei 45 no mercado ontem no cartão" em campos de lançamento.
// Roda na própria página, sem rede. Se não tiver certeza (completo = false), a página pergunta ao Gemini.
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Comando = fabrica();
})(this, function () {
  'use strict';

  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const p2 = (n) => String(n).padStart(2, '0');

  // Palavra inteira, aceitando letras acentuadas.
  const palavra = (alts) => new RegExp('(?<![\\p{L}\\d])(?:' + alts + ')(?![\\p{L}\\d])', 'giu');

  function dataValida(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  }

  function diasAtras(iso, n) {
    const [a, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(a, m - 1, d - n)).toISOString().slice(0, 10);
  }

  const RE_VALOR = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(?:\s*reais)?/i;

  // Tira do texto o que parece data ou parcela, para o valor não se confundir com "dia 3", "05/12" ou "3x".
  function semDatasEParcelas(t) {
    return t
      .replace(/\d{1,2}\/\d{1,2}(?:\/\d{2,4})?/g, ' ')
      .replace(/(?<![\p{L}\d])dia\s+\d{1,2}(?![\p{L}\d])/giu, ' ')
      .replace(/(?<![\p{L}\d])\d{1,2}\s*x(?![\p{L}\d])/giu, ' ')
      .replace(/(?<![\p{L}\d])\d{1,2}\s*vezes(?![\p{L}\d])/giu, ' ');
  }

  function lerValor(texto) {
    const m = RE_VALOR.exec(semDatasEParcelas(texto));
    if (!m) return '';
    const reais = parseInt(m[1].replace(/\./g, ''), 10);
    const centavos = parseInt(((m[2] || '') + '00').slice(0, 2), 10);
    return reais * 100 + centavos > 0 ? reais + ',' + p2(centavos) : '';
  }

  function lerData(n, hoje) {
    let m = /(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(n);
    if (m) {
      const ano = m[3].length === 2 ? '20' + m[3] : m[3];
      const iso = ano + '-' + p2(m[2]) + '-' + p2(m[1]);
      return dataValida(iso) ? iso : hoje;
    }
    m = /(\d{1,2})\/(\d{1,2})/.exec(n);
    if (m) {
      const iso = hoje.slice(0, 4) + '-' + p2(m[2]) + '-' + p2(m[1]);
      return dataValida(iso) ? iso : hoje;
    }
    m = /(?:^|\s)dia\s+(\d{1,2})(?!\d)/.exec(n);
    if (m) {
      const iso = hoje.slice(0, 7) + '-' + p2(m[1]);
      return dataValida(iso) ? iso : hoje;
    }
    if (/\banteontem\b/.test(n)) return diasAtras(hoje, 2);
    if (/\bontem\b/.test(n)) return diasAtras(hoje, 1);
    return hoje;
  }

  function lerForma(n, tipo) {
    let forma = 'debito';
    if (/\bpix\b/.test(n)) forma = 'pix';
    else if (/\bdebito\b/.test(n)) forma = 'debito';
    else if (/\b(dinheiro|especie)\b/.test(n)) forma = 'dinheiro';
    else if (/\b(cartao|credito)\b/.test(n)) forma = 'credito';
    else if (tipo === 'entrada') forma = 'pix';
    if (tipo === 'entrada' && forma === 'credito') forma = 'pix';
    return forma;
  }

  function lerParcelas(n) {
    const m = /(?<![a-z\d])(\d{1,2})\s*x(?![a-z])/.exec(n) || /(\d{1,2})\s*vezes/.exec(n);
    const p = m ? parseInt(m[1], 10) : 1;
    return p >= 1 && p <= 48 ? p : 1;
  }

  function lerCartao(n, cartoes) {
    const citado = cartoes.find((c) => new RegExp('(?<![a-z\\d])' + norm(c).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z\\d])').test(n));
    if (citado) return citado;
    return cartoes.length === 1 ? cartoes[0] : '';
  }

  const PALAVRAS_CATEGORIA = [
    ['alimentacao', ['mercado', 'supermercado', 'restaurante', 'ifood', 'padaria', 'lanche', 'almoco', 'jantar', 'pizza', 'cafe', 'acougue', 'feira']],
    ['saude', ['farmacia', 'medico', 'consulta', 'exame', 'dentista', 'remedio', 'plano de saude']],
    ['transporte', ['uber', '99', 'gasolina', 'combustivel', 'estacionamento', 'pedagio', 'onibus', 'metro']],
    ['moradia', ['aluguel', 'luz', 'agua', 'condominio', 'internet', 'gas', 'iptu']],
    ['educacao', ['curso', 'escola', 'faculdade', 'livro', 'mensalidade']],
    ['lazer', ['cinema', 'viagem', 'netflix', 'spotify', 'passeio', 'show', 'streaming']],
  ];

  function lerCategoria(n, tipo, categorias) {
    const existe = (id) => categorias.some((c) => c.id === id);
    const porNome = categorias.find((c) => new RegExp('(?<![a-z\\d])' + norm(c.nome).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z\\d])').test(n));
    if (porNome) return porNome.id;
    if (tipo === 'entrada') return existe('outros') ? 'outros' : '';
    for (const [id, palavras] of PALAVRAS_CATEGORIA) {
      if (existe(id) && palavras.some((p) => new RegExp('(?<![a-z\\d])' + p + '(?![a-z\\d])').test(n))) return id;
    }
    return '';
  }

  function lerDescricao(texto, cartao) {
    let t = semDatasEParcelas(texto).replace(RE_VALOR, ' ');
    t = t
      .replace(palavra('gastei|paguei|comprei|recebi|ganhei|entrou|saiu'), ' ')
      .replace(palavra('(?:no|na|em|com)\\s+(?:o\\s+)?(?:cart[ãa]o|cr[ée]dito|d[ée]bito|pix|dinheiro|esp[ée]cie)'), ' ')
      .replace(palavra('cart[ãa]o|cr[ée]dito|d[ée]bito|pix'), ' ')
      .replace(palavra('hoje|ontem|anteontem'), ' ');
    if (cartao) t = t.replace(new RegExp(cartao.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'), ' ');
    t = t.replace(/\s+/g, ' ').trim().replace(/^(?:(?:no|na|em|de|do|da|com|um|uma|o|a)\s+)+/i, '').trim();
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
  }

  function interpretar(texto, ctx) {
    const original = String(texto || '');
    const n = norm(original);
    let tipo = '';
    if (/\b(gastei|paguei|comprei|saiu|gasto|despesa)\b/.test(n)) tipo = 'saida';
    else if (/\b(recebi|ganhei|entrou|salario|recebimento|entrada)\b/.test(n)) tipo = 'entrada';

    const valor = lerValor(n);
    const forma = lerForma(n, tipo);
    const cartao = forma === 'credito' ? lerCartao(n, ctx.cartoes || []) : '';
    const categoriaId = lerCategoria(n, tipo, ctx.categorias || []);
    const campos = {
      tipo,
      valor,
      data: lerData(n, ctx.hoje),
      descricao: lerDescricao(original, cartao),
      categoriaId,
      forma,
      cartao,
      parcelas: forma === 'credito' ? lerParcelas(n) : 1,
    };
    const completo = Boolean(tipo && valor && categoriaId && (forma !== 'credito' || cartao));
    return { completo, campos };
  }

  return { interpretar };
});
