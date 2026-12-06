/* =========================================================
   StockFlow · js/relatorios.js
   Funcionalidades EXCLUSIVAS da página Relatórios (relatorios.html).
   O tema e as chaves de canais ficam em tema.js e canais.js.
   Produtos e vendas vêm de js/dados.js (fonte única dos dados):
   aqui NADA é guardado, só lido e calculado.

   REGRA IMPORTANTE: nenhum valor em dinheiro é inventado.
   Se um produto ainda não tem preço (ou custo) cadastrado, a venda
   dele entra nas quantidades, mas fica FORA do faturamento (ou do
   lucro) e a página avisa o que está faltando.

   Organização:
   1.  Textos e formatação
   2.  Datas e períodos
   3.  Cálculos (vendas, resumo, preço e lucro)
   4.  Desenho: indicadores, aviso, canais e histórico
   5.  Desenho: gráfico por dia e receita diária
   6.  Desenho: relatórios analíticos (4 abas)
   7.  Eventos e início
   ========================================================= */

/* ---------- 1. TEXTOS E FORMATAÇÃO ---------- */
const DIAS_SEMANA = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"];
const DIAS_CURTOS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// Nome de cada período (mostrado nas etiquetas)
const NOMES_PERIODOS = {
  hoje: "Hoje", ontem: "Ontem", semana: "Esta semana", ultimos7: "Últimos 7 dias",
  mes: "Este mês", mesPassado: "Mês passado", ano: "Este ano", todo: "Todo o período",
  personalizado: "Personalizado"
};

const formatoMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

// "R$ 1.240,00" — ou "—" quando o valor não existe (null)
function formatarMoeda(valor) {
  return valor === null ? "—" : formatoMoeda.format(valor);
}

// Versão curta para cima das barras: "R$ 1.150" (sem centavos quando é inteiro)
function formatarMoedaCurta(valor) {
  if (Number.isInteger(valor)) {
    return formatoMoeda.format(valor).replace(/,00$/, "");
  }
  return formatoMoeda.format(valor);
}

// "1 item" / "5 itens"
function textoItens(quantidade) {
  return quantidade + (quantidade === 1 ? " item" : " itens");
}

