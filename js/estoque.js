/* =========================================================
   Stockflow · js/estoque.js
   Funcionalidades EXCLUSIVAS da página Estoque (estoque.html).
   O tema e as chaves de canais ficam em tema.js e canais.js.
   Os PRODUTOS vêm de js/dados.js (compartilhados com o PDV).

   O que este arquivo faz:
   1. Carrega os produtos salvos
   2. Desenha a tabela na tela
   3. Pesquisa e filtro por situação do estoque
   4. Altera a quantidade (e a situação muda sozinha)
   5. Salva as alterações e mostra uma mensagem
   6. Atualiza a tabela quando o PDV vende algo
   ========================================================= */

/* ---------- 1. DADOS ---------- */

// Abaixo desta quantidade o produto é considerado "Estoque baixo"
const LIMITE_ESTOQUE_BAIXO = 10;

/* "produtos" é a lista mostrada na tela. Cada produto ganha um campo
   extra só aqui, "quantidadeSalva": o último valor confirmado no botão
   "Salvar Alterações". Se quantidade for diferente de quantidadeSalva,
   o produto tem uma alteração ainda não salva. */
let produtos = [];

function carregarDaMemoria() {
  produtos = carregarProdutos().map(function (produto) {
    return Object.assign({}, produto, { quantidadeSalva: produto.quantidade });
  });
}

// Logotipo de cada canal (os desenhos estão no sprite SVG do estoque.html)
const logosCanais = {
  loja:    { nome: "Loja Física",   simbolo: "#l-loja" },
  shopee:  { nome: "Shopee",        simbolo: "#l-shopee" },
  mercado: { nome: "Mercado Livre", simbolo: "#l-mercado" },
  amazon:  { nome: "Amazon",        simbolo: "#l-amazon" }
};

/* Canal pedido no endereço da página (ex.: estoque.html?canal=shopee).
   É assim que o botão "Ver produtos" da página E-commerces filtra a lista.
   Se o valor não for um canal conhecido, o filtro é ignorado. */
const canalPedido = new URLSearchParams(window.location.search).get("canal");
const canalFiltrado = CANAIS_VENDA.indexOf(canalPedido) !== -1 ? canalPedido : null;

/* ---------- Elementos da página ---------- */
const listaProdutos = document.getElementById("listaProdutos");
const campoBusca = document.getElementById("campoBusca");
const filtroSituacao = document.getElementById("filtroSituacao");
const botaoSalvar = document.getElementById("botaoSalvar");

/* ---------- 2. DESENHAR A TABELA ---------- */

// Devolve "bom" ou "baixo" de acordo com a quantidade
function calcularSituacao(quantidade) {
  return quantidade < LIMITE_ESTOQUE_BAIXO ? "baixo" : "bom";
}

// Texto da etiqueta de situação
function textoSituacao(situacao) {
  return situacao === "bom" ? "Bom estoque" : "Estoque baixo";
}

// "1 unidade" / "22 unidades"
function textoUnidades(quantidade) {
  return quantidade === 1 ? "unidade" : "unidades";
}

// "1 produto cadastrado" / "5 produtos cadastrados"
function atualizarTotal() {
  const total = produtos.length;
  document.getElementById("totalProdutos").textContent =
    total + (total === 1 ? " produto cadastrado" : " produtos cadastrados");
}

