"""Teste de tela da caixa de comando (modo demonstração, sem login, função do Supabase interceptada).

Rodar: python3 testes/comando_ui_test.py
"""
import functools
import http.server
import json
import pathlib
import threading

from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
IDS = ['alimentacao', 'saude', 'educacao', 'moradia', 'transporte', 'lazer', 'familia', 'empresarial', 'pessoal', 'outros']
NOMES = ['Alimentação', 'Saúde', 'Educação', 'Moradia', 'Transporte', 'Lazer', 'Família', 'Empresarial', 'Pessoal', 'Outros']
DEMO = {
    'categorias': [{'id': i, 'nome': n, 'cor': '#888888', 'limite': None} for i, n in zip(IDS, NOMES)],
    'lancamentos': [],
}
PADRAO_FUNCAO = '**/functions/v1/interpretar-lancamento'
T = 4000


class Quieto(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def servidor():
    handler = functools.partial(Quieto, directory=str(RAIZ))
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


def abrir(browser, url, rota=None):
    pagina = browser.new_page()
    pagina.set_default_timeout(T)
    pagina.add_init_script('window.DADOS_DEMO = ' + json.dumps(DEMO) + ';')
    chamadas = []

    def tratar(route):
        chamadas.append(route.request.url)
        if rota is None:
            route.abort()
        else:
            rota(route)

    pagina.route(PADRAO_FUNCAO, tratar)
    pagina.goto(url)
    pagina.wait_for_selector('#lista')
    return pagina, chamadas


def enviar(pagina, texto):
    pagina.fill('#comando-texto', texto)
    pagina.press('#comando-texto', 'Enter')


def caso_leitor_simples(browser, url):
    pagina, chamadas = abrir(browser, url)
    assert pagina.query_selector('#comando #dindin') is not None, 'o Dindin deve aparecer na caixa de comando'
    assert 'Oi, eu sou o Dindin. Me conta o que recebeu ou gastou aqui.' in pagina.inner_text('#comando')
    enviar(pagina, 'gastei 45 no mercado')
    pagina.wait_for_selector('#form-lanc')
    assert 'Confirmar lançamento' in pagina.inner_text('#camada')
    assert pagina.input_value('#lf-valor') == '45,00'
    assert pagina.input_value('#lf-cat') == 'alimentacao'
    assert chamadas == [], 'o leitor simples não deve chamar a função'
    assert '45,00' not in pagina.inner_text('#lista'), 'nada pode ser salvo antes de Confirmar'
    assert pagina.inner_text('#btn-salvar').strip() == 'Confirmar'
    pagina.click('#btn-salvar')
    pagina.wait_for_selector('#form-lanc', state='detached')
    assert '45,00' in pagina.inner_text('#lista')
    pagina.close()


def caso_gemini(browser, url):
    def rota(route):
        campos = {'tipo': 'saida', 'valor': '7,50', 'categoriaId': 'alimentacao', 'forma': 'debito',
                  'data': HOJE[0], 'descricao': 'Pão', 'cartao': '', 'parcelas': 1}
        route.fulfill(status=200, content_type='application/json', body=json.dumps({'campos': campos}),
                      headers={'Access-Control-Allow-Origin': '*'})

    pagina, chamadas = abrir(browser, url, rota)
    HOJE[0] = pagina.evaluate('window.MinhasFinancas.hoje()')
    enviar(pagina, 'comprei pão')
    pagina.wait_for_selector('#form-lanc')
    assert pagina.input_value('#lf-valor') == '7,50'
    assert pagina.input_value('#lf-desc') == 'Pão'
    assert len(chamadas) == 1
    assert 'pensando' not in (pagina.get_attribute('#comando', 'class') or ''), 'Dindin volta ao normal depois de responder'
    pagina.close()


def caso_sem_leitor_simples(browser, url):
    """Navegador que não carrega comando.js (ex.: Safari antigo): a frase vai direto ao Gemini."""
    def rota(route):
        campos = {'tipo': 'saida', 'valor': '45,00', 'categoriaId': 'alimentacao', 'forma': 'debito',
                  'data': HOJE[0], 'descricao': 'Mercado', 'cartao': '', 'parcelas': 1}
        route.fulfill(status=200, content_type='application/json', body=json.dumps({'campos': campos}),
                      headers={'Access-Control-Allow-Origin': '*'})

    pagina = browser.new_page()
    pagina.set_default_timeout(T)
    pagina.add_init_script('window.DADOS_DEMO = ' + json.dumps(DEMO) + ';')
    pagina.route('**/comando.js', lambda r: r.abort())
    chamadas = []
    pagina.route(PADRAO_FUNCAO, lambda r: (chamadas.append(1), rota(r)))
    pagina.goto(url)
    pagina.wait_for_selector('#lista')
    HOJE[0] = pagina.evaluate('window.MinhasFinancas.hoje()')
    enviar(pagina, 'gastei 45 no mercado')
    pagina.wait_for_selector('#form-lanc')
    assert pagina.input_value('#lf-valor') == '45,00'
    assert len(chamadas) == 1
    pagina.close()


def caso_falha(browser, url, rota):
    pagina, chamadas = abrir(browser, url, rota)
    enviar(pagina, 'comprei pão')
    pagina.wait_for_selector('#form-lanc')
    assert 'Não consegui entender agora' in pagina.inner_text('#camada')
    assert pagina.input_value('#lf-valor') == ''
    pagina.click('#btn-salvar')
    assert 'Valor inválido' in pagina.inner_text('#erros-form')
    assert pagina.query_selector('#form-lanc') is not None, 'sem valor, nada é salvo'
    pagina.close()


HOJE = ['']


def main():
    s = servidor()
    url = 'http://127.0.0.1:%d/index.html' % s.server_address[1]
    with sync_playwright() as p:
        browser = p.chromium.launch()
        caso_leitor_simples(browser, url)
        caso_gemini(browser, url)
        caso_sem_leitor_simples(browser, url)
        caso_falha(browser, url, lambda r: r.fulfill(status=429, content_type='application/json',
                                                       body='{"erro":"limite"}',
                                                       headers={'Access-Control-Allow-Origin': '*'}))
        caso_falha(browser, url, None)
        browser.close()
    print('ok: 5 casos de tela passaram')


if __name__ == '__main__':
    main()
