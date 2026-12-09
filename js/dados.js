/* =========================================================
   Stockflow · js/dados.js
   DADOS COMPARTILHADOS entre as páginas (Estoque, PDV e,
   futuramente, Cadastro e Relatórios).

   Por quê existe? Se cada página tivesse a sua própria lista de
   produtos, uma venda no PDV não apareceria no Estoque. Aqui
   existe UMA lista de produtos e UMA lista de vendas, guardadas
   no localStorage do navegador (sem backend, por enquanto).

   Regra de ouro: nenhuma página mexe no localStorage direto.
   Todas usam as funções deste arquivo.

   Carregue este arquivo ANTES do JavaScript da própria página.
   ========================================================= */

/* ---------- 1. DADOS E CHAVES ---------- */

// Nomes usados para guardar as listas no localStorage
const CHAVE_PRODUTOS = "stockflow-produtos";
const CHAVE_VENDAS = "stockflow-vendas";
const CHAVE_CANAIS = "stockflow-canais";   // estado dos canais (ativo, pendente, última sincronização)

// Canais onde uma venda pode acontecer (o PDV registra sempre "loja")
const CANAIS_VENDA = ["loja", "shopee", "mercado", "amazon"];
// Canais online (a loja física não tem estoque a sincronizar)
const MARKETPLACES = ["shopee", "mercado", "amazon"];
const NOMES_CANAIS = { loja: "Loja Física", shopee: "Shopee", mercado: "Mercado Livre", amazon: "Amazon" };

/* Produtos de exemplo: só são usados na PRIMEIRA vez que o sistema
   abre (quando ainda não existe nada salvo). Depois disso, o que
   vale é o que está no localStorage.
   - quantidade: estoque disponível
   - canais:     onde o produto está vinculado
   - codigo:     código de barras (usado pelo botão "Escanear código")
   - preco:      preço de venda em reais (null = ainda NÃO cadastrado)
   - custo:      custo do produto em reais (null = ainda NÃO cadastrado)
   - imagem:     endereço da foto (null = ainda sem foto)
   Preço e custo ficam vazios de propósito: os relatórios nunca
   inventam valores. Produtos salvos antes desta versão, sem esses
   campos, são tratados como "não cadastrado".                      */
const PRODUTOS_INICIAIS = [
  { id: 1, nome: "Saia Plissada Luna",       categoria: "Saias",     quantidade: 22, canais: ["loja", "shopee", "mercado"],           codigo: "7891000100011", preco: null, custo: null, imagem: null, foto: 1 },
  { id: 2, nome: "Vestido Midi Aurora",      categoria: "Vestidos",  quantidade: 18, canais: ["loja", "shopee", "mercado", "amazon"], codigo: "7891000100028", preco: null, custo: null, imagem: null, foto: 2 },
  { id: 3, nome: "Calça Pantalona Serena",   categoria: "Calças",    quantidade: 12, canais: ["loja", "shopee", "amazon"],            codigo: "7891000100035", preco: null, custo: null, imagem: null, foto: 3 },
  { id: 4, nome: "Blusa Linho Natural",      categoria: "Blusas",    quantidade: 7,  canais: ["loja", "shopee", "mercado"],           codigo: "7891000100042", preco: null, custo: null, imagem: null, foto: 4 },
  { id: 5, nome: "Conjunto Alfaiataria Liz", categoria: "Conjuntos", quantidade: 4,  canais: ["loja", "mercado", "amazon"],           codigo: "7891000100059", preco: null, custo: null, imagem: null, foto: 5 }
];

/* ---------- 2. LER E GRAVAR NO LOCALSTORAGE ---------- */

// Lê uma lista salva. Se não existir (ou der erro), devolve o valor "padrao".
function lerArmazenamento(chave, padrao) {
  try {
    const texto = localStorage.getItem(chave);
    return texto ? JSON.parse(texto) : padrao;
  } catch (erro) {
    return padrao;
  }
}

// Grava uma lista. Devolve true se deu certo e false se falhou.
function gravarArmazenamento(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch (erro) {
    return false;
  }
}

// Cópia independente de uma lista (para não alterar o original sem querer)
function copiar(lista) {
  return JSON.parse(JSON.stringify(lista));
}

/* ---------- 3. PRODUTOS ---------- */

