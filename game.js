// Elementos da tela que vamos atualizar durante o jogo
const telaJogo = document.getElementById("tela-jogo");
const contexto = telaJogo.getContext("2d");
const telaProximo = document.getElementById("tela-proximo");
const contextoProximo = telaProximo.getContext("2d");

const elementoTempo = document.getElementById("tempo-atual");
const elementoRecorde = document.getElementById("tempo-recorde");
const elementoRecordeCentro = document.getElementById("recorde-centro");
const caixaRecordeInicial = document.getElementById("caixa-recorde-inicial");
const elementoFase = document.getElementById("indicador-fase");
const elementoNomeBloco = document.getElementById("nome-bloco-atual");
const elementoTipoBloco = document.getElementById("tipo-bloco-atual");
const elementoDica = document.getElementById("texto-dica");

const telaSobreposta = document.getElementById("tela-sobreposta");
const tituloSobreposicao = document.getElementById("titulo-sobreposicao");
const textoSobreposicao = document.getElementById("texto-sobreposicao");
const btnIniciar = document.getElementById("btn-iniciar");
const btnPausar = document.getElementById("btn-pausar");
const btnTema = document.getElementById("btn-tema");

// Configurações do prédio (tabuleiro): 10 colunas de largura por 20 linhas de altura
const COLUNAS = 10;
const LINHAS = 20;
const TAMANHO_BLOCO = 22;
const OFFSET_X = 10;
const TEMPO_MAXIMO_MS = 180000; // 3 minutos (6 fases de 30 segundos)

// Lista de peças clássicas ligadas a hábitos de atenção digital
const TIPOS_DE_PECAS = [
  {
    nome: "Modo Avião",
    tipo: "positivo",
    rotuloTipo: "Ajuda no foco",
    cor: "#22c55e",
    matriz: [
      [1, 1, 1, 1]
    ]
  },
  {
    nome: "Timer 25 min",
    tipo: "positivo",
    rotuloTipo: "Ajuda no foco",
    cor: "#38bdf8",
    matriz: [
      [1, 1],
      [1, 1]
    ]
  },
  {
    nome: "Mesa Limpa",
    tipo: "positivo",
    rotuloTipo: "Ajuda no foco",
    cor: "#a855f7",
    matriz: [
      [0, 1, 0],
      [1, 1, 1]
    ]
  },
  {
    nome: "Anotar Ideias",
    tipo: "positivo",
    rotuloTipo: "Ajuda no foco",
    cor: "#eab308",
    matriz: [
      [1, 0, 0],
      [1, 1, 1]
    ]
  },
  {
    nome: "Notificação",
    tipo: "distracao",
    rotuloTipo: "Distração! Encaixe rápido",
    cor: "#ef4444",
    matriz: [
      [1, 1, 0],
      [0, 1, 1]
    ]
  },
  {
    nome: "Vídeo sem Fim",
    tipo: "distracao",
    rotuloTipo: "Distração! Encaixe rápido",
    cor: "#f97316",
    matriz: [
      [0, 1, 1],
      [1, 1, 0]
    ]
  },
  {
    nome: "10 Abas Abertas",
    tipo: "distracao",
    rotuloTipo: "Distração! Encaixe rápido",
    cor: "#ec4899",
    matriz: [
      [0, 0, 1],
      [1, 1, 1]
    ]
  }
];

// Dicas educativas que aparecem toda vez que o jogador completa uma linha
const DICAS_ATENCAO = [
  "Boa! Silenciar notificações enquanto estuda evita que seu cérebro perca o raciocínio a cada aviso.",
  "Linha limpa! A técnica Pomodoro (25 min de foco + 5 min de pausa) ajuda a não cansar a mente.",
  "Mandou bem! Deixar o celular em outro cômodo aumenta muito a sua concentração nas tarefas.",
  "Excelente! Fazer uma coisa de cada vez é mais rápido e dá menos erros do que tentar ser multitarefa.",
  "Foco total! Fechar abas que você não está usando agora evita a tentação de clicar sem querer.",
  "Muito bom! Definir um horário fixo para ver vídeos e redes sociais devolve o controle do seu tempo."
];

