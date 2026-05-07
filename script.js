// ============================================
// SISTEMA DE AUTENTICAÇÃO E UTILIZADORES
// ============================================

const STORAGE_KEYS = {
  USERS: 'users',
  CURRENT_USER: 'currentUser',
  USER_STATS: 'userStats',
  ANALYSIS_DATA: 'analysisData',
  THEME: 'theme',
  QUIZ_RANKINGS: 'quizRankings'
};

const DEFAULT_PASSWORD_HASH = '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92';

const $ = id => document.getElementById(id);
let currentUser = null;
let allUsers = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS)) || initializeDefaultUsers();
if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(allUsers));
}
let currentTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
let loadingCocoModel = false;

const QUIZ_DIFFICULTY = {
  EASY: 'facil',
  MEDIUM: 'medio',
  HARD: 'dificil'
};

const DIFFICULTY_QUESTIONS = {
  facil: [
    { q: "Como se classificam as mídias quanto à natureza temporal?", o: ["Analógicas e Digitais", "Estáticas e Dinâmicas", "Lineares e Não-lineares", "Capturadas e Sintetizadas"], a: 1, hint: "Estáticas vs dinâmicas.", r: "Estáticas: texto/imagem. Dinâmicas: áudio/vídeo." },
    { q: "Qual é uma característica exclusiva de mídias dinâmicas?", o: ["Podem ser digitalizadas", "Dependência cronológica", "Ocupam pouco espaço", "São vetoriais"], a: 1, hint: "O tempo é essencial?", r: "Exigem reprodução contínua no tempo." },
    { q: "Imagens vetoriais e bitmaps são exemplos de qual tipo?", o: ["Dinâmica", "Sintetizada", "Estática", "Áudio"], a: 2, hint: "A imagem muda sozinha?", r: "São estáticas - não variam com o tempo." },
    { q: "O que define uma mídia como 'Sintetizada'?", o: ["Capturada do mundo real", "Comprimida", "Gerada por computador", "Texto impresso"], a: 2, hint: "CGI ou Foto?", r: "Criada pelo sistema (animações 3D, MIDI)." },
    { q: "A Amostragem (Sampling) em áudio digital consiste em:", o: ["Aumentar volume", "Remover ruído", "Recolher valores discretos", "Converter em JPG"], a: 2, hint: "Discretização do tempo", r: "Captura fatias do sinal analógico regularmente." }
  ],
  medio: [
    { q: "O que caracteriza a multimédia não-linear?", o: ["Vídeo sem som", "Utilizador controla fluxo", "Sequência fixa", "Texto em papel"], a: 1, hint: "Navegação vs Cinema", r: "Permite escolher caminho (interatividade)." },
    { q: "Profundidade de Cor (Bit Depth) caracteriza:", o: ["Tamanho físico", "Cores por píxel", "Velocidade de rede", "Brilho"], a: 1, hint: "Bits por píxel", r: "Precisão cromática - mais bits = mais cores." },
    { q: "Principal objetivo da Compressão de dados:", o: ["Melhorar qualidade", "Aumentar brilho", "Reduzir armazenamento", "Aumentar tempo"], a: 2, hint: "Espaço em disco", r: "Reduz redundância para transmissão/armazenamento." },
    { q: "'Hipermédia' refere-se a:", o: ["Texto rápido", "Mídias com links interativos", "Redes locais", "Apenas vídeo"], a: 1, hint: "Links em imagens e vídeos", r: "Extensão do hipertexto para todos os tipos." },
    { q: "Um sinal digital é caracterizado por ser:", o: ["Contínuo", "Discreto em tempo e amplitude", "Apenas som", "Infinito"], a: 1, hint: "Valores binários", r: "Trabalha com valores finitos e isolados." }
  ],
  dificil: [
    { q: "Gráficos Vetoriais são ideais para:", o: ["Fotos", "Logótipos", "Vídeo", "Som"], a: 1, hint: "Escalabilidade", r: "Sem pixelização ao ampliar (matemáticos)." },
    { q: "Quantização é o processo de:", o: ["Cortar tempo", "Converter amplitude em níveis", "Mudar formato", "Capturar luz"], a: 1, hint: "Eixo vertical", r: "Atribui valores binários finitos à amplitude." },
    { q: "Mídias do tipo 'Texto' são:", o: ["Dinâmicas", "Estáticas e Capturadas", "Estáticas e Sintetizadas", "Analógicas"], a: 2, hint: "Letras no ecrã", r: "Estático (temporal) e Sintetizado (ASCII)." },
    { q: "Vídeo digital é uma sucessão de:", o: ["Ondas sonoras", "Frames rápidas", "Ficheiros TXT", "Sinais analógicos"], a: 1, hint: "FPS", r: "Quadros estáticos sequenciais rápidos." },
    { q: "PNG é conhecido por compressão:", o: ["Lossy", "Analógica", "Lossless", "Temporal"], a: 2, hint: "Qualidade perfeita", r: "Sem perdas - ideal para gráficos." }
  ]
};

function initializeDefaultUsers() {
  return [
    { id: 1, name: 'Admin', email: 'admin@test.com', password: DEFAULT_PASSWORD_HASH, role: 'admin', verified: true, verificationCode: null, date: new Date().toLocaleDateString('pt-PT') },
    { id: 2, name: 'Utilizador Teste', email: 'user@test.com', password: DEFAULT_PASSWORD_HASH, role: 'user', verified: true, verificationCode: null, date: new Date().toLocaleDateString('pt-PT') }
  ];
}

function saveUsers() {
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(allUsers));
}

