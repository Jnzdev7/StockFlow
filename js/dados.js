/* =========================================================
   StockFlow · js/dados.js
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

/* Produtos de exemplo: só são usados na PRIMEIRA vez que o sistema
   abre (quando ainda não existe nada salvo). Depois disso, o que
   vale é o que está no localStorage.
   - quantidade: estoque disponível
   - canais:     onde o produto está vinculado
   - codigo:     código de barras (usado pelo botão "Escanear código")
   - imagem:     endereço da foto (null = ainda sem foto)         */
const PRODUTOS_INICIAIS = [
  { id: 1, nome: "Saia Plissada Luna",       categoria: "Saias",     quantidade: 22, canais: ["loja", "shopee", "mercado"],           codigo: "7891000100011", imagem: null, foto: 1 },
  { id: 2, nome: "Vestido Midi Aurora",      categoria: "Vestidos",  quantidade: 18, canais: ["loja", "shopee", "mercado", "amazon"], codigo: "7891000100028", imagem: null, foto: 2 },
  { id: 3, nome: "Calça Pantalona Serena",   categoria: "Calças",    quantidade: 12, canais: ["loja", "shopee", "amazon"],            codigo: "7891000100035", imagem: null, foto: 3 },
  { id: 4, nome: "Blusa Linho Natural",      categoria: "Blusas",    quantidade: 7,  canais: ["loja", "shopee", "mercado"],           codigo: "7891000100042", imagem: null, foto: 4 },
  { id: 5, nome: "Conjunto Alfaiataria Liz", categoria: "Conjuntos", quantidade: 4,  canais: ["loja", "mercado", "amazon"],           codigo: "7891000100059", imagem: null, foto: 5 }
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

  // O id novo é sempre o maior id existente + 1
  const proximoId = lista.reduce(function (maior, p) { return Math.max(maior, p.id); }, 0) + 1;
  const produto = {
    id: proximoId,
    nome: novo.nome,
    categoria: novo.categoria || "",
    quantidade: novo.quantidade || 0,
    canais: novo.canais || ["loja"],
    codigo: novo.codigo || "",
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

/* ---------- 4. VENDAS ---------- */

// Devolve todas as vendas registradas (os relatórios vão usar isto)
function carregarVendas() {
  const lista = lerArmazenamento(CHAVE_VENDAS, []);
  return Array.isArray(lista) ? lista : [];
}

/* Registra uma venda da loja física e dá baixa no estoque.
   Recebe: { produtoId, quantidade, pagamento }
   Devolve: { ok: true, venda, produto } ou { ok: false, erro } */
function registrarVenda(dadosVenda) {
  const lista = carregarProdutos();
  const produto = lista.find(function (p) { return p.id === dadosVenda.produtoId; });
  const quantidade = dadosVenda.quantidade;

  // Validações: a regra mais importante é nunca vender mais do que existe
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
    canal: "loja"                     // venda feita no balcão
  };

  const vendas = carregarVendas();
  vendas.push(venda);

  if (!gravarArmazenamento(CHAVE_VENDAS, vendas) || !salvarProdutos(lista)) {
    return { ok: false, erro: "Não foi possível salvar a venda neste navegador." };
  }
  return { ok: true, venda: venda, produto: produto };
}

/* ---------- 5. MENSAGEM DE CONFIRMAÇÃO (compartilhada) ----------
   Mostra o aviso no canto da tela. A página precisa ter
   <div class="mensagem" id="mensagem"></div>.
   tipo: "aviso" deixa a mensagem roxa; sem tipo, ela fica verde. */
let temporizadorMensagem;

function mostrarMensagem(texto, tipo) {
  const caixa = document.getElementById("mensagem");
  caixa.textContent = texto;
  caixa.className = "mensagem visivel" + (tipo === "aviso" ? " aviso" : "");
  clearTimeout(temporizadorMensagem);
  temporizadorMensagem = setTimeout(function () {
    caixa.classList.remove("visivel");
  }, 4000);
}