/* =========================================================
   StockFlow · js/pdv.js
   Funcionalidades EXCLUSIVAS da página PDV (pdv.html).
   O tema e as chaves de canais ficam em tema.js e canais.js.
   Os produtos e as vendas ficam em js/dados.js, compartilhados
   com o Estoque: o PDV NÃO tem estoque próprio.

   O que este arquivo faz:
   1. Carrega os produtos no seletor
   2. Valida produto e quantidade
   3. Registra a venda e dá baixa no estoque
   4. Lê código de barras (câmera ou digitado)
   5. Mantém a página atualizada com o estoque
   ========================================================= */

/* ---------- Elementos da página ---------- */
const selectProduto = document.getElementById("selectProduto");
const campoQtd = document.getElementById("campoQtd");
const avisoVenda = document.getElementById("avisoVenda");
const botaoConfirmar = document.getElementById("botaoConfirmar");

const botaoEscanear = document.getElementById("botaoEscanear");
const painelScanner = document.getElementById("painelScanner");
const videoScanner = document.getElementById("videoScanner");
const statusScanner = document.getElementById("statusScanner");
const formCodigo = document.getElementById("formCodigo");
const campoCodigo = document.getElementById("campoCodigo");
const botaoFecharScanner = document.getElementById("botaoFecharScanner");

// Nomes bonitos para mostrar na mensagem de confirmação
const nomesPagamento = { dinheiro: "Dinheiro", pix: "Pix", cartao: "Cartão" };

// Lista de produtos que está no seletor agora
let produtos = [];

/* ---------- 1. CARREGAR OS PRODUTOS NO SELETOR ---------- */

// "1 unidade" / "18 unidades"
function textoUnidades(quantidade) {
  return quantidade === 1 ? "unidade" : "unidades";
}

/* Lê os produtos salvos e recria as opções do seletor
   ("Nome — 18 unidades"). Tenta manter selecionado o produto
   que já estava escolhido (idParaManter). */
function carregarLista(idParaManter) {
  produtos = carregarProdutos();
  selectProduto.innerHTML = "";

  if (produtos.length === 0) {
    selectProduto.innerHTML = '<option value="">Nenhum produto cadastrado</option>';
    atualizarFormulario();
    return;
  }

  produtos.forEach(function (produto) {
    const opcao = document.createElement("option");
    opcao.value = produto.id;
    opcao.textContent = produto.nome + " — " + produto.quantidade + " " + textoUnidades(produto.quantidade);
    // Produto sem estoque aparece, mas não pode ser escolhido
    if (produto.quantidade <= 0) {
      opcao.disabled = true;
      opcao.textContent += " (esgotado)";
    }
    selectProduto.appendChild(opcao);
  });

  // Escolhe o produto: o anterior (se ainda tiver estoque) ou o primeiro disponível
  const manter = produtos.find(function (p) { return p.id === idParaManter && p.quantidade > 0; });
  const primeiro = produtos.find(function (p) { return p.quantidade > 0; });
  const escolhido = manter || primeiro;
  if (escolhido) {
    selectProduto.value = escolhido.id;
  }
  atualizarFormulario();
}

// Devolve o produto que está selecionado (ou undefined)
function produtoSelecionado() {
  return produtos.find(function (p) { return p.id === Number(selectProduto.value); });
}

/* ---------- 2. VALIDAR A VENDA ---------- */

// Devolve o texto do erro, ou "" quando está tudo certo
function validarVenda() {
  const produto = produtoSelecionado();
  if (!produto) {
    return produtos.length === 0 ? "Nenhum produto cadastrado." : "Todos os produtos estão sem estoque.";
  }

  const texto = campoQtd.value.trim();
  const quantidade = Number(texto);
  if (texto === "") {
    return "Informe a quantidade vendida.";
  }
  if (!Number.isInteger(quantidade) || quantidade < 1) {
    return "A quantidade deve ser um número inteiro, de 1 em diante.";
  }
  // Regra principal: não vender mais do que existe
  if (quantidade > produto.quantidade) {
    return "Quantidade maior que o estoque disponível: restam " + produto.quantidade + " " + textoUnidades(produto.quantidade) + ".";
  }
  return "";
}

// Mostra (ou esconde) o erro e liga/desliga o botão de confirmar
function atualizarFormulario() {
  const erro = validarVenda();
  const produto = produtoSelecionado();

  avisoVenda.textContent = erro;
  avisoVenda.hidden = (erro === "");
  botaoConfirmar.disabled = (erro !== "");

  // O campo de quantidade nunca aceita mais que o estoque (ajuda o teclado/setinhas)
  campoQtd.max = produto ? produto.quantidade : "";
}

selectProduto.addEventListener("change", atualizarFormulario);
campoQtd.addEventListener("input", atualizarFormulario);

