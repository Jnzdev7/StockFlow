/* =========================================================
   Stockflow · js/estoque.js
   Funcionalidades da página Estoque.
   ========================================================= */

const LIMITE_ESTOQUE_BAIXO = 10;

let produtos = [];

function carregarDaMemoria() {
  produtos = carregarProdutos().map(function (produto) {
    return Object.assign({}, produto, {
      quantidadeSalva: produto.quantidade
    });
  });
}

const logosCanais = {
  loja: { nome: "Loja Física", simbolo: "#l-loja" },
  shopee: { nome: "Shopee", simbolo: "#l-shopee" },
  mercado: { nome: "Mercado Livre", simbolo: "#l-mercado" },
  amazon: { nome: "Amazon", simbolo: "#l-amazon" }
};

const canalPedido = new URLSearchParams(window.location.search).get("canal");

const canalFiltrado =
  CANAIS_VENDA.indexOf(canalPedido) !== -1
    ? canalPedido
    : null;

const listaProdutos = document.getElementById("listaProdutos");
const campoBusca = document.getElementById("campoBusca");
const filtroSituacao = document.getElementById("filtroSituacao");
const botaoSalvar = document.getElementById("botaoSalvar");

function calcularSituacao(quantidade) {
  return quantidade < LIMITE_ESTOQUE_BAIXO ? "baixo" : "bom";
}

function textoSituacao(situacao) {
  return situacao === "bom" ? "Bom estoque" : "Estoque baixo";
}

function textoUnidades(quantidade) {
  return quantidade === 1 ? "unidade" : "unidades";
}

function atualizarTotal() {
  const total = produtos.length;

  document.getElementById("totalProdutos").textContent =
    total + (total === 1 ? " produto cadastrado" : " produtos cadastrados");
}

/* Evita que nomes ou categorias sejam interpretados como HTML. */
function escaparHtml(texto) {
  return String(texto).replace(/[&<>"']/g, function (letra) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[letra];
  });
}

/* ---------- DESENHAR A TABELA ---------- */

