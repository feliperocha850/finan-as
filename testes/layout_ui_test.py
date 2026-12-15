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


# ---------- Tarefa 2: layout ----------

def caso_computador(browser, url):
    pagina = abrir(browser, url, 1280, 800)
    mostrar_todos(pagina)
    menu = caixa(pagina, 'nav.menu')
    assert menu['x'] == 0 and 200 <= menu['width'] <= 280, menu
    assert abs(menu['height'] - 800) < 1, 'a barra lateral ocupa a altura toda'
    assert caixa(pagina, '.conteudo')['x'] >= menu['width'] - 0.5
    assert pagina.is_visible('.menu-marca') and not pagina.is_visible('header.topo .marca')
    ys = [caixa(pagina, '#' + i)['y'] for i in ('btn-novo', 'btn-atualizar', 'btn-categorias', 'btn-exportar', 'btn-sair')]
    assert ys == sorted(ys) and len(set(ys)) == 5, 'ordem vertical: ' + str(ys)
    assert caixa(pagina, '#btn-sair')['y'] > menu['height'] / 2, 'Sair fica embaixo'
    pagina.close()


def caso_celular(browser, url):
    pagina = abrir(browser, url, 390, 800)
    menu = caixa(pagina, 'nav.menu')
    assert abs(menu['width'] - 390) < 1 and abs(menu['y'] + menu['height'] - 800) < 1, menu
    assert not pagina.is_visible('.menu-marca') and pagina.is_visible('header.topo .marca')
    x = lambda i: caixa(pagina, '#' + i)['x']
    assert x('btn-atualizar') < x('btn-categorias') < x('btn-novo')
    assert caixa(pagina, '#btn-novo')['height'] > caixa(pagina, '#btn-atualizar')['height']
    mostrar_todos(pagina)
    xs = [x(i) for i in ('btn-atualizar', 'btn-categorias', 'btn-novo', 'btn-exportar', 'btn-sair')]
    assert xs == sorted(xs), 'ordem horizontal: ' + str(xs)
    novo = caixa(pagina, '#btn-novo')
    assert abs(novo['x'] + novo['width'] / 2 - 195) <= 30, 'Novo lançamento fica no centro'
    pagina.close()


def caso_item_escondido(browser, url):
    for largura, altura in ((390, 800), (1280, 800)):
        pagina = abrir(browser, url, largura, altura)
        menu = caixa(pagina, 'nav.menu')
        caixas = [caixa(pagina, '#' + i) for i in ('btn-novo', 'btn-atualizar', 'btn-categorias')]
        for a in range(len(caixas)):
            c = caixas[a]
            assert c['x'] >= menu['x'] - 0.5 and c['x'] + c['width'] <= menu['x'] + menu['width'] + 0.5
            assert c['y'] >= menu['y'] - 0.5 and c['y'] + c['height'] <= menu['y'] + menu['height'] + 0.5
            for b in range(a + 1, len(caixas)):
                d = caixas[b]
                sobrepoe = c['x'] < d['x'] + d['width'] and d['x'] < c['x'] + c['width'] and c['y'] < d['y'] + d['height'] and d['y'] < c['y'] + c['height']
                assert not sobrepoe, 'itens sobrepostos em %dx%d' % (largura, altura)
        pagina.close()


def caso_rolar_ate_o_fim(browser, url):
    pagina = abrir(browser, url, 390, 500)
    pagina.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)')
    menu = caixa(pagina, 'nav.menu')
    lista = caixa(pagina, '#lista')
    assert lista['y'] + lista['height'] <= menu['y'] + 0.5, 'o rodapé cobre o fim da lista'
    pagina.close()


def caso_janela_sobre_rodape(browser, url):
    pagina = abrir(browser, url, 390, 800)
    pagina.click('#btn-novo')
    pagina.wait_for_selector('#form-lanc')
    dentro = pagina.evaluate("""() => {
      const b = document.getElementById('btn-salvar').getBoundingClientRect();
      const alvo = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      const sobre = document.elementFromPoint(195, 795);
      return { salvar: !!alvo && alvo.closest('#btn-salvar') !== null,
               rodapeNoModal: !!sobre && sobre.closest('.fundo-modal') !== null && sobre.closest('nav.menu') === null };
    }""")
    assert dentro['salvar'], 'o botão Confirmar precisa estar clicável'
    assert dentro['rodapeNoModal'], 'a janela deve ficar por cima do rodapé'
    pagina.close()


def caso_teclado_esconde_rodape(browser, url):
    pagina = abrir(browser, url, 390, 800)
    assert pagina.is_visible('nav.menu')
    pagina.focus('#comando-texto')
    assert not pagina.is_visible('nav.menu'), 'com o teclado aberto o rodapé some'
    pagina.evaluate('document.activeElement.blur()')
    assert pagina.is_visible('nav.menu')
    pagina.close()


def caso_safe_area(browser, url):
    pagina = abrir(browser, url, 390, 800)
    pad = pagina.evaluate("parseFloat(getComputedStyle(document.querySelector('nav.menu')).paddingBottom)")
    assert pad >= 8, pad
    assert pagina.evaluate("document.documentElement.outerHTML.includes('safe-area-inset-bottom')")
    pagina.close()


def main():
    s = base.servidor()
    url = 'http://127.0.0.1:%d/index.html' % s.server_address[1]
    casos = [caso_estrutura, caso_atualizar_mantem_icone, caso_meta_viewport, caso_computador, caso_celular,
             caso_item_escondido, caso_rolar_ate_o_fim, caso_janela_sobre_rodape, caso_teclado_esconde_rodape, caso_safe_area]
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for caso in casos:
            caso(browser, url)
        browser.close()
    print('ok: %d casos de layout passaram' % len(casos))


if __name__ == '__main__':
    main()