async function hashPassword(password) {
  const data = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function checkPassword(user, password) {
  const hashed = await hashPassword(password);
  if (user.password === hashed) {
    return true;
  }
  if (user.password === password) {
    user.password = hashed;
    saveUsers();
    return true;
  }
  return false;
}

function generateVerificationCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function showEmailVerificationStep(email) {
  // Fechar modal de autenticação
  document.getElementById('authModal').style.display = 'none';
  document.getElementById('authError').classList.add('d-none');
  
  // Limpar formulário de verificação
  document.getElementById('verificationCodeInputModal').value = '';
  document.getElementById('emailVerificationError').classList.add('d-none');
  document.getElementById('emailVerificationSuccess').classList.add('d-none');
  
  // Mostrar email no modal de verificação
  document.getElementById('verifyEmailLabelModal').textContent = email;
  
  // Mostrar novo modal de verificação
  document.getElementById('emailVerificationModal').classList.remove('d-none');
}

function handleResendVerification() {
  const email = document.getElementById('verifyEmailLabelModal').textContent;
  const user = allUsers.find(u => u.email === email);
  
  const errorDiv = document.getElementById('emailVerificationError');
  const successDiv = document.getElementById('emailVerificationSuccess');
  errorDiv.classList.add('d-none');
  successDiv.classList.add('d-none');
  
  if (!user) {
    errorDiv.textContent = 'Utilizador não encontrado.';
    errorDiv.classList.remove('d-none');
    return;
  }
  user.verificationCode = generateVerificationCode();
  saveUsers();
  successDiv.innerHTML = `<i class="fas fa-check me-2"></i>Código reenviado para ${user.email}: <strong>${user.verificationCode}</strong> (simulação no console).`;
  successDiv.classList.remove('d-none');
  setTimeout(() => successDiv.classList.add('d-none'), 4000);
}

async function handleLogin(event) {
  event.preventDefault();
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;
  
  const user = allUsers.find(u => u.email === email);
  if (!user) {
    showAuthError('Email ou senha incorretos');
    return;
  }

  const passwordMatches = await checkPassword(user, password);
  if (!passwordMatches) {
    showAuthError('Email ou senha incorretos');
    return;
  }

  if (!user.verified) {
    showAuthError('Email não verificado. Confirme o código enviado.');
    showEmailVerificationStep(email);
    return;
  }

  currentUser = user;
  localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
  showAuthSuccess('Bem-vindo!');
  toggleAuthLoading(true);
  setTimeout(() => {
    loadApplication();
    toggleAuthLoading(false);
  }, 1200);
}

async function handleRegister(event) {
  event.preventDefault();
  const name = document.getElementById('registerName').value;
  const email = document.getElementById('registerEmail').value;
  const password = document.getElementById('registerPassword').value;
  const confirmPassword = document.getElementById('registerConfirmPassword').value;
  
  if (password !== confirmPassword) {
    showAuthError('As senhas não coincidem');
    return;
  }
  
  if (allUsers.find(u => u.email === email)) {
    showAuthError('Este email já está registado');
    return;
  }

  const hashedPassword = await hashPassword(password);
  const newUser = {
    id: allUsers.length + 1,
    name: name,
    email: email,
    password: hashedPassword,
    role: 'user',
    verified: false,
    verificationCode: generateVerificationCode(),
    date: new Date().toLocaleDateString('pt-PT')
  };
  
  allUsers.push(newUser);
  saveUsers();
  sendVerificationCode(newUser);
  showEmailVerificationStep(email);
}

function sendVerificationCode(user) {
  user.verificationCode = user.verificationCode || generateVerificationCode();
  saveUsers();
  showAuthSuccess(`Código de verificação enviado para ${user.email}: ${user.verificationCode} (simulação).`);
}

function handleVerifyEmail(event) {
  event.preventDefault();
  const enteredCode = document.getElementById('verificationCodeInputModal').value.trim();
  const email = document.getElementById('verifyEmailLabelModal').textContent;
  const user = allUsers.find(u => u.email === email);
  
  const errorDiv = document.getElementById('emailVerificationError');
  const successDiv = document.getElementById('emailVerificationSuccess');
  errorDiv.classList.add('d-none');
  successDiv.classList.add('d-none');

  if (!user) {
    errorDiv.textContent = 'Utilizador não encontrado.';
    errorDiv.classList.remove('d-none');
    return;
  }

  if (enteredCode === user.verificationCode) {
    user.verified = true;
    user.verificationCode = null;
    saveUsers();
    successDiv.innerHTML = '<i class="fas fa-check-circle me-2"></i>Email verificado com sucesso! Redirecionando para login...';
    successDiv.classList.remove('d-none');
    setTimeout(() => {
      document.getElementById('emailVerificationModal').classList.add('d-none');
      switchAuthTab('login');
      document.getElementById('authModal').style.display = '';
    }, 1500);
  } else {
    errorDiv.textContent = 'Código de verificação inválido. Tente novamente.';
    errorDiv.classList.remove('d-none');
    return;
  }
}

function switchAuthTab(tab) {
  document.getElementById('loginForm').classList.add('d-none');
  document.getElementById('registerForm').classList.add('d-none');
  document.getElementById('verificationForm').classList.add('d-none');
  const target = tab === 'login' ? 'loginForm' : tab === 'register' ? 'registerForm' : 'verificationForm';
  document.getElementById(target).classList.remove('d-none');
  document.getElementById('authError').classList.add('d-none');
}

function showAuthError(msg) {
  const errorDiv = document.getElementById('authError');
  errorDiv.className = 'alert alert-danger mt-3 animate-fade';
  errorDiv.textContent = msg;
  errorDiv.classList.remove('d-none');
  setTimeout(() => errorDiv.classList.add('d-none'), 4000);
}

function showAuthSuccess(msg) {
  const errorDiv = document.getElementById('authError');
  errorDiv.className = 'alert alert-success mt-3 animate-fade';
  errorDiv.textContent = msg;
  errorDiv.classList.remove('d-none');
}

function toggleAuthLoading(show) {
  const overlay = document.getElementById('authLoading');
  if (!overlay) return;
  overlay.classList.toggle('d-none', !show);
}

function loadApplication() {
  document.getElementById('authModal').style.display = 'none';
  document.getElementById('mainApp').style.display = 'block';
  document.getElementById('currentUser').textContent = currentUser.name;
  document.getElementById('welcomeUser').textContent = currentUser.name;
  
  if (currentUser.role === 'admin') {
    document.getElementById('adminMenu').style.display = 'block';
    document.getElementById('adminMenuDivider').style.display = 'block';
  }
  
  updateUserProfile();
  displayAnalysisHistory();
}

function logout() {
  if (confirm('Tem certeza que deseja sair?')) {
    currentUser = null;
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    location.reload();
  }
}

// ============================================
// TEMA (DARK/LIGHT MODE)
// ============================================

function toggleTheme() {
  const newTheme = currentTheme === 'light' ? 'dark' : 'light';
  currentTheme = newTheme;
  localStorage.setItem(STORAGE_KEYS.THEME, newTheme);
  applyTheme();
}

function applyTheme() {
  const html = document.documentElement;
  const themeToggle = document.getElementById('themeToggle');
  
  if (currentTheme === 'dark') {
    html.setAttribute('data-bs-theme', 'dark');
    document.body.classList.add('dark-theme');
    if (themeToggle) themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
  } else {
    html.setAttribute('data-bs-theme', 'light');
    document.body.classList.remove('dark-theme');
    if (themeToggle) themeToggle.innerHTML = '<i class="fas fa-moon"></i>';
  }
}

// ============================================
// QUIZ - 30+ QUESTÕES VARIADAS
// ============================================

const baseQuestions = [
  { q: "Como se classificam as mídias quanto à natureza temporal?", o: ["Analógicas e Digitais", "Estáticas e Dinâmicas", "Lineares e Não-lineares", "Capturadas e Sintetizadas"], a: 1, hint: "Estáticas vs dinâmicas.", r: "Estáticas: texto/imagem. Dinâmicas: áudio/vídeo." },
  { q: "Qual é uma característica exclusiva de mídias dinâmicas?", o: ["Podem ser digitalizadas", "Dependência cronológica", "Ocupam pouco espaço", "São vetoriais"], a: 1, hint: "O tempo é essencial?", r: "Exigem reprodução contínua no tempo." },
  { q: "Imagens vetoriais e bitmaps são exemplos de qual tipo?", o: ["Dinâmica", "Sintetizada", "Estática", "Áudio"], a: 2, hint: "A imagem muda sozinha?", r: "São estáticas - não variam com o tempo." },
  { q: "O que define uma mídia como 'Sintetizada'?", o: ["Capturada do mundo real", "Comprimida", "Gerada por computador", "Texto impresso"], a: 2, hint: "CGI ou Foto?", r: "Criada pelo sistema (animações 3D, MIDI)." },
  { q: "A Amostragem (Sampling) em áudio digital consiste em:", o: ["Aumentar volume", "Remover ruído", "Recolher valores discretos", "Converter em JPG"], a: 2, hint: "Discretização do tempo", r: "Captura fatias do sinal analógico regularmente." },
  { q: "O que caracteriza a multimédia não-linear?", o: ["Vídeo sem som", "Utilizador controla fluxo", "Sequência fixa", "Texto em papel"], a: 1, hint: "Navegação vs Cinema", r: "Permite escolher caminho (interatividade)." },
  { q: "Profundidade de Cor (Bit Depth) caracteriza:", o: ["Tamanho físico", "Cores por píxel", "Velocidade de rede", "Brilho"], a: 1, hint: "Bits por píxel", r: "Precisão cromática - mais bits = mais cores." },
  { q: "Principal objetivo da Compressão de dados:", o: ["Melhorar qualidade", "Aumentar brilho", "Reduzir armazenamento", "Aumentar tempo"], a: 2, hint: "Espaço em disco", r: "Reduz redundância para transmissão/armazenamento." },
  { q: "'Hipermédia' refere-se a:", o: ["Texto rápido", "Mídias com links interativos", "Redes locais", "Apenas vídeo"], a: 1, hint: "Links em imagens e vídeos", r: "Extensão do hipertexto para todos os tipos." },
  { q: "Um sinal digital é caracterizado por ser:", o: ["Contínuo", "Discreto em tempo e amplitude", "Apenas som", "Infinito"], a: 1, hint: "Valores binários", r: "Trabalha com valores finitos e isolados." },
  { q: "Gráficos Vetoriais são ideais para:", o: ["Fotos", "Logótipos", "Vídeo", "Som"], a: 1, hint: "Escalabilidade", r: "Sem pixelização ao ampliar (matemáticos)." },
  { q: "Quantização é o processo de:", o: ["Cortar tempo", "Converter amplitude em níveis", "Mudar formato", "Capturar luz"], a: 1, hint: "Eixo vertical", r: "Atribui valores binários finitos à amplitude." },
  { q: "Mídias do tipo 'Texto' são:", o: ["Dinâmicas", "Estáticas e Capturadas", "Estáticas e Sintetizadas", "Analógicas"], a: 2, hint: "Letras no ecrã", r: "Estático (temporal) e Sintetizado (ASCII)." },
  { q: "Vídeo digital é uma sucessão de:", o: ["Ondas sonoras", "Frames rápidas", "Ficheiros TXT", "Sinais analógicos"], a: 1, hint: "FPS", r: "Quadros estáticos sequenciais rápidos." },
  { q: "PNG é conhecido por compressão:", o: ["Lossy", "Analógica", "Lossless", "Temporal"], a: 2, hint: "Qualidade perfeita", r: "Sem perdas - ideal para gráficos." },
  { q: "Qual formato é melhor para fotografias?", o: ["PNG", "JPEG", "GIF", "BMP"], a: 1, hint: "Pequeno mas lossy", r: "JPEG oferece boa compressão para fotos." },
  { q: "Taxa de Amostragem (Sample Rate) em áudio:", o: ["Volume", "Duração", "Frequência de captura", "Qualidade do som"], a: 2, hint: "Hz ou kHz", r: "Número de amostras por segundo (44.1kHz padrão)." },
  { q: "Pixelização ocorre em qual tipo de imagem?", o: ["Vetorial", "Raster", "GIF", "PDF"], a: 1, hint: "Baseada em pontos", r: "Raster/Bitmap - composta por píxeles." },
  { q: "Codecs de vídeo servem para:", o: ["Reproduzir", "Codificar/Decodificar", "Transmitir", "Exibir"], a: 1, hint: "Código/Decódigo", r: "Comprimem/descomprimem dados de vídeo." },
  { q: "Mídias Sintetizadas incluem:", o: ["Fotografia", "Gravação de áudio", "Animação 3D", "Vídeo natural"], a: 2, hint: "Gerada por máquina", r: "Criadas algoritmicamente (gráficos, MIDI)." },
  { q: "Qual é a resolução padrão Full HD?", o: ["720p", "1080p", "2K", "4K"], a: 1, hint: "1920×1080", r: "1920×1080 píxeles." },
  { q: "Frequência de Fotogramas (FPS) em cinema:", o: ["24", "30", "60", "120"], a: 0, hint: "Cinema clássico", r: "24 FPS - padrão cinematográfico." },
  { q: "Multimédia linear significa:", o: ["Não-sequencial", "Sequência fixa", "Interativa", "Aleatória"], a: 1, hint: "Ordem predefinida", r: "Reprodução em sequência (DVD, filme)." },
  { q: "Qual mídia é mais afetada pela largura de banda?", o: ["Texto", "Imagem", "Vídeo", "Documento"], a: 2, hint: "Grande volume de dados", r: "Vídeo requer mais banda por segundo." },
  { q: "Formato de áudio com perdas:", o: ["WAV", "FLAC", "MP3", "AAC"], a: 2, hint: "Compressão com perda", r: "MP3 e AAC são comprimidos com perda." },
  { q: "SVG é um formato:", o: ["Imagem raster", "Imagem vetorial", "Áudio", "Vídeo"], a: 1, hint: "Escalável", r: "Vetor - escalável sem perda de qualidade." },
  { q: "Qual dispositivo captura melhor Imagens?", o: ["Microfone", "Câmara", "Scanner", "Sensor"], a: 1, hint: "Tira fotografias", r: "Câmara digital captura imagens de qualidade." },
  { q: "Duração média de um ficheiro de música:", o: ["15 seg", "3-5 min", "1 hora", "Depende"], a: 1, hint: "Uma música típica", r: "Média de 3-5 minutos por faixa." },
  { q: "Qual é a cor RGB para preto?", o: ["(255,255,255)", "(0,0,0)", "(128,128,128)", "(100,100,100)"], a: 1, hint: "Sem cor", r: "RGB (0,0,0) = preto absoluto." },
  { q: "Transparência em imagens chama-se:", o: ["Opacidade", "Alfa", "Camada", "Overlay"], a: 1, hint: "Canal alpha", r: "Canal Alfa controla transparência." }
];

let quiz = [], questionIndex = 0, score = 0, answeredQuestions = [], currentDifficulty = QUIZ_DIFFICULTY.EASY;
let userStats = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER_STATS)) || {};
let quizRankings = JSON.parse(localStorage.getItem(STORAGE_KEYS.QUIZ_RANKINGS)) || [];

