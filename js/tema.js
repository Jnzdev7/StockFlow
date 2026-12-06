/* =========================================================
   Stockflow · js/tema.js
   Tema claro/escuro. Carregado em TODAS as páginas.
   O CSS troca as cores pelo atributo data-theme do <html>.
   ========================================================= */

const botaoTema = document.getElementById("botaoTema");
const iconeTema = document.getElementById("iconeTema").querySelector("use");
const textoTema = document.getElementById("textoTema");

// Aplica o tema na página e atualiza o botão
function aplicarTema(tema) {
  document.documentElement.setAttribute("data-theme", tema);

  // O botão mostra a opção para a qual o usuário vai mudar
  if (tema === "escuro") {
    iconeTema.setAttribute("href", "#i-sun");
    textoTema.textContent = "Claro";
  } else {
    iconeTema.setAttribute("href", "#i-moon");
    textoTema.textContent = "Escuro";
  }

  // Guarda a escolha: assim todas as páginas usam o mesmo tema
  try { localStorage.setItem("stockflow-tema", tema); } catch (e) { /* sem armazenamento */ }
}

// Clique no botão: troca de claro para escuro e vice-versa
botaoTema.addEventListener("click", function () {
  const atual = document.documentElement.getAttribute("data-theme");
  aplicarTema(atual === "escuro" ? "claro" : "escuro");
});

// Ao abrir a página, usa o tema salvo (ou o claro, se não houver)
let temaSalvo = "claro";
try { temaSalvo = localStorage.getItem("stockflow-tema") || "claro"; } catch (e) { /* ignora */ }
aplicarTema(temaSalvo);