// Estado atual do jogo
let tabuleiro = [];
let pecaAtual = null;
let proximaPeca = null;
let jogoRodando = false;
let jogoPausado = false;
let tempoInicio = 0;
let tempoDecorridoMs = 0;
let recordeMs = Number(localStorage.getItem("tetriz_recorde_ms")) || 0;
let ultimaQueda = 0;
let intervaloQueda = 850;
let faseAtual = 1;
let linhasCompletas = 0;
let idAnimacao = null;

// Atualiza o recorde salvo no topo e na tela inicial dentro do prédio
function atualizarExibicaoRecorde() {
  const textoRecorde = formatarTempo(recordeMs);
  elementoRecorde.textContent = textoRecorde;
  if (elementoRecordeCentro) {
    elementoRecordeCentro.textContent = textoRecorde;
  }
}

atualizarExibicaoRecorde();

// Cria uma matriz vazia representando os andares do prédio
function criarTabuleiroVazio() {
  const grade = [];
  for (let l = 0; l < LINHAS; l++) {
    grade.push(new Array(COLUNAS).fill(null));
  }
  return grade;
}

// Escolhe uma peça aleatória da nossa lista de hábitos
function sortearPeca() {
  const modelo = TIPOS_DE_PECAS[Math.floor(Math.random() * TIPOS_DE_PECAS.length)];
  const copiaMatriz = modelo.matriz.map(linha => [...linha]);
  return {
    nome: modelo.nome,
    tipo: modelo.tipo,
    rotuloTipo: modelo.rotuloTipo,
    cor: modelo.cor,
    matriz: copiaMatriz,
    x: Math.floor(COLUNAS / 2) - Math.floor(copiaMatriz[0].length / 2),
    y: 0
  };
}

// Formata milissegundos para o padrão MM:SS (ex: 01:25)
function formatarTempo(ms) {
  const totalSegundos = Math.floor(ms / 1000);
  const minutos = String(Math.floor(totalSegundos / 60)).padStart(2, "0");
  const segundos = String(totalSegundos % 60).padStart(2, "0");
  return `${minutos}:${segundos}`;
}

// Verifica se a peça bateu nas paredes, no chão ou em outro bloco já parado
function houveColisao(peca, deslocamentoX = 0, deslocamentoY = 0, matrizTeste = peca.matriz) {
  for (let l = 0; l < matrizTeste.length; l++) {
    for (let c = 0; c < matrizTeste[l].length; c++) {
      if (!matrizTeste[l][c]) continue;

      const novoX = peca.x + c + deslocamentoX;
      const novoY = peca.y + l + deslocamentoY;

      if (novoX < 0 || novoX >= COLUNAS || novoY >= LINHAS) {
        return true;
      }
      if (novoY >= 0 && tabuleiro[novoY][novoX] !== null) {
        return true;
      }
    }
  }
  return false;
}

// Gira a peça 90 graus no sentido horário
function girarPeca() {
  if (!jogoRodando || jogoPausado || !pecaAtual) return;

  const linhas = pecaAtual.matriz.length;
  const colunas = pecaAtual.matriz[0].length;
  const rotacionada = [];

  for (let c = 0; c < colunas; c++) {
    const novaLinha = [];
    for (let l = linhas - 1; l >= 0; l--) {
      novaLinha.push(pecaAtual.matriz[l][c]);
    }
    rotacionada.push(novaLinha);
  }

  if (!houveColisao(pecaAtual, 0, 0, rotacionada)) {
    pecaAtual.matriz = rotacionada;
    desenharTudo();
  }
}

// Move a peça para esquerda, direita ou para baixo
function moverPeca(dx, dy) {
  if (!jogoRodando || jogoPausado || !pecaAtual) return false;

  if (!houveColisao(pecaAtual, dx, dy)) {
    pecaAtual.x += dx;
    pecaAtual.y += dy;
    desenharTudo();
    return true;
  }

  if (dy > 0) {
    fixarPecaNoPredio();
  }
  return false;
}

