// 1. Lê o que já está salvo ou começa com um exemplo fictício
let baterias = JSON.parse(localStorage.getItem("retornos")) || [
  { os: "001", serie: "TESTE01", lojista: "Loja A", vendedor: "Carlos",
    telefone: "", parecer: "", motivo: "", avisadoEm: "" }
];

const cadastro = document.getElementById("cadastro");
const filtro = document.getElementById("filtro");
const lista = document.getElementById("lista");

// --- PRAZO DA FÁBRICA ---
const ESTOQUE_MESES = 3;   // meses de estoque que a fábrica concede

// Meses de garantia de cada marca
const IGUAL_MOURA = ["MOURA", "TUDOR", "MOTORLIGHT"];
const MARCAS_COM_PRAZO = IGUAL_MOURA.concat(["NOVATECH", "NERTEX", "ELETRAN", "EXCELL"]);

function mesesGarantia(b) {
  const marca = (b.marca || "").toUpperCase();
  const achou = (b.modelo || "").match(/\d+/);
  const ah = achou ? Number(achou[0]) : null;

  if (IGUAL_MOURA.includes(marca)) {
    if (ah >= 40 && ah <= 80) return 24;
    if (ah >= 90 && ah <= 220) return 15;
    return null;   // fora das faixas conhecidas
  }
  if (marca === "NOVATECH" || marca === "NERTEX") return 12;
  return null;   // Eletran e Excell variam por modelo (12 ou 18 meses)
}

