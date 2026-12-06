/* =========================================================
   StockFlow · js/canais.js
   Chaves dos canais de venda (Loja Física, Shopee, Mercado
   Livre e Amazon) e a pílula "Todos os Canais Ativos" do
   cabeçalho.

   O estado (ligado/desligado) agora fica SALVO pelo dados.js,
   então todas as páginas mostram a mesma situação. Por isso:
   >>> carregue o dados.js ANTES deste arquivo <<<

   A pílula existe em todas as páginas; já os cartões de canal
   e o "Pausar todos" existem só na página Início. Por isso cada
   elemento é conferido antes de ser usado.
   ========================================================= */

const chavesCanais = document.querySelectorAll(".chave-canal"); // chaves dos cartões (só no Início)
const chaveTodos = document.getElementById("chaveTodos");       // pílula do cabeçalho
const chavePausar = document.getElementById("chavePausar");     // "Pausar Todos os Canais"
const contagemCanais = document.getElementById("contagemCanais");
const textoPausar = document.getElementById("textoPausar");
const textoPilula = document.getElementById("textoPilula");

const TOTAL_CANAIS = CANAIS_VENDA.length; // 4: loja, shopee, mercado, amazon

/* ---------- Pílula do cabeçalho ---------- */

// Escreve o texto da pílula conforme quantos canais estão ativos
function mostrarPilula(ativos) {
  let texto = "Todos os Canais Ativos";
  if (ativos === 0) texto = "Nenhum Canal Ativo";
  else if (ativos < TOTAL_CANAIS) texto = ativos + (ativos === 1 ? " Canal Ativo" : " Canais Ativos");
  textoPilula.textContent = texto;
  chaveTodos.checked = (ativos === TOTAL_CANAIS);
}

// Conta quantos canais estão ativos no estado salvo
function contarAtivosSalvos() {
  const estado = carregarCanais();
  return CANAIS_VENDA.filter(function (canal) { return estado[canal].ativo; }).length;
}

// Avisa as outras partes da MESMA página (ex.: E-commerces) que algo mudou
function avisarMudanca() {
  document.dispatchEvent(new CustomEvent("canais-alterados"));
}

/* ---------- Cartões da página Início ---------- */

// Lê o estado salvo e coloca nas chaves da tela
function restaurarChaves() {
  const estado = carregarCanais();
  chavesCanais.forEach(function (chave) {
    chave.checked = estado[chave.closest(".canal").dataset.canal].ativo;
  });
}

// Guarda o estado atual das chaves
function salvarChaves() {
  const mapa = {};
  chavesCanais.forEach(function (chave) {
    mapa[chave.closest(".canal").dataset.canal] = chave.checked;
  });
  definirCanaisAtivos(mapa);
  avisarMudanca();
}

// Atualiza textos, cores e contadores conforme o estado das chaves (não salva)
function desenharChavesCanais() {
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

  // Texto "X de 4 canais estão ativos agora."
  if (contagemCanais) {
    contagemCanais.textContent =
      ativos + " de " + TOTAL_CANAIS + " canais " + (ativos === 1 ? "está ativo" : "estão ativos") + " agora.";
  }

  mostrarPilula(ativos);

  // Chave "Pausar todos": fica ligada só quando nenhum canal está ativo
  if (chavePausar) {
    chavePausar.checked = (ativos === 0);
    textoPausar.textContent = ativos === 0 ? "Todos os canais pausados" : "Operação normal";
  }
}

// Desenha e salva (usado quando o usuário mexe em uma chave)
function atualizarCanais() {
  desenharChavesCanais();
  salvarChaves();
}

// Liga ou desliga todos os canais de uma vez
function definirTodos(ligado) {
  if (chavesCanais.length > 0) {
    chavesCanais.forEach(function (chave) { chave.checked = ligado; });
    atualizarCanais();
  } else {
    // Páginas sem cartões: grava direto e só atualiza a pílula
    const mapa = {};
    CANAIS_VENDA.forEach(function (canal) { mapa[canal] = ligado; });
    definirCanaisAtivos(mapa);
    mostrarPilula(contarAtivosSalvos());
    avisarMudanca();
  }
}

/* ---------- Eventos ---------- */
chavesCanais.forEach(function (chave) {
  chave.addEventListener("change", atualizarCanais);
});

// Pílula do cabeçalho: ligada = todos ativos, desligada = todos pausados
chaveTodos.addEventListener("change", function () {
  definirTodos(chaveTodos.checked);
});

// "Pausar todos": ligada = pausa tudo, desligada = reativa tudo
if (chavePausar) {
  chavePausar.addEventListener("change", function () {
    definirTodos(!chavePausar.checked);
  });
}

// Outra aba do navegador mudou os canais: acompanha
window.addEventListener("storage", function (evento) {
  if (evento.key !== CHAVE_CANAIS) return;
  if (chavesCanais.length > 0) {
    restaurarChaves();
    desenharChavesCanais();
  } else {
    mostrarPilula(contarAtivosSalvos());
  }
});

/* ---------- Início ---------- */
if (chavesCanais.length > 0) {
  restaurarChaves();   // mostra o que estava salvo
  desenharChavesCanais();
} else {
  mostrarPilula(contarAtivosSalvos());
}