/* ---------- 3. CONFIRMAR A VENDA ---------- */
botaoConfirmar.addEventListener("click", function () {
  const produto = produtoSelecionado();
  const quantidade = Number(campoQtd.value);
  const pagamento = document.querySelector('input[name="pagamento"]:checked').value;

  // registrarVenda (dados.js) valida de novo, dá a baixa e guarda a venda
  const resultado = registrarVenda({ produtoId: produto.id, quantidade: quantidade, pagamento: pagamento });

  if (!resultado.ok) {
    // Ex.: o estoque mudou em outra aba. Mostra o erro e atualiza a lista.
    carregarLista(produto.id);
    avisoVenda.textContent = resultado.erro;
    avisoVenda.hidden = false;
    return;
  }

  // Sucesso: atualiza o seletor (com o estoque novo) e limpa a quantidade
  const restante = resultado.produto.quantidade;
  carregarLista(produto.id);
  campoQtd.value = 1;
  atualizarFormulario();

  // Confirmação visual: mensagem + botão verde por um instante
  mostrarMensagem(
    "Venda registrada! " + quantidade + " × " + produto.nome + " (" + nomesPagamento[pagamento] + "). " +
    "Restam " + restante + " " + textoUnidades(restante) + " em estoque."
  );
  botaoConfirmar.classList.add("sucesso");
  setTimeout(function () { botaoConfirmar.classList.remove("sucesso"); }, 1800);
});

/* ---------- 4. LEITURA DE CÓDIGO DE BARRAS ----------
   Caminho 1: câmera + BarcodeDetector (se o navegador permitir).
   Caminho 2: digitar o código (sempre disponível). */
let fluxoCamera = null;        // a câmera aberta
let temporizadorLeitura = null; // repete a leitura a cada instante

// Desliga a câmera (importante: senão a luz da câmera fica acesa)
function pararCamera() {
  clearInterval(temporizadorLeitura);
  temporizadorLeitura = null;
  if (fluxoCamera) {
    fluxoCamera.getTracks().forEach(function (faixa) { faixa.stop(); });
    fluxoCamera = null;
  }
  videoScanner.srcObject = null;
  videoScanner.hidden = true;
}

function fecharScanner() {
  pararCamera();
  painelScanner.hidden = true;
}

// Mostra o campo para digitar o código, com um aviso do motivo
function usarDigitacao(motivo) {
  statusScanner.textContent = motivo + " Digite o código de barras abaixo.";
  campoCodigo.focus();
}

// Clique em "Escanear código"
botaoEscanear.addEventListener("click", async function () {
  painelScanner.hidden = false;
  campoCodigo.value = "";
  pararCamera();

  // O navegador consegue abrir a câmera e ler códigos?
  const temCamera = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
  const temLeitor = "BarcodeDetector" in window;
  if (!temCamera || !temLeitor) {
    usarDigitacao("Este navegador não consegue ler códigos pela câmera.");
    return;
  }

  try {
    statusScanner.textContent = "Aponte a câmera para o código de barras da etiqueta...";
    fluxoCamera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    videoScanner.srcObject = fluxoCamera;
    videoScanner.hidden = false;
    await videoScanner.play();

    // A cada 0,4 segundo, tenta achar um código na imagem da câmera
    const leitor = new BarcodeDetector();
    temporizadorLeitura = setInterval(async function () {
      try {
        const codigos = await leitor.detect(videoScanner);
        if (codigos.length > 0) {
          usarCodigo(codigos[0].rawValue);
        }
      } catch (erro) { /* frame sem código: tenta de novo */ }
    }, 400);
  } catch (erro) {
    // Permissão negada, câmera ocupada ou inexistente
    pararCamera();
    usarDigitacao("Não foi possível usar a câmera (verifique a permissão).");
  }
});

// Digitar o código e apertar Enter (ou clicar em "Usar código")
formCodigo.addEventListener("submit", function (evento) {
  evento.preventDefault();
  usarCodigo(campoCodigo.value);
});

botaoFecharScanner.addEventListener("click", fecharScanner);

// Procura o produto pelo código e o seleciona no formulário
function usarCodigo(codigo) {
  codigo = String(codigo).trim();
  if (codigo === "") {
    statusScanner.textContent = "Digite o código de barras.";
    return;
  }

  const produto = buscarProdutoPorCodigo(codigo);  // função do dados.js
  if (!produto) {
    statusScanner.textContent = "Código " + codigo + " não encontrado nos produtos cadastrados.";
    return;
  }
  if (produto.quantidade <= 0) {
    statusScanner.textContent = produto.nome + " está sem estoque.";
    return;
  }

  // Achou: seleciona o produto, volta a quantidade para 1 e fecha o leitor
  fecharScanner();
  selectProduto.value = produto.id;
  campoQtd.value = 1;
  atualizarFormulario();
  mostrarMensagem("Produto selecionado: " + produto.nome + ".", "aviso");
}

// Ao sair da página, garante que a câmera seja desligada
window.addEventListener("pagehide", pararCamera);

/* ---------- 5. MANTER A PÁGINA ATUALIZADA ---------- */

// Outra aba (ex.: Estoque) alterou os produtos
window.addEventListener("storage", function (evento) {
  if (evento.key === CHAVE_PRODUTOS) {
    carregarLista(Number(selectProduto.value));
  }
});

// O usuário voltou para esta página pelo botão "Voltar" do navegador
window.addEventListener("pageshow", function (evento) {
  if (evento.persisted) {
    carregarLista(Number(selectProduto.value));
  }
});

/* ---------- INÍCIO ---------- */
carregarLista();