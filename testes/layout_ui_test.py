"""Testes de tela do layout de app: barra lateral no computador, menu no rodapé no celular.

Rodar: python3 testes/layout_ui_test.py
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import comando_ui_test as base  # noqa: E402  (reaproveita servidor e DADOS_DEMO)
from playwright.sync_api import sync_playwright  # noqa: E402

T = 4000
BOTOES = {
    'btn-novo': 'Novo lançamento',
    'btn-atualizar': 'Atualizar',
    'btn-categorias': 'Categorias',
    'btn-exportar': 'Exportar CSV',
    'btn-sair': 'Sair',
}


def abrir(browser, url, largura, altura):
    pagina = browser.new_page(viewport={'width': largura, 'height': altura})
    pagina.set_default_timeout(T)
    pagina.add_init_script('window.DADOS_DEMO = ' + json.dumps(base.DEMO) + ';')
    pagina.goto(url)
    pagina.wait_for_selector('#lista')
    return pagina


def mostrar_todos(pagina):
    """Em modo demonstração Exportar e Sair ficam escondidos; mostra para ver os cinco itens."""
    pagina.evaluate("for (const id of ['btn-exportar', 'btn-sair']) document.getElementById(id).hidden = false;")


def caixa(pagina, seletor):
    c = pagina.locator(seletor).first.bounding_box()
    assert c is not None, seletor + ' não está visível'
    return c


# ---------- Tarefa 1: marcação ----------

def caso_estrutura(browser, url):
    pagina = abrir(browser, url, 1280, 800)
    for id_, rotulo in BOTOES.items():
        assert pagina.locator('#' + id_).count() == 1, id_ + ' deve existir uma vez só'
        assert pagina.locator('nav.menu #' + id_).count() == 1, id_ + ' deve estar dentro de nav.menu'
        assert pagina.locator('#' + id_ + ' svg.ic').count() == 1, id_ + ' precisa de ícone'
        assert pagina.inner_text('#' + id_ + ' .rot').strip() == rotulo
    assert pagina.is_hidden('#btn-exportar') and pagina.is_hidden('#btn-sair')
    pagina.close()


def caso_atualizar_mantem_icone(browser, url):
    pagina = abrir(browser, url, 1280, 800)
    pagina.click('#btn-atualizar')
    pagina.wait_for_function("!document.getElementById('btn-atualizar').disabled")
    assert pagina.locator('#btn-atualizar svg.ic').count() == 1, 'o ícone não pode sumir ao atualizar'
    assert pagina.inner_text('#btn-atualizar .rot').strip() == 'Atualizar'
    pagina.close()


def caso_meta_viewport(browser, url):
    pagina = abrir(browser, url, 390, 800)
    conteudo = pagina.get_attribute('meta[name="viewport"]', 'content')
    assert 'viewport-fit=cover' in conteudo
    pagina.close()


def main():
    s = base.servidor()
    url = 'http://127.0.0.1:%d/index.html' % s.server_address[1]
    casos = [caso_estrutura, caso_atualizar_mantem_icone, caso_meta_viewport]
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for caso in casos:
            caso(browser, url)
        browser.close()
    print('ok: %d casos de layout passaram' % len(casos))


if __name__ == '__main__':
    main()
