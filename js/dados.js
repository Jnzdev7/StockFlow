/* =========================================================
   Stockflow · js/dados.js
   DADOS COMPARTILHADOS entre as páginas (Estoque, PDV e,
   futuramente, Cadastro e Relatórios).
   ========================================================= */

/* ---------- 1. DADOS E CHAVES ---------- */

const CHAVE_PRODUTOS = "stockflow-produtos";
const CHAVE_VENDAS = "stockflow-vendas";
const CHAVE_CANAIS = "stockflow-canais";

const CANAIS_VENDA = ["loja", "shopee", "mercado", "amazon"];
const MARKETPLACES = ["shopee", "mercado", "amazon"];

const NOMES_CANAIS = {
  loja: "Loja Física",
  shopee: "Shopee",
  mercado: "Mercado Livre",
  amazon: "Amazon"
};

/* ---------- PRODUTOS INICIAIS ---------- */

const PRODUTOS_INICIAIS = [
  {
    id: 1,
    nome: "Saia Plissada Luna",
    categoria: "Saias",
    quantidade: 22,
    canais: ["loja", "shopee", "mercado"],
    codigo: "7891000100011",
    preco: null,
    custo: null,
    imagem: "../img/saia-plissada-luna.jpg",
    foto: 1
  },
  {
    id: 2,
    nome: "Vestido Midi Aurora",
    categoria: "Vestidos",
    quantidade: 18,
    canais: ["loja", "shopee", "mercado", "amazon"],
    codigo: "7891000100028",
    preco: null,
    custo: null,
    imagem: "../img/vestido-midi-aurora.jpg",
    foto: 2
  },
  {
    id: 3,
    nome: "Calça Pantalona Serena",
    categoria: "Calças",
    quantidade: 12,
    canais: ["loja", "shopee", "amazon"],
    codigo: "7891000100035",
    preco: null,
    custo: null,
    imagem: "../img/calca-pantalona-serena.jpg",
    foto: 3
  },
  {
    id: 4,
    nome: "Blusa Linho Natural",
    categoria: "Blusas",
    quantidade: 7,
    canais: ["loja", "shopee", "mercado"],
    codigo: "7891000100042",
    preco: null,
    custo: null,
    imagem: "../img/blusa-linho-natural.jpg",
    foto: 4
  },
  {
    id: 5,
    nome: "Conjunto Alfaiataria Liz",
    categoria: "Conjuntos",
    quantidade: 4,
    canais: ["loja", "mercado", "amazon"],
    codigo: "7891000100059",
    preco: null,
    custo: null,
    imagem: "../img/conjunto-alfaiataria-liz.jpg",
    foto: 5
  }
];

/* ---------- 2. LER E GRAVAR NO LOCALSTORAGE ---------- */

function lerArmazenamento(chave, padrao) {
  try {
    const texto = localStorage.getItem(chave);
    return texto ? JSON.parse(texto) : padrao;
  } catch (erro) {
    return padrao;
  }
}

function gravarArmazenamento(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch (erro) {
    return false;
  }
}

function copiar(lista) {
  return JSON.parse(JSON.stringify(lista));
}

/* ---------- 3. PRODUTOS ---------- */

function carregarProdutos() {
  const lista = lerArmazenamento(CHAVE_PRODUTOS, null);

  if (Array.isArray(lista)) {
    let atualizou = false;

    lista.forEach(function (produto) {
      const exemplo = PRODUTOS_INICIAIS.find(function (item) {
        return item.id === produto.id;
      });

      if (exemplo && !produto.imagem) {
        produto.imagem = exemplo.imagem;
        atualizou = true;
      }
    });

    if (atualizou) {
      gravarArmazenamento(CHAVE_PRODUTOS, lista);
    }

    return lista;
  }

  const inicial = copiar(PRODUTOS_INICIAIS);
  gravarArmazenamento(CHAVE_PRODUTOS, inicial);

  return inicial;
}

