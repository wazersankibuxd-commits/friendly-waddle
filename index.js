const express = require("express");
const axios = require("axios");
const path = require("path");
const fs = require("fs");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- DOSYA VE VERİ TABANI YAPISI ---
const DATA_DIR = process.env.DATA_PATH ? process.env.DATA_PATH : "./";
const DATA_FILE = path.join(DATA_DIR, "bot_system_data.json");
const PORT = process.env.PORT || 3000;

// Otomatik URL Keşif Değişkeni
let DETECTED_RENDER_URL = process.env.RENDER_EXTERNAL_URL || null;

if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({
        tokens: [], 
        messages: ["İlk Örnek Mesaj Satırı"], 
        config: { chatId: "", delay: 10 }
    }, null, 4));
}

function loadData() {
    try {
        return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    } catch (e) {
        return { tokens: [], messages: [], config: { chatId: "", delay: 10 } };
    }
}

function saveData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 4));
}

let isEngineRunning = false;
let messageIndex = 0;
let loopTimeoutInstance = null;

// --- ARAYÜZ MOTORU ---
app.get("/", (req, res) => {
    // Eğer Render çevre değişkeni boşsa, sayfaya giren ilk isteğin host bilgisinden URL'yi otomatik oluştur
    if (!DETECTED_RENDER_URL) {
        DETECTED_RENDER_URL = `${req.protocol}://${req.get('host')}`;
        console.log(`https://en.wiktionary.org/wiki/ke%C5%9Fif Render dış adresi dinamik olarak yakalandı: ${DETECTED_RENDER_URL}`);
    }

    const data = loadData();
    res.send(`
    <!DOCTYPE html>
    <html lang="tr">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Siberpunk Bot Kontrol Paneli v2</title>
        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
        <style>
            body { 
                background: radial-gradient(circle at top, #141519, #0b0c10); 
                color: #c5a880; 
                font-family: 'Courier New', Courier, monospace;
                font-weight: bold;
            }
            .cyber-card {
                background: rgba(20, 24, 33, 0.85);
                border: 2px solid #00ffcc;
                box-shadow: 0 0 15px rgba(0, 255, 204, 0.3);
                margin-bottom: 25px;
                padding: 20px;
            }
            .cyber-header {
                color: #00ffcc;
                text-shadow: 0 0 10px rgba(0, 255, 204, 0.6);
                border-bottom: 2px dashed #00ffcc;
                padding-bottom: 10px;
                margin-bottom: 20px;
                text-transform: uppercase;
            }
            .cyber-input {
                background: #1a1c23 !important;
                border: 1px solid #ff007f !important;
                color: #ff007f !important;
                border-radius: 0px !important;
            }
            .cyber-btn-neon {
                background: transparent;
                border: 2px solid #ff007f;
                color: #ff007f;
                border-radius: 0px;
                font-weight: 900;
                text-shadow: 0 0 5px #ff007f;
                box-shadow: 0 0 10px rgba(255, 0, 127, 0.2);
                transition: all 0.3s;
            }
            .cyber-btn-neon:hover {
                background: #ff007f;
                color: #fff;
                box-shadow: 0 0 20px #ff007f;
            }
            .cyber-btn-green {
                border: 2px solid #00ffcc;
                color: #00ffcc;
                text-shadow: 0 0 5px #00ffcc;
            }
            .cyber-btn-green:hover {
                background: #00ffcc;
                color: #000;
                box-shadow: 0 0 20px #00ffcc;
            }
            .status-indicator {
                font-size: 1.2rem;
                letter-spacing: 2px;
                animation: blink 1.5s infinite;
            }
            @keyframes blink {
                0% { opacity: 0.3; }
                50% { opacity: 1; }
                100% { opacity: 0.3; }
            }
            table { border-color: #00ffcc !important; }
            th { color: #00ffcc !important; text-transform: uppercase; }
            td { color: #ffffff !important; background: rgba(0,0,0,0.2) !important; }
        </style>
    </head>
    <body>
        <div class="container my-5">
            <div class="text-center mb-5">
                <h1 style="color: #ff007f; text-shadow: 0 0 15px #ff007f; font-size: 3rem; font-weight: 900;">⚡ TELEGRAM MULTI-BOT ENGiNE ⚡</h1>
                <div class="status-indicator mt-3 ${isEngineRunning ? 'text-success' : 'text-danger'}">
                    == STATUS: ${isEngineRunning ? 'ONLINE (DÖNGÜ AKTİF)' : 'OFFLINE (BEKLEMEDE)'} ==
                </div>
                <div class="text-muted mt-2" style="font-size:0.8rem;">Otomatik Algılanan Sistem URL: ${DETECTED_RENDER_URL || 'Yükleniyor...'}</div>
                <div class="mt-3">
                    <a href="/engine/toggle" class="btn ${isEngineRunning ? 'cyber-btn-neon' : 'cyber-btn-neon cyber-btn-green'} px-5 btn-lg">
                        ${isEngineRunning ? '⚠️ MOTORU DURDUR' : '🚀 MOTORU ÇALIŞTIR'}
                    </a>
                </div>
            </div>

            <div class="row">
                <div class="col-lg-6">
                    <div class="cyber-card">
                        <div class="cyber-header">🔑 1. BOT TOKEN HAVUZU (SINIRSIZ)</div>
                        <form action="/tokens/add" method="POST" class="mb-4">
                            <label class="form-label text-white">Yeni Bot Token Ekle:</label>
                            <div class="input-group">
                                <input type="text" name="token" class="form-control cyber-input" placeholder="123456789:ABCdefGhI..." required>
                                <button class="btn cyber-btn-neon" type="submit">+ EKLE</button>
                            </div>
                        </form>
                        <h5 class="text-info mt-3">Sistemdeki Aktif Havuz (${data.tokens.length} Bot)</h5>
                        <div style="max-height: 250px; overflow-y: auto;">
                            <table class="table table-bordered align-middle">
                                <thead><tr><th>Sıra</th><th>Bot Token</th><th>Aksiyon</th></tr></thead>
                                <tbody>
                                    ${data.tokens.map((t, idx) => `
                                        <tr>
                                            <td>${idx + 1}</td>
                                            <td style="font-size: 0.85rem;">${t.substring(0, 15)}...</td>
                                            <td><a href="/tokens/delete/${idx}" class="text-danger fw-bold" style="text-decoration: none;">[SİL]</a></td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <div class="col-lg-6">
                    <div class="cyber-card">
                        <div class="cyber-header">⚙️ 2. HIZ & HEDEF AYARLARI</div>
                        <form action="/config/save" method="POST" class="row g-3">
                            <div class="col-md-7">
                                <label class="form-label text-white">Target Chat ID</label>
                                <input type="text" name="chatId" class="form-control cyber-input" placeholder="-100xxxx" value="${data.config.chatId || ''}" required>
                            </div>
                            <div class="col-md-5">
                                <label class="form-label text-white">Hız (Saniye)</label>
                                <input type="number" name="delay" class="form-control cyber-input" min="2" value="${data.config.delay || 10}" required>
                            </div>
                            <div class="col-12">
                                <button type="submit" class="btn cyber-btn-neon cyber-btn-green w-100">AYARLARI KAYDET</button>
                            </div>
                        </form>
                    </div>

                    <div class="cyber-card">
                        <div class="cyber-header">💬 3. HER SATIR BİR MESAJ HAVUZU</div>
                        <form action="/messages/add" method="POST" class="mb-4">
                            <input type="text" name="message" class="form-control cyber-input mb-2" placeholder="Mesaj metnini gir..." required>
                            <button type="submit" class="btn cyber-btn-neon w-100">TABLOYA GÖNDER</button>
                        </form>
                        <h5 class="text-info">Kayıtlı Mesaj Havuzu Tablosu</h5>
                        <div style="max-height: 250px; overflow-y: auto;">
                            <table class="table table-bordered table-striped">
                                <thead><tr><th>Satır No</th><th>Mesaj İçeriği</th><th>İşlem</th></tr></thead>
                                <tbody>
                                    ${data.messages.map((m, idx) => `
                                        <tr>
                                            <td class="fw-bold text-info">#${idx + 1}</td>
                                            <td class="text-start text-white">${m}</td>
                                            <td><a href="/messages/delete/${idx}" class="text-danger font-weight-bold" style="text-decoration:none;">[X]</a></td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </body>
    </html>
    `);
});

// --- API TRAFİK YÖNETİMLERİ ---
app.post("/tokens/add", (req, res) => {
    const { token } = req.body;
    const data = loadData();
    if (token && !data.tokens.includes(token)) {
        data.tokens.push(token.trim());
        saveData(data);
    }
    res.redirect("/");
});

app.get("/tokens/delete/:index", (req, res) => {
    const data = loadData();
    const idx = parseInt(req.params.index);
    if (idx >= 0 && idx < data.tokens.length) {
        data.tokens.splice(idx, 1);
        saveData(data);
    }
    res.redirect("/");
});

app.post("/config/save", (req, res) => {
    const { chatId, delay } = req.body;
    const data = loadData();
    data.config.chatId = chatId.trim();
    data.config.delay = Math.max(2, parseInt(delay));
    saveData(data);
    if (isEngineRunning) { stopEngine(); startEngine(); }
    res.redirect("/");
});

app.post("/messages/add", (req, res) => {
    const { message } = req.body;
    const data = loadData();
    if (message) { data.messages.push(message.trim()); saveData(data); }
    res.redirect("/");
});

app.get("/messages/delete/:index", (req, res) => {
    const data = loadData();
    const idx = parseInt(req.params.index);
    if (idx >= 0 && idx < data.messages.length) { data.messages.splice(idx, 1); saveData(data); }
    res.redirect("/");
});

app.get("/engine/toggle", (req, res) => {
    if (isEngineRunning) { stopEngine(); } else { startEngine(); }
    res.redirect("/");
});

// --- BOT MOTORU VE YAZIYOR EFEKTİ ---
function startEngine() {
    const data = loadData();
    if (isEngineRunning || data.tokens.length === 0 || data.messages.length === 0 || !data.config.chatId) return;

    isEngineRunning = true;

    const runCycle = async () => {
        if (!isEngineRunning) return;
        const freshData = loadData();
        if (freshData.tokens.length === 0 || freshData.messages.length === 0 || !freshData.config.chatId) return;

        const currentMessage = freshData.messages[messageIndex % freshData.messages.length];
        
        for (const token of freshData.tokens) {
            try {
                const baseUrl = `https://api.telegram.org/bot${token}`;
                await axios.post(`${baseUrl}/sendChatAction`, { chat_id: freshData.config.chatId, action: "typing" }).catch(() => {});
                await new Promise(r => setTimeout(r, 2000));
                await axios.post(`${baseUrl}/sendMessage`, { chat_id: freshData.config.chatId, text: currentMessage });
            } catch (err) {}
        }

        messageIndex++;
        if (isEngineRunning) {
            loopTimeoutInstance = setTimeout(runCycle, freshData.config.delay * 1000);
        }
    };
    runCycle();
}

function stopEngine() {
    isEngineRunning = false;
    if (loopTimeoutInstance) { clearTimeout(loopTimeoutInstance); loopTimeoutInstance = null; }
}

// --- AKILLI VE OTOMATİK PİNG MEKANİZMASI (HER 8 SANİYE) ---
setInterval(() => {
    // URL otomatik olarak çekildiyse ping atmaya başlar
    const targetUrl = DETECTED_RENDER_URL || `http://localhost:${PORT}`;
    
    axios.get(targetUrl)
        .then(() => console.log(`[Kesintisiz Ping] Başarılı tetikleme: ${targetUrl}`))
        .catch(err => console.log(`[Ping Hatası]:`, err.message));
}, 8000);

app.listen(PORT, () => {
    console.log(`[Sistem] Sunucu kuruldu port: ${PORT}`);
    startEngine();
});
