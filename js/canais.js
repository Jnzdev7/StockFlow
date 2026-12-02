/* =========================================================
   StockFlow · js/canais.js
   Chaves dos canais de venda (Loja Física, Shopee, Mercado
   Livre e Amazon). Por enquanto é só visual: nada é salvo.

   O cabeçalho (pílula "Todos os Canais Ativos") existe em
   todas as páginas; já os cartões de canal e o "Pausar"
   existem só na página Início. Por isso cada elemento é
   conferido antes de ser usado.
   ========================================================= */

const chavesCanais = document.querySelectorAll(".chave-canal"); // chaves dos cartões
const chaveTodos = document.getElementById("chaveTodos");       // pílula do cabeçalho
const chavePausar = document.getElementById("chavePausar");     // "Pausar Todos os Canais"
const contagemCanais = document.getElementById("contagemCanais");
const textoPausar = document.getElementById("textoPausar");
const textoPilula = document.getElementById("textoPilula");

// Liga ou desliga todos os canais de uma vez
function definirTodos(ligado) {
  chavesCanais.forEach(function (chave) {
    chave.checked = ligado;
  });
  atualizarCanais();
}

// Atualiza textos, cores e contadores conforme o estado das chaves
function atualizarCanais() {
  let ativos = 0;

  chavesCanais.forEach(function (chave) {
    const cartao = chave.closest(".canal");
    const estado = cartao.querySelector(".canal__estado");
    const descricao = cartao.querySelector(".canal__info small");

    if (chave.checked) {
      ativos++;
      cartao.classList.remove("pausado");
      estado.textContent = "ON";
      descricao.textContent = "Vendas e sincronização ativas";
    } else {
      cartao.classList.add("pausado");
      estado.textContent = "OFF";
      descricao.textContent = "Vendas e sincronização pausadas";
    }
  });

  const total = chavesCanais.length;

  // Texto "X de 4 canais estão ativos agora."
  if (contagemCanais) {
    contagemCanais.textContent =
      ativos + " de " + total + " canais " + (ativos === 1 ? "está ativo" : "estão ativos") + " agora.";
  }

  // Pílula do cabeçalho
  let texto = "Todos os Canais Ativos";
  if (ativos === 0) texto = "Nenhum Canal Ativo";
  else if (ativos < total) texto = ativos + (ativos === 1 ? " Canal Ativo" : " Canais Ativos");
  textoPilula.textContent = texto;
  chaveTodos.checked = (ativos === total);

  // Chave "Pausar todos": fica ligada só quando nenhum canal está ativo
  if (chavePausar) {
    chavePausar.checked = (ativos === 0);
    textoPausar.textContent = ativos === 0 ? "Todos os canais pausados" : "Operação normal";
  }
}

// Cada chave de canal chama a atualização quando é clicada
chavesCanais.forEach(function (chave) {
  chave.addEventListener("change", atualizarCanais);
});

// Pílula do cabeçalho: ligada = todos ativos, desligada = todos pausados.
// (Em páginas sem os cartões, só o visual da pílula muda.)
chaveTodos.addEventListener("change", function () {
  if (chavesCanais.length > 0) {
    definirTodos(chaveTodos.checked);
  } else {
    textoPilula.textContent = chaveTodos.checked ? "Todos os Canais Ativos" : "Nenhum Canal Ativo";
  }
});

// "Pausar todos": ligada = pausa tudo, desligada = reativa tudo
if (chavePausar) {
  chavePausar.addEventListener("change", function () {
    definirTodos(!chavePausar.checked);
  });
}

// Estado inicial (só quando há cartões de canal na página)
if (chavesCanais.length > 0) {
  atualizarCanais();
}