function salvarProdutos(lista) {
  return gravarArmazenamento(CHAVE_PRODUTOS, lista);
}

function normalizarTexto(texto) {
  return String(texto)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function buscarProdutoPorCodigo(codigo) {
  return carregarProdutos().find(function (produto) {
    return produto.codigo === String(codigo).trim();
  });
}

/* ---------- CADASTRAR PRODUTO ---------- */

function adicionarProduto(novo) {
  const lista = carregarProdutos();

  const nomeRepetido = lista.some(function (p) {
    return normalizarTexto(p.nome) === normalizarTexto(novo.nome);
  });

  if (nomeRepetido) {
    return {
      ok: false,
      erro: "Já existe um produto com este nome."
    };
  }

  if (novo.codigo && lista.some(function (p) {
    return p.codigo === novo.codigo;
  })) {
    return {
      ok: false,
      erro: "Já existe um produto com este código de barras."
    };
  }

  const preco = lerValorOpcional(novo.preco);
  const custo = lerValorOpcional(novo.custo);

  if (!preco.ok || !custo.ok) {
    return {
      ok: false,
      erro: "Preço e custo devem ser números de 0 em diante."
    };
  }

  const proximoId = lista.reduce(function (maior, p) {
    return Math.max(maior, p.id);
  }, 0) + 1;

  const produto = {
    id: proximoId,
    nome: novo.nome,
    categoria: novo.categoria || "",
    quantidade: novo.quantidade || 0,
    canais: novo.canais || ["loja"],
    codigo: novo.codigo || "",
    preco: preco.valor,
    custo: custo.valor,
    descricao: novo.descricao || "",
    imagem: novo.imagem || null,
    foto: 0
  };

  produto.sku = gerarSku(produto);

  lista.push(produto);

  if (!salvarProdutos(lista)) {
    return {
      ok: false,
      erro: "Não foi possível salvar o produto neste navegador."
    };
  }

  return {
    ok: true,
    produto: produto
  };
}

/* ---------- ALTERAR QUANTIDADES ---------- */

function definirQuantidades(alteracoes) {
  const lista = carregarProdutos();

  alteracoes.forEach(function (alteracao) {
    const produto = lista.find(function (p) {
      return p.id === alteracao.id;
    });

    if (produto) {
      produto.quantidade = alteracao.quantidade;
    }
  });

  return salvarProdutos(lista);
}

/* ---------- 3.1 PREÇO E CUSTO ---------- */

function temValor(valor) {
  return typeof valor === "number" && isFinite(valor);
}

function lerValorOpcional(valor) {
  if (
    valor === undefined ||
    valor === null ||
    String(valor).trim() === ""
  ) {
    return {
      ok: true,
      valor: null
    };
  }

  const numero = Number(String(valor).replace(",", "."));

  if (!isFinite(numero) || numero < 0) {
    return {
      ok: false
    };
  }

  return {
    ok: true,
    valor: numero
  };
}

function definirPrecoCusto(id, preco, custo) {
  const novoPreco = lerValorOpcional(preco);
  const novoCusto = lerValorOpcional(custo);

  if (!novoPreco.ok || !novoCusto.ok) {
    return {
      ok: false,
      erro: "Preço e custo devem ser números de 0 em diante."
    };
  }

  const lista = carregarProdutos();

  const produto = lista.find(function (p) {
    return p.id === id;
  });

  if (!produto) {
    return {
      ok: false,
      erro: "Produto não encontrado."
    };
  }

  produto.preco = novoPreco.valor;
  produto.custo = novoCusto.valor;

  if (!salvarProdutos(lista)) {
    return {
      ok: false,
      erro: "Não foi possível salvar neste navegador."
    };
  }

  return {
    ok: true,
    produto: produto
  };
}

/* ---------- 3.2 SKU, DINHEIRO E EDIÇÃO RÁPIDA ---------- */

function gerarSku(produto) {
  const palavras = normalizarTexto(produto.nome)
    .split(/[^a-z0-9]+/)
    .filter(function (palavra) {
      return palavra !== "";
    });

  const categoria = normalizarTexto(produto.categoria || "")
    .replace(/[^a-z0-9]/g, "");

  const primeira = (palavras[0] || "prd").slice(0, 3);
  const ultima = (
    palavras.length > 1
      ? palavras[palavras.length - 1]
      : (categoria || palavras[0] || "prd")
  ).slice(0, 3);

  return (
    primeira + "-" + ultima + "-" +
    String(produto.id).padStart(3, "0")
  ).toUpperCase();
}

function obterSku(produto) {
  return produto.sku || gerarSku(produto);
}

function lerDinheiro(texto) {
  const limpo = String(texto).replace(/[^\d,.-]/g, "");

  if (limpo === "") {
    return null;
  }

  const normal = limpo.indexOf(",") !== -1
    ? limpo.replace(/\./g, "").replace(",", ".")
    : limpo;

  const numero = Number(normal);

  return isFinite(numero) ? numero : NaN;
}

function salvarEdicaoProduto(id, mudancas) {
  const preco = lerDinheiro(
    mudancas.preco === undefined || mudancas.preco === null
      ? ""
      : mudancas.preco
  );

  if (preco === null || isNaN(preco) || preco <= 0) {
    return {
      ok: false,
      erro: "Informe um preço de venda maior que zero."
    };
  }

  const descricao = String(mudancas.descricao || "").trim();

  if (descricao.length > 1000) {
    return {
      ok: false,
      erro: "A descrição pode ter no máximo 1000 caracteres."
    };
  }

  const canais = CANAIS_VENDA.filter(function (canal) {
    return (mudancas.canais || []).indexOf(canal) !== -1;
  });

  const lista = carregarProdutos();

  const produto = lista.find(function (item) {
    return item.id === id;
  });

  if (!produto) {
    return {
      ok: false,
      erro: "Produto não encontrado."
    };
  }

  const canaisAntes = (produto.canais || []).slice();

  produto.preco = preco;
  produto.descricao = descricao;
  produto.canais = canais;
  produto.sku = obterSku(produto);

  if (!salvarProdutos(lista)) {
    return {
      ok: false,
      erro: "Não foi possível salvar neste navegador."
    };
  }

  const envolvidos = CANAIS_VENDA.filter(function (canal) {
    return (
      canais.indexOf(canal) !== -1 ||
      canaisAntes.indexOf(canal) !== -1
    );
  });

  aplicarSincronizacao(
    [Object.assign({}, produto, { canais: envolvidos })],
    envolvidos
  );

  const estado = carregarCanais();

  const pausados = envolvidos.filter(function (canal) {
    return canal !== "loja" && !estado[canal].ativo;
  });

  return {
    ok: true,
    produto: produto,
    pausados: pausados
  };
}

/* ---------- 4. VENDAS ---------- */

function carregarVendas() {
  const lista = lerArmazenamento(CHAVE_VENDAS, []);

  return Array.isArray(lista) ? lista : [];
}

function registrarVenda(dadosVenda) {
  const lista = carregarProdutos();

  const produto = lista.find(function (p) {
    return p.id === dadosVenda.produtoId;
  });

  const quantidade = dadosVenda.quantidade;
  const canal = dadosVenda.canal || "loja";

  if (CANAIS_VENDA.indexOf(canal) === -1) {
    return {
      ok: false,
      erro: "Canal de venda inválido."
    };
  }

  if (!produto) {
    return {
      ok: false,
      erro: "Produto não encontrado."
    };
  }

  if (!Number.isInteger(quantidade) || quantidade < 1) {
    return {
      ok: false,
      erro: "Informe uma quantidade inteira, de 1 em diante."
    };
  }

  if (quantidade > produto.quantidade) {
    return {
      ok: false,
      erro: "Estoque insuficiente: restam " +
        produto.quantidade + " unidade(s) de " +
        produto.nome + "."
    };
  }

  produto.quantidade = produto.quantidade - quantidade;

  const venda = {
    id: "v" + Date.now(),
    data: new Date().toISOString(),
    produtoId: produto.id,
    produtoNome: produto.nome,
    categoria: produto.categoria,
    quantidade: quantidade,
    pagamento: dadosVenda.pagamento,
    canal: canal,
    precoUnitario: temValor(produto.preco) ? produto.preco : null,
    custoUnitario: temValor(produto.custo) ? produto.custo : null
  };

  const vendas = carregarVendas();
  vendas.push(venda);

  if (
    !gravarArmazenamento(CHAVE_VENDAS, vendas) ||
    !salvarProdutos(lista)
  ) {
    return {
      ok: false,
      erro: "Não foi possível salvar a venda neste navegador."
    };
  }

  aplicarSincronizacao([produto], MARKETPLACES);

  return {
    ok: true,
    venda: venda,
    produto: produto
  };
}

/* ---------- 5. CANAIS DE VENDA ---------- */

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

function definirCanaisAtivos(mapa) {
  const estado = carregarCanais();

  CANAIS_VENDA.forEach(function (canal) {
    if (typeof mapa[canal] === "boolean") {
      estado[canal].ativo = mapa[canal];
    }
  });

  return salvarCanais(estado);
}

function aplicarSincronizacao(produtosAlterados, canaisMarcados) {
  const estado = carregarCanais();
  const agora = new Date().toISOString();

  MARKETPLACES.forEach(function (canal) {
    const afetado = produtosAlterados.some(function (produto) {
      return (produto.canais || []).indexOf(canal) !== -1;
    });

    if (!afetado) return;

    if (
      estado[canal].ativo &&
      canaisMarcados.indexOf(canal) !== -1
    ) {
      estado[canal].ultimaSincronizacao = agora;
    } else {
      estado[canal].pendente = true;
    }
  });

  salvarCanais(estado);
}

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

/* ---------- 6. VENDAS COM VALOR ---------- */

function paraTexto(data) {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");

  return data.getFullYear() + "-" + mes + "-" + dia;
}

function dataDaVenda(venda) {
  return paraTexto(new Date(venda.data));
}

function horaDaVenda(venda) {
  const data = new Date(venda.data);

  return String(data.getHours()).padStart(2, "0") +
    ":" +
    String(data.getMinutes()).padStart(2, "0");
}

const formatoMoeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL"
});

