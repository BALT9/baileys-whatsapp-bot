const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, delay } = require("baileys");
const QRCode = require("qrcode");

const userContext = {}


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

            if (remoteJidAlt == "" || event.type != 'notify' || m.key.fromMe || remoteJidAlt.includes('@g.us') || remoteJid.includes('@g.us') || remoteJidAlt.includes('@broadcast') || remoteJid.includes('@broadcast')) {
                return true;
            }

            const mensaje = m.message?.conversation || m.message?.extendedTextMessage?.text;


            await delay(100);
            await sock.sendPresenceUpdate("composing", remoteJidAlt);
            await delay(2000);
            await sock.sendPresenceUpdate("paused", remoteJidAlt);

            if (!userContext[remoteJidAlt]) {
                userContext[remoteJidAlt] = { menuActual: "main" };
                enviarMenu(sock, remoteJidAlt, "main");
                return;
            }

            const menuActual = userContext[remoteJidAlt].menuActual;
            const menu = menuData[menuActual];

            const optionSeleccionada = menu.opciones[mensaje];

            if (optionSeleccionada) {
                if (optionSeleccionada.respuesta) {
                    const msg = optionSeleccionada.respuesta.msg;
                    await sock.sendMessage(remoteJidAlt, msg);
                }
                if (optionSeleccionada.submenu) {
                    userContext[remoteJidAlt].menuActual = optionSeleccionada.submenu;
                    enviarMenu(sock, remoteJidAlt, optionSeleccionada.submenu);
                }
            }
            else {
                // await sock.sendMessage(remoteJidAlt, {text: "La opción que seleccionaste no es correcta."});

            }

            /*
            // mensaje de texto
            await sock.sendMessage(remoteJidAlt, { text: 'Hola soy un BOT' });
            // enviar ubicación

            await sock.sendMessage(
                remoteJidAlt,
                {
                    location: {
                        degreesLatitude: 24.121231,
                        degreesLongitude: 55.1121221,
                        address: 'Av. 123 Zona. ABC'
                    }
                }
            );

            const vcard = 'BEGIN:VCARD\n' // metadata of the contact card
            + 'VERSION:3.0\n'
            + 'FN:Jeff Singh\n' // full name
            + 'ORG:Ashoka Uni;\n' // the organization of the contact
            + 'TEL;type=CELL;type=VOICE;waid=911234567890:+91 12345 67890\n' // WhatsApp ID + phone number
            + 'END:VCARD'

            await sock.sendMessage(
                remoteJidAlt,
                {
                    contacts: {
                        displayName: 'Jeff',
                        contacts: [{ vcard }]
                    }
                }
            );
            */
            return;
        }

    });

}


connectToWhatsapp();

async function enviarMenu(sock, numero, menuKey) {
    const menu = menuData[menuKey];

    const optionText = Object.entries(menu.opciones)
        .map(([key, option]) => `- 👉*${key}*: ${option.text}`)
        .join("\n");

    const menuMensaje = `${menu.mensaje}\n\n${optionText}\n\n> *Indícanos qué opción te interesa conocer!*`

    await sock.sendMessage(numero, { text: menuMensaje });
}


