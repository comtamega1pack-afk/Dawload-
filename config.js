// =========================================================
// ⚙️ CONFIGURAÇÃO DO MINI APP ESTÁTICO (GitHub Pages)
// Edite apenas este arquivo para configurar seu bot
// =========================================================

window.VIP_CONFIG = {
    // --- Supabase (obrigatório) ---
    // Pegue em: Supabase Dashboard → Settings → API
    SUPABASE_URL: 'https://dowyxupfpugythcfqsed.supabase.co',
    SUPABASE_ANON_KEY: 'sb_publishable_fpfDA7siJ3si4Ad7MpJ3pQ_x45lfbZL', // Publishable key

    // --- Bot Telegram (obrigatório) ---
    BOT_USERNAME: 'Viparaiso637_bot', // SEM o @
    BOT_TOKEN: '9237818102:AAGPPq7-bfMrSyj1kKtVw5dw9kXpT_HBsUw', // Para HMAC validation

    // --- URLs do Mini App ---
    // DEPOIS DO DEPLOY: substitua pela URL real do GitHub Pages
    // Ex: 'https://seuusuario.github.io/bot-vip-miniapp/'
    MINI_APP_URL: 'https://comtamega1pack-afk.github.io/Dawload-/',

    // --- Configurações de UI ---
    ITEMS_PER_PAGE: 50, // Arquivos por página (paginação infinita)
    ENABLE_DARK_MODE: true, // Respeita prefers-color-scheme

    // --- Tipos de arquivo suportados ---
    SUPPORTED_TYPES: {
        photo: { icon: 'fa-image', color: 'text-blue-500', preview: true },
        video: { icon: 'fa-video', color: 'text-green-500', preview: true },
        animation: { icon: 'fa-gif', color: 'text-purple-500', preview: true },
        document: { icon: 'fa-file', color: 'text-gray-500', preview: false },
    },

    // --- Mapeamento MIME → Tipo ---
    MIME_TO_TYPE: {
        'image/jpeg': 'photo',
        'image/png': 'photo',
        'image/webp': 'photo',
        'video/mp4': 'video',
        'video/webm': 'video',
        'image/gif': 'animation',
        'application/pdf': 'document',
        'application/zip': 'document',
        'application/x-zip-compressed': 'document',
    },

    // --- Debug ---
    DEBUG: false, // true para logs no console
};

// Helper para log condicional
window.vipLog = (...args) => {
    if (window.VIP_CONFIG.DEBUG) console.log('[VIP]', ...args);
};