// Número com até 1 casa decimal: 9 -> "9", 8.5 -> "8,5"
function formatarNumero(numero) {
  return numero.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

// Protege o HTML: nomes de produtos nunca são tratados como código
function escaparHtml(texto) {
  return String(texto).replace(/[&<>"']/g, function (letra) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[letra];
  });
}

/* ---------- 2. DATAS E PERÍODOS ----------
   As datas são tratadas como texto "AAAA-MM-DD" (o mesmo formato do
   campo <input type="date">). Assim, comparar datas é só comparar textos. */

// Date -> "2026-12-05" (no fuso do computador)
function paraTexto(data) {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return data.getFullYear() + "-" + mes + "-" + dia;
}

// "2026-12-05" -> Date (meia-noite local)
function deTexto(texto) {
  const partes = texto.split("-").map(Number);
  return new Date(partes[0], partes[1] - 1, partes[2]);
}

function somarDias(texto, dias) {
  const data = deTexto(texto);
  data.setDate(data.getDate() + dias);
  return paraTexto(data);
}

// Quantos dias existem entre duas datas, contando as duas pontas
function diasEntre(inicio, fim) {
  return Math.round((deTexto(fim) - deTexto(inicio)) / 86400000) + 1;
}

// "2026-12-05" -> "05/12/2026"
function formatarData(texto) {
  const p = texto.split("-");
  return p[2] + "/" + p[1] + "/" + p[0];
}

// Data real em que a venda aconteceu (a venda guarda data e hora em ISO)
function dataDaVenda(venda) {
  return paraTexto(new Date(venda.data));
}

function horaDaVenda(venda) {
  const data = new Date(venda.data);
  return String(data.getHours()).padStart(2, "0") + ":" + String(data.getMinutes()).padStart(2, "0");
}

// Devolve { inicio, fim } do período escolhido (a semana começa na segunda)
function calcularPeriodo(tipo) {
  const hoje = paraTexto(new Date());
  const d = deTexto(hoje);
  const ano = d.getFullYear();
  const mes = d.getMonth();

  if (tipo === "hoje") return { inicio: hoje, fim: hoje };
  if (tipo === "ontem") return { inicio: somarDias(hoje, -1), fim: somarDias(hoje, -1) };
  if (tipo === "semana") {
    const segunda = somarDias(hoje, -((d.getDay() + 6) % 7));
    return { inicio: segunda, fim: somarDias(segunda, 6) };
  }
  if (tipo === "ultimos7") return { inicio: somarDias(hoje, -6), fim: hoje };
  if (tipo === "mes") return { inicio: paraTexto(new Date(ano, mes, 1)), fim: paraTexto(new Date(ano, mes + 1, 0)) };
  if (tipo === "mesPassado") return { inicio: paraTexto(new Date(ano, mes - 1, 1)), fim: paraTexto(new Date(ano, mes, 0)) };
  if (tipo === "ano") return { inicio: ano + "-01-01", fim: ano + "-12-31" };

  // "todo": da primeira venda registrada até hoje (ou a última venda, se for futura)
  let inicio = hoje;
  let fim = hoje;
  todasAsVendas.forEach(function (venda) {
    if (venda.data < inicio) inicio = venda.data;
    if (venda.data > fim) fim = venda.data;
  });
  return { inicio: inicio, fim: fim };
}

// "de 29 de novembro a 5 de dezembro" / "de 10 a 16 de junho" / "em 5 de dezembro"
function descreverPeriodo(inicio, fim) {
  const a = deTexto(inicio);
  const b = deTexto(fim);
  const anoAtual = new Date().getFullYear();
  const sufixoAno = (a.getFullYear() !== b.getFullYear() || b.getFullYear() !== anoAtual) ? " de " + b.getFullYear() : "";

  if (inicio === fim) {
    return "em " + b.getDate() + " de " + MESES[b.getMonth()] + sufixoAno;
  }
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return "de " + a.getDate() + " a " + b.getDate() + " de " + MESES[b.getMonth()] + sufixoAno;
  }
  const anoInicio = a.getFullYear() !== b.getFullYear() ? " de " + a.getFullYear() : "";
  return "de " + a.getDate() + " de " + MESES[a.getMonth()] + anoInicio + " a " + b.getDate() + " de " + MESES[b.getMonth()] + sufixoAno;
}

/* ---------- 3. CÁLCULOS ---------- */

let periodo = { tipo: "ultimos7", inicio: "", fim: "" }; // período escolhido
let abaAtual = "canais";                                   // aba analítica aberta
let produtos = [];                                         // produtos salvos
let todasAsVendas = [];                                    // vendas salvas, já com valor e lucro

/* Lê as vendas salvas e calcula, para cada uma:
   - valor: preço x quantidade (null se o preço não foi cadastrado)
   - lucro: (preço - custo) x quantidade (null se faltar preço OU custo)
   Usa o preço gravado na venda; se não houver, usa o preço atual do produto. */
function carregarVendasDetalhadas() {
  const porId = {};
  produtos.forEach(function (produto) { porId[produto.id] = produto; });

  return carregarVendas().map(function (venda) {
    const produto = porId[venda.produtoId] || {};
    const preco = temValor(venda.precoUnitario) ? venda.precoUnitario : (temValor(produto.preco) ? produto.preco : null);
    const custo = temValor(venda.custoUnitario) ? venda.custoUnitario : (temValor(produto.custo) ? produto.custo : null);

    return {
      data: dataDaVenda(venda),
      hora: horaDaVenda(venda),
      momento: new Date(venda.data).getTime(),
      produtoId: venda.produtoId,
      produtoNome: venda.produtoNome,
      quantidade: venda.quantidade,
      canal: venda.canal || "loja",
      valor: preco === null ? null : preco * venda.quantidade,
      lucro: (preco !== null && custo !== null) ? (preco - custo) * venda.quantidade : null
    };
  });
}

// Vendas cuja data real está dentro do intervalo
function vendasEntre(inicio, fim) {
  return todasAsVendas.filter(function (venda) {
    return venda.data >= inicio && venda.data <= fim;
  });
}

