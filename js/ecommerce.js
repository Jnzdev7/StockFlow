/* =========================================================
   Stockflow · js/ecommerce.js
   Funcionalidades EXCLUSIVAS da página E-commerces (ecommerce.html).
   Tema e pílula do cabeçalho: tema.js e canais.js.
   Produtos, vendas e canais: js/dados.js (fonte única dos dados).

   O que este arquivo faz:
   1. Calcula, para Shopee, Mercado Livre e Amazon, as vendas do mês
   2. Mostra o estado de cada canal (sincronizado, pendente, pausado)
   3. Mostra a situação geral e a última sincronização
   4. Permite "Sincronizar agora"
   5. Mantém tudo atualizado quando outras páginas mexem nos dados

   REGRA: nenhum valor em dinheiro é inventado. Venda de produto sem
   preço cadastrado conta como pedido, mas fica fora do faturamento.
   ========================================================= */

const $ = function (id) { return document.getElementById(id); };

/* ---------- 1. TEXTOS ---------- */

// "hoje, às 10:42" / "ontem, às 18:05" / "03/12/2026, às 09:30"
function descreverSincronizacao(iso) {
  if (!iso) return "Nenhuma sincronização registrada ainda";

  const data = new Date(iso);
  const ontem = new Date();
  ontem.setDate(ontem.getDate() - 1);

  const hora = String(data.getHours()).padStart(2, "0") + ":" + String(data.getMinutes()).padStart(2, "0");
  const dia = paraTexto(data);
  let quando;
  if (dia === paraTexto(new Date())) quando = "hoje";
  else if (dia === paraTexto(ontem)) quando = "ontem";
  else quando = dia.slice(8) + "/" + dia.slice(5, 7) + "/" + dia.slice(0, 4);

  return "Última sincronização: " + quando + ", às " + hora;
}

// "Shopee", "Shopee e Amazon", "Shopee, Mercado Livre e Amazon"
function listaDeCanais(canais) {
  const nomes = canais.map(function (canal) { return NOMES_CANAIS[canal]; });
  if (nomes.length <= 1) return nomes.join("");
  return nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1];
}

/* ---------- 2. CÁLCULOS DO MÊS ---------- */

// Vendas do mês atual, separadas por canal
function calcularCanais() {
  const produtos = carregarProdutos();
  const agora = new Date();
  const inicioMes = paraTexto(new Date(agora.getFullYear(), agora.getMonth(), 1));
  const fimMes = paraTexto(new Date(agora.getFullYear(), agora.getMonth() + 1, 0));

  const doMes = vendasComValor().filter(function (venda) {
    return venda.data >= inicioMes && venda.data <= fimMes;
  });

  const resultado = {};
  MARKETPLACES.forEach(function (canal) {
    const vendas = doMes.filter(function (venda) { return venda.canal === canal; });
    let faturamento = 0;
    let comPreco = 0;
    vendas.forEach(function (venda) {
      if (venda.valor !== null) { faturamento += venda.valor; comPreco++; }
    });

    resultado[canal] = {
      pedidos: vendas.length,
      faturamento: faturamento,
      comPreco: comPreco,
      // "Itens ativos": produtos ligados ao canal que ainda têm estoque
      itensAtivos: produtos.filter(function (p) {
        return (p.canais || []).indexOf(canal) !== -1 && p.quantidade > 0;
      }).length
    };
  });
  return resultado;
}

/* ---------- 3. DESENHAR A PÁGINA ---------- */

function desenharCartoes(dados, estado) {
  // Total faturado nos três canais (base para a porcentagem de cada um)
  const totalOnline = MARKETPLACES.reduce(function (soma, canal) { return soma + dados[canal].faturamento; }, 0);

  MARKETPLACES.forEach(function (canal) {
    const d = dados[canal];
    const cartao = document.querySelector('.canal-card[data-canal="' + canal + '"]');

    // Valor das vendas e participação no faturamento online
    let valor = formatarMoeda(0);
    let participacao = "0% do faturamento online";
    let porcentagem = 0;
    if (d.pedidos > 0 && d.comPreco === 0) {
      valor = "—";
      participacao = "Preço de venda não cadastrado";
    } else if (d.comPreco > 0) {
      valor = formatarMoeda(d.faturamento);
      porcentagem = totalOnline > 0 ? Math.round(d.faturamento / totalOnline * 100) : 0;
      participacao = porcentagem + "% do faturamento online";
    }
    cartao.querySelector("[data-valor]").textContent = valor;
    cartao.querySelector("[data-participacao]").textContent = participacao;
    cartao.querySelector("[data-barra]").style.width = porcentagem + "%";
    cartao.querySelector("[data-itens]").textContent = d.itensAtivos;
    cartao.querySelector("[data-pedidos]").textContent = d.pedidos;

    // Selo de estado: pausado, pendente ou sincronizado
    const selo = cartao.querySelector("[data-estado]");
    const e = estado[canal];
    if (!e.ativo) {
      selo.className = "estado-canal estado-canal--pausado";
      selo.textContent = "Pausado";
    } else if (e.pendente) {
      selo.className = "estado-canal estado-canal--pendente";
      selo.textContent = "Pendente";
    } else {
      selo.className = "estado-canal estado-canal--ok";
      selo.textContent = "Sincronizado";
    }
  });
}