// Gruda a peça no tabuleiro e verifica se completou alguma linha
function fixarPecaNoPredio() {
  for (let l = 0; l < pecaAtual.matriz.length; l++) {
    for (let c = 0; c < pecaAtual.matriz[l].length; c++) {
      if (pecaAtual.matriz[l][c]) {
        const posY = pecaAtual.y + l;
        const posX = pecaAtual.x + c;
        if (posY >= 0) {
          tabuleiro[posY][posX] = pecaAtual.cor;
        }
      }
    }
  }

  verificarLinhasCompletas();
  prepararProximaPeca();
}

// Remove linhas totalmente preenchidas e mostra uma dica educativa
function verificarLinhasCompletas() {
  let linhasApagadasAgora = 0;

  for (let l = LINHAS - 1; l >= 0; l--) {
    const linhaCheia = tabuleiro[l].every(celula => celula !== null);
    if (linhaCheia) {
      tabuleiro.splice(l, 1);
      tabuleiro.unshift(new Array(COLUNAS).fill(null));
      linhasApagadasAgora++;
      l++;
    }
  }

  if (linhasApagadasAgora > 0) {
    linhasCompletas += linhasApagadasAgora;
    const indiceDica = (linhasCompletas - 1) % DICAS_ATENCAO.length;
    elementoDica.textContent = DICAS_ATENCAO[indiceDica];
  }
}

// Coloca a próxima peça no topo e sorteia uma nova
function prepararProximaPeca() {
  pecaAtual = proximaPeca || sortearPeca();
  proximaPeca = sortearPeca();

  elementoNomeBloco.textContent = pecaAtual.nome;
  elementoTipoBloco.textContent = pecaAtual.rotuloTipo;
  elementoTipoBloco.className = `tag-habito ${pecaAtual.tipo}`;

  desenharProximaPeca();

  if (houveColisao(pecaAtual, 0, 0)) {
    encerrarJogo(false);
  }
}

// Desenha um único quadradinho estilo janela de prédio iluminada
function desenharQuadrado(ctx, x, y, tamanho, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(x + 1, y + 1, tamanho - 2, tamanho - 2);

  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.fillRect(x + 4, y + 4, tamanho - 8, tamanho - 8);
}

// Desenha o tabuleiro inteiro e a peça que está caindo
function desenharTudo() {
  contexto.clearRect(0, 0, telaJogo.width, telaJogo.height);

  contexto.strokeStyle = "rgba(255, 255, 255, 0.07)";
  contexto.lineWidth = 1;
  for (let c = 0; c <= COLUNAS; c++) {
    contexto.beginPath();
    contexto.moveTo(OFFSET_X + c * TAMANHO_BLOCO, 0);
    contexto.lineTo(OFFSET_X + c * TAMANHO_BLOCO, LINHAS * TAMANHO_BLOCO);
    contexto.stroke();
  }
  for (let l = 0; l <= LINHAS; l++) {
    contexto.beginPath();
    contexto.moveTo(OFFSET_X, l * TAMANHO_BLOCO);
    contexto.lineTo(OFFSET_X + COLUNAS * TAMANHO_BLOCO, l * TAMANHO_BLOCO);
    contexto.stroke();
  }

  for (let l = 0; l < LINHAS; l++) {
    for (let c = 0; c < COLUNAS; c++) {
      if (tabuleiro[l][c]) {
        desenharQuadrado(
          contexto,
          OFFSET_X + c * TAMANHO_BLOCO,
          l * TAMANHO_BLOCO,
          TAMANHO_BLOCO,
          tabuleiro[l][c]
        );
      }
    }
  }

  if (pecaAtual) {
    for (let l = 0; l < pecaAtual.matriz.length; l++) {
      for (let c = 0; c < pecaAtual.matriz[l].length; c++) {
        if (pecaAtual.matriz[l][c]) {
          desenharQuadrado(
            contexto,
            OFFSET_X + (pecaAtual.x + c) * TAMANHO_BLOCO,
            (pecaAtual.y + l) * TAMANHO_BLOCO,
            TAMANHO_BLOCO,
            pecaAtual.cor
          );
        }
      }
    }
  }
}