/* Soma uma lista de vendas.
   - itens / vendas:  contam todas as vendas
   - faturamento:     soma só as vendas COM preço
   - semPreco:        vendas sem preço (ficam fora do faturamento)
   - lucro / baseLucro: só vendas com preço E custo (baseLucro = faturamento delas)
   - semCusto:        vendas com preço mas sem custo (ficam fora do lucro) */
function resumir(lista) {
  const r = { vendas: lista.length, itens: 0, faturamento: 0, semPreco: 0, lucro: 0, baseLucro: 0, semCusto: 0 };
  lista.forEach(function (venda) {
    r.itens += venda.quantidade;
    if (venda.valor === null) {
      r.semPreco++;
    } else {
      r.faturamento += venda.valor;
      if (venda.lucro === null) {
        r.semCusto++;
      } else {
        r.lucro += venda.lucro;
        r.baseLucro += venda.valor;
      }
    }
  });
  r.temFaturamento = r.vendas - r.semPreco > 0;
  return r;
}

// Dinheiro de um grupo: R$ 0,00 sem vendas, "—" se há vendas mas nenhuma tem preço
function dinheiroDoGrupo(r) {
  if (r.vendas === 0) return formatarMoeda(0);
  return r.temFaturamento ? formatarMoeda(r.faturamento) : "—";
}

// Etiqueta colorida da origem da venda
function etiquetaOrigem(canal) {
  const nome = NOMES_CANAIS[canal] || canal;
  const classe = NOMES_CANAIS[canal] ? canal : "loja";
  return '<span class="origem origem--' + classe + '">' + escaparHtml(nome) + "</span>";
}

/* ---------- 4. INDICADORES, AVISO, CANAIS E HISTÓRICO ---------- */
const $ = function (id) { return document.getElementById(id); };

function desenharIndicadores(r, anterior) {
  // --- Faturamento ---
  $("kpiFaturamento").textContent = dinheiroDoGrupo(r);
  const detalheFat = $("kpiFaturamentoDetalhe");
  detalheFat.className = "kpi__detalhe";

  if (r.vendas > 0 && !r.temFaturamento) {
    detalheFat.textContent = "Preço de venda não cadastrado";
  } else if (anterior && anterior.temFaturamento && anterior.faturamento > 0) {
    const variacao = (r.faturamento - anterior.faturamento) / anterior.faturamento * 100;
    const seta = variacao >= 0 ? "↑ " : "↓ ";
    detalheFat.textContent = seta + formatarNumero(Math.abs(variacao)) + "% em relação ao período anterior";
    detalheFat.classList.add(variacao >= 0 ? "kpi__detalhe--alta" : "kpi__detalhe--queda");
  } else {
    detalheFat.textContent = "Sem período anterior para comparar";
  }

  // --- Itens vendidos ---
  $("kpiItens").textContent = r.itens;
  const hoje = paraTexto(new Date());
  const ultimoDia = periodo.fim > hoje ? hoje : periodo.fim;         // dias futuros não contam
  const dias = Math.max(1, diasEntre(periodo.inicio, ultimoDia));
  const media = r.itens / dias;
  $("kpiItensDetalhe").textContent = formatarNumero(media) + (media === 1 ? " item por dia" : " itens por dia");

  // --- Lucro ---
  if (r.baseLucro > 0) {
    $("kpiLucro").textContent = formatarMoeda(r.lucro);
    $("kpiLucroDetalhe").textContent = "Margem de " + formatarNumero(r.lucro / r.baseLucro * 100) + "%";
  } else if (r.vendas === 0) {
    $("kpiLucro").textContent = formatarMoeda(0);
    $("kpiLucroDetalhe").textContent = "Sem vendas no período";
  } else {
    $("kpiLucro").textContent = "—";
    $("kpiLucroDetalhe").textContent = r.semPreco === r.vendas ? "Preço e custo não cadastrados" : "Custo não cadastrado";
  }
}