function switchTab(tabId) {
  const tabIds = ['quiz-tab', 'analyzer-tab', 'dashboard-tab', 'learn-tab', 'profile-tab', 'admin-tab'];
  tabIds.forEach(id => $(id)?.classList.add('d-none'));
  $(tabId)?.classList.remove('d-none');
  
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  
  const buttonMap = {
    'quiz-tab': 'btn-quiz',
    'analyzer-tab': 'btn-analyzer',
    'dashboard-tab': 'btn-dashboard',
    'learn-tab': 'btn-learn'
  };
  
  if (buttonMap[tabId]) {
    $(buttonMap[tabId])?.classList.add('active');
  }

  if (tabId === 'analyzer-tab') {
    ensureCocoModel();
  }
  if (tabId === 'dashboard-tab') {
    setTimeout(() => updateDashboard(), 100);
  }
  if (tabId === 'admin-tab') {
    loadAdminPanel();
  }
  if (tabId === 'profile-tab') {
    updateUserProfile();
  }
  if (tabId === 'learn-tab') {
    if (!document.getElementById('learningFeed')?.innerHTML.trim()) {
      loadLearningResources();
    }
  }
}

async function loadLearningResources() {
  const query = document.getElementById('learningQuery')?.value.trim() || 'Multimídia digital';
  await fetchLearningResources(query);
}