// Desenha a prévia da próxima peça no painel lateral
function desenharProximaPeca() {
  contextoProximo.clearRect(0, 0, telaProximo.width, telaProximo.height);
  if (!proximaPeca) return;

  const tam = 18;
  const larguraPeca = proximaPeca.matriz[0].length * tam;
  const alturaPeca = proximaPeca.matriz.length * tam;
  const inicioX = Math.floor((telaProximo.width - larguraPeca) / 2);
  const inicioY = Math.floor((telaProximo.height - alturaPeca) / 2);

  for (let l = 0; l < proximaPeca.matriz.length; l++) {
    for (let c = 0; c < proximaPeca.matriz[l].length; c++) {
      if (proximaPeca.matriz[l][c]) {
        desenharQuadrado(
          contextoProximo,
          inicioX + c * tam,
          inicioY + l * tam,
          tam,
          proximaPeca.cor
        );
      }
    }
  }
}

// Loop principal que roda continuamente enquanto o jogador está focado
function cicloDoJogo(agora) {
  if (!jogoRodando || jogoPausado) return;

  tempoDecorridoMs = agora - tempoInicio;
  elementoTempo.textContent = formatarTempo(tempoDecorridoMs);

  const novaFase = Math.min(6, Math.floor(tempoDecorridoMs / 30000) + 1);
  if (novaFase !== faseAtual) {
    faseAtual = novaFase;
    elementoFase.textContent = `Fase ${faseAtual}/6`;
    intervaloQueda = Math.max(260, 850 - (faseAtual - 1) * 110);
  }

  if (tempoDecorridoMs >= TEMPO_MAXIMO_MS) {
    tempoDecorridoMs = TEMPO_MAXIMO_MS;
    elementoTempo.textContent = formatarTempo(tempoDecorridoMs);
    encerrarJogo(true);
    return;
  }

  if (agora - ultimaQueda >= intervaloQueda) {
    moverPeca(0, 1);
    ultimaQueda = agora;
  }

  idAnimacao = requestAnimationFrame(cicloDoJogo);
}

// Pausa ou retoma a partida atual sem perder o tempo
function alternarPausa() {
  if (!jogoRodando) return;

  if (!jogoPausado) {
    jogoPausado = true;
    if (idAnimacao) cancelAnimationFrame(idAnimacao);

    btnPausar.textContent = "▶️";
    tituloSobreposicao.textContent = "PAUSADO";
    textoSobreposicao.textContent = "Respire fundo e clique em continuar quando estiver pronto.";
    btnIniciar.textContent = "CONTINUAR";
    caixaRecordeInicial.style.display = "none";
    telaSobreposta.classList.remove("oculto");
  } else {
    jogoPausado = false;
    btnPausar.textContent = "⏸️";
    telaSobreposta.classList.add("oculto");

    // Ajusta o relógio para descontar o tempo que ficou pausado
    const agora = performance.now();
    tempoInicio = agora - tempoDecorridoMs;
    ultimaQueda = agora;
    idAnimacao = requestAnimationFrame(cicloDoJogo);
  }
}

// Inicia uma nova partida diretamente dentro do prédio principal
function iniciarJogo() {
  if (jogoPausado) {
    alternarPausa();
    return;
  }

  tabuleiro = criarTabuleiroVazio();
  linhasCompletas = 0;
  faseAtual = 1;
  intervaloQueda = 850;
  elementoFase.textContent = "Fase 1/6";
  elementoDica.textContent = "Encaixe os blocos com atenção. Completar linhas libera espaço e traz dicas!";

  proximaPeca = sortearPeca();
  prepararProximaPeca();

  telaSobreposta.classList.add("oculto");
  caixaRecordeInicial.style.display = "flex";
  jogoRodando = true;
  jogoPausado = false;
  btnPausar.disabled = false;
  btnPausar.textContent = "⏸️";

  tempoInicio = performance.now();
  ultimaQueda = tempoInicio;

  desenharTudo();
  notificarAlturaPortal();
  idAnimacao = requestAnimationFrame(cicloDoJogo);
}