// Avisa o que está faltando para os valores em dinheiro serem completos
function desenharAviso(r) {
  const linhas = [];
  if (r.semPreco > 0) {
    linhas.push(r.semPreco + (r.semPreco === 1 ? " venda do período está sem preço de venda e não entra" : " vendas do período estão sem preço de venda e não entram") + " no faturamento.");
  }
  if (r.semCusto > 0) {
    linhas.push(r.semCusto + (r.semCusto === 1 ? " venda do período está sem custo e ficou fora" : " vendas do período estão sem custo e ficaram fora") + " do cálculo de lucro.");
  }

  const semPreco = produtos.filter(function (p) { return !temValor(p.preco); }).length;
  const semCusto = produtos.filter(function (p) { return !temValor(p.custo); }).length;
  if (semPreco > 0 || semCusto > 0) {
    linhas.push("Produtos sem preço de venda: " + semPreco + ". Produtos sem custo: " + semCusto + ". Cadastre esses valores na página de Cadastro para completar os relatórios financeiros.");
  }

  $("avisoDados").hidden = linhas.length === 0;
  $("textoAviso").innerHTML = linhas.map(function (linha) { return "<p>" + escaparHtml(linha) + "</p>"; }).join("");
}

// Os quatro cartões de canais
function desenharCanais(lista) {
  const titulos = { hoje: "Vendas de hoje por canal", ontem: "Vendas de ontem por canal" };
  $("tituloCanais").textContent = titulos[periodo.tipo] || "Vendas por canal no período";

  CANAIS_VENDA.forEach(function (canal) {
    const doCanal = lista.filter(function (v) { return v.canal === canal; });
    const r = resumir(doCanal);
    const cartao = document.querySelector('.canal-resumo[data-canal="' + canal + '"]');
    cartao.querySelector(".canal-resumo__valor").textContent = dinheiroDoGrupo(r);
    cartao.querySelector(".canal-resumo__itens").textContent = textoItens(r.itens);
  });
}

// Histórico: da venda mais recente para a mais antiga
const LIMITE_HISTORICO = 50;

function desenharHistorico(lista) {
  const ordenadas = lista.slice().sort(function (a, b) { return b.momento - a.momento; });
  const hoje = paraTexto(new Date());
  const corpo = $("historico");

  if (ordenadas.length === 0) {
    corpo.innerHTML = '<tr><td class="vazio" colspan="5">Nenhuma venda registrada neste período.</td></tr>';
  } else {
    corpo.innerHTML = ordenadas.slice(0, LIMITE_HISTORICO).map(function (venda) {
      // Vendas de outros dias mostram também a data (dd/mm)
      const quando = venda.data === hoje ? venda.hora : venda.data.slice(8) + "/" + venda.data.slice(5, 7) + " " + venda.hora;
      const valor = venda.valor === null
        ? '<span title="Preço de venda não cadastrado">—</span>'
        : formatarMoeda(venda.valor);
      return "<tr>" +
        '<td class="apagado">' + quando + "</td>" +
        '<td class="nome">' + escaparHtml(venda.produtoNome) + "</td>" +
        "<td>" + etiquetaOrigem(venda.canal) + "</td>" +
        '<td class="apagado">' + venda.quantidade + " un.</td>" +
        '<td class="valor">' + valor + "</td>" +
      "</tr>";
    }).join("");
  }

  const nota = $("notaHistorico");
  nota.hidden = ordenadas.length <= LIMITE_HISTORICO;
  nota.textContent = "Mostrando as " + LIMITE_HISTORICO + " vendas mais recentes de " + ordenadas.length + ".";
}

/* ---------- 5. GRÁFICO POR DIA DA SEMANA E RECEITA DIÁRIA ----------
   Cada barra soma as vendas de um dia da semana (segunda a domingo)
   dentro do período escolhido. */
function somarPorDiaDaSemana(lista) {
  const dias = DIAS_SEMANA.map(function () { return { vendas: 0, itens: 0, valor: 0, semPreco: 0 }; });
  lista.forEach(function (venda) {
    const indice = (deTexto(venda.data).getDay() + 6) % 7;   // segunda = 0 ... domingo = 6
    const dia = dias[indice];
    dia.vendas++;
    dia.itens += venda.quantidade;
    if (venda.valor === null) dia.semPreco++; else dia.valor += venda.valor;
  });
  return dias;
}