// Monta o HTML de uma linha da tabela
function criarLinha(produto) {
  const situacao = calcularSituacao(produto.quantidade);

  // Um logotipo para cada canal em que o produto está vinculado
  let logos = "";
  produto.canais.forEach(function (canal) {
    const info = logosCanais[canal];
    logos += '<span class="canal__logo" title="' + info.nome + '">' +
             '<svg class="logo-svg"><use href="' + info.simbolo + '"/></svg></span>';
  });

  // Foto: se o produto tiver "imagem", mostra a imagem. Senão, mostra
  // o quadrado colorido de exemplo (espaço reservado para a foto futura).
  const foto = produto.imagem
    ? '<img class="foto" src="' + produto.imagem + '" alt="Foto de ' + produto.nome + '">'
    : '<div class="foto foto--' + produto.foto + '" role="img" aria-label="Espaço para a foto de ' + produto.nome + '"></div>';

  return '<tr data-id="' + produto.id + '">' +
    '<td>' + foto + '</td>' +
    '<td class="col-produto">' + produto.nome + '</td>' +
    '<td>' + produto.categoria + '</td>' +
    '<td><div class="qtd">' +
      '<input class="campo-qtd" type="number" min="0" max="9999" value="' + produto.quantidade + '" aria-label="Quantidade de ' + produto.nome + '">' +
      '<span class="unidades">' + textoUnidades(produto.quantidade) + '</span>' +
    '</div></td>' +
    '<td><div class="canais-vinculados">' + logos + '</div></td>' +
    '<td><span class="situacao situacao--' + situacao + '">' + textoSituacao(situacao) + '</span></td>' +
  '</tr>';
}

// Desenha só os produtos que passam na busca E no filtro de situação
function mostrarProdutos() {
  const busca = normalizarTexto(campoBusca.value);  // normalizarTexto vem do dados.js
  const filtro = filtroSituacao.value;              // "todos", "bom" ou "baixo"

  const visiveis = produtos.filter(function (produto) {
    const combinaNome = normalizarTexto(produto.nome).includes(busca);
    const combinaSituacao = (filtro === "todos") || (calcularSituacao(produto.quantidade) === filtro);
    const combinaCanal = !canalFiltrado || produto.canais.indexOf(canalFiltrado) !== -1;
    return combinaNome && combinaSituacao && combinaCanal;
  });

  if (visiveis.length === 0) {
    const vazio = produtos.length === 0 ? "Nenhum produto cadastrado ainda." : "Nenhum produto encontrado.";
    listaProdutos.innerHTML = '<tr><td class="vazio" colspan="6">' + vazio + '</td></tr>';
    return;
  }

  listaProdutos.innerHTML = visiveis.map(criarLinha).join("");
}

/* ---------- 3. PESQUISA E FILTRO ---------- */
campoBusca.addEventListener("input", mostrarProdutos);        // a cada letra digitada
filtroSituacao.addEventListener("change", mostrarProdutos);   // ao escolher outra opção

/* ---------- 4. ALTERAR A QUANTIDADE ----------
   Um único "ouvinte" na tabela inteira (delegação de eventos):
   assim não precisamos criar um evento para cada campo. */

// Acha o produto da linha onde aconteceu o evento
function produtoDaLinha(elemento) {
  const id = Number(elemento.closest("tr").dataset.id);
  return produtos.find(function (p) { return p.id === id; });
}

// Enquanto digita: atualiza o produto e a etiqueta de situação daquela linha.
// A linha NÃO é redesenhada, para o campo não perder o foco.
listaProdutos.addEventListener("input", function (evento) {
  if (!evento.target.classList.contains("campo-qtd")) return;

  const linha = evento.target.closest("tr");
  const produto = produtoDaLinha(evento.target);

  // Campo vazio ou negativo vira 0
  const quantidade = Math.max(0, parseInt(evento.target.value, 10) || 0);
  produto.quantidade = quantidade;

  // Atualiza a situação automaticamente
  const situacao = calcularSituacao(quantidade);
  const etiqueta = linha.querySelector(".situacao");
  etiqueta.className = "situacao situacao--" + situacao;
  etiqueta.textContent = textoSituacao(situacao);
  linha.querySelector(".unidades").textContent = textoUnidades(quantidade);
});

// Ao sair do campo: arruma o valor mostrado (ex.: "" vira 0, "-3" vira 0)
listaProdutos.addEventListener("change", function (evento) {
  if (!evento.target.classList.contains("campo-qtd")) return;
  evento.target.value = produtoDaLinha(evento.target).quantidade;
});

/* ---------- 5. SALVAR ALTERAÇÕES ---------- */

