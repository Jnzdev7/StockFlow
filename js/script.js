/* =========================================================
   Stockflow · Página Início
   O que este arquivo faz:
   1. Guarda os dados fictícios dos indicadores
   2. Mostra esses dados na tela
   3. Faz as chaves dos canais funcionarem
   4. Alterna o tema claro/escuro
   ========================================================= */

/* ---------- 1. DADOS FICTÍCIOS ----------
   Mais tarde, estes valores poderão vir de uma API ou do
   banco de dados. Por enquanto, é só trocar aqui. */
const dados = {
  pedidosHoje: 47,
  crescimento: 18,            // em %
  faturamentoSemana: 8430,    // em reais
  itensVendidos: 63,
  periodoSemana: "De 10 a 16 de junho.",
  prazos: [
    { dia: "18", mes: "JUN", titulo: "Pagamento de fornecedor", detalhe: "Confecções Bella • R$ 1.240,00", quando: "Amanhã",    urgente: true  },
    { dia: "20", mes: "JUN", titulo: "Envio de pedidos",        detalhe: "8 pacotes para despachar",       quando: "Em 3 dias", urgente: false },
    { dia: "24", mes: "JUN", titulo: "Reposição de estoque",    detalhe: "Coleção Essencial",              quando: "Em 7 dias", urgente: false }
  ]
};

/* ---------- 2. MOSTRAR OS DADOS NA TELA ---------- */
function mostrarIndicadores() {
  // Faixa roxa
  document.getElementById("pedidosHeroi").textContent = dados.pedidosHoje + " pedidos";
  document.getElementById("crescimentoHeroi").textContent = "+" + dados.crescimento + "%";

  // Vendas da semana
  document.getElementById("periodoSemana").textContent = dados.periodoSemana;
  document.getElementById("crescimentoSemana").textContent = dados.crescimento + "%";
  document.getElementById("itensVendidos").textContent = dados.itensVendidos;
  document.getElementById("faturamento").textContent = dados.faturamentoSemana.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });

  // Prazos próximos: cria um <li> para cada item da lista
  const lista = document.getElementById("listaPrazos");
  lista.innerHTML = "";
  dados.prazos.forEach(function (prazo) {
    const item = document.createElement("li");
    item.className = "prazo";
    item.innerHTML =
      '<div class="prazo__data"><strong>' + prazo.dia + "</strong><span>" + prazo.mes + "</span></div>" +
      '<div class="prazo__info"><strong>' + prazo.titulo + "</strong><small>" + prazo.detalhe + "</small></div>" +
      '<span class="badge ' + (prazo.urgente ? "badge--urgente" : "") + '">' + prazo.quando + "</span>";
    lista.appendChild(item);
  });

  document.getElementById("seloPendencias").textContent = dados.prazos.length + " PENDÊNCIAS";
}

/* ---------- 3. CANAIS DE VENDA ---------- */
const chavesCanais = document.querySelectorAll(".chave-canal"); // as 4 chaves dos canais
const chaveTodos = document.getElementById("chaveTodos");       // chave do topo
const chavePausar = document.getElementById("chavePausar");     // "Pausar Todos os Canais"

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
  document.getElementById("contagemCanais").textContent =
    ativos + " de " + total + " canais " + (ativos === 1 ? "está ativo" : "estão ativos") + " agora.";

  // Pílula do topo
  let textoPilula = "Todos os Canais Ativos";
  if (ativos === 0) textoPilula = "Nenhum Canal Ativo";
  else if (ativos < total) textoPilula = ativos + (ativos === 1 ? " Canal Ativo" : " Canais Ativos");
  document.getElementById("textoPilula").textContent = textoPilula;
  chaveTodos.checked = (ativos === total);

  // Chave "Pausar todos": fica ligada só quando nenhum canal está ativo
  chavePausar.checked = (ativos === 0);
  document.getElementById("textoPausar").textContent =
    ativos === 0 ? "Todos os canais pausados" : "Operação normal";
}

// Cada chave de canal chama a atualização quando é clicada
chavesCanais.forEach(function (chave) {
  chave.addEventListener("change", atualizarCanais);
});

// Chave do topo: ligada = todos ativos, desligada = todos pausados
chaveTodos.addEventListener("change", function () {
  definirTodos(chaveTodos.checked);
});

// "Pausar todos": ligada = pausa tudo, desligada = reativa tudo
chavePausar.addEventListener("change", function () {
  definirTodos(!chavePausar.checked);
});

/* ---------- 4. TEMA CLARO / ESCURO ---------- */
const botaoTema = document.getElementById("botaoTema");
const iconeTema = document.getElementById("iconeTema").querySelector("use");
const textoTema = document.getElementById("textoTema");

// Aplica o tema na página (o CSS troca as cores pelo atributo data-theme)
function aplicarTema(tema) {
  document.documentElement.setAttribute("data-theme", tema);

  // O botão mostra a opção para a qual o usuário vai mudar
  if (tema === "escuro") {
    iconeTema.setAttribute("href", "#i-sun");
    textoTema.textContent = "Claro";
  } else {
    iconeTema.setAttribute("href", "#i-moon");
    textoTema.textContent = "Escuro";
  }

  // Guarda a escolha para a próxima visita
  try { localStorage.setItem("stockflow-tema", tema); } catch (e) { /* sem armazenamento */ }
}

botaoTema.addEventListener("click", function () {
  const atual = document.documentElement.getAttribute("data-theme");
  aplicarTema(atual === "escuro" ? "claro" : "escuro");
});

/* ---------- INÍCIO ---------- */
let temaSalvo = "claro";
try { temaSalvo = localStorage.getItem("stockflow-tema") || "claro"; } catch (e) { /* ignora */ }

aplicarTema(temaSalvo);
mostrarIndicadores();
atualizarCanais();