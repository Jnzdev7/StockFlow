/* =========================================================
   Stockflow · js/estoque.js
   Funcionalidades EXCLUSIVAS da página Estoque (estoque.html).
   ========================================================= */

/* ---------- 1. DADOS ---------- */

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
  loja: {
    nome: "Loja Física",
    simbolo: "#l-loja"
  },
  shopee: {
    nome: "Shopee",
    simbolo: "#l-shopee"
  },
  mercado: {
    nome: "Mercado Livre",
    simbolo: "#l-mercado"
  },
  amazon: {
    nome: "Amazon",
    simbolo: "#l-amazon"
  }
};

const canalPedido = new URLSearchParams(window.location.search).get("canal");

const canalFiltrado =
  CANAIS_VENDA.indexOf(canalPedido) !== -1
    ? canalPedido
    : null;

/* ---------- ELEMENTOS DA PÁGINA ---------- */

const listaProdutos = document.getElementById("listaProdutos");
const campoBusca = document.getElementById("campoBusca");
const filtroSituacao = document.getElementById("filtroSituacao");
const botaoSalvar = document.getElementById("botaoSalvar");

/* ---------- 2. DESENHAR A TABELA ---------- */

function calcularSituacao(quantidade) {
  return quantidade < LIMITE_ESTOQUE_BAIXO
    ? "baixo"
    : "bom";
}

function textoSituacao(situacao) {
  return situacao === "bom"
    ? "Bom estoque"
    : "Estoque baixo";
}

function textoUnidades(quantidade) {
  return quantidade === 1
    ? "unidade"
    : "unidades";
}

function atualizarTotal() {
  const total = produtos.length;

  document.getElementById("totalProdutos").textContent =
    total +
    (total === 1
      ? " produto cadastrado"
      : " produtos cadastrados");
}

/* ---------- CRIAR LINHA DO PRODUTO ---------- */

function criarLinha(produto) {
  const situacao = calcularSituacao(produto.quantidade);

  let logos = "";

  produto.canais.forEach(function (canal) {
    const info = logosCanais[canal];

    logos +=
      '<span class="canal__logo" title="' + info.nome + '">' +
      '<svg class="logo-svg"><use href="' + info.simbolo + '"/></svg>' +
      '</span>';
  });

  /*
    Se o produto tiver uma imagem cadastrada,
    mostra a foto que está dentro da pasta img.

    Caso não tenha imagem, mantém o espaço reservado.
  */

  const caminhoImagem = produto.imagem
    ? produto.imagem.replace(/^img\//, "../img/")
    : null;

  const foto = caminhoImagem
    ? '<a href="' +
      caminhoImagem +
      '" target="_blank" rel="noopener noreferrer" aria-label="Abrir foto de ' +
      produto.nome +
      '">' +
      '<img class="foto" src="' +
      caminhoImagem +
      '" alt="Foto de ' +
      produto.nome +
      '">' +
      '</a>'
    : '<div class="foto foto--' +
      produto.foto +
      '" role="img" aria-label="Espaço para a foto de ' +
      produto.nome +
      '"></div>';

  return (
    '<tr data-id="' + produto.id + '">' +

      '<td>' +
        foto +
      '</td>' +

      '<td class="col-produto">' +
        produto.nome +
      '</td>' +

      '<td>' +
        produto.categoria +
      '</td>' +

      '<td>' +
        '<div class="qtd">' +
          '<input class="campo-qtd" type="number" min="0" max="9999" value="' +
          produto.quantidade +
          '" aria-label="Quantidade de ' +
          produto.nome +
          '">' +

          '<span class="unidades">' +
            textoUnidades(produto.quantidade) +
          '</span>' +
        '</div>' +
      '</td>' +

      '<td>' +
        '<div class="canais-vinculados">' +
          logos +
        '</div>' +
      '</td>' +

      '<td>' +
        '<span class="situacao situacao--' +
          situacao +
        '">' +
          textoSituacao(situacao) +
        '</span>' +
      '</td>' +

    '</tr>'
  );
}

/* ---------- MOSTRAR PRODUTOS ---------- */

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
      produto.canais.indexOf(canalFiltrado) !== -1;

    return combinaNome && combinaSituacao && combinaCanal;
  });

  if (visiveis.length === 0) {
    const vazio = produtos.length === 0
      ? "Nenhum produto cadastrado ainda."
      : "Nenhum produto encontrado.";

    listaProdutos.innerHTML =
      '<tr><td class="vazio" colspan="6">' +
      vazio +
      '</td></tr>';

    return;
  }

  listaProdutos.innerHTML = visiveis.map(criarLinha).join("");
}

/* ---------- 3. PESQUISA E FILTRO ---------- */

campoBusca.addEventListener("input", mostrarProdutos);

filtroSituacao.addEventListener("change", mostrarProdutos);