function desenharBanner(estado) {
  const ativos = MARKETPLACES.filter(function (canal) { return estado[canal].ativo; });
  const banner = $("bannerCanais");

  if (ativos.length === MARKETPLACES.length) {
    banner.className = "banner-canais banner-canais--ok";
    $("textoBanner").textContent = "Todos os canais estão conectados";
  } else if (ativos.length === 0) {
    banner.className = "banner-canais banner-canais--pausado";
    $("textoBanner").textContent = "Nenhum canal está conectado";
  } else {
    banner.className = "banner-canais banner-canais--aviso";
    $("textoBanner").textContent = ativos.length + " de " + MARKETPLACES.length + " canais estão conectados";
  }

  // A sincronização mais recente entre os três canais
  let ultima = null;
  MARKETPLACES.forEach(function (canal) {
    const quando = estado[canal].ultimaSincronizacao;
    if (quando && (!ultima || quando > ultima)) ultima = quando;
  });
  $("textoSincronizacao").textContent = descreverSincronizacao(ultima);
}

// Cartão de baixo: tudo certo, estoque diferente ou canais pausados
function desenharStatus(estado) {
  const pendentes = MARKETPLACES.filter(function (c) { return estado[c].ativo && estado[c].pendente; });
  const pausados = MARKETPLACES.filter(function (c) { return !estado[c].ativo; });
  const cartao = $("cartaoStatus");

  if (pendentes.length > 0) {
    cartao.className = "cartao status-geral status-geral--aviso";
    $("iconeStatus").setAttribute("href", "#i-info");
    $("tituloStatus").textContent = "Atenção: estoque diferente em alguns canais";
    $("textoStatus").textContent = listaDeCanais(pendentes) + (pendentes.length === 1 ? " está" : " estão") +
      " com o estoque diferente do seu. Sincronize para igualar todos os canais.";
  } else if (pausados.length > 0) {
    cartao.className = "cartao status-geral status-geral--pausado";
    $("iconeStatus").setAttribute("href", "#i-info");
    $("tituloStatus").textContent = "Canais pausados";
    $("textoStatus").textContent = listaDeCanais(pausados) + (pausados.length === 1 ? " não recebe" : " não recebem") +
      " atualizações de estoque. Reative na página Início, em Status por canal de venda.";
  } else {
    cartao.className = "cartao status-geral status-geral--ok";
    $("iconeStatus").setAttribute("href", "#i-check");
    $("tituloStatus").textContent = "Tudo certo por aqui!";
    $("textoStatus").textContent = "Seus estoques estão iguais em todos os canais. Quando uma peça for vendida, atualizaremos os demais automaticamente.";
  }

  $("botaoSincronizar").hidden = pendentes.length === 0;
}

// Refaz a página inteira com os dados salvos
function renderizar() {
  const estado = carregarCanais();
  desenharCartoes(calcularCanais(), estado);
  desenharBanner(estado);
  desenharStatus(estado);
}

/* ---------- 4. SINCRONIZAR AGORA ---------- */
$("botaoSincronizar").addEventListener("click", function () {
  const feitos = sincronizarAgora();   // dados.js: envia o estoque aos canais ativos
  renderizar();
  mostrarMensagem(feitos.length > 0
    ? "Estoque sincronizado com " + listaDeCanais(feitos) + "."
    : "Nenhum canal ativo para sincronizar.", feitos.length > 0 ? undefined : "aviso");
});

/* ---------- 5. MANTER ATUALIZADO ---------- */

// Outra aba mexeu nos dados
window.addEventListener("storage", function (evento) {
  if (evento.key === CHAVE_CANAIS || evento.key === CHAVE_VENDAS || evento.key === CHAVE_PRODUTOS) renderizar();
});

// A pílula do cabeçalho (desta mesma página) ligou/desligou os canais
document.addEventListener("canais-alterados", renderizar);

// Voltou para a aba ou usou o botão "Voltar" do navegador
document.addEventListener("visibilitychange", function () { if (!document.hidden) renderizar(); });
window.addEventListener("pageshow", function (evento) { if (evento.persisted) renderizar(); });

/* ---------- INÍCIO ---------- */
renderizar();