/* =========================================================
   Stockflow · js/cadastro.js
   Funcionalidades EXCLUSIVAS da página Cadastro (cadastro.html).
   O tema e as chaves de canais ficam em tema.js e canais.js.
   Os produtos são guardados pelo js/dados.js (adicionarProduto),
   o mesmo lugar que o Estoque e o PDV usam.

   O que este arquivo faz:
   1. Preço e custo: aceita "59,90" e mostra "R$ 59,90"
   2. Foto: escolher ou arrastar uma imagem (vira um quadrado pequeno)
   3. Descrição: botões de negrito e lista
   4. Leitor de código de barras / QR Code (câmera ou digitado)
   5. Salvar o produto e publicar nos canais marcados
   ========================================================= */

/* Tudo fica dentro desta função: assim as variáveis deste arquivo
   não se misturam com as de tema.js, dados.js e canais.js. */
(function () {
  "use strict";

  /* ---------- Elementos da página ---------- */
  const formulario = document.getElementById("formCadastro");
  const campoNome = document.getElementById("nomeProduto");
  const campoCategoria = document.getElementById("categoriaProduto");
  const campoPreco = document.getElementById("precoProduto");
  const campoQuantidade = document.getElementById("quantidadeProduto");
  const campoCusto = document.getElementById("custoProduto");
  const campoCodigo = document.getElementById("codigoProduto");
  const campoDescricao = document.getElementById("descricaoProduto");

  const areaFoto = document.getElementById("areaFoto");
  const arquivoFoto = document.getElementById("arquivoFoto");
  const fotoVazio = document.getElementById("fotoVazio");
  const fotoPrevia = document.getElementById("fotoPrevia");
  const imagemPrevia = document.getElementById("imagemPrevia");
  const removerFoto = document.getElementById("removerFoto");

  const botaoEscanear = document.getElementById("botaoEscanear");
  const painelScanner = document.getElementById("painelScanner");
  const videoScanner = document.getElementById("videoScanner");
  const statusScanner = document.getElementById("statusScanner");
  const campoLeitor = document.getElementById("campoCodigo");        // campo de digitar DENTRO do painel
  const botaoUsarCodigo = document.getElementById("botaoUsarCodigo");
  const botaoFecharScanner = document.getElementById("botaoFecharScanner");

  /* ---------- 1. PREÇO E CUSTO ---------- */

  /* Transforma o texto digitado em número.
     "59,90" -> 59.9   |   "R$ 1.234,56" -> 1234.56   |   "" -> null   |   "abc" -> NaN
     Se houver vírgula, os pontos são separadores de milhar; sem vírgula, o ponto é decimal. */
  function lerDinheiro(texto) {
    const limpo = String(texto).replace(/[^\d,.-]/g, "");
    if (limpo === "") return null;
    const normal = limpo.indexOf(",") !== -1 ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
    const numero = Number(normal);
    return isFinite(numero) ? numero : NaN;
  }

  // Ao sair do campo, o valor digitado vira "R$ 59,90".
  // Enquanto o usuário digita nada muda (assim o texto nunca "pula" de lugar).
  function prepararCampoDinheiro(campo) {
    campo.addEventListener("blur", function () {
      const valor = lerDinheiro(campo.value);
      if (valor !== null && !isNaN(valor) && valor >= 0) campo.value = formatarMoeda(valor);   // formatarMoeda: dados.js
    });
  }
  prepararCampoDinheiro(campoPreco);
  prepararCampoDinheiro(campoCusto);

  // O "0" da quantidade fica cinza (como no protótipo) até o usuário mexer
  function atualizarQuantidadeApagada() {
    campoQuantidade.classList.toggle("cad-input--apagado", campoQuantidade.value === "" || campoQuantidade.value === "0");
  }
  campoQuantidade.addEventListener("input", atualizarQuantidadeApagada);

  /* ---------- 2. FOTO ---------- */
  const TIPOS_ACEITOS = ["image/png", "image/jpeg"];
  const TAMANHO_MAXIMO = 5 * 1024 * 1024;   // 5 MB
  const LADO_DA_FOTO = 480;                 // a foto vira um quadrado de 480 x 480 pixels

  let fotoAtual = null;   // a foto escolhida, em texto (data URL), pronta para guardar no produto

  // Abre o arquivo escolhido como imagem
  function abrirImagem(arquivo) {
    return new Promise(function (resolver, rejeitar) {
      const endereco = URL.createObjectURL(arquivo);
      const imagem = new Image();
      imagem.onload = function () { URL.revokeObjectURL(endereco); resolver(imagem); };
      imagem.onerror = function () { URL.revokeObjectURL(endereco); rejeitar(new Error("Não foi possível abrir esta imagem.")); };
      imagem.src = endereco;
    });
  }

  /* Recorta o centro da imagem em um quadrado e reduz o tamanho.
     Assim a foto ocupa pouco espaço no navegador (cerca de 30 a 80 KB). */
  function virarQuadrado(imagem) {
    const lado = Math.min(imagem.width, imagem.height);
    const origemX = (imagem.width - lado) / 2;
    const origemY = (imagem.height - lado) / 2;
    const tela = document.createElement("canvas");
    tela.width = LADO_DA_FOTO;
    tela.height = LADO_DA_FOTO;
    const desenho = tela.getContext("2d");
    desenho.fillStyle = "#ffffff";                 // PNG transparente fica com fundo branco
    desenho.fillRect(0, 0, LADO_DA_FOTO, LADO_DA_FOTO);
    desenho.drawImage(imagem, origemX, origemY, lado, lado, 0, 0, LADO_DA_FOTO, LADO_DA_FOTO);
    return tela.toDataURL("image/jpeg", 0.85);
  }

  // Mostra a prévia (ou volta para a área vazia quando recebe null)
  function mostrarFoto(enderecoDaImagem) {
    fotoAtual = enderecoDaImagem;
    if (enderecoDaImagem) imagemPrevia.src = enderecoDaImagem; else imagemPrevia.removeAttribute("src");
    fotoPrevia.hidden = !enderecoDaImagem;
    fotoVazio.hidden = !!enderecoDaImagem;
  }

  async function escolherFoto(arquivo) {
    if (!arquivo) return;
    if (TIPOS_ACEITOS.indexOf(arquivo.type) === -1) {
      mostrarMensagem("Escolha uma imagem PNG ou JPG.", "erro");
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO) {
      mostrarMensagem("A imagem é grande demais. O máximo é 5 MB.", "erro");
      return;
    }
    try {
      mostrarFoto(virarQuadrado(await abrirImagem(arquivo)));
    } catch (erro) {
      mostrarMensagem(erro.message, "erro");
    }
  }

  // Clique ou teclado (Enter / espaço) na área abre a escolha de arquivo
  areaFoto.addEventListener("click", function () { arquivoFoto.click(); });
  areaFoto.addEventListener("keydown", function (evento) {
    if (evento.target === areaFoto && (evento.key === "Enter" || evento.key === " ")) {
      evento.preventDefault();
      arquivoFoto.click();
    }
  });
  arquivoFoto.addEventListener("click", function (evento) { evento.stopPropagation(); });
  arquivoFoto.addEventListener("change", function () {
    escolherFoto(arquivoFoto.files[0]);
    arquivoFoto.value = "";   // permite escolher a mesma imagem de novo depois
  });
  removerFoto.addEventListener("click", function (evento) {
    evento.stopPropagation();   // não deixa o clique abrir a escolha de arquivo
    mostrarFoto(null);
  });

  // Arrastar e soltar uma imagem na área
  ["dragenter", "dragover"].forEach(function (nome) {
    areaFoto.addEventListener(nome, function (evento) {
      evento.preventDefault();
      areaFoto.classList.add("cad-foto--sobre");
    });
  });
  areaFoto.addEventListener("dragleave", function () { areaFoto.classList.remove("cad-foto--sobre"); });
  areaFoto.addEventListener("drop", function (evento) {
    evento.preventDefault();
    areaFoto.classList.remove("cad-foto--sobre");
    escolherFoto(evento.dataTransfer.files[0]);
  });

  /* ---------- 3. DESCRIÇÃO: NEGRITO E LISTA ---------- */
  const MARCADOR = "• ";

  // Negrito: coloca ** antes e depois do texto selecionado (ou tira, se já tiver)
  function aplicarNegrito() {
    const inicio = campoDescricao.selectionStart;
    const fim = campoDescricao.selectionEnd;
    const selecionado = campoDescricao.value.slice(inicio, fim);

    if (selecionado.length >= 4 && selecionado.startsWith("**") && selecionado.endsWith("**")) {
      campoDescricao.setRangeText(selecionado.slice(2, -2), inicio, fim, "select");
    } else if (selecionado === "") {
      campoDescricao.setRangeText("****", inicio, fim, "end");
      campoDescricao.setSelectionRange(inicio + 2, inicio + 2);   // cursor no meio dos asteriscos
    } else {
      campoDescricao.setRangeText("**" + selecionado + "**", inicio, fim, "select");
    }
    campoDescricao.focus();
  }

  // Lista: coloca "• " no começo de cada linha selecionada (ou tira, se todas já tiverem)
  function aplicarLista() {
    const texto = campoDescricao.value;
    const inicioDaLinha = texto.lastIndexOf("\n", campoDescricao.selectionStart - 1) + 1;
    let fimDaLinha = texto.indexOf("\n", campoDescricao.selectionEnd);
    if (fimDaLinha === -1) fimDaLinha = texto.length;

    const linhas = texto.slice(inicioDaLinha, fimDaLinha).split("\n");
    const todasSaoLista = linhas.every(function (linha) { return linha.startsWith(MARCADOR); });
    const novas = linhas.map(function (linha) {
      return todasSaoLista ? linha.slice(MARCADOR.length) : (linha.startsWith(MARCADOR) ? linha : MARCADOR + linha);
    });

    campoDescricao.setRangeText(novas.join("\n"), inicioDaLinha, fimDaLinha, "select");
    campoDescricao.focus();
  }

  document.getElementById("botaoNegrito").addEventListener("click", aplicarNegrito);
  document.getElementById("botaoLista").addEventListener("click", aplicarLista);

  campoDescricao.addEventListener("keydown", function (evento) {
    // Ctrl+B (ou Cmd+B no Mac) = negrito
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "b") {
      evento.preventDefault();
      aplicarNegrito();
      return;
    }
    // Enter no fim de uma linha de lista: começa o próximo item (ou encerra a lista se o item estiver vazio)
    if (evento.key === "Enter" && campoDescricao.selectionStart === campoDescricao.selectionEnd) {
      const texto = campoDescricao.value;
      const posicao = campoDescricao.selectionStart;
      const inicioDaLinha = texto.lastIndexOf("\n", posicao - 1) + 1;
      let fimDaLinha = texto.indexOf("\n", posicao);
      if (fimDaLinha === -1) fimDaLinha = texto.length;
      const linha = texto.slice(inicioDaLinha, fimDaLinha);

      if (linha.startsWith(MARCADOR) && posicao === fimDaLinha) {
        evento.preventDefault();
        if (linha === MARCADOR) {
          campoDescricao.setRangeText("", inicioDaLinha, fimDaLinha, "end");
        } else {
          campoDescricao.setRangeText("\n" + MARCADOR, posicao, posicao, "end");
        }
      }
    }
  });

  /* ---------- 4. LEITOR DE CÓDIGO ----------
     Caminho 1: câmera + BarcodeDetector (se o navegador permitir). Lê código de
                barras e QR Code.
     Caminho 2: digitar o código no painel (sempre disponível). */
  let fluxoCamera = null;          // a câmera aberta
  let temporizadorLeitura = null;  // repete a leitura a cada instante

  // Desliga a câmera (senão a luz da câmera fica acesa)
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

  function usarDigitacao(motivo) {
    statusScanner.textContent = motivo + " Digite o código abaixo.";
    campoLeitor.focus();
  }

  botaoEscanear.addEventListener("click", async function () {
    painelScanner.hidden = false;
    campoLeitor.value = "";
    pararCamera();

    const temCamera = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    const temLeitor = "BarcodeDetector" in window;
    if (!temCamera || !temLeitor) {
      usarDigitacao("Este navegador não consegue ler códigos pela câmera.");
      return;
    }

    try {
      statusScanner.textContent = "Aponte a câmera para o código de barras ou QR Code...";
      fluxoCamera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      videoScanner.srcObject = fluxoCamera;
      videoScanner.hidden = false;
      await videoScanner.play();

      // A cada 0,4 segundo tenta achar um código na imagem da câmera
      const leitor = new BarcodeDetector();
      temporizadorLeitura = setInterval(async function () {
        try {
          const codigos = await leitor.detect(videoScanner);
          if (codigos.length > 0) usarCodigoLido(codigos[0].rawValue);
        } catch (erro) { /* imagem sem código: tenta de novo */ }
      }, 400);
    } catch (erro) {
      pararCamera();
      usarDigitacao("Não foi possível usar a câmera (verifique a permissão).");
    }
  });

  // Código digitado no painel: botão "Usar código" ou Enter
  botaoUsarCodigo.addEventListener("click", function () { usarCodigoLido(campoLeitor.value); });
  campoLeitor.addEventListener("keydown", function (evento) {
    if (evento.key === "Enter") {
      evento.preventDefault();   // não deixa o Enter enviar o formulário
      usarCodigoLido(campoLeitor.value);
    }
  });
  botaoFecharScanner.addEventListener("click", fecharScanner);

  // Recebe um código (da câmera ou digitado) e coloca no campo "Código de barras"
  function usarCodigoLido(codigo) {
    codigo = String(codigo).trim();
    if (codigo === "") {
      statusScanner.textContent = "Digite o código.";
      return;
    }
    if (codigo.length > 60) {
      statusScanner.textContent = "Este código é longo demais (máximo de 60 caracteres).";
      return;
    }

    // Cada produto precisa de um código diferente
    const existente = buscarProdutoPorCodigo(codigo);   // função do dados.js
    if (existente) {
      pararCamera();
      statusScanner.textContent = 'O código ' + codigo + ' já pertence a "' + existente.nome + '". Use outro código ou feche o leitor.';
      return;
    }

    fecharScanner();
    campoCodigo.value = codigo;
    mostrarMensagem("Código lido: " + codigo, "aviso");
  }

  window.addEventListener("pagehide", pararCamera);   // ao sair da página, desliga a câmera

  /* ---------- 5. SALVAR O PRODUTO ---------- */

  // Mostra o erro, leva o cursor para o campo com problema e interrompe
  function recusar(mensagem, campo) {
    mostrarMensagem(mensagem, "erro");
    if (campo) campo.focus();
  }

  // Junta nomes em uma frase: "Shopee, Mercado Livre e Amazon"
  function listaEmTexto(nomes) {
    if (nomes.length <= 1) return nomes.join("");
    return nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1];
  }

  // Deixa o formulário pronto para um novo cadastro
  function limparFormulario() {
    formulario.reset();            // volta os campos e os canais ao que estava no HTML
    mostrarFoto(null);
    atualizarQuantidadeApagada();
    campoNome.focus();
  }

  formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();

    // --- 1) conferir os campos ---
    const nome = campoNome.value.trim();
    const categoria = campoCategoria.value.trim();
    if (nome === "") return recusar("Informe o nome do produto.", campoNome);
    if (categoria === "") return recusar("Informe a categoria do produto.", campoCategoria);

    const preco = lerDinheiro(campoPreco.value);
    if (preco === null || isNaN(preco) || preco <= 0) {
      return recusar("Informe o preço de venda (um valor maior que zero).", campoPreco);
    }

    const quantidade = Number(campoQuantidade.value);
    if (campoQuantidade.value.trim() === "" || !Number.isInteger(quantidade) || quantidade < 0) {
      return recusar("Informe uma quantidade válida (número inteiro, de 0 em diante).", campoQuantidade);
    }

    const custo = lerDinheiro(campoCusto.value);   // opcional
    if (custo !== null && (isNaN(custo) || custo < 0)) {
      return recusar("O custo deve ser um valor de 0 em diante.", campoCusto);
    }

    const canais = Array.from(formulario.querySelectorAll('input[name="canais"]:checked')).map(function (caixa) {
      return caixa.value;
    });
    if (canais.length === 0) {
      return recusar("Escolha pelo menos um canal para publicar o produto.", null);
    }

    // --- 2) guardar (dados.js confere nome e código repetidos) ---
    const resultado = adicionarProduto({
      nome: nome,
      categoria: categoria,
      quantidade: quantidade,
      codigo: campoCodigo.value.trim(),
      preco: preco,
      custo: custo,
      descricao: campoDescricao.value.trim(),
      imagem: fotoAtual,
      canais: canais
    });
    if (!resultado.ok) {
      const campoComProblema = resultado.erro.indexOf("código") !== -1 ? campoCodigo : campoNome;
      return recusar(resultado.erro, campoComProblema);
    }

    // --- 3) publicar: canais online marcados e ativos recebem o produto; os pausados ficam pendentes ---
    aplicarSincronizacao([resultado.produto], canais);      // função do dados.js
    const estadoCanais = carregarCanais();
    const pausados = canais.filter(function (canal) { return canal !== "loja" && !estadoCanais[canal].ativo; });

    let texto = '"' + resultado.produto.nome + '" foi adicionado ao estoque. Publicado em: ' +
      listaEmTexto(canais.map(function (canal) { return NOMES_CANAIS[canal]; })) + ".";
    if (pausados.length > 0) {
      texto += " Canal pausado não recebe o produto agora: " + listaEmTexto(pausados.map(function (canal) { return NOMES_CANAIS[canal]; })) + ".";
    }
    mostrarMensagem(texto);
    limparFormulario();
  });

  // Estado inicial
  atualizarQuantidadeApagada();
})();