// Lê a data de fabricação no código: B121225... ou B-121225-... = 12/12/2025
function dataFabricacao(serie, marca) {
  // Eletran, Novatech e Nertex: os 6 primeiros dígitos são DDMMAA
  const soNumeros = ["ELETRAN", "NOVATECH", "NERTEX"].includes((marca || "").toUpperCase());
  const padrao = soNumeros ? /^(\d{2})(\d{2})(\d{2})/ : /^[A-Z]-?(\d{2})(\d{2})(\d{2})/;
  const m = serie.match(padrao);
  if (!m) return null;
  const dia = Number(m[1]), mes = Number(m[2]), ano = 2000 + Number(m[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  return new Date(ano, mes - 1, dia);
}

function somarMeses(data, meses) {
  const r = new Date(data.getFullYear(), data.getMonth() + meses, data.getDate());
  if (r.getDate() !== data.getDate()) r.setDate(0);   // ex.: 31/02 vira 28/02
  return r;
}

// Devolve o limite, os dias que faltam e o texto para mostrar na tabela
function limiteFabrica(b) {
  if (!MARCAS_COM_PRAZO.includes((b.marca || "").toUpperCase())) return { texto: "-" };
  const garantia = mesesGarantia(b);
  const fabricacao = dataFabricacao(b.serie, b.marca);
  if (!garantia || !fabricacao) return { texto: "VERIFICAR PRAZO" };

  const limite = somarMeses(fabricacao, ESTOQUE_MESES + garantia);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const dias = Math.round((limite - hoje) / 86400000);
  const situacao = dias < 0 ? "VENCIDO HÁ " + (-dias) + " DIA(S)" : dias + " DIA(S)";
  return { limite, dias, texto: limite.toLocaleDateString("pt-BR") + " (" + situacao + ")" };
}
// --- FIM PRAZO DA FÁBRICA ---

// 2. Salva no navegador e redesenha a tabela
function atualizar() {
  // Deixa os textos em maiúsculas (a marca fica como está na lista)
  baterias.forEach(function (b) {
    ["os", "serie", "modelo", "lojista", "vendedor", "observacao", "motivo"].forEach(function (campo) {
      if (b[campo]) b[campo] = b[campo].toUpperCase();
    });
  });
  localStorage.setItem("retornos", JSON.stringify(baterias));
  desenhar();
}

// 3. Cria uma célula com texto ou com um elemento
function celula(linha, conteudo) {
  const td = document.createElement("td");
  td.append(conteudo);
  linha.appendChild(td);
  return td;
}

// 4. Monta a tabela
function desenhar() {
  lista.textContent = "";   // limpa antes de desenhar

  baterias.forEach(function (b) {
    const falta = b.parecer && !b.avisadoEm;
    if (filtro.checked && !falta) return;   // pula quem não interessa

    const linha = document.createElement("tr");
    linha.className = b.avisadoEm ? "avisado" : falta ? "avisar" : "";
    [b.os, b.reenvio ? b.serie + " (reenvio)" : b.serie, b.marca || "-", b.modelo || "-", b.lojista, b.vendedor].forEach(texto => celula(linha, texto));

    // Parecer: lista de escolha
    const parecer = document.createElement("select");
    ["", "Trocada", "Não trocada", "Só descarregada", "Fora da garantia de fábrica"].forEach(function (opcao) {
      parecer.add(new Option(opcao || "Aguardando", opcao));
    });
    parecer.value = b.parecer;
    parecer.addEventListener("change", function () {
      b.parecer = parecer.value;
      b.avisadoEm = "";   // parecer mudou, precisa avisar de novo
      atualizar();
    });
    celula(linha, parecer);

    // Motivo: campo livre
    const motivo = document.createElement("input");
    motivo.value = b.motivo;
    motivo.addEventListener("change", function () {
      b.motivo = motivo.value;
      atualizar();
    });
    celula(linha, motivo);

    // Situação
    const situacao = celula(linha, "");
    if (!b.parecer) {
      situacao.textContent = b.enviadaEm ? "Enviada em " + b.enviadaEm : "Aguardando relatório";
    } else if (b.avisadoEm) {
      situacao.textContent = "Avisado em " + b.avisadoEm;
    } else {
      const texto = "OS " + b.os + ", série " + b.serie + " (" + b.lojista + "): " +
        b.parecer + ". " + b.motivo;
      const link = document.createElement("a");
      link.href = "https://wa.me/" +
        (b.telefone ? "55" + b.telefone.replace(/\D/g, "") : "") +
        "?text=" + encodeURIComponent(texto);
      link.target = "_blank";
      link.textContent = "Abrir WhatsApp";

      // Abrir o WhatsApp não garante o envio, por isso a confirmação é à parte
      const botao = document.createElement("button");
      botao.textContent = "Marcar avisado";
      botao.addEventListener("click", function () {
        b.avisadoEm = new Date().toLocaleDateString("pt-BR");
        atualizar();
      });
      situacao.append(link, botao);
    }

    // Limite da fábrica: só para as que ainda vão ser enviadas
    const pendente = !b.parecer && !b.enviadaEm;
    const prazo = pendente ? limiteFabrica(b) : { texto: "-" };
    const celulaPrazo = celula(linha, prazo.texto);
    if (prazo.dias !== undefined && prazo.dias <= 30) celulaPrazo.className = "urgente";

    // Botão Editar: leva os dados de volta para o formulário
    const editar = document.createElement("button");
    editar.textContent = "Editar";
    editar.addEventListener("click", function () {
      editando = b;
      for (const campo of cadastro.elements) {
        if (campo.name) campo.value = b[campo.name] || "";
      }
      cadastro.querySelector("[type=submit]").textContent = "Salvar alterações";
      cadastro.scrollIntoView();
    });
    celula(linha, editar);

    lista.appendChild(linha);
  });
}

// 5. Adiciona ou corrige uma bateria
let editando = null;   // guarda a bateria que está sendo corrigida
cadastro.addEventListener("submit", function (evento) {
  evento.preventDefault();
  const nova = Object.fromEntries(new FormData(cadastro));
  nova.serie = nova.serie.trim().toUpperCase();

  if (baterias.some(b => b !== editando && b.serie === nova.serie && b.os === nova.os)) {
    alert("Essa série já está nessa OS.");
    return;
  }

  if (editando) {
    // Telefone corrigido: libera o WhatsApp de novo
    if (nova.telefone !== editando.telefone) editando.avisadoEm = "";
    Object.assign(editando, nova);
    editando = null;
    cadastro.querySelector("[type=submit]").textContent = "Adicionar bateria";
    cadastro.reset();
    atualizar();
    return;
  }

  // A série já passou por aqui? Então é um reenvio
  const anterior = baterias.filter(b => b.serie === nova.serie).pop();
  if (anterior) {
    nova.reenvio = true;
    alert("Reenvio! Já registrada na OS " + anterior.os + ". Parecer anterior: " +
      (anterior.parecer || "sem resposta") + ".");
  }

  // Varta com defeito não vai à fábrica: a garantia é da própria empresa
  const varta = nova.marca === "Varta";
  baterias.push({ ...nova,
    parecer: varta ? "Trocada" : "",
    motivo: varta ? "Sucata (garantia da empresa)" : "",
    avisadoEm: "" });
  cadastro.reset();
  atualizar();
});

filtro.addEventListener("change", desenhar);
atualizar();   // já converte os cadastros antigos

// 6. Gera a planilha (CSV) das baterias que ainda não foram enviadas
document.getElementById("gerar").addEventListener("click", function () {
  const grupo = document.getElementById("grupo").value;
  const marcas = grupo.split(",");
  const escolhidas = baterias.filter(b =>
    marcas.includes(b.marca) && !b.enviadaEm && !b.parecer);

  // As que vencem primeiro vão no topo da planilha
  const ordem = b => { const l = limiteFabrica(b).limite; return l ? l.getTime() : 9e15; };
  escolhidas.sort((x, y) => ordem(x) - ordem(y));

  if (escolhidas.length === 0) {
    alert("Nenhuma bateria pendente de envio para " + grupo + ".");
    return;
  }

  // Aspas protegem o texto; o apóstrofo impede que o Excel o leia como fórmula
  const texto = v => '"' + String(v || "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
  // A série vai como ="..." para o Excel não transformar o número em 2,11E+13
  const serie = v => '="' + v.replace(/"/g, "") + '"';

  // Mesmo formato da planilha da empresa: MODELO, CODIGO e a data do envio
  const data = new Date().toLocaleDateString("pt-BR");
  const linhas = ["MODELO;CODIGO;" + data].concat(
    escolhidas.map(b => [texto(b.modelo), serie(b.serie)].join(";")));

  // "\ufeff" faz o Excel mostrar os acentos certos
  const arquivo = new Blob(["\ufeff" + linhas.join("\r\n")], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(arquivo);
  link.download = "garantia-" + marcas.join("-") + ".csv";
  link.click();

  if (confirm("Marcar essas " + escolhidas.length + " bateria(s) como enviadas?")) {
    const hoje = new Date().toLocaleDateString("pt-BR");
    escolhidas.forEach(b => b.enviadaEm = hoje);
    atualizar();
  }
});

// 7. Planilha das baterias trocadas
document.getElementById("trocadas").addEventListener("click", function () {
  const trocadas = baterias.filter(b => b.parecer === "Trocada");
  if (trocadas.length === 0) {
    alert("Nenhuma bateria marcada como trocada.");
    return;
  }

  const texto = v => '"' + String(v || "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
  const linhas = ["MARCA;MODELO;CODIGO;LOJISTA;MOTIVO"].concat(trocadas.map(b =>
    [texto((b.marca || "").toUpperCase()), texto(b.modelo), '="' + b.serie.replace(/"/g, "") + '"',
     texto(b.lojista), texto(b.motivo)].join(";")));

  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff" + linhas.join("\r\n")], { type: "text/csv" }));
  link.download = "baterias-trocadas.csv";
  link.click();
});

// 8. Planilha das baterias fora da garantia
document.getElementById("fora").addEventListener("click", function () {
  const escolhidas = baterias.filter(b => b.parecer.toLowerCase().startsWith("fora"));
  if (escolhidas.length === 0) {
    alert("Nenhuma bateria fora da garantia.");
    return;
  }

  const texto = v => '"' + String(v || "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
  const linhas = ["MARCA;MODELO;CODIGO;LOJISTA;MOTIVO"].concat(escolhidas.map(b =>
    [texto((b.marca || "").toUpperCase()), texto(b.modelo),
     '="' + b.serie.replace(/"/g, "") + '"', texto(b.lojista), texto(b.motivo)].join(";")));

  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff" + linhas.join("\r\n")], { type: "text/csv" }));
  link.download = "fora-da-garantia.csv";
  link.click();
});