// Devolve TODOS os produtos. Na primeira vez, cria a lista de exemplo.
function carregarProdutos() {
  const lista = lerArmazenamento(CHAVE_PRODUTOS, null);
  if (Array.isArray(lista)) {
    return lista;
  }
  const inicial = copiar(PRODUTOS_INICIAIS);
  gravarArmazenamento(CHAVE_PRODUTOS, inicial);
  return inicial;
}

function salvarProdutos(lista) {
  return gravarArmazenamento(CHAVE_PRODUTOS, lista);
}

// Tira acentos e maiúsculas: "Calça" e "calca" ficam iguais ao comparar
function normalizarTexto(texto) {
  return String(texto).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

// Procura um produto pelo código de barras (ou devolve undefined)
function buscarProdutoPorCodigo(codigo) {
  return carregarProdutos().find(function (produto) {
    return produto.codigo === String(codigo).trim();
  });
}

/* Cadastra um produto novo. SERÁ USADA PELA PÁGINA cadastro.html.
   Evita duplicados: não aceita outro produto com o mesmo nome
   (nem o mesmo código de barras). Devolve { ok, erro, produto }. */
function adicionarProduto(novo) {
  const lista = carregarProdutos();

  const nomeRepetido = lista.some(function (p) {
    return normalizarTexto(p.nome) === normalizarTexto(novo.nome);
  });
  if (nomeRepetido) {
    return { ok: false, erro: "Já existe um produto com este nome." };
  }
  if (novo.codigo && lista.some(function (p) { return p.codigo === novo.codigo; })) {
    return { ok: false, erro: "Já existe um produto com este código de barras." };
  }

  // Preço e custo são opcionais: vazio = ainda não cadastrado
  const preco = lerValorOpcional(novo.preco);
  const custo = lerValorOpcional(novo.custo);
  if (!preco.ok || !custo.ok) {
    return { ok: false, erro: "Preço e custo devem ser números de 0 em diante." };
  }

  // O id novo é sempre o maior id existente + 1
  const proximoId = lista.reduce(function (maior, p) { return Math.max(maior, p.id); }, 0) + 1;
  const produto = {
    id: proximoId,
    nome: novo.nome,
    categoria: novo.categoria || "",
    quantidade: novo.quantidade || 0,
    canais: novo.canais || ["loja"],
    codigo: novo.codigo || "",
    preco: preco.valor,
    custo: custo.valor,
    descricao: novo.descricao || "",   // texto da descrição (com **negrito** e • listas)
    imagem: novo.imagem || null,
    foto: 0
  };
  lista.push(produto);

  if (!salvarProdutos(lista)) {
    return { ok: false, erro: "Não foi possível salvar o produto neste navegador." };
  }
  return { ok: true, produto: produto };
}

/* Muda a quantidade de alguns produtos: [{ id: 1, quantidade: 20 }, ...]
   Relê a lista salva antes de gravar, assim uma venda feita em outra
   aba nunca é sobrescrita. Devolve true se deu certo. */
function definirQuantidades(alteracoes) {
  const lista = carregarProdutos();
  alteracoes.forEach(function (alteracao) {
    const produto = lista.find(function (p) { return p.id === alteracao.id; });
    if (produto) {
      produto.quantidade = alteracao.quantidade;
    }
  });
  return salvarProdutos(lista);
}

/* ---------- 3.1 PREÇO E CUSTO ---------- */

// true quando o valor é um número de verdade (null/undefined = não cadastrado)
function temValor(valor) {
  return typeof valor === "number" && isFinite(valor);
}

/* Converte o que veio de um formulário: vazio vira null (não cadastrado);
   número válido (0 ou mais) é aceito; qualquer outra coisa é inválida. */
function lerValorOpcional(valor) {
  if (valor === undefined || valor === null || String(valor).trim() === "") {
    return { ok: true, valor: null };
  }
  const numero = Number(String(valor).replace(",", "."));
  if (!isFinite(numero) || numero < 0) {
    return { ok: false };
  }
  return { ok: true, valor: numero };
}

/* Define o preço de venda e o custo de um produto já cadastrado.
   SERÁ USADA PELA PÁGINA cadastro.html. Vazio = "não cadastrado".
   Vendas antigas guardam o preço que valia na hora; só vendas
   sem preço gravado passam a usar o preço atual do produto. */
function definirPrecoCusto(id, preco, custo) {
  const novoPreco = lerValorOpcional(preco);
  const novoCusto = lerValorOpcional(custo);
  if (!novoPreco.ok || !novoCusto.ok) {
    return { ok: false, erro: "Preço e custo devem ser números de 0 em diante." };
  }
  const lista = carregarProdutos();
  const produto = lista.find(function (p) { return p.id === id; });
  if (!produto) {
    return { ok: false, erro: "Produto não encontrado." };
  }
  produto.preco = novoPreco.valor;
  produto.custo = novoCusto.valor;
  if (!salvarProdutos(lista)) {
    return { ok: false, erro: "Não foi possível salvar neste navegador." };
  }
  return { ok: true, produto: produto };
}

/* ---------- 4. VENDAS ---------- */

// Devolve todas as vendas registradas (os relatórios vão usar isto)
function carregarVendas() {
  const lista = lerArmazenamento(CHAVE_VENDAS, []);
  return Array.isArray(lista) ? lista : [];
}

/* Registra uma venda da loja física e dá baixa no estoque.
   Recebe: { produtoId, quantidade, pagamento, canal }
   "canal" é opcional: se não vier, a venda é da loja física. Quando os
   marketplaces forem integrados, basta informar "shopee", "mercado"
   ou "amazon". O preço e o custo do produto NA HORA da venda ficam
   gravados nela (null quando ainda não cadastrados).
   Devolve: { ok: true, venda, produto } ou { ok: false, erro } */
function registrarVenda(dadosVenda) {
  const lista = carregarProdutos();
  const produto = lista.find(function (p) { return p.id === dadosVenda.produtoId; });
  const quantidade = dadosVenda.quantidade;

  const canal = dadosVenda.canal || "loja";

  // Validações: a regra mais importante é nunca vender mais do que existe
  if (CANAIS_VENDA.indexOf(canal) === -1) {
    return { ok: false, erro: "Canal de venda inválido." };
  }
  if (!produto) {
    return { ok: false, erro: "Produto não encontrado." };
  }
  if (!Number.isInteger(quantidade) || quantidade < 1) {
    return { ok: false, erro: "Informe uma quantidade inteira, de 1 em diante." };
  }
  if (quantidade > produto.quantidade) {
    return { ok: false, erro: "Estoque insuficiente: restam " + produto.quantidade + " unidade(s) de " + produto.nome + "." };
  }

  // Dá a baixa e monta o registro da venda
  produto.quantidade = produto.quantidade - quantidade;
  const venda = {
    id: "v" + Date.now(),
    data: new Date().toISOString(),   // data e hora da venda
    produtoId: produto.id,
    produtoNome: produto.nome,
    categoria: produto.categoria,
    quantidade: quantidade,
    pagamento: dadosVenda.pagamento,  // "dinheiro", "pix" ou "cartao"
    canal: canal,                     // "loja", "shopee", "mercado" ou "amazon"
    precoUnitario: temValor(produto.preco) ? produto.preco : null,
    custoUnitario: temValor(produto.custo) ? produto.custo : null
  };

  const vendas = carregarVendas();
  vendas.push(venda);

  if (!gravarArmazenamento(CHAVE_VENDAS, vendas) || !salvarProdutos(lista)) {
    return { ok: false, erro: "Não foi possível salvar a venda neste navegador." };
  }
  // O estoque mudou: os marketplaces ligados ao produto são atualizados automaticamente
  aplicarSincronizacao([produto], MARKETPLACES);
  return { ok: true, venda: venda, produto: produto };
}

/* ---------- 5. CANAIS DE VENDA ----------
   Guarda, para cada canal:
   - ativo:                 true = canal ligado (chaves da página Início)
   - pendente:              true = o estoque do canal ficou diferente do seu
   - ultimaSincronizacao:   data e hora (ISO) do último envio de estoque
   Estes dados alimentam a página E-commerces e o cabeçalho. */

// Devolve o estado dos 4 canais (canais novos começam ativos e sem pendência)
function carregarCanais() {
  const salvo = lerArmazenamento(CHAVE_CANAIS, {});
  const estado = {};
  CANAIS_VENDA.forEach(function (canal) {
    const item = salvo[canal] || {};
    estado[canal] = {
      ativo: item.ativo !== false,
      pendente: item.pendente === true,
      ultimaSincronizacao: item.ultimaSincronizacao || null
    };
  });
  return estado;
}

function salvarCanais(estado) {
  return gravarArmazenamento(CHAVE_CANAIS, estado);
}

// Liga/desliga canais: recebe { loja: true, shopee: false, ... }
function definirCanaisAtivos(mapa) {
  const estado = carregarCanais();
  CANAIS_VENDA.forEach(function (canal) {
    if (typeof mapa[canal] === "boolean") estado[canal].ativo = mapa[canal];
  });
  return salvarCanais(estado);
}

/* Avisa que o estoque de alguns produtos mudou.
   Para cada marketplace ligado a algum desses produtos:
   - se o canal está ativo e foi marcado para sincronizar -> recebe a atualização agora
   - senão -> fica "pendente" (estoque diferente do seu) até a próxima sincronização */
function aplicarSincronizacao(produtosAlterados, canaisMarcados) {
  const estado = carregarCanais();
  const agora = new Date().toISOString();

  MARKETPLACES.forEach(function (canal) {
    const afetado = produtosAlterados.some(function (produto) {
      return (produto.canais || []).indexOf(canal) !== -1;
    });
    if (!afetado) return;

    if (estado[canal].ativo && canaisMarcados.indexOf(canal) !== -1) {
      estado[canal].ultimaSincronizacao = agora;
    } else {
      estado[canal].pendente = true;
    }
  });
  salvarCanais(estado);
}

/* "Sincronizar agora": envia o estoque completo para todos os marketplaces ativos
   e limpa as pendências. Devolve a lista dos canais sincronizados. */
function sincronizarAgora() {
  const estado = carregarCanais();
  const agora = new Date().toISOString();
  const feitos = [];

  MARKETPLACES.forEach(function (canal) {
    if (estado[canal].ativo) {
      estado[canal].pendente = false;
      estado[canal].ultimaSincronizacao = agora;
      feitos.push(canal);
    }
  });
  salvarCanais(estado);
  return feitos;
}

/* ---------- 6. VENDAS COM VALOR (usadas pelos relatórios e pelo E-commerces) ---------- */

// Date -> "2026-12-05" (no fuso do computador)
function paraTexto(data) {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return data.getFullYear() + "-" + mes + "-" + dia;
}

// Data real em que a venda aconteceu (a venda guarda data e hora em ISO)
function dataDaVenda(venda) {
  return paraTexto(new Date(venda.data));
}

function horaDaVenda(venda) {
  const data = new Date(venda.data);
  return String(data.getHours()).padStart(2, "0") + ":" + String(data.getMinutes()).padStart(2, "0");
}

const formatoMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

// "R$ 1.240,00" — ou "—" quando o valor não existe (null)
function formatarMoeda(valor) {
  return valor === null ? "—" : formatoMoeda.format(valor);
}

/* Devolve todas as vendas já com:
   - valor: preço x quantidade (null se o preço não foi cadastrado)
   - lucro: (preço - custo) x quantidade (null se faltar preço OU custo)
   Usa o preço gravado na venda; se não houver, usa o preço atual do produto.
   Nenhum valor é inventado. */
function vendasComValor() {
  const porId = {};
  carregarProdutos().forEach(function (produto) { porId[produto.id] = produto; });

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

/* ---------- 7. MENSAGEM DE CONFIRMAÇÃO (compartilhada) ----------
   Mostra o aviso no canto da tela. A página precisa ter
   <div class="mensagem" id="mensagem"></div>.
   tipo: "aviso" deixa a mensagem roxa, "erro" deixa vermelha;
   sem tipo, ela fica verde. */
let temporizadorMensagem;

function mostrarMensagem(texto, tipo) {
  const caixa = document.getElementById("mensagem");
  caixa.textContent = texto;
  caixa.className = "mensagem visivel" + (tipo === "aviso" ? " aviso" : tipo === "erro" ? " erro" : "");
  clearTimeout(temporizadorMensagem);
  temporizadorMensagem = setTimeout(function () {
    caixa.classList.remove("visivel");
  }, 4000);
}