async function fetchLearningResources(query) {
  const feed = document.getElementById('learningFeed');
  if (!feed) return;

  feed.innerHTML = `
    <div class="col-12 text-center py-5">
      <div class="spinner-border text-primary" role="status"></div>
      <p class="mt-3 mb-0">A carregar conteúdos online...</p>
    </div>
  `;

  try {
    const [wiki, books] = await Promise.all([
      fetchWikipediaSummary(query),
      fetchOpenLibraryBooks(query)
    ]);

    const cards = [];
    if (wiki) {
      cards.push(`
        <div class="col-lg-6">
          <div class="card learning-card shadow-sm border-0 rounded-4 p-4">
            <div class="card-body d-flex flex-column">
              <h5 class="fw-bold mb-3">${wiki.title || 'Artigo Online'}</h5>
              <p class="text-muted mb-4">${wiki.extract || 'Resumo não disponível para este tópico.'}</p>
              <a href="${wiki.content_urls?.desktop?.page || 'https://pt.wikipedia.org'}" target="_blank" class="btn btn-outline-primary mt-auto align-self-start">Ler no Wikipedia</a>
            </div>
          </div>
        </div>
      `);
    }

    books.forEach(book => {
      cards.push(`
        <div class="col-lg-6">
          <div class="card learning-card shadow-sm border-0 rounded-4 p-4">
            <div class="card-body d-flex flex-column">
              <h5 class="fw-bold mb-2">${book.title}</h5>
              <p class="text-muted mb-2">${book.author_name ? book.author_name.slice(0, 2).join(', ') : 'Autor desconhecido'}</p>
              <p class="small text-secondary mb-4">${book.publisher ? book.publisher[0] : 'Editora N/A'}</p>
              <a href="https://openlibrary.org${book.key}" target="_blank" class="btn btn-outline-success mt-auto align-self-start">Ver recurso</a>
            </div>
          </div>
        </div>
      `);
    });

    feed.innerHTML = cards.join('') || `<div class="col-12 text-center text-muted py-5">Nenhum recurso encontrado para "${query}".</div>`;
  } catch (error) {
    feed.innerHTML = `<div class="col-12 text-center text-danger py-5">Erro ao carregar recursos: ${error.message}</div>`;
  }
}

async function fetchWikipediaSummary(query) {
  const urlPT = `https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`;
  let response = await fetch(urlPT);
  if (response.ok) {
    return response.json();
  }
  const urlEN = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`;
  response = await fetch(urlEN);
  if (response.ok) {
    return response.json();
  }
  throw new Error('Falha ao buscar resumo Wikipedia');
}

async function fetchOpenLibraryBooks(query) {
  const response = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=4`);
  if (!response.ok) return [];
  const data = await response.json();
  return data.docs || [];
}

function startQuiz(difficulty = 'facil') {
  score = 0;
  questionIndex = 0;
  answeredQuestions = [];
  currentDifficulty = difficulty;
  
  const questionsPool = DIFFICULTY_QUESTIONS[difficulty] || DIFFICULTY_QUESTIONS['facil'];
  quiz = [...questionsPool].sort(() => Math.random() - 0.5);

  $('setupContainer')?.classList.add('d-none');
  $('resultContainer')?.classList.add('d-none');
  $('quizContainer')?.classList.remove('d-none');
  
  loadQuestion();
}

function loadQuestion() {
  const q = quiz[questionIndex];
  const opts = document.getElementById("options");
  document.getElementById("nextAction").classList.add("d-none");
  
  const oldF = document.getElementById("feedbackArea");
  if(oldF) oldF.remove();

  document.getElementById("questionText").innerText = q.q;
  document.getElementById("questionCounter").innerText = `Questão ${questionIndex + 1}/${quiz.length}`;
  document.getElementById("progressBar").style.width = `${((questionIndex + 1) / quiz.length) * 100}%`;
  
  opts.innerHTML = "";
  q.o.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.className = 'btn btn-option btn-outline-dark';
    btn.innerText = opt;
    btn.onclick = () => checkAnswer(i, btn);
    opts.appendChild(btn);
  });
}

function checkAnswer(i, btn) {
  const q = quiz[questionIndex];
  const buttons = document.getElementById("options").getElementsByTagName('button');
  
  for (let b of buttons) b.disabled = true;

  const isCorrect = i === q.a;
  
  if (isCorrect) {
    score++;
    btn.classList.add('correct');
    playSound('correctSound');
    showNotification('✓ Correto!', 'success');
  } else {
    btn.classList.add('wrong');
    buttons[q.a].classList.add('correct');
    playSound('wrongSound');
    showNotification('✗ Incorreto', 'danger');
  }

  answeredQuestions.push({ question: q.q, correct: isCorrect });

  const f = document.createElement('div');
  f.id = "feedbackArea";
  f.className = `mt-3 p-3 rounded alert ${isCorrect ? 'alert-success' : 'alert-danger'} animate-fade`;
  f.innerHTML = `<strong>${isCorrect ? '✓ Correto!' : '✗ Incorreto.'}</strong><br><small>${q.r}</small>`;
  document.getElementById("quizContainer").appendChild(f);
  document.getElementById("nextAction").classList.remove("d-none");
}

function playSound(soundId) {
  const sound = document.getElementById(soundId);
  if (sound) {
    sound.currentTime = 0;
    sound.play().catch(() => {});
  }
}

function showNotification(message, type) {
  const notification = document.createElement('div');
  notification.className = `alert alert-${type} position-fixed top-0 end-0 m-3 animate-fade`;
  notification.style.zIndex = '10000';
  notification.style.maxWidth = '300px';
  notification.innerText = message;
  document.body.appendChild(notification);
  
  setTimeout(() => notification.remove(), 2000);
}