function desenharGrafico(dias, r) {
  // Se nenhuma venda tem preço, o gráfico mostra itens vendidos (nunca valores inventados)
  const modoDinheiro = r.temFaturamento || r.vendas === 0;
  const valorDe = function (dia) { return modoDinheiro ? dia.valor : dia.itens; };
  const maior = Math.max.apply(null, dias.map(valorDe).concat([0]));

  $("subtituloGrafico").textContent = modoDinheiro
    ? "Faturamento por dia da semana no período selecionado."
    : "Itens vendidos por dia da semana (preços ainda não cadastrados).";

  const colunas = dias.map(function (dia, i) {
    const valor = valorDe(dia);
    const proporcao = maior > 0 ? valor / maior : 0;
    const altura = valor > 0 ? 3 + proporcao * 89 : 0;            // % da altura do trilho
    const rotulo = modoDinheiro ? formatarMoedaCurta(valor) : valor + " un.";
    const faturamento = (dia.vendas > 0 && dia.valor === 0 && dia.semPreco > 0) ? "—" : formatarMoeda(dia.valor);

    const dica = "<strong>" + DIAS_SEMANA[i] + "</strong>" +
      "Faturamento: " + faturamento + "<br>" +
      "Itens vendidos: " + dia.itens + "<br>" +
      "Vendas: " + dia.vendas +
      (dia.semPreco > 0 ? "<br>Sem preço: " + dia.semPreco : "");

    return '<div class="barra-col" tabindex="0" aria-label="' + DIAS_SEMANA[i] + ": " + rotulo + '">' +
      '<span class="barra-valor">' + rotulo + "</span>" +
      '<div class="barra-trilho"><div class="barra-fill" style="height:' + altura + '%"></div></div>' +
      '<span class="barra-dia">' + DIAS_CURTOS[i] + "</span>" +
      '<div class="barra-dica">' + dica + "</div>" +
    "</div>";
  }).join("");

  $("grafico").innerHTML = '<div class="grafico__colunas">' + colunas + "</div>";
}

function desenharReceita(dias) {
  $("listaReceita").innerHTML = dias.map(function (dia, i) {
    const valor = (dia.vendas > 0 && dia.valor === 0 && dia.semPreco > 0) ? "—" : formatarMoeda(dia.valor);
    return '<li class="receita-item">' +
      '<span class="receita-num">' + (i + 1) + "</span>" +
      "<div><strong>" + DIAS_SEMANA[i] + "</strong><small>" + dia.itens + (dia.itens === 1 ? " item vendido" : " itens vendidos") + "</small></div>" +
      '<span class="receita-valor">' + valor + "</span>" +
    "</li>";
  }).join("");
}

/* ---------- 6. RELATÓRIOS ANALÍTICOS (4 ABAS) ---------- */
const TITULOS_ABAS = {
  canais: "Vendas por Canal",
  produtos: "Produtos Mais Vendidos",
  giro: "Giro de Estoque",
  margem: "Margem de Lucro"
};

// Uma linha com nome, barra de comparação e valor
function linhaComBarra(nomeHtml, subtitulo, porcentagem, valorHtml) {
  return '<div class="linha-barra">' +
    '<div class="linha-nome">' + nomeHtml + "<div><strong>" + subtitulo.titulo + "</strong><small>" + subtitulo.texto + "</small></div></div>" +
    '<div class="linha-trilho"><div class="linha-preenchida" style="width:' + porcentagem + '%"></div></div>' +
    '<div class="linha-valor">' + valorHtml + "</div>" +
  "</div>";
}

// ABA 1: comparação entre canais (barra = faturamento; sem preços, usa itens)
function htmlCanais(lista) {
  const dados = CANAIS_VENDA.map(function (canal) {
    return { canal: canal, r: resumir(lista.filter(function (v) { return v.canal === canal; })) };
  });
  const porDinheiro = dados.some(function (d) { return d.r.temFaturamento; });
  const medida = function (d) { return porDinheiro ? d.r.faturamento : d.r.itens; };
  const maior = Math.max.apply(null, dados.map(medida).concat([0]));

  return dados.map(function (d) {
    const pct = maior > 0 ? medida(d) / maior * 100 : 0;
    const vendasTexto = d.r.vendas + (d.r.vendas === 1 ? " venda" : " vendas") + " · " + textoItens(d.r.itens) + " vendidos";
    return linhaComBarra("", { titulo: NOMES_CANAIS[d.canal], texto: vendasTexto }, pct, dinheiroDoGrupo(d.r));
  }).join("");
}