// Finaliza a partida, salva o recorde se for maior e avisa o portal
function encerrarJogo(completouTempoMaximo) {
  jogoRodando = false;
  jogoPausado = false;
  btnPausar.disabled = true;
  btnPausar.textContent = "⏸️";

  if (idAnimacao) {
    cancelAnimationFrame(idAnimacao);
  }

  let bateuRecorde = false;
  if (tempoDecorridoMs > recordeMs) {
    recordeMs = tempoDecorridoMs;
    localStorage.setItem("tetriz_recorde_ms", String(Math.floor(recordeMs)));
    atualizarExibicaoRecorde();
    bateuRecorde = true;
  }

  const tempoFormatado = formatarTempo(tempoDecorridoMs);

  if (completouTempoMaximo) {
    tituloSobreposicao.textContent = "FOCO MÁXIMO!";
    textoSobreposicao.textContent = `Você segurou a atenção pelos ${tempoFormatado} completos!`;
  } else {
    tituloSobreposicao.textContent = bateuRecorde ? "NOVO RECORDE!" : "FIM DE JOGO";
    textoSobreposicao.textContent = `Você durou ${tempoFormatado} (Fase ${faseAtual}/6).`;
  }

  btnIniciar.textContent = "JOGAR DE NOVO";
  caixaRecordeInicial.style.display = "flex";
  telaSobreposta.classList.remove("oculto");
  notificarAlturaPortal();

  const pontosSegundos = Math.floor(tempoDecorridoMs / 1000);
  const maximoSegundos = Math.floor(TEMPO_MAXIMO_MS / 1000);
  window.parent.postMessage(
    {
      type: "vrgame:finish",
      score: pontosSegundos,
      maxScore: maximoSegundos,
      timeMs: Math.floor(tempoDecorridoMs),
      detail: { jogo: "tetriz" }
    },
    "*"
  );
}

// Controles pelo teclado do computador
document.addEventListener("keydown", (evento) => {
  if (evento.key === "p" || evento.key === "P" || evento.key === "Escape") {
    if (jogoRodando) {
      evento.preventDefault();
      alternarPausa();
    }
    return;
  }

  if (!jogoRodando || jogoPausado) return;

  if (evento.key === "ArrowLeft" || evento.key === "a" || evento.key === "A") {
    evento.preventDefault();
    moverPeca(-1, 0);
  } else if (evento.key === "ArrowRight" || evento.key === "d" || evento.key === "D") {
    evento.preventDefault();
    moverPeca(1, 0);
  } else if (evento.key === "ArrowDown" || evento.key === "s" || evento.key === "S") {
    evento.preventDefault();
    moverPeca(0, 1);
  } else if (evento.key === "ArrowUp" || evento.key === "w" || evento.key === "W" || evento.key === " ") {
    evento.preventDefault();
    girarPeca();
  }
});

// Controles pelos botões na tela
document.getElementById("btn-esquerda").addEventListener("click", () => moverPeca(-1, 0));
document.getElementById("btn-direita").addEventListener("click", () => moverPeca(1, 0));
document.getElementById("btn-descer").addEventListener("click", () => moverPeca(0, 1));
document.getElementById("btn-girar").addEventListener("click", () => girarPeca());
btnIniciar.addEventListener("click", iniciarJogo);
btnPausar.addEventListener("click", alternarPausa);

// Alternância de tema (escuro noturno é o padrão)
function aplicarTema(tema) {
  if (tema === "light") {
    document.documentElement.setAttribute("data-tema", "light");
  } else {
    document.documentElement.removeAttribute("data-tema");
  }
}

btnTema.addEventListener("click", () => {
  const atual = document.documentElement.getAttribute("data-tema");
  aplicarTema(atual === "light" ? "dark" : "light");
});

// =========================================================================
// INTEGRAÇÃO COM O PORTAL ESCOLAR (postMessage)
// =========================================================================

function notificarAlturaPortal() {
  const altura = document.documentElement.scrollHeight;
  window.parent.postMessage({ type: "vrgame:resize", height: altura }, "*");
}

window.addEventListener("message", (evento) => {
  const dados = evento.data;
  if (!dados || typeof dados !== "object") return;

  if (dados.type === "vrgame:theme" && (dados.theme === "dark" || dados.theme === "light")) {
    aplicarTema(dados.theme);
  }

  if (dados.type === "vrgame:fullscreen") {
    setTimeout(notificarAlturaPortal, 100);
  }
});

window.addEventListener("resize", notificarAlturaPortal);

window.addEventListener("load", () => {
  desenharTudo();
  window.parent.postMessage({ type: "vrgame:ready" }, "*");
  notificarAlturaPortal();
});