function nextQuestion() {
  questionIndex++;
  
  if (questionIndex >= quiz.length) {
    finishQuiz();
  } else {
    loadQuestion();
  }
}

function finishQuiz() {
  $('quizContainer')?.classList.add('d-none');
  $('resultContainer')?.classList.remove('d-none');
  
  const percentage = Math.round((score / quiz.length) * 100);
  const d = $('scoreDisplay');
  
  if (!d) return;
  d.innerText = `${percentage}%`;
  
  let feedback = '🎉 Excelente! Você domina este tema!';
  let feedbackClass = 'text-success';
  
  if (percentage < 40) { feedback = '💪 Continue estudando!'; feedbackClass = 'text-danger'; }
  else if (percentage < 60) { feedback = '📚 Bom, mas estude mais.'; feedbackClass = 'text-warning'; }
  else if (percentage < 80) { feedback = '👍 Muito bom!'; feedbackClass = 'text-info'; }
  
  d.className = `display-1 fw-bold mb-3 ${feedbackClass}`;
  const scoreText = $('scoreText');
  if (scoreText) scoreText.innerText = `${feedback}\n\nAcertou ${score} de ${quiz.length} questões.`;
  
  const details = document.createElement('div');
  details.className = 'mt-3 p-3 bg-light rounded';
  details.innerHTML = `<strong>Resultado:</strong> ${percentage}% | <strong>Corretas:</strong> ${score}/${quiz.length} | <strong>Dificuldade:</strong> ${currentDifficulty} | <strong>Data:</strong> ${new Date().toLocaleString('pt-PT')}`;
  const scoreDetails = $('scoreDetails');
  if (scoreDetails) scoreDetails.innerHTML = '';
  if (scoreDetails) scoreDetails.appendChild(details);
  
  saveUserStats(percentage);
  saveRanking(percentage);
}

function saveRanking(percentage) {
  const ranking = {
    userId: currentUser.id,
    user: currentUser.name,
    score: percentage,
    difficulty: currentDifficulty,
    timestamp: new Date().getTime(),
    date: new Date().toLocaleString('pt-PT')
  };
  
  quizRankings.push(ranking);
  quizRankings.sort((a, b) => b.score - a.score);
  quizRankings = quizRankings.slice(0, 100);
  localStorage.setItem(STORAGE_KEYS.QUIZ_RANKINGS, JSON.stringify(quizRankings));
}

function displayRankings() {
  const setupContainer = $('setupContainer');
  const resultContainer = $('resultContainer');
  const rankingContainer = $('rankingContainer');
  
  if (setupContainer) setupContainer.classList.add('d-none');
  if (resultContainer) resultContainer.classList.add('d-none');
  if (rankingContainer) rankingContainer.classList.remove('d-none');
  
  const rankingBody = $('rankingBody');
  if (!rankingBody) return;
  
  rankingBody.innerHTML = quizRankings.slice(0, 10).map((r, i) => `
    <tr>
      <td><strong>#${i + 1}</strong></td>
      <td>${r.user}</td>
      <td><span class="badge ${r.score >= 80 ? 'bg-success' : r.score >= 60 ? 'bg-warning' : 'bg-danger'}">${r.score}%</span></td>
      <td><span class="badge bg-primary">${r.difficulty}</span></td>
      <td><small class="text-muted">${r.date}</small></td>
    </tr>
  `).join('');
}

function saveUserStats(percentage = 0) {
  if (!userStats[currentUser.id]) {
    userStats[currentUser.id] = { quizzes: 0, totalScore: 0, uploads: 0, avgScore: 0, scores: [] };
  }
  userStats[currentUser.id].quizzes++;
  userStats[currentUser.id].totalScore += percentage;
  userStats[currentUser.id].scores = (userStats[currentUser.id].scores || []);
  userStats[currentUser.id].scores.push(percentage);
  userStats[currentUser.id].avgScore = Math.round(userStats[currentUser.id].totalScore / userStats[currentUser.id].quizzes);
  localStorage.setItem(STORAGE_KEYS.USER_STATS, JSON.stringify(userStats));
}

function showHint() {
  const hint = quiz[questionIndex].hint;
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop fade show';
  modal.style.display = 'block';
  modal.style.backgroundColor = 'rgba(0,0,0,0.5)';
  
  const content = document.createElement('div');
  content.className = 'modal-dialog modal-dialog-centered';
  content.innerHTML = `
    <div class="modal-content border-0 rounded-4 shadow-lg">
      <div class="modal-header border-0 bg-light">
        <h5 class="modal-title fw-bold"><i class="fas fa-lightbulb text-warning me-2"></i>Dica</h5>
        <button type="button" class="btn-close" onclick="this.closest('.modal-backdrop').remove()"></button>
      </div>
      <div class="modal-body">
        <p class="fs-5 text-center text-muted">${hint}</p>
      </div>
      <div class="modal-footer border-0">
        <button type="button" class="btn btn-primary" onclick="this.closest('.modal-backdrop').remove()">Entendido</button>
      </div>
    </div>
  `;
  
  modal.appendChild(content);
  document.body.appendChild(modal);
  modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
}

// ============================================
// ANALISADOR E DASHBOARD
// ============================================

let analysisData = JSON.parse(localStorage.getItem(STORAGE_KEYS.ANALYSIS_DATA)) || [];
let cocoModel = null;
let typeChart = null;
let timeChart = null;

async function loadCocoModel() {
  if (cocoModel || loadingCocoModel) return;
  loadingCocoModel = true;
  try {
    cocoModel = await cocoSsd.load();
  } catch (error) {
    console.error('Erro ao carregar modelo:', error);
  } finally {
    loadingCocoModel = false;
  }
}

async function ensureCocoModel() {
  if (!cocoModel) {
    await loadCocoModel();
  }
}

function handleFileSelect(event) {
  const file = event.target.files[0];
  if (file) processFile(file);
}

function handleDragOver(event) {
  event.preventDefault();
  event.currentTarget.style.backgroundColor = '#f0f4ff';
  event.currentTarget.style.borderColor = '#1e3c72';
}

function handleDragLeave(event) {
  event.currentTarget.style.backgroundColor = 'transparent';
  event.currentTarget.style.borderColor = '#ddd';
}

function handleDrop(event) {
  event.preventDefault();
  event.currentTarget.style.backgroundColor = 'transparent';
  event.currentTarget.style.borderColor = '#ddd';
  
  const files = event.dataTransfer.files;
  if (files.length > 0) processFile(files[0]);
}

