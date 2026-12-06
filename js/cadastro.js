const formCadastro = document.getElementById("formCadastro");

formCadastro.addEventListener("submit", function (evento) {
  evento.preventDefault();
  const mensagem = document.getElementById("mensagemCadastro");
  const canais = Array.from(formCadastro.querySelectorAll('input[name="canais"]:checked'))
    .map(function (campo) { return campo.value; });

  const quantidade = parseInt(document.getElementById("quantidadeProduto").value, 10);
  if (!Number.isFinite(quantidade) || quantidade < 0) {
    mensagem.textContent = "Informe uma quantidade válida.";
    mensagem.className = "mensagem-cadastro mensagem-cadastro--erro";
    return;
  }

  const resultado = adicionarProduto({
    nome: document.getElementById("nomeProduto").value.trim(),
    categoria: document.getElementById("categoriaProduto").value.trim(),
    quantidade: quantidade,
    codigo: document.getElementById("codigoProduto").value.trim(),
    preco: document.getElementById("precoProduto").value,
    custo: document.getElementById("custoProduto").value,
    canais: canais
  });

  if (!resultado.ok) {
    mensagem.textContent = resultado.erro;
    mensagem.className = "mensagem-cadastro mensagem-cadastro--erro";
    return;
  }

  mensagem.textContent = '"' + resultado.produto.nome + '" cadastrado com sucesso.';
  mensagem.className = "mensagem-cadastro mensagem-cadastro--ok";
  formCadastro.reset();
});