// Soma as vendas de cada produto
function totaisPorProduto(lista) {
  const mapa = {};
  lista.forEach(function (venda) {
    if (!mapa[venda.produtoId]) {
      mapa[venda.produtoId] = { id: venda.produtoId, nome: venda.produtoNome, quantidade: 0, vendas: 0, valor: 0, semPreco: 0, lucro: 0, temLucro: false };
    }
    const item = mapa[venda.produtoId];
    item.quantidade += venda.quantidade;
    item.vendas++;
    if (venda.valor === null) item.semPreco++; else item.valor += venda.valor;
    if (venda.lucro !== null) { item.lucro += venda.lucro; item.temLucro = true; }
  });
  return mapa;
}

// ABA 2: ranking de produtos por quantidade vendida
function htmlProdutos(lista) {
  const ranking = Object.values(totaisPorProduto(lista)).sort(function (a, b) { return b.quantidade - a.quantidade; });
  if (ranking.length === 0) {
    return '<p class="vazio-analitico">Nenhuma venda registrada neste período.</p>';
  }
  const maior = ranking[0].quantidade;

  return ranking.slice(0, 10).map(function (item, i) {
    const dinheiro = item.vendas === item.semPreco ? "—" : formatarMoeda(item.valor);
    const selo = i === 0 ? ' <span class="selo selo--ok">Maior saída</span>' : "";
    return linhaComBarra(
      '<span class="receita-num">' + (i + 1) + "</span>",
      { titulo: escaparHtml(item.nome) + selo, texto: item.vendas + (item.vendas === 1 ? " venda" : " vendas") + " · " + dinheiro },
      item.quantidade / maior * 100,
      item.quantidade + " un."
    );
  }).join("");
}

// ABA 3: giro de estoque (estoque atual x quantidade vendida no período)
function htmlGiro(lista) {
  if (produtos.length === 0) {
    return '<p class="vazio-analitico">Nenhum produto cadastrado.</p>';
  }
  const totais = totaisPorProduto(lista);
  const linhas = produtos.map(function (produto) {
    const vendido = totais[produto.id] ? totais[produto.id].quantidade : 0;
    const total = vendido + produto.quantidade;
    return { produto: produto, vendido: vendido, taxa: total > 0 ? vendido / total * 100 : 0 };
  }).sort(function (a, b) { return b.vendido - a.vendido; });

  const vendidos = linhas.filter(function (l) { return l.vendido > 0; });
  const parados = linhas.filter(function (l) { return l.vendido === 0; });
  const maior = vendidos.length > 0 ? vendidos[0] : null;
  const menor = vendidos.length > 1 ? vendidos[vendidos.length - 1] : null;

  const cartao = function (titulo, forte, pequeno) {
    return '<div class="giro-card"><span>' + titulo + "</span><strong>" + forte + "</strong><small>" + pequeno + "</small></div>";
  };
  const resumo = '<div class="giro-resumo">' +
    cartao("Maior saída", maior ? escaparHtml(maior.produto.nome) : "—", maior ? maior.vendido + " un. vendidas no período" : "Nenhuma venda no período") +
    cartao("Menor saída", menor ? escaparHtml(menor.produto.nome) : "—", menor ? menor.vendido + " un. vendidas no período" : "Precisa de 2 produtos vendidos") +
    cartao("Produtos parados", parados.length, parados.length === 0 ? "Todos tiveram saída" : "Sem nenhuma venda no período") +
  "</div>";

  const corpo = linhas.map(function (l) {
    let selo = '<span class="selo selo--neutro">Saída regular</span>';
    if (l.vendido === 0) selo = '<span class="selo selo--aviso">Parado</span>';
    else if (maior && l.produto.id === maior.produto.id) selo = '<span class="selo selo--ok">Maior saída</span>';
    else if (menor && l.produto.id === menor.produto.id) selo = '<span class="selo selo--neutro">Menor saída</span>';

    return "<tr>" +
      '<td class="nome">' + escaparHtml(l.produto.nome) + "</td>" +
      "<td>" + l.produto.quantidade + " un.</td>" +
      "<td>" + l.vendido + " un.</td>" +
      '<td><div class="mini-barra"><div class="linha-trilho"><div class="linha-preenchida" style="width:' + l.taxa + '%"></div></div><span>' + Math.round(l.taxa) + "%</span></div></td>" +
      "<td>" + selo + "</td></tr>";
  }).join("");

  return resumo + '<div class="tabela-rel-rolagem"><table class="tabela-rel tabela-rel--larga">' +
    '<colgroup><col style="width:30%"><col style="width:15%"><col style="width:17%"><col style="width:22%"><col style="width:16%"></colgroup>' +
    "<thead><tr><th>Produto</th><th>Estoque atual</th><th>Vendido no período</th><th>Taxa de saída</th><th>Situação</th></tr></thead>" +
    "<tbody>" + corpo + "</tbody></table></div>" +
    '<p class="nota-tabela">Taxa de saída = vendidos ÷ (vendidos + estoque atual).</p>';
}