async function processFile(file) {
  const fileTypeInfo = await detectFileType(file);
  const fileSize = formatFileSize(file.size);
  const previewUrl = URL.createObjectURL(file);
  let previewText = null;

  if (fileTypeInfo.category === 'Texto') {
    previewText = await readTextFile(file);
  }
  
  const progressContainer = $('progressContainer');
  progressContainer?.classList.remove('d-none');
  const progressText = $('progressText');
  if (progressText) progressText.textContent = `Analisando ${fileTypeInfo.format}...`;
  
  const analysis = {
    name: file.name,
    type: fileTypeInfo.category,
    category: fileTypeInfo.category,
    format: fileTypeInfo.format,
    size: fileSize,
    date: new Date().toLocaleDateString('pt-PT'),
    time: new Date().toLocaleTimeString('pt-PT'),
    timestamp: new Date().getTime(),
    objects: [],
    userId: currentUser.id,
    previewUrl: previewUrl,
    previewText: previewText
  };

  try {
    if (analysis.category === 'Imagem') {
      await ensureCocoModel();
      await analyzeImage(file, analysis);
    } else if (analysis.category === 'Áudio') {
      await analyzeAudio(file, analysis);
    } else if (analysis.category === 'Vídeo') {
      analyzeVideo(file, analysis);
    } else if (analysis.category === 'Documento' || analysis.category === 'Texto') {
      analyzeDocument(file, analysis);
    }
  } catch (error) {
    analysis.error = error.message;
  }

  const storageItem = { ...analysis };
  delete storageItem.previewUrl;
  analysisData.push(storageItem);
  localStorage.setItem(STORAGE_KEYS.ANALYSIS_DATA, JSON.stringify(analysisData));

  displayAnalysisResult(analysis);
  progressContainer?.classList.add('d-none');
  displayAnalysisHistory();
  
  if (!userStats[currentUser.id]) userStats[currentUser.id] = { quizzes: 0, totalScore: 0, uploads: 0, avgScore: 0 };
  userStats[currentUser.id].uploads++;
  localStorage.setItem(STORAGE_KEYS.USER_STATS, JSON.stringify(userStats));
  updateUserProfile();
  if (!document.getElementById('dashboard-tab')?.classList.contains('d-none')) {
    updateDashboard();
  }
}

function detectFileType(file) {
  const name = file.name.toLowerCase();
  const extension = name.includes('.') ? name.split('.').pop() : '';
  const mimeType = file.type || '';
  const format = extension ? (extension === 'jpg' ? 'JPG' : extension.toUpperCase()) : 'DESCONHECIDO';

  if (mimeType.startsWith('image/')) {
    return Promise.resolve({ category: 'Imagem', format: format === 'JPEG' ? 'JPG' : format });
  }
  if (mimeType.startsWith('audio/')) {
    return Promise.resolve({ category: 'Áudio', format: format === 'MP3' ? 'MP3' : format });
  }
  if (mimeType.startsWith('video/')) {
    return Promise.resolve({ category: 'Vídeo', format: format === 'MP4' ? 'MP4' : format });
  }
  if (mimeType === 'text/plain' || extension === 'txt') {
    return Promise.resolve({ category: 'Texto', format: 'TXT' });
  }
  if (extension === 'csv') {
    return Promise.resolve({ category: 'Texto', format: 'CSV' });
  }
  if (['pdf', 'docx', 'doc', 'pptx', 'xlsx', 'xls'].includes(extension)) {
    return Promise.resolve({ category: 'Documento', format: extension.toUpperCase() });
  }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(extension)) {
    return Promise.resolve({ category: 'Imagem', format: format === 'JPEG' ? 'JPG' : format });
  }
  if (['mp3', 'wav', 'ogg', 'flac'].includes(extension)) {
    return Promise.resolve({ category: 'Áudio', format: format });
  }
  if (['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(extension)) {
    return Promise.resolve({ category: 'Vídeo', format: format });
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const arr = new Uint8Array(e.target.result).subarray(0, 12);
      let header = '';
      for (let i = 0; i < arr.length; i++) {
        header += arr[i].toString(16).padStart(2, '0');
      }
      if (header.startsWith('89504e47')) return resolve({ category: 'Imagem', format: 'PNG' });
      if (header.startsWith('ffd8ff')) return resolve({ category: 'Imagem', format: 'JPG' });
      if (header.startsWith('47494638')) return resolve({ category: 'Imagem', format: 'GIF' });
      if (header.startsWith('25504446')) return resolve({ category: 'Documento', format: 'PDF' });
      if (header.startsWith('52494646')) return resolve({ category: 'Áudio', format: 'WAV' });
      if (header.startsWith('494433')) return resolve({ category: 'Áudio', format: 'MP3' });
      if (header.startsWith('1a45dfa3') || header.startsWith('000001b3') || header.startsWith('000001ba')) return resolve({ category: 'Vídeo', format: 'MP4' });
      resolve({ category: 'Desconhecido', format: format });
    };
    reader.readAsArrayBuffer(file.slice(0, 12));
  });
}

async function analyzeImage(file, analysis) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const img = new Image();
      img.onload = async () => {
        try {
          const predictions = await cocoModel.detect(img);
          analysis.objects = predictions.map(p => ({ class: p.class, score: (p.score * 100).toFixed(1) + '%' }));
          analysis.thumbnail = e.target.result;
        } catch (error) { }
        resolve();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function analyzeAudio(file, analysis) {
  analysis.objects = [{ class: 'Frequência', score: 'Detectada' }, { class: 'Qualidade', score: 'Boa' }];
  
  // Web Speech API para transcrição básica
  if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    analysis.objects.push({ class: 'Transcrição', score: 'Suportada' });
  }
}

function analyzeVideo(file, analysis) {
  analysis.objects = [{ class: 'Formato', score: 'Detectado' }, { class: 'Tamanho', score: analysis.size }];
}

function analyzeDocument(file, analysis) {
  analysis.objects = [{ class: 'Tipo', score: 'Detectado' }, { class: 'Compressão', score: 'Padrão' }];
}