// Junta nomes em uma frase: "Shopee, Mercado Livre e Amazon"
function listaEmTexto(nomes) {
  if (nomes.length <= 1) return nomes.join("");
  return nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1];
}

botaoSalvar.addEventListener("click", function () {
  // Quais produtos tiveram a quantidade alterada desde o último "Salvar"?
  const alterados = produtos.filter(function (p) { return p.quantidade !== p.quantidadeSalva; });

  if (alterados.length === 0) {
    mostrarMensagem("Nenhuma alteração para salvar.", "aviso");
    return;
  }

  // Grava no localStorage (assim o PDV e o resto do sistema enxergam o novo estoque)
  const gravou = definirQuantidades(alterados.map(function (p) {
    return { id: p.id, quantidade: p.quantidade };
  }));
  if (!gravou) {
    mostrarMensagem("Não foi possível salvar neste navegador.", "aviso");
    return;
  }

  // Quais canais estão marcados em "Sincronizar alterações"?
  const marcados = document.querySelectorAll(".sync-opcao input:checked");
  const canais = Array.from(marcados).map(function (caixa) { return caixa.value; });
  const chavesMarcadas = Array.from(marcados).map(function (caixa) { return caixa.dataset.canal; });

  // Registra a sincronização (a página E-commerces mostra o resultado):
  // canais marcados e ativos recebem o estoque; os outros ficam "pendentes"
  aplicarSincronizacao(alterados, chavesMarcadas);
  const estadoCanais = carregarCanais();
  const pausados = chavesMarcadas.filter(function (canal) { return !estadoCanais[canal].ativo; });

  // Confirma as quantidades e redesenha a tabela com os dados atualizados
  alterados.forEach(function (p) { p.quantidadeSalva = p.quantidade; });
  mostrarProdutos();

  // Mensagem de confirmação
  let texto = alterados.length === 1
    ? "Alterações salvas! 1 produto atualizado. "
    : "Alterações salvas! " + alterados.length + " produtos atualizados. ";
  texto += canais.length > 0
    ? "Estoque sincronizado com " + listaEmTexto(canais) + "."
    : "Nenhum canal foi marcado: só o estoque da loja foi atualizado.";
  if (pausados.length > 0) {
    texto += " Canal pausado não recebe atualização: " + listaEmTexto(pausados.map(function (c) { return NOMES_CANAIS[c]; })) + ".";
  }
  mostrarMensagem(texto);
});

/* ---------- 6. ACOMPANHAR VENDAS FEITAS NO PDV ----------
   Quando o PDV dá baixa, o localStorage muda. Esta função relê os
   dados e atualiza a tabela. Se o usuário estiver no meio de uma
   edição ainda não salva, essa edição é mantida. */
function sincronizarComArmazenamento() {
  const guardados = carregarProdutos();

  produtos = guardados.map(function (guardado) {
    const local = produtos.find(function (p) { return p.id === guardado.id; });
    const emEdicao = local && local.quantidade !== local.quantidadeSalva;
    return Object.assign({}, guardado, {
      quantidade: emEdicao ? local.quantidade : guardado.quantidade,
      quantidadeSalva: guardado.quantidade
    });
  });

  atualizarTotal();
  mostrarProdutos();
}

// Outra aba do navegador mexeu nos produtos
window.addEventListener("storage", function (evento) {
  if (evento.key === CHAVE_PRODUTOS) sincronizarComArmazenamento();
});

// O usuário voltou para esta página pelo botão "Voltar" do navegador
window.addEventListener("pageshow", function (evento) {
  if (evento.persisted) sincronizarComArmazenamento();
});

/* ---------- INÍCIO ---------- */
if (canalFiltrado) {
  document.getElementById("nomeCanalFiltro").textContent = NOMES_CANAIS[canalFiltrado];
  document.getElementById("filtroCanal").hidden = false;
}
carregarDaMemoria();
atualizarTotal();
mostrarProdutos();