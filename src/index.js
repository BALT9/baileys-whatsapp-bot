const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, delay } = require("baileys");
const QRCode = require("qrcode");

async function connectToWhatsapp() {

    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');

    const sock = makeWASocket({
        auth: state
    });

    sock.ev.on('creds.update', saveCreds);

    // conexion
    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (connection === 'close') {
            const puedeConectar = lastDisconnect.error?.output?.statusCode !== DisconnectReason.loggedOut;
            if (puedeConectar) {
                connectToWhatsapp();
            }
        } else if (connection === 'open') {
            console.log("Conexion Abierta Whatsapp");
        }

        if (qr) {
            console.log(await QRCode.toString(qr, { type: 'terminal', small: true }));
        }
    });

    // recibir y enviar mensajes

    sock.ev.on("messages.upsert", async (event) => {
        console.log(JSON.stringify(event, undefined, 2));
        for (const m of event.messages) {
            const remoteJid = m.key.remoteJid;
            const remoteJidAlt = m.key.remoteJidAlt || "";

            if (remoteJidAlt == "" || event.type != 'notify' || m.key.fromMe || remoteJidAlt.includes('@g.us') || remoteJidAlt.includes('@broadcast')) {
                return true;
            }

            await delay(100);
            await sock.sendPresenceUpdate("composing", remoteJidAlt);
            await delay(2000)
            await sock.sendPresenceUpdate("paused", remoteJidAlt);

            // mensaje de texto
            await sock.sendMessage(remoteJidAlt, { text: 'Hola soy un BOT' });

            //enviar ubicacion

            await sock.sendMessage(
                remoteJidAlt,
                {
                    location: {
                        degreesLatitude: 24.121231,
                        degreesLongitude: 55.1121221
                    }
                }
            )

            await sock.sendMessage(
                remoteJid,
                {
                    image: {
                        url: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSBgbUCF-w3I5VS3xEPffkfVugXL6KV2Yyswg&s'
                    },
                    caption: 'hello word'
                }
            )
        }
    })

}


connectToWhatsapp();