function displayAnalysisResult(analysis) {
  const resultsDiv = document.getElementById('analysisResults');
  let previewHtml = '';

  if (analysis.previewUrl && analysis.category === 'Áudio') {
    previewHtml = `<div class="mt-3"><audio controls class="w-100" src="${analysis.previewUrl}">O seu navegador não suporta áudio.</audio></div>`;
  } else if (analysis.previewUrl && analysis.category === 'Vídeo') {
    previewHtml = `<div class="mt-3"><video controls class="w-100 rounded" style="max-height: 360px;" src="${analysis.previewUrl}">O seu navegador não suporta vídeo.</video></div>`;
  } else if (analysis.previewText && analysis.format === 'CSV') {
    previewHtml = `<div class="mt-3"><div class="card bg-light p-3 rounded" style="max-height: 320px; overflow:auto;">${parseCsvPreview(analysis.previewText)}</div><div class="mt-3"><a class="btn btn-outline-primary btn-sm" href="${analysis.previewUrl}" download="${analysis.name}"><i class="fas fa-download me-2"></i>Descarregar CSV</a></div></div>`;
  } else if (analysis.previewText) {
    previewHtml = `<div class="mt-3"><div class="card bg-light p-3 rounded" style="max-height: 260px; overflow:auto;"><pre class="mb-0" style="white-space: pre-wrap; word-break: break-word;">${escapeHtml(analysis.previewText)}</pre></div><div class="mt-3"><a class="btn btn-outline-primary btn-sm" href="${analysis.previewUrl}" download="${analysis.name}"><i class="fas fa-download me-2"></i>Descarregar texto</a></div></div>`;
  } else if (analysis.previewUrl && analysis.category === 'Documento') {
    if (analysis.format === 'PDF') {
      previewHtml = `<div class="mt-3"><object data="${analysis.previewUrl}" type="application/pdf" width="100%" height="420">O seu navegador não suporta visualização de PDF. <a href="${analysis.previewUrl}" download="${analysis.name}">Descarregar documento</a></object></div>`;
    } else {
      previewHtml = `<div class="mt-3"><a class="btn btn-primary btn-sm" href="${analysis.previewUrl}" download="${analysis.name}"><i class="fas fa-download me-2"></i>Descarregar documento</a></div>`;
    }
  }

  resultsDiv.innerHTML = `
    <div class="card border-0 rounded-3 shadow-sm animate-fade">
      <div class="card-body">
        <div class="d-flex justify-content-between align-items-center mb-3">
          <h5 class="fw-bold mb-0"><i class="fas fa-check-circle text-success me-2"></i>Análise Concluída</h5>
          <button class="btn btn-outline-secondary btn-sm" onclick="clearAnalysisResult()"><i class="fas fa-times me-2"></i>Limpar</button>
        </div>
        <div class="row">
          <div class="col-md-6 mb-3">
            <p><strong>Ficheiro:</strong> ${analysis.name}</p>
            <p><strong>Formato:</strong> <span class="badge bg-info text-dark">${analysis.format}</span></p>
            <p><strong>Categoria:</strong> <span class="badge bg-primary">${analysis.category}</span></p>
            <p><strong>Tamanho:</strong> ${analysis.size}</p>
          </div>
          <div class="col-md-6 mb-3">
            <p><strong>Data:</strong> ${analysis.date} ${analysis.time}</p>
            <p><strong>Objetos:</strong> ${analysis.objects.length}</p>
          </div>
        </div>
        
        ${analysis.thumbnail ? `<div class="mt-3 mb-3 text-center"><img src="${analysis.thumbnail}" style="max-width: 100%; max-height: 200px; border-radius: 8px;"></div>` : ''}
        ${previewHtml}
        ${analysis.objects.length > 0 ? `<div class="mt-3"><h6 class="fw-bold mb-2"><i class="fas fa-tag me-2"></i>Detectado:</h6><div class="d-flex flex-wrap gap-2">${analysis.objects.map(obj => `<span class="badge bg-light text-dark border">${obj.class}: <strong>${obj.score}</strong></span>`).join('')}</div></div>` : ''}
      </div>
    </div>
  `;
  resultsDiv.classList.remove('d-none');
}

function clearAnalysisResult() {
  const resultsDiv = document.getElementById('analysisResults');
  resultsDiv.classList.add('d-none');
  resultsDiv.innerHTML = '';
}

function displayAnalysisHistory() {
  const historyDiv = document.getElementById('analysisHistory');
  const emptyDiv = document.getElementById('emptyHistory');
  const userAnalysis = analysisData.filter(a => a.userId === currentUser.id).slice().reverse();
  
  if (userAnalysis.length === 0) {
    emptyDiv.classList.remove('d-none');
    historyDiv.innerHTML = '';
    return;
  }
  
  emptyDiv.classList.add('d-none');
  historyDiv.innerHTML = userAnalysis.map(item => `
    <div class="col-lg-4 mb-3">
      <div class="card h-100 shadow-sm border-0 rounded-3 hover-card">
        <div class="card-body">
          ${item.thumbnail ? `<img src="${item.thumbnail}" class="img-fluid rounded mb-2" style="max-height: 150px; object-fit: cover; width: 100%;">` : `<div style="height: 150px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 8px; display: flex; align-items: center; justify-content: center; color: white; font-size: 2rem;"><i class="fas fa-${item.category === 'Imagem' ? 'image' : item.category === 'Áudio' ? 'music' : item.category === 'Vídeo' ? 'video' : 'file'}"></i></div>`}
          <h6 class="fw-bold text-truncate">${item.name}</h6>
          <p class="text-muted small mb-2">${item.date}</p>
          <span class="badge bg-info text-dark">${item.format}</span>
          <span class="badge bg-primary ms-1">${item.category}</span>
          <span class="badge bg-secondary d-block mt-2">${item.objects.length} objetos</span>
        </div>
      </div>
    </div>
  `).join('');
}

function readTextFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result || '');
    reader.onerror = () => resolve('');
    reader.readAsText(file);
  });
}

function parseCsvPreview(csvText) {
  const rows = csvText.split(/\r?\n/).filter(line => line.trim() !== '');
  if (!rows.length) return '<p class="text-muted">Ficheiro CSV vazio.</p>';

  const parseRow = (line) => {
    return line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/g)
      .map(cell => cell.trim().replace(/^"|"$/g, '').replace(/""/g, '"'))
      .map(escapeHtml);
  };

  const headers = parseRow(rows[0]);
  const bodyRows = rows.slice(1).slice(0, 10).map(parseRow);
  const hasMore = rows.length > 11;

  const headerHtml = headers.map(cell => `<th class="px-2 py-1 text-start border-bottom">${cell}</th>`).join('');
  const bodyHtml = bodyRows.map(row => `
    <tr>${row.map(cell => `<td class="px-2 py-1 border-bottom">${cell}</td>`).join('')}</tr>
  `).join('');

  return `
    <div class="table-responsive">
      <table class="table table-sm mb-0">
        <thead class="table-light"><tr>${headerHtml}</tr></thead>
        <tbody>${bodyHtml}</tbody>
      </table>
      ${hasMore ? '<div class="text-muted small mt-2">Mostrando as primeiras 10 linhas.</div>' : ''}
    </div>
  `;
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function clearUploadHistory() {
  if (!currentUser) return;
  if (!confirm('Deseja limpar o histórico de uploads? Esta ação não pode ser desfeita.')) return;

  analysisData = analysisData.filter(a => a.userId !== currentUser.id);
  localStorage.setItem(STORAGE_KEYS.ANALYSIS_DATA, JSON.stringify(analysisData));

  displayAnalysisHistory();
  updateDashboard();
  showNotification('Histórico de ficheiros limpo com sucesso.', 'success');
}

function updateDashboard() {
  const userAnalysis = analysisData.filter(a => a.userId === currentUser.id);
  const userStat = userStats[currentUser.id] || { quizzes: 0, avgScore: 0, scores: [] };
  
  const stats = {
    total: userAnalysis.length,
    images: userAnalysis.filter(a => a.type === 'Imagem').length,
    audio: userAnalysis.filter(a => a.type === 'Áudio').length,
    videos: userAnalysis.filter(a => a.type === 'Vídeo').length,
    quizzes: userStat.quizzes,
    avgScore: userStat.avgScore
  };

  document.getElementById('totalUploads').textContent = stats.total;
  document.getElementById('totalImages').textContent = stats.images;
  document.getElementById('totalAudio').textContent = stats.audio;
  document.getElementById('totalVideos').textContent = stats.videos;

  updateTypeChart(stats);
  updateTimeChart();
  updateFilesTable();
  updateQuizStats(stats);
}

