# Bot VIP Mini App - Versão Estática (GitHub Pages)

Versão 100% client-side (HTML/JS/CSS) que roda no **GitHub Pages** de graça, igual ao bot Neko Waifu.

## 🚀 Deploy no GitHub Pages (5 minutos)

### 1. Crie um repositório no GitHub
```bash
# No GitHub.com → New repository
# Nome: bot-vip-miniapp (ou o que quiser)
# Público ✅
```

### 2. Suba os arquivos
```bash
cd C:\Users\lizan\Downloads\bots\bot vip\mini_app_static
git init
git add .
git commit -m "Mini App estático"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/bot-vip-miniapp.git
git push -u origin main
```

### 3. Ative GitHub Pages
- Vá em **Settings** → **Pages**
- **Source**: Deploy from a branch
- **Branch**: `main` / `(root)`
- **Save**

### 4. Aguarde 1-2 minutos
Sua URL será: `https://SEU_USUARIO.github.io/bot-vip-miniapp/`

### 5. Atualize `config.js`
Edite `mini_app_static/config.js`:
```javascript
MINI_APP_URL: 'https://SEU_USUARIO.github.io/bot-vip-miniapp/',
BOT_USERNAME: 'Viparaiso637_bot', // Seu bot
SUPABASE_URL: 'https://dowyxupfpugythcfqsed.supabase.co',
SUPABASE_ANON_KEY: 'sb_publishable_fpfDA7siJ3si4Ad7MpJ3pQ_x45lfbZL',
BOT_TOKEN: '9237818102:AAGPPq7-bfMrSyj1kKtVw5dw9kXpT_HBsUw', // Para HMAC
```

### 6. Configure no BotFather
```
/setmenubutton
@Viparaiso637_bot
https://SEU_USUARIO.github.io/bot-vip-miniapp/
```

## 📁 Estrutura
```
mini_app_static/
├── index.html          # App principal
├── not_connected.html  # Tela de "conecte sua conta"
├── config.js           # SUAS credenciais (edite este!)
├── app.js              # Lógica completa (não mexa)
└── README.md           # Este arquivo
```

## ✨ Funcionalidades
- ✅ Galeria de tópicos com abas
- ✅ Grid de arquivos (foto, vídeo, GIF, PDF, ZIP)
- ✅ Seleção múltipla + "Selecionar Todos"
- ✅ **Download nativo** via `Telegram.WebApp.downloadFile()` → salva direto no celular/PC
- ✅ Scroll infinito (carrega mais ao rolar)
- ✅ Tema escuro/claro automático
- ✅ Progress bar de download nativo do Telegram
- ✅ Validação HMAC via `initData` do Telegram
- ✅ 100% estático - roda no GitHub Pages grátis

## 🔧 Como funciona o Download
```javascript
// app.js usa API nativa do Telegram:
Telegram.WebApp.downloadFile(fileId, {
    onProgress: (progress) => { /* barra nativa */ },
    onComplete: (filePath) => { /* salvo no dispositivo */ },
    onError: (error) => { /* trata erro */ }
});
```
- **Android**: Salva em `Downloads/` ou `Telegram/`
- **iOS**: Abre no app `Arquivos` → `Telegram`
- **Desktop**: Salva na pasta `Downloads` do SO

## 🛡️ Segurança
- `initData` do Telegram validado via HMAC (config.js tem BOT_TOKEN)
- Requisições ao Supabase usam `Authorization: tma <initData>`
- RLS no Supabase garante que usuário só vê seus dados
- Zero segredos no frontend (anon key é pública por design)

## 📱 Testando Localmente
```bash
# Opção 1: Live Server (VS Code)
# Botão direito no index.html → "Open with Live Server"

# Opção 2: Python
cd mini_app_static
python -m http.server 8000
# Acesse http://localhost:8000?user_id=SEU_ID
```

## 🔄 Atualizações Futuras
```bash
cd mini_app_static
# Edite arquivos...
git add .
git commit -m "Atualização"
git push
# GitHub Pages reconstrói automaticamente (1-2 min)
```

## ⚠️ Requisitos
- Telegram 8.0+ (para `downloadFile`)
- Supabase com RLS configurado (schema SQL já aplica)
- Bot com `WebApp` configurado no BotFather

## 🐛 Debug
No `config.js`:
```javascript
DEBUG: true, // Abre console (F12) para logs
```