function criarLinha(produto) {
  const situacao = calcularSituacao(produto.quantidade);

  let logos = "";

  (produto.canais || []).forEach(function (canal) {
    const info = logosCanais[canal];

    if (!info) return;

    logos +=
      '<span class="canal__logo" title="' + info.nome + '">' +
      '<svg class="logo-svg"><use href="' + info.simbolo + '"/></svg>' +
      '</span>';
  });

  const caminhoImagem = produto.imagem
    ? produto.imagem.replace(/^img\//, "../img/")
    : null;

  const foto = caminhoImagem
    ? '<img class="foto" src="' + escaparHtml(caminhoImagem) +
      '" alt="Foto de ' + escaparHtml(produto.nome) + '">'
    : '<div class="foto foto--' + (produto.foto || 1) +
      '" role="img" aria-label="Foto de ' +
      escaparHtml(produto.nome) + '"></div>';

  return (
    '<tr class="linha-produto" data-id="' + produto.id +
      '" tabindex="0" aria-haspopup="dialog">' +

      '<td>' + foto + '</td>' +

      '<td class="col-produto">' +
        escaparHtml(produto.nome) +
      '</td>' +

      '<td>' +
        escaparHtml(produto.categoria || "") +
      '</td>' +

      '<td>' +
        '<div class="qtd">' +
          '<input class="campo-qtd" type="number" min="0" max="9999" value="' +
            produto.quantidade +
            '" aria-label="Quantidade de ' +
            escaparHtml(produto.nome) + '">' +
          '<span class="unidades">' +
            textoUnidades(produto.quantidade) +
          '</span>' +
        '</div>' +
      '</td>' +

      '<td><div class="canais-vinculados">' + logos + '</div></td>' +

      '<td>' +
        '<span class="situacao situacao--' + situacao + '">' +
          textoSituacao(situacao) +
        '</span>' +
      '</td>' +

    '</tr>'
  );
}

function mostrarProdutos() {
  const busca = normalizarTexto(campoBusca.value);
  const filtro = filtroSituacao.value;

  const visiveis = produtos.filter(function (produto) {
    const combinaNome =
      normalizarTexto(produto.nome).includes(busca);

    const combinaSituacao =
      filtro === "todos" ||
      calcularSituacao(produto.quantidade) === filtro;

    const combinaCanal =
      !canalFiltrado ||
      (produto.canais || []).indexOf(canalFiltrado) !== -1;

    return combinaNome && combinaSituacao && combinaCanal;
  });

  if (visiveis.length === 0) {
    const vazio = produtos.length === 0
      ? "Nenhum produto cadastrado ainda."
      : "Nenhum produto encontrado.";

    listaProdutos.innerHTML =
      '<tr><td class="vazio" colspan="6">' + vazio + '</td></tr>';

    return;
  }

  listaProdutos.innerHTML = visiveis.map(criarLinha).join("");
}

campoBusca.addEventListener("input", mostrarProdutos);
filtroSituacao.addEventListener("change", mostrarProdutos);

/* ---------- ALTERAR QUANTIDADE ---------- */

function produtoDaLinha(elemento) {
  const linha = elemento.closest("tr");
  if (!linha) return null;

  const id = Number(linha.dataset.id);

  return produtos.find(function (produto) {
    return produto.id === id;
  });
}

listaProdutos.addEventListener("input", function (evento) {
  if (!evento.target.classList.contains("campo-qtd")) return;

  const linha = evento.target.closest("tr");
  const produto = produtoDaLinha(evento.target);

  if (!produto) return;

  const quantidade = Math.max(
    0,
    parseInt(evento.target.value, 10) || 0
  );

  produto.quantidade = quantidade;

  const situacao = calcularSituacao(quantidade);
  const etiqueta = linha.querySelector(".situacao");

  etiqueta.className = "situacao situacao--" + situacao;
  etiqueta.textContent = textoSituacao(situacao);

  linha.querySelector(".unidades").textContent =
    textoUnidades(quantidade);
});

listaProdutos.addEventListener("change", function (evento) {
  if (!evento.target.classList.contains("campo-qtd")) return;

  const produto = produtoDaLinha(evento.target);

  if (produto) {
    evento.target.value = produto.quantidade;
  }
});

/* Se uma foto não for encontrada, mantém o espaço reservado. */
listaProdutos.addEventListener("error", function (evento) {
  const imagem = evento.target;

  if (!imagem.classList || !imagem.classList.contains("foto")) {
    return;
  }

  const produto = produtoDaLinha(imagem);
  const numeroFoto = produto && produto.foto ? produto.foto : 1;

  imagem.outerHTML =
    '<div class="foto foto--' + numeroFoto +
    '" role="img" aria-label="Foto indisponível"></div>';
}, true);

/* ---------- SALVAR QUANTIDADES ---------- */

function listaEmTexto(nomes) {
  if (nomes.length <= 1) return nomes.join("");

  return nomes.slice(0, -1).join(", ") +
    " e " +
    nomes[nomes.length - 1];
}

botaoSalvar.addEventListener("click", function () {
  const alterados = produtos.filter(function (produto) {
    return produto.quantidade !== produto.quantidadeSalva;
  });

  if (alterados.length === 0) {
    mostrarMensagem("Nenhuma alteração para salvar.", "aviso");
    return;
  }

  const gravou = definirQuantidades(
    alterados.map(function (produto) {
      return {
        id: produto.id,
        quantidade: produto.quantidade
      };
    })
  );

  if (!gravou) {
    mostrarMensagem(
      "Não foi possível salvar neste navegador.",
      "aviso"
    );
    return;
  }

  const marcados = document.querySelectorAll(
    ".sync-opcao input:checked"
  );

  const canais = Array.from(marcados).map(function (caixa) {
    return caixa.value;
  });

  const chavesMarcadas = Array.from(marcados).map(function (caixa) {
    return caixa.dataset.canal;
  });

  aplicarSincronizacao(alterados, chavesMarcadas);

  const estadoCanais = carregarCanais();

  const pausados = chavesMarcadas.filter(function (canal) {
    return !estadoCanais[canal].ativo;
  });

  alterados.forEach(function (produto) {
    produto.quantidadeSalva = produto.quantidade;
  });

  mostrarProdutos();

  let texto = alterados.length === 1
    ? "Alterações salvas! 1 produto atualizado. "
    : "Alterações salvas! " + alterados.length +
      " produtos atualizados. ";

  texto += canais.length > 0
    ? "Estoque sincronizado com " + listaEmTexto(canais) + "."
    : "Nenhum canal foi marcado: só o estoque da loja foi atualizado.";

  if (pausados.length > 0) {
    texto += " Canal pausado não recebe atualização: " +
      listaEmTexto(pausados.map(function (canal) {
        return NOMES_CANAIS[canal];
      })) + ".";
  }

  mostrarMensagem(texto);
});

/* ---------- ACOMPANHAR ALTERAÇÕES DO PDV ---------- */

function sincronizarComArmazenamento() {
  const guardados = carregarProdutos();

  produtos = guardados.map(function (guardado) {
    const local = produtos.find(function (produto) {
      return produto.id === guardado.id;
    });

    const emEdicao =
      local &&
      local.quantidade !== local.quantidadeSalva;

    return Object.assign({}, guardado, {
      quantidade: emEdicao
        ? local.quantidade
        : guardado.quantidade,

      quantidadeSalva: guardado.quantidade
    });
  });

  atualizarTotal();
  mostrarProdutos();
}

window.addEventListener("storage", function (evento) {
  if (evento.key === CHAVE_PRODUTOS) {
    sincronizarComArmazenamento();
  }
});

window.addEventListener("pageshow", function (evento) {
  if (evento.persisted) {
    sincronizarComArmazenamento();
  }
});

/* ---------- PAINEL DE EDIÇÃO RÁPIDA ---------- */

const ICONE_FECHAR =
  '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">' +
  '<path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

const ICONE_LINK =
  '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">' +
  '<path d="M9 17H7A5 5 0 0 1 7 7h2"/>' +
  '<path d="M15 7h2a5 5 0 1 1 0 10h-2"/>' +
  '<path d="M8 12h8"/></svg>';

const ICONE_CHECK =
  '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">' +
  '<path d="M20 6 9 17l-5-5"/></svg>';

let painelFundo = null;
let painelCaixa = null;
let painelProduto = null;
let painelFocoAnterior = null;

function noPainel(seletor) {
  return painelCaixa.querySelector(seletor);
}

function criarPainel() {
  painelFundo = document.createElement("div");
  painelFundo.className = "painel-fundo";

  painelCaixa = document.createElement("aside");
  painelCaixa.className = "painel-produto";
  painelCaixa.setAttribute("role", "dialog");
  painelCaixa.setAttribute("aria-modal", "true");
  painelCaixa.setAttribute("aria-labelledby", "painelTitulo");
  painelCaixa.setAttribute("aria-hidden", "true");

  let canaisHtml = "";

  CANAIS_VENDA.forEach(function (canal) {
    canaisHtml +=
      '<label class="painel-canal">' +
        '<span class="painel-canal__logo">' +
          '<svg class="logo-svg"><use href="' +
            logosCanais[canal].simbolo + '"/></svg>' +
        '</span>' +
        '<span class="painel-canal__texto">' +
          '<strong>' + logosCanais[canal].nome + '</strong>' +
          '<small>Não vinculado</small>' +
        '</span>' +
        '<input type="checkbox" class="painel-chave" data-canal="' +
          canal + '">' +
        '<span class="painel-chave__visual"></span>' +
      '</label>';
  });

  painelCaixa.innerHTML =
    '<div class="painel-conteudo">' +

      '<header class="painel-topo">' +
        '<div>' +
          '<span class="rotulo">Edição rápida</span>' +
          '<h2 id="painelTitulo">Detalhes do Produto</h2>' +
        '</div>' +
        '<button type="button" class="painel-fechar" data-fechar ' +
          'aria-label="Fechar painel">' + ICONE_FECHAR + '</button>' +
      '</header>' +

      '<section class="painel-resumo">' +
        '<div class="painel-foto" data-foto></div>' +
        '<div class="painel-resumo__texto">' +
          '<span class="painel-status" data-status>Produto ativo</span>' +
          '<h3 data-nome></h3>' +
          '<span class="painel-sku" data-sku></span>' +
        '</div>' +
      '</section>' +

      '<form data-formulario novalidate>' +

        '<label class="painel-rotulo" for="painelDescricao">' +
          'Descrição da Roupa' +
        '</label>' +
        '<textarea class="painel-descricao" id="painelDescricao" ' +
          'maxlength="1000"></textarea>' +

        '<label class="painel-rotulo" for="painelPreco">' +
          'Preço de Venda (R$)' +
        '</label>' +
        '<div class="painel-preco">' +
          '<span>R$</span>' +
          '<input id="painelPreco" type="text" inputmode="decimal" ' +
            'autocomplete="off" placeholder="0,00">' +
        '</div>' +

        '<p class="painel-erro" data-erro-preco role="alert" hidden></p>' +

        '<span class="painel-rotulo" id="painelRotuloCanais">' +
          'Canais de venda vinculados' +
        '</span>' +

        '<div class="painel-canais" role="group" ' +
          'aria-labelledby="painelRotuloCanais">' +
          canaisHtml +
        '</div>' +

        '<p class="painel-aviso">' +
          ICONE_LINK +
          'Preço, descrição e canais serão sincronizados em conjunto.' +
        '</p>' +

        '<p class="painel-erro" data-erro-geral role="alert" hidden></p>' +

        '<button type="submit" class="painel-salvar">' +
          ICONE_CHECK +
          'Salvar e Relançar nas Lojas' +
        '</button>' +

      '</form>' +
    '</div>';

  document.body.appendChild(painelFundo);
  document.body.appendChild(painelCaixa);

  noPainel("[data-fechar]").addEventListener("click", fecharPainel);
  painelFundo.addEventListener("click", fecharPainel);

  document.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape" && painelProduto) {
      fecharPainel();
    }
  });

  painelCaixa.addEventListener("keydown", function (evento) {
    if (evento.key !== "Tab") return;

    const focaveis = painelCaixa.querySelectorAll(
      'button, textarea, input:not([type="hidden"]), [href]'
    );

    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];

    if (evento.shiftKey && document.activeElement === primeiro) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primeiro.focus();
    }
  });

  painelCaixa.querySelectorAll(".painel-chave").forEach(function (chave) {
    chave.addEventListener("change", atualizarEstadoDoPainel);
  });

  noPainel("#painelPreco").addEventListener("input", function () {
    mostrarErroDoPainel("preco", "");
  });

  noPainel("[data-formulario]").addEventListener(
    "submit",
    salvarPainel
  );
}