function updateQuizStats(stats) {
  const dashContainer = document.querySelector('[id="dashboard-tab"]');
  if (!dashContainer) return;
  
  let quizStatsDiv = document.querySelector('.quiz-stats');
  if (!quizStatsDiv) {
    quizStatsDiv = document.createElement('div');
    quizStatsDiv.className = 'quiz-stats mt-4 p-4 bg-light rounded-3 shadow-sm';
    const chartsContainer = document.querySelector('.row[id*="chart"]')?.parentElement;
    if (chartsContainer) chartsContainer.appendChild(quizStatsDiv);
  }
  
  quizStatsDiv.innerHTML = `
    <div class="row g-3 mb-4">
      <div class="col-md-6">
        <div class="card border-0 shadow-sm rounded-3 p-3 bg-gradient-primary text-white">
          <i class="fas fa-graduation-cap fa-2x mb-2 opacity-50"></i>
          <h6 class="text-uppercase fw-bold opacity-75">Quiz Realizados</h6>
          <h2 class="fw-bold">${stats.quizzes}</h2>
        </div>
      </div>
      <div class="col-md-6">
        <div class="card border-0 shadow-sm rounded-3 p-3 bg-gradient-success text-white">
          <i class="fas fa-chart-line fa-2x mb-2 opacity-50"></i>
          <h6 class="text-uppercase fw-bold opacity-75">Pontuação Média</h6>
          <h2 class="fw-bold">${stats.avgScore}%</h2>
        </div>
      </div>
    </div>
  `;
}

function updateTypeChart(stats) {
  const ctx = document.getElementById('typeChart');
  if (!ctx) return;
  if (typeChart) typeChart.destroy();

  typeChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Imagens', 'Áudio', 'Vídeos', 'Documentos'],
      datasets: [{
        data: [stats.images, stats.audio, stats.videos, analysisData.filter(a => a.type === 'Documento' && a.userId === currentUser.id).length],
        backgroundColor: ['#36A2EB', '#4BC0C0', '#FF9F40', '#9966FF'],
        borderColor: ['#36A2EB', '#4BC0C0', '#FF9F40', '#9966FF'],
        borderWidth: 2
      }]
    },
    options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
  });
}

function updateTimeChart() {
  const ctx = document.getElementById('timeChart');
  if (!ctx) return;

  const userAnalysis = analysisData.filter(a => a.userId === currentUser.id);
  const uploadsByDay = {};
  userAnalysis.forEach(item => {
    uploadsByDay[item.date] = (uploadsByDay[item.date] || 0) + 1;
  });

  const labels = Object.keys(uploadsByDay).sort();
  const data = labels.map(date => uploadsByDay[date]);

  if (timeChart) timeChart.destroy();

  timeChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{ label: 'Uploads', data: data, backgroundColor: 'rgba(54, 162, 235, 0.7)', borderColor: 'rgb(54, 162, 235)', borderWidth: 2, borderRadius: 8 }]
    },
    options: { responsive: true, scales: { y: { beginAtZero: true } }, plugins: { legend: { display: true } } }
  });
}

function updateFilesTable() {
  const tbody = document.getElementById('filesTable').querySelector('tbody');
  const emptyTable = document.getElementById('emptyTable');
  const userAnalysis = analysisData.filter(a => a.userId === currentUser.id).sort((a, b) => b.timestamp - a.timestamp);

  if (userAnalysis.length === 0) {
    emptyTable.classList.remove('d-none');
    tbody.innerHTML = '';
    return;
  }

  emptyTable.classList.add('d-none');
  tbody.innerHTML = userAnalysis.map(item => `
    <tr>
      <td><i class="fas fa-${item.category === 'Imagem' ? 'image' : item.category === 'Áudio' ? 'music' : item.category === 'Vídeo' ? 'video' : 'file'} me-2"></i>${item.name}</td>
      <td><span class="badge bg-info text-dark">${item.format}</span> <span class="badge bg-primary">${item.category}</span></td>
      <td>${item.size}</td>
      <td>${item.date}</td>
      <td>${item.objects.length > 0 ? item.objects.map(o => o.class).join(', ') : '<em class="text-muted">Nenhum</em>'}</td>
    </tr>
  `).join('');
}

// ============================================
// PERFIL DE UTILIZADOR
// ============================================

function updateUserProfile() {
  document.getElementById('profileName').textContent = currentUser.name;
  document.getElementById('profileEmail').textContent = currentUser.email;
  document.getElementById('profileRole').textContent = currentUser.role === 'admin' ? 'Administrador' : 'Utilizador';
  
  const stats = userStats[currentUser.id] || { quizzes: 0, totalScore: 0, uploads: 0 };
  document.getElementById('userQuizCount').textContent = stats.quizzes;
  document.getElementById('userAvgScore').textContent = stats.quizzes > 0 ? Math.round(stats.totalScore / stats.quizzes) + '%' : '0%';
  document.getElementById('userUploads').textContent = stats.uploads;
}

// ============================================
// PAINEL ADMIN
// ============================================

function loadAdminPanel() {
  const tbody = document.getElementById('usersTable').querySelector('tbody');
  tbody.innerHTML = allUsers.map(user => `
    <tr>
      <td>${user.name}</td>
      <td>${user.email}</td>
      <td><span class="badge ${user.role === 'admin' ? 'bg-danger' : 'bg-success'}">${user.role}</span></td>
      <td>${user.date}</td>
      <td>
        ${user.id !== currentUser.id ? `<button class="btn btn-sm btn-danger" onclick="deleteUser(${user.id})"><i class="fas fa-trash"></i></button>` : '<em class="text-muted">Você</em>'}
      </td>
    </tr>
  `).join('');
  
  document.getElementById('adminTotalUsers').textContent = allUsers.length;
  document.getElementById('adminAdmins').textContent = allUsers.filter(u => u.role === 'admin').length;
  document.getElementById('adminRegularUsers').textContent = allUsers.filter(u => u.role === 'user').length;
}

function deleteUser(userId) {
  if (confirm('Tem certeza que quer apagar este utilizador?')) {
    allUsers = allUsers.filter(u => u.id !== userId);
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(allUsers));
    loadAdminPanel();
    showNotification('Utilizador apagado', 'success');
  }
}

// ============================================
// INICIALIZAÇÃO
// ============================================

window.addEventListener('load', () => {
  applyTheme();
  
  const savedUser = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
  if (savedUser) {
    currentUser = JSON.parse(savedUser);
    const exists = allUsers.find(u => u.id === currentUser.id);
    if (exists) {
      loadApplication();
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      document.getElementById('authModal').style.display = 'flex';
    }
  } else {
    document.getElementById('authModal').style.display = 'flex';
  }
});
