const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const Pino = require('pino');
const qrcode = require('qrcode-terminal');

async function startBot() {
    // Auth state save karne ke liye
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');

    const sock = makeWASocket({
        printQRInTerminal: true, // QR code terminal mein dikhane ke liye
        auth: state,
        logger: Pino({ level: 'silent' }) // Logs kam karne ke liye
    });

    // Credentials update hone par save karna
    sock.ev.on('creds.update', saveCreds);

    // Connection status check karna
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            console.log("🔲 QR Code Scan Karein:");
            qrcode.generate(qr, { small: true });
        }

        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error instanceof Boom) && 
                                    lastDisconnect.error.output.statusCode !== DisconnectReason.loggedOut;
            
            console.log('Connection closed due to ', lastDisconnect.error, ', reconnecting ', shouldReconnect);
            
            // Agar logout nahi hua to dobara connect karein
            if (shouldReconnect) {
                startBot();
            }
        } else if (connection === 'open') {
            console.log('✅ Bot Connected Successfully!');
            console.log('📱 Number: ', sock.user.id.split(':')[0]);
        }
    });

    // Messages handle karna
    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        if (!msg.key.fromMe && m.type === 'notify') {
            const text = msg.message?.conversation || msg.message?.extendedTextMessage?.text;
            const sender = msg.key.remoteJid;

            if (text === 'hi' || text === 'Hello') {
                await sock.sendMessage(sender, { text: '👋 Hello! Main ek WhatsApp Bot hoon.' });
            }
        }
    });
}

startBot();