/* ---------- 4. ALTERAR A QUANTIDADE ---------- */

function produtoDaLinha(elemento) {
  const id = Number(elemento.closest("tr").dataset.id);

  return produtos.find(function (p) {
    return p.id === id;
  });
}

/* ---------- TRATAR ERRO NAS IMAGENS ---------- */

/*
  Se o caminho da imagem estiver errado ou o arquivo não existir,
  mantém o espaço reservado para a foto do produto.
*/

listaProdutos.addEventListener("error", function (evento) {
  const imagem = evento.target;

  if (
    !imagem.classList ||
    !imagem.classList.contains("foto")
  ) {
    return;
  }

  const produto = produtoDaLinha(imagem);

  const numeroFoto =
    produto && produto.foto
      ? produto.foto
      : 1;

  imagem.outerHTML =
    '<div class="foto foto--' +
    numeroFoto +
    '" role="img" aria-label="Foto indisponível"></div>';

}, true);

/* ---------- ALTERAÇÃO DO ESTOQUE ---------- */

listaProdutos.addEventListener("input", function (evento) {
  if (!evento.target.classList.contains("campo-qtd")) {
    return;
  }

  const linha = evento.target.closest("tr");
  const produto = produtoDaLinha(evento.target);

  const quantidade = Math.max(
    0,
    parseInt(evento.target.value, 10) || 0
  );

  produto.quantidade = quantidade;

  const situacao = calcularSituacao(quantidade);

  const etiqueta = linha.querySelector(".situacao");

  etiqueta.className =
    "situacao situacao--" + situacao;

  etiqueta.textContent =
    textoSituacao(situacao);

  linha.querySelector(".unidades").textContent =
    textoUnidades(quantidade);
});

/* ---------- CORRIGIR VALOR AO SAIR DO CAMPO ---------- */

listaProdutos.addEventListener("change", function (evento) {
  if (!evento.target.classList.contains("campo-qtd")) {
    return;
  }

  evento.target.value =
    produtoDaLinha(evento.target).quantidade;
});

/* ---------- 5. SALVAR ALTERAÇÕES ---------- */

function listaEmTexto(nomes) {
  if (nomes.length <= 1) {
    return nomes.join("");
  }

  return nomes.slice(0, -1).join(", ") +
    " e " +
    nomes[nomes.length - 1];
}

botaoSalvar.addEventListener("click", function () {

  const alterados = produtos.filter(function (p) {
    return p.quantidade !== p.quantidadeSalva;
  });

  if (alterados.length === 0) {
    mostrarMensagem(
      "Nenhuma alteração para salvar.",
      "aviso"
    );

    return;
  }

  const gravou = definirQuantidades(
    alterados.map(function (p) {
      return {
        id: p.id,
        quantidade: p.quantidade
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

  aplicarSincronizacao(
    alterados,
    chavesMarcadas
  );

  const estadoCanais = carregarCanais();

  const pausados = chavesMarcadas.filter(function (canal) {
    return !estadoCanais[canal].ativo;
  });

  alterados.forEach(function (p) {
    p.quantidadeSalva = p.quantidade;
  });

  mostrarProdutos();

  let texto = alterados.length === 1
    ? "Alterações salvas! 1 produto atualizado. "
    : "Alterações salvas! " +
      alterados.length +
      " produtos atualizados. ";

  texto += canais.length > 0
    ? "Estoque sincronizado com " +
      listaEmTexto(canais) +
      "."
    : "Nenhum canal foi marcado: só o estoque da loja foi atualizado.";

  if (pausados.length > 0) {
    texto +=
      " Canal pausado não recebe atualização: " +
      listaEmTexto(
        pausados.map(function (c) {
          return NOMES_CANAIS[c];
        })
      ) +
      ".";
  }

  mostrarMensagem(texto);
});

/* ---------- 6. ACOMPANHAR VENDAS DO PDV ---------- */

function sincronizarComArmazenamento() {
  const guardados = carregarProdutos();

  produtos = guardados.map(function (guardado) {
    const local = produtos.find(function (p) {
      return p.id === guardado.id;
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

/* ---------- OUTRA ABA ALTEROU O ESTOQUE ---------- */

window.addEventListener("storage", function (evento) {
  if (evento.key === CHAVE_PRODUTOS) {
    sincronizarComArmazenamento();
  }
});

/* ---------- VOLTAR PARA A PÁGINA ---------- */

window.addEventListener("pageshow", function (evento) {
  if (evento.persisted) {
    sincronizarComArmazenamento();
  }
});

/* ---------- INÍCIO ---------- */

if (canalFiltrado) {
  document.getElementById("nomeCanalFiltro").textContent =
    NOMES_CANAIS[canalFiltrado];

  document.getElementById("filtroCanal").hidden = false;
}

carregarDaMemoria();
atualizarTotal();
mostrarProdutos();