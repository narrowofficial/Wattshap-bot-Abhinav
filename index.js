
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

// ==================================
// ENVIRONMENT VARIABLES
// ==================================

const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "narrow_group_123";

const API_VERSION = "v21.0";
const CONTACT_PHONE = "919117954871";

const GRAPH_URL =
  `https://graph.facebook.com/${API_VERSION}/${PHONE_NUMBER_ID}/messages`;

const SHARED_IMAGE =
  "https://plain-apac-prod-public.komododecks.com/202611/30/Mni4FFZU9vhyJ7dDQDs8/image.jpg";

// ==================================
// CONFIGURATION CHECK
// ==================================

if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
  console.error("Missing WhatsApp environment variables!");
  process.exit(1);
}

// ==================================
// PRODUCT CATALOGUE
// ==================================

const CATALOG = {
  cat_sofa: [
    {
      title: "Royal 5-Seater Sofa",
      price: "₹24,999",
      desc: "Solid wood frame, soft fabric, comfortable seating.",
      image: SHARED_IMAGE,
      website: "https://narrowgroup.in/sofa"
    }
  ],

  cat_bed: [
    {
      title: "King Size Storage Bed",
      price: "₹18,500",
      desc: "Strong storage box and clean modern finish.",
      image: SHARED_IMAGE,
      website: "https://narrowgroup.in/bed"
    }
  ],

  cat_chair: [
    {
      title: "Comfort Chair",
      price: "₹3,999",
      desc: "Daily use aur office ke liye sturdy chair.",
      image: SHARED_IMAGE,
      website: "https://narrowgroup.in/chair"
    }
  ]
};

// ==================================
// SEND WHATSAPP MESSAGE
// ==================================

async function sendWhatsApp(payload) {
  try {
    const response = await axios.post(
      GRAPH_URL,
      payload,
      {
        headers: {
          Authorization: `Bearer ${WHATSAPP_TOKEN}`,
          "Content-Type": "application/json"
        },
        timeout: 20000
      }
    );

    console.log("MESSAGE SENT:", response.data);
    return response.data;

  } catch (error) {
    console.error(
      "WHATSAPP API ERROR:",
      JSON.stringify(error.response?.data || error.message)
    );

    throw error;
  }
}

// ==================================
// HOME ROUTE
// ==================================

app.get("/", (req, res) => {
  res.status(200).send(
    "Narrow Group WhatsApp Bot is running!"
  );
});

// ==================================
// WEBHOOK VERIFICATION
// ==================================

app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("WEBHOOK VERIFIED!");
    return res.status(200).send(challenge);
  }

  console.log("Webhook verification failed");
  return res.sendStatus(403);
});

// ==================================
// INCOMING WEBHOOK
// ==================================

app.post("/webhook", (req, res) => {

  // Immediately acknowledge Meta
  res.sendStatus(200);

  processIncomingMessage(req.body).catch(error => {
    console.error(
      "MESSAGE PROCESSING ERROR:",
      error.response?.data || error.message
    );
  });
});

// ==================================
// PROCESS INCOMING MESSAGE
// ==================================

async function processIncomingMessage(body) {

  console.log("INCOMING WEBHOOK:", JSON.stringify(body));

  const value =
    body?.entry?.[0]?.changes?.[0]?.value;

  const messages = value?.messages || [];

  if (messages.length === 0) {
    console.log("Webhook contains no customer messages.");
    return;
  }

  for (const message of messages) {

    const from = message.from;

    // TEXT MESSAGE
    if (message.type === "text") {

      const text = (message.text?.body || "")
        .trim()
        .toLowerCase();

      console.log("CUSTOMER MESSAGE:", text);

      if (
        ["hi", "hello", "namaste", "menu", "start"].includes(text)
      ) {
        await sendWelcome(from);
      } else {
        await sendWhatsApp({
          messaging_product: "whatsapp",
          to: from,
          type: "text",
          text: {
            body:
              "Namaste! Welcome to Narrow Group. 😊\n\n" +
              "Catalogue dekhne ke liye HI ya MENU bhejiye."
          }
        });
      }
    }

    // BUTTON CLICK
    else if (message.type === "interactive") {

      const buttonId =
        message.interactive?.button_reply?.id;

      console.log("BUTTON CLICKED:", buttonId);

      if (CATALOG[buttonId]) {
        await sendCards(from, CATALOG[buttonId]);
      }
    }
  }
}

// ==================================
// WELCOME MESSAGE
// ==================================

async function sendWelcome(to) {

  await sendWhatsApp({
    messaging_product: "whatsapp",
    to: to,
    type: "interactive",

    interactive: {
      type: "button",

      header: {
        type: "text",
        text: "Narrow Group"
      },

      body: {
        text:
          "Namaste! Narrow Group mein aapka swagat hai. 😊\n\n" +
          "Aap kya dekhna chahenge?"
      },

      action: {
        buttons: [
          {
            type: "reply",
            reply: {
              id: "cat_sofa",
              title: "Sofa"
            }
          },
          {
            type: "reply",
            reply: {
              id: "cat_bed",
              title: "Bed"
            }
          },
          {
            type: "reply",
            reply: {
              id: "cat_chair",
              title: "Chair"
            }
          }
        ]
      }
    }
  });

  console.log("WELCOME MESSAGE SENT TO:", to);
}

// ==================================
// PRODUCT CATALOGUE CARDS
// ==================================

async function sendCards(to, items) {

  for (const item of items) {

    await sendWhatsApp({
      messaging_product: "whatsapp",
      to: to,
      type: "interactive",

      interactive: {
        type: "cta_url",

        header: {
          type: "image",
          image: {
            link: item.image
          }
        },

        body: {
          text:
            `*${item.title}*\n\n` +
            `Check Price: *${item.price}*\n` +
            `${item.desc}\n\n` +
            `Contact Us: https://wa.me/${CONTACT_PHONE}`
        },

        footer: {
          text: "Narrow Group"
        },

        action: {
          name: "cta_url",
          parameters: {
            display_text: "View Website",
            url: item.website
          }
        }
      }
    });

    console.log("PRODUCT CARD SENT:", item.title);
  }
}

// ==================================
// START SERVER
// ==================================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("================================");
  console.log("NARROW GROUP WHATSAPP BOT");
  console.log("SERVER RUNNING ON PORT:", PORT);
  console.log("================================");
});