function formatarMoeda(valor) {
  return valor === null ? "—" : formatoMoeda.format(valor);
}

function vendasComValor() {
  const porId = {};

  carregarProdutos().forEach(function (produto) {
    porId[produto.id] = produto;
  });

  return carregarVendas().map(function (venda) {
    const produto = porId[venda.produtoId] || {};

    const preco = temValor(venda.precoUnitario)
      ? venda.precoUnitario
      : (temValor(produto.preco) ? produto.preco : null);

    const custo = temValor(venda.custoUnitario)
      ? venda.custoUnitario
      : (temValor(produto.custo) ? produto.custo : null);

    return {
      data: dataDaVenda(venda),
      hora: horaDaVenda(venda),
      momento: new Date(venda.data).getTime(),
      produtoId: venda.produtoId,
      produtoNome: venda.produtoNome,
      quantidade: venda.quantidade,
      canal: venda.canal || "loja",
      valor: preco === null
        ? null
        : preco * venda.quantidade,
      lucro: (preco !== null && custo !== null)
        ? (preco - custo) * venda.quantidade
        : null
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
  caixa.className = "mensagem visivel" +
    (tipo === "aviso" ? " aviso" : tipo === "erro" ? " erro" : "");

  clearTimeout(temporizadorMensagem);

  temporizadorMensagem = setTimeout(function () {
    caixa.classList.remove("visivel");
  }, 4000);
}