const menuData = {
    main: {
        mensaje: "*🏦 Bienvenido a Banco Crédito Seguro* 💰\n\nSelecciona una *opción* para continuar:",
        opciones: {
            A: {
                text: "💵 Préstamos Disponibles",
                submenu: "prestamos"
            },
            B: {
                text: "📍 Nuestras Sucursales",
                respuesta: {
                    tipo: "location",
                    msg: {
                        location: {
                            degreesLatitude: -17.783312,
                            degreesLongitude: -63.182129,
                            address: "Av. Principal #456 - Centro"
                        }
                    }
                }
            },
            C: {
                text: "📄 Requisitos Generales",
                respuesta: {
                    tipo: "document",
                    msg: {
                        document: {
                            url: "https://www.supersociedades.gov.co/documents/107391/3472445/GTI-MA-003_ManualDesarrolloSoftware.pdf"
                        },
                        fileName: "Requisitos-Prestamos-2026.pdf",
                        caption: "📌 Aquí encontrarás todos los requisitos para solicitar un préstamo."
                    }
                }
            },
            D: {
                text: "👩‍💼 Hablar con un Asesor",
                respuesta: {
                    tipo: "text",
                    msg: {
                        text: "👋 Un asesor se comunicará contigo en breve.\n\n📞 También puedes llamarnos al *800-123-456*"
                    }
                }
            }
        }
    },

    prestamos: {
        mensaje: "*💵 Tipos de Préstamos Disponibles*\n\nSelecciona el que te interesa:",
        opciones: {
            1: {
                text: "🏠 Préstamo Hipotecario",
                submenu: "hipotecario"
            },
            2: {
                text: "🚗 Préstamo Vehicular",
                submenu: "vehicular"
            },
            3: {
                text: "📱 Préstamo Personal",
                submenu: "personal"
            },
            4: {
                text: "⬅️ Volver al Menú Principal",
                submenu: "main"
            }
        }
    },

    hipotecario: {
        mensaje: "*🏠 Préstamo Hipotecario*\n\nFinancia la casa de tus sueños 💙",
        opciones: {
            A: {
                text: "📊 Ver Detalles",
                respuesta: {
                    tipo: "text",
                    msg: {
                        text: "✔️ Hasta 20 años de plazo\n✔️ Tasas desde 6.5%\n✔️ Financiamiento hasta el 80%"
                    }
                }
            },
            B: {
                text: "📷 Ver Ejemplo",
                respuesta: {
                    tipo: "image",
                    msg: {
                        image: {
                            url: "https://blumbitvirtual.edtics.com/pluginfile.php/5252/course/overviewfiles/post-fullstack-9-junio%20%281%29.png"
                        },
                        caption: "🏡 Tu nuevo hogar comienza aquí"
                    }
                }
            },
            C: {
                text: "⬅️ Volver",
                submenu: "prestamos"
            }
        }
    },

    vehicular: {
        mensaje: "*🚗 Préstamo Vehicular*\n\nEstrena auto hoy mismo 😎",
        opciones: {
            A: {
                text: "📊 Información",
                respuesta: {
                    tipo: "text",
                    msg: {
                        text: "🚘 Autos nuevos y usados\n📆 Plazos hasta 5 años\n💸 Tasas preferenciales"
                    }
                }
            },
            B: {
                text: "⬅️ Volver",
                submenu: "prestamos"
            }
        }
    },

    personal: {
        mensaje: "*📱 Préstamo Personal*\n\nDinero rápido para lo que necesites 💳",
        opciones: {
            A: {
                text: "💡 Beneficios",
                respuesta: {
                    tipo: "text",
                    msg: {
                        text: "⚡ Aprobación rápida\n📄 Pocos requisitos\n💰 Montos flexibles"
                    }
                }
            },
            B: {
                text: "📄 Solicitar Información",
                respuesta: {
                    tipo: "text",
                    msg: {
                        text: "📩 Déjanos tu nombre y un asesor te contactará."
                    }
                }
            },
            C: {
                text: "⬅️ Volver",
                submenu: "prestamos"
            }
        }
    }
};

/*

const menuData = {
    main: {
        mensaje: "*Hola* 👋 Bienvenid@ a *miBot* 🌟. Selecciona una *Opción* que te interesa y te enviaremos la información correspondiente:",
        opciones: {
            A: {
                text: "Nuestros Servicios",
                submenu: "servicios"
            },
            B: {
                text: "Nuestra Ubicación",
                respuesta: {
                    tipo: "location",
                    msg: {
                        location: {
                            degreesLatitude: 24.121231,
                            degreesLongitude: 55.1121221,
                            address: 'Av. 123 Zona. ABC'
                        }
                    }
                }
            },
            C: {
                text: "Ver Catalogo📱",
                respuesta: {
                    tipo: "image",
                    msg: {
                        image: {
                            url: 'https://blumbitvirtual.edtics.com/pluginfile.php/5252/course/overviewfiles/post-fullstack-9-junio%20%281%29.png'
                        },
                        caption: 'este es el Curso *Ruta Fullstack*\n\nInscríbete Para Partiticipar'
                    }
                }
            },
            D: {
                text: "Quiero hablar con un asesor",
                respuesta: {
                    tipo: "text",
                    msg: { text: 'Perfecto en un momento uno de nuestros asesores se contactará con usted.\n\n > o Puede comunicarse directamente a este número: +59173277937' }
                }

            }
        }
    },
    servicios: {
        mensaje: "Ofrecemos diferentes *servicios* 👇👇👇\n\n ¿Cual te interesa conocer?",
        opciones: {
            1: {
                text: "Asesoramiento en Proyectos",
                respuesta: {
                    tipo: "text",
                    msg: {
                        text: "El servicios de asesoramiento consiste en..."
                    }
                }
            },
            2: {
                text: "Catalogo: Desarrollo de Software",
                respuesta: {
                    tipo: "document",
                    msg: {
                        document: {
                            url: 'https://www.supersociedades.gov.co/documents/107391/3472445/GTI-MA-003_ManualDesarrolloSoftware.pdf'
                        },
                        fileName: "Descarga-Catalogo-2026",
                        caption: "Te enviamos nuestro catátalogo 2026 actualizado. si tiene más dudas escríbenos"
                    }
                }
            },
            3: {
                text: "Volver al Menú📱",
                submenu: "main"
            } 
        }
    }
}

*/
/*
*Hola* 👋 Bienvenid@ a *Blumbit* 🌟. Selecciona el *Curso* que te interesa y te enviaremos la información correspondiente:

- 👉 *A*: Nuestros Servicios
- 👉 *B*: Nuestra Ubicación
- 👉 *C*: Ver Catalogo📱
- 👉 *D*: Quiero hablar con un asesor

> *Indícanos qué opción te interesa conocer!* 
*/