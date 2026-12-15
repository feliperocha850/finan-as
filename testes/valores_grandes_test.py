"""Valores grandes (milhares e milhões) precisam caber dentro dos cartões de resumo."""
import json
import comando_ui_test as base
from playwright.sync_api import sync_playwright

ID = base.IDS[0]


def lanc(i, tipo, valor, forma='pix'):
    return {'id': 'g%d' % i, 'tipo': tipo, 'data': '2026-12-10', 'descricao': 'teste', 'valor': valor,
            'categoriaId': ID, 'forma': forma, 'cartao': 'Nubank' if forma == 'credito' else None, 'parcelas': None}


def caso_valores_cabem(browser, url):
    demo = dict(base.DEMO)
    demo['lancamentos'] = [lanc(1, 'entrada', 123456789), lanc(2, 'saida', 98765432),
                           lanc(3, 'saida', 54321098, 'credito')]
    for largura in (1280, 1000, 900, 700, 390, 320):
        pagina = browser.new_page(viewport={'width': largura, 'height': 800})
        pagina.add_init_script('window.DADOS_DEMO = ' + json.dumps(demo) + ';')
        pagina.goto(url)
        pagina.wait_for_selector('.tile-valor')
        ruins = pagina.evaluate("""() => [...document.querySelectorAll('.tile')].map(t => {
          const v = t.querySelector('.tile-valor'), r = t.getBoundingClientRect(), s = v.getBoundingClientRect();
          return { txt: v.textContent, fora: s.right > r.right - 4 || v.scrollWidth > v.clientWidth + 1 };
        }).filter(x => x.fora)""")
        assert not ruins, 'valor fora do cartão em %dpx: %s' % (largura, ruins)
        pagina.close()


def main():
    s = base.servidor()
    url = 'http://127.0.0.1:%d/index.html' % s.server_address[1]
    with sync_playwright() as p:
        b = p.chromium.launch()
        caso_valores_cabem(b, url)
        b.close()
    print('ok: valores grandes cabem nos cartões')


main()
