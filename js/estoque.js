/* =========================================================
   StockFlow · js/estoque.js
   Funcionalidades EXCLUSIVAS da página Estoque (estoque.html).
   O tema e as chaves de canais ficam em tema.js e canais.js.

   O que este arquivo faz:
   1. Guarda os produtos fictícios
   2. Desenha a tabela na tela
   3. Pesquisa e filtro por situação do estoque
   4. Altera a quantidade (e a situação muda sozinha)
   5. Salva as alterações e mostra uma mensagem
   ========================================================= */

/* ---------- 1. DADOS FICTÍCIOS ---------- */

// Abaixo desta quantidade o produto é considerado "Estoque baixo"
const LIMITE_ESTOQUE_BAIXO = 10;

// Total fictício mostrado no topo da lista (só 5 produtos aparecem aqui)
const TOTAL_CADASTRADOS = 63;

/* Cada produto tem:
   - quantidade:       valor mostrado (e editado) na tela
   - quantidadeSalva:  último valor confirmado pelo botão "Salvar Alterações"
   - canais:           onde o produto está vinculado
   - foto:             número do degradê de exemplo (veja .foto--1 ... no CSS) */
const produtos = [
  { id: 1, nome: "Saia Plissada Luna",       categoria: "Saias",     quantidade: 22, quantidadeSalva: 22, canais: ["loja", "shopee", "mercado"],             foto: 1 },
  { id: 2, nome: "Vestido Midi Aurora",      categoria: "Vestidos",  quantidade: 18, quantidadeSalva: 18, canais: ["loja", "shopee", "mercado", "amazon"],   foto: 2 },
  { id: 3, nome: "Calça Pantalona Serena",   categoria: "Calças",    quantidade: 12, quantidadeSalva: 12, canais: ["loja", "shopee", "amazon"],              foto: 3 },
  { id: 4, nome: "Blusa Linho Natural",      categoria: "Blusas",    quantidade: 7,  quantidadeSalva: 7,  canais: ["loja", "shopee", "mercado"],             foto: 4 },
  { id: 5, nome: "Conjunto Alfaiataria Liz", categoria: "Conjuntos", quantidade: 4,  quantidadeSalva: 4,  canais: ["loja", "mercado", "amazon"],             foto: 5 }
];

// Logotipo de cada canal (os desenhos estão no sprite SVG do estoque.html)
const logosCanais = {
  loja:    { nome: "Loja Física",   simbolo: "#l-loja" },
  shopee:  { nome: "Shopee",        simbolo: "#l-shopee" },
  mercado: { nome: "Mercado Livre", simbolo: "#l-mercado" },
  amazon:  { nome: "Amazon",        simbolo: "#l-amazon" }
};

/* ---------- Elementos da página ---------- */
const listaProdutos = document.getElementById("listaProdutos");
const campoBusca = document.getElementById("campoBusca");
const filtroSituacao = document.getElementById("filtroSituacao");
const botaoSalvar = document.getElementById("botaoSalvar");
const mensagem = document.getElementById("mensagem");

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

  return '<tr data-id="' + produto.id + '">' +
    '<td><div class="foto foto--' + produto.foto + '" role="img" aria-label="Foto de ' + produto.nome + '"></div></td>' +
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

// Tira acentos e maiúsculas para a busca ("calca" encontra "Calça")
function normalizar(texto) {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Desenha só os produtos que passam na busca E no filtro de situação
function mostrarProdutos() {
  const busca = normalizar(campoBusca.value.trim());
  const filtro = filtroSituacao.value; // "todos", "bom" ou "baixo"

  const visiveis = produtos.filter(function (produto) {
    const combinaNome = normalizar(produto.nome).includes(busca);
    const combinaSituacao = (filtro === "todos") || (calcularSituacao(produto.quantidade) === filtro);
    return combinaNome && combinaSituacao;
  });

  if (visiveis.length === 0) {
    listaProdutos.innerHTML = '<tr><td class="vazio" colspan="6">Nenhum produto encontrado.</td></tr>';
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

// Enquanto digita: atualiza o produto e a etiqueta de situação daquela linha.
// A linha NÃO é redesenhada, para o campo não perder o foco.
listaProdutos.addEventListener("input", function (evento) {
  if (!evento.target.classList.contains("campo-qtd")) return;

  const linha = evento.target.closest("tr");
  const produto = produtos.find(function (p) { return p.id === Number(linha.dataset.id); });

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
  const produto = produtos.find(function (p) {
    return p.id === Number(evento.target.closest("tr").dataset.id);
  });
  evento.target.value = produto.quantidade;
});

/* ---------- 5. SALVAR ALTERAÇÕES ---------- */

// Mostra a mensagem por alguns segundos
let temporizadorMensagem;
function mostrarMensagem(texto, tipo) {
  mensagem.textContent = texto;
  mensagem.className = "mensagem visivel" + (tipo === "aviso" ? " aviso" : "");
  clearTimeout(temporizadorMensagem);
  temporizadorMensagem = setTimeout(function () {
    mensagem.classList.remove("visivel");
  }, 4000);
}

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

  // Quais canais estão marcados em "Sincronizar alterações"?
  const marcados = document.querySelectorAll(".sync-opcao input:checked");
  const canais = Array.from(marcados).map(function (caixa) { return caixa.value; });

  // "Confirma" as quantidades e redesenha a tabela com os dados atualizados
  alterados.forEach(function (p) { p.quantidadeSalva = p.quantidade; });
  mostrarProdutos();

  // Mensagem de confirmação
  let texto = alterados.length === 1
    ? "Alterações salvas! 1 produto atualizado. "
    : "Alterações salvas! " + alterados.length + " produtos atualizados. ";
  texto += canais.length > 0
    ? "Estoque sincronizado com " + listaEmTexto(canais) + "."
    : "Nenhum canal foi marcado: só o estoque da loja foi atualizado.";
  mostrarMensagem(texto);
});

/* ---------- INÍCIO ---------- */
document.getElementById("totalProdutos").textContent = TOTAL_CADASTRADOS + " produtos cadastrados";
mostrarProdutos();