// ABA 4: margem de lucro por produto (só com preço e custo cadastrados)
function htmlMargem(lista) {
  if (produtos.length === 0) {
    return '<p class="vazio-analitico">Nenhum produto cadastrado.</p>';
  }
  const totais = totaisPorProduto(lista);

  const corpo = produtos.map(function (p) {
    const completo = temValor(p.preco) && temValor(p.custo);
    const lucroUnidade = completo ? p.preco - p.custo : null;
    const margem = completo && p.preco > 0 ? lucroUnidade / p.preco * 100 : null;
    const doPeriodo = totais[p.id];
    const lucroPeriodo = doPeriodo && doPeriodo.temLucro ? formatarMoeda(doPeriodo.lucro) : "—";
    const aviso = completo ? "" : "<small>Preço ou custo não cadastrado</small>";

    return "<tr>" +
      '<td class="nome">' + escaparHtml(p.nome) + aviso + "</td>" +
      "<td>" + formatarMoeda(temValor(p.preco) ? p.preco : null) + "</td>" +
      "<td>" + formatarMoeda(temValor(p.custo) ? p.custo : null) + "</td>" +
      '<td class="negrito">' + formatarMoeda(lucroUnidade) + "</td>" +
      "<td>" + (margem === null ? "—" : '<span class="selo selo--ok">' + formatarNumero(margem) + "%</span>") + "</td>" +
      '<td class="negrito">' + lucroPeriodo + "</td></tr>";
  }).join("");

  return '<div class="tabela-rel-rolagem"><table class="tabela-rel tabela-rel--larga">' +
    '<colgroup><col style="width:28%"><col style="width:14%"><col style="width:14%"><col style="width:15%"><col style="width:13%"><col style="width:16%"></colgroup>' +
    "<thead><tr><th>Produto</th><th>Preço de venda</th><th>Custo</th><th>Lucro (un.)</th><th>Margem</th><th>Lucro no período</th></tr></thead>" +
    "<tbody>" + corpo + "</tbody></table></div>" +
    '<p class="nota-tabela">Margem = (preço − custo) ÷ preço. O lucro do período usa o preço e o custo gravados em cada venda.</p>';
}

// Desenha a aba escolhida
function desenharAnalitico(lista) {
  $("tituloAnalitico").textContent = TITULOS_ABAS[abaAtual];
  document.querySelectorAll(".aba").forEach(function (botao) {
    botao.setAttribute("aria-selected", botao.dataset.aba === abaAtual ? "true" : "false");
  });

  const montar = { canais: htmlCanais, produtos: htmlProdutos, giro: htmlGiro, margem: htmlMargem };
  $("corpoAnalitico").innerHTML = montar[abaAtual](lista);
}

/* ---------- 7. EVENTOS E INÍCIO ---------- */

