/* =========================================================
   StockFlow · js/inicio.js
   Dados e indicadores EXCLUSIVOS da página Início (index.html).
   1. Guarda os dados fictícios
   2. Mostra esses dados na tela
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

mostrarIndicadores();