function mostrarErroDoPainel(onde, texto) {
  const elemento = noPainel(
    onde === "preco"
      ? "[data-erro-preco]"
      : "[data-erro-geral]"
  );

  elemento.textContent = texto;
  elemento.hidden = texto === "";

  if (onde === "preco") {
    noPainel(".painel-preco").classList.toggle(
      "painel-preco--erro",
      texto !== ""
    );
  }
}

function atualizarEstadoDoPainel() {
  let vinculados = 0;

  painelCaixa.querySelectorAll(".painel-canal").forEach(function (cartao) {
    const ligado = cartao.querySelector(".painel-chave").checked;

    cartao.querySelector("small").textContent =
      ligado ? "Vinculado" : "Não vinculado";

    if (ligado) vinculados++;
  });

  const status = noPainel("[data-status]");

  status.textContent =
    vinculados > 0 ? "Produto ativo" : "Produto inativo";

  status.classList.toggle(
    "painel-status--inativo",
    vinculados === 0
  );
}

function abrirPainel(id) {
  const produto = produtos.find(function (item) {
    return item.id === id;
  });

  if (!produto) return;

  painelProduto = produto;
  painelFocoAnterior = document.activeElement;

  const foto = noPainel("[data-foto]");
  foto.innerHTML = "";

  const caminhoImagem = produto.imagem
    ? produto.imagem.replace(/^img\//, "../img/")
    : null;

  if (caminhoImagem) {
    const imagem = document.createElement("img");
    imagem.src = caminhoImagem;
    imagem.alt = "Foto de " + produto.nome;

    imagem.onerror = function () {
      const exemplo = document.createElement("div");
      exemplo.className = "foto foto--" + (produto.foto || 1);
      foto.innerHTML = "";
      foto.appendChild(exemplo);
    };

    foto.appendChild(imagem);
  } else {
    const exemplo = document.createElement("div");
    exemplo.className = "foto foto--" + (produto.foto || 1);
    foto.appendChild(exemplo);
  }

  noPainel("[data-nome]").textContent = produto.nome;
  noPainel("[data-sku]").textContent = obterSku(produto);

  noPainel("#painelDescricao").value = produto.descricao || "";

  noPainel("#painelPreco").value =
    typeof produto.preco === "number"
      ? String(produto.preco).replace(".", ",")
      : "";

  mostrarErroDoPainel("preco", "");
  mostrarErroDoPainel("geral", "");

  painelCaixa.querySelectorAll(".painel-chave").forEach(function (chave) {
    chave.checked =
      (produto.canais || []).indexOf(chave.dataset.canal) !== -1;
  });

  atualizarEstadoDoPainel();
  painelCaixa.scrollTop = 0;

  document.body.style.paddingRight =
    (window.innerWidth - document.documentElement.clientWidth) + "px";

  document.documentElement.classList.add("painel-aberto");

  painelFundo.classList.add("aberto");
  painelCaixa.classList.add("aberto");
  painelCaixa.setAttribute("aria-hidden", "false");

  setTimeout(function () {
    noPainel("[data-fechar]").focus({ preventScroll: true });
  }, 60);
}

function fecharPainel() {
  if (!painelProduto) return;

  const idDoProduto = painelProduto.id;
  painelProduto = null;

  painelFundo.classList.remove("aberto");
  painelCaixa.classList.remove("aberto");
  painelCaixa.setAttribute("aria-hidden", "true");

  document.documentElement.classList.remove("painel-aberto");
  document.body.style.paddingRight = "";

  const linha = listaProdutos.querySelector(
    'tr[data-id="' + idDoProduto + '"]'
  );

  if (linha) {
    linha.focus({ preventScroll: true });
  } else if (painelFocoAnterior) {
    painelFocoAnterior.focus();
  }
}

function salvarPainel(evento) {
  evento.preventDefault();

  if (!painelProduto) return;

  const canais = Array.from(
    painelCaixa.querySelectorAll(".painel-chave:checked")
  ).map(function (chave) {
    return chave.dataset.canal;
  });

  const resultado = salvarEdicaoProduto(painelProduto.id, {
    descricao: noPainel("#painelDescricao").value,
    preco: noPainel("#painelPreco").value,
    canais: canais
  });

  if (!resultado.ok) {
    if (resultado.erro.toLowerCase().indexOf("preço") !== -1) {
      mostrarErroDoPainel("preco", resultado.erro);
      noPainel("#painelPreco").focus();
    } else {
      mostrarErroDoPainel("geral", resultado.erro);
    }

    return;
  }

  const local = produtos.find(function (produto) {
    return produto.id === painelProduto.id;
  });

  local.preco = resultado.produto.preco;
  local.descricao = resultado.produto.descricao;
  local.canais = resultado.produto.canais;
  local.sku = resultado.produto.sku;

  const nome = local.nome;

  const online = local.canais.filter(function (canal) {
    return canal !== "loja";
  });

  fecharPainel();
  mostrarProdutos();

  let texto = '"' + nome +
    '" foi atualizado e salvo neste navegador. ';

  texto += online.length > 0
    ? "Sincronização simulada para " +
      listaEmTexto(online.map(function (canal) {
        return NOMES_CANAIS[canal];
      })) +
      ": nenhum dado foi enviado às plataformas."
    : "O produto não está vinculado a nenhum canal online.";

  if (resultado.pausados.length > 0) {
    texto += " Canal pausado fica pendente: " +
      listaEmTexto(resultado.pausados.map(function (canal) {
        return NOMES_CANAIS[canal];
      })) + ".";
  }

  mostrarMensagem(texto);
}

/* Clique na linha abre o painel.
   Cliques no campo de quantidade não abrem o painel. */
listaProdutos.addEventListener("click", function (evento) {
  if (evento.target.closest("input, button, a, label, select, textarea")) {
    return;
  }

  const linha = evento.target.closest("tr[data-id]");

  if (linha) {
    abrirPainel(Number(linha.dataset.id));
  }
});

listaProdutos.addEventListener("keydown", function (evento) {
  if (
    (evento.key === "Enter" || evento.key === " ") &&
    evento.target.matches("tr[data-id]")
  ) {
    evento.preventDefault();
    abrirPainel(Number(evento.target.dataset.id));
  }
});

/* ---------- INÍCIO ---------- */

if (canalFiltrado) {
  document.getElementById("nomeCanalFiltro").textContent =
    NOMES_CANAIS[canalFiltrado];

  document.getElementById("filtroCanal").hidden = false;
}

criarPainel();
carregarDaMemoria();
atualizarTotal();
mostrarProdutos();