// Refaz a página inteira com os dados salvos e o período atual
function atualizarRelatorio() {
  produtos = carregarProdutos();
  todasAsVendas = carregarVendasDetalhadas();

  const lista = vendasEntre(periodo.inicio, periodo.fim);
  const resumo = resumir(lista);

  // Período anterior, do mesmo tamanho, logo antes do atual (para comparar)
  let anterior = null;
  if (periodo.tipo !== "todo") {
    const hoje = paraTexto(new Date());
    const tamanho = Math.max(1, diasEntre(periodo.inicio, periodo.fim > hoje ? hoje : periodo.fim));
    const fimAnterior = somarDias(periodo.inicio, -1);
    anterior = resumir(vendasEntre(somarDias(fimAnterior, -(tamanho - 1)), fimAnterior));
  }

  // Textos do período
  const nome = NOMES_PERIODOS[periodo.tipo];
  document.querySelectorAll("[data-nome-periodo]").forEach(function (el) { el.textContent = nome; });
  $("textoPeriodo").innerHTML = "Exibindo dados de <strong>" + formatarData(periodo.inicio) + "</strong> a <strong>" + formatarData(periodo.fim) + "</strong>";
  $("dataInicial").value = periodo.inicio;
  $("dataFinal").value = periodo.fim;
  $("tituloPagina").textContent = (periodo.tipo === "semana" || periodo.tipo === "ultimos7") ? "Relatório Semanal" : "Relatório de Vendas";
  $("descricaoPagina").textContent = "Veja o desempenho da sua loja " + descreverPeriodo(periodo.inicio, periodo.fim) + ".";
  document.querySelectorAll(".chip-periodo").forEach(function (chip) {
    chip.classList.toggle("ativo", chip.dataset.periodo === periodo.tipo);
  });

  // Tudo o que depende das vendas
  const dias = somarPorDiaDaSemana(lista);
  desenharIndicadores(resumo, anterior);
  desenharAviso(resumo);
  desenharCanais(lista);
  desenharHistorico(lista);
  desenharGrafico(dias, resumo);
  desenharReceita(dias);
  desenharAnalitico(lista);
}

// Troca o período e atualiza tudo
function escolherPeriodo(tipo) {
  const datas = calcularPeriodo(tipo);
  periodo = { tipo: tipo, inicio: datas.inicio, fim: datas.fim };
  atualizarRelatorio();
}

// Botões de período (Hoje, Ontem, ...)
document.getElementById("chipsPeriodo").addEventListener("click", function (evento) {
  const botao = evento.target.closest(".chip-periodo");
  if (botao) escolherPeriodo(botao.dataset.periodo);
});

// Campos de data: período personalizado
function aoMudarData(mudouInicial) {
  let inicio = $("dataInicial").value;
  let fim = $("dataFinal").value;
  if (!inicio || !fim) return;                         // campo apagado: espera o usuário preencher
  if (inicio > fim) {                                  // intervalo ao contrário: ajusta o outro campo
    if (mudouInicial) fim = inicio; else inicio = fim;
  }
  periodo = { tipo: "personalizado", inicio: inicio, fim: fim };
  atualizarRelatorio();
}
$("dataInicial").addEventListener("change", function () { aoMudarData(true); });
$("dataFinal").addEventListener("change", function () { aoMudarData(false); });

// Abas dos relatórios analíticos
document.querySelector(".analitico-abas").addEventListener("click", function (evento) {
  const aba = evento.target.closest(".aba");
  if (!aba) return;
  abaAtual = aba.dataset.aba;
  desenharAnalitico(vendasEntre(periodo.inicio, periodo.fim));
});

/* Mantém a página "ao vivo": quando outra aba (PDV, Estoque) mexe nos
   dados, ou quando o usuário volta para esta aba, tudo é recalculado.
   Períodos como "Hoje" são recalculados também (virada do dia). */
function recarregar() {
  todasAsVendas = carregarVendasDetalhadas();
  if (periodo.tipo !== "personalizado") {
    const datas = calcularPeriodo(periodo.tipo);
    periodo.inicio = datas.inicio;
    periodo.fim = datas.fim;
  }
  atualizarRelatorio();
}
window.addEventListener("storage", function (evento) {
  if (evento.key === CHAVE_VENDAS || evento.key === CHAVE_PRODUTOS) recarregar();
});
document.addEventListener("visibilitychange", function () {
  if (!document.hidden) recarregar();
});
window.addEventListener("pageshow", function (evento) {
  if (evento.persisted) recarregar();
});

/* ---------- INÍCIO ---------- */
produtos = carregarProdutos();
todasAsVendas = carregarVendasDetalhadas();
escolherPeriodo("ultimos7");   // o mesmo período que aparece na referência