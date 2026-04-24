import twilio from "twilio";

export async function sendSMS(message: string) {
  const sid = process.env.TWILIO_SID;
  const token = process.env.TWILIO_TOKEN;
  const from = process.env.TWILIO_PHONE;
  const to = process.env.TARGET_PHONE;

  // validasi di runtime, bukan build
  if (!sid || !token || !from || !to) {
    console.error("ENV Twilio belum lengkap");
    return;
  }

  const client = twilio(sid, token);

  try {
    await client.messages.create({
      body: message,
      from,
      to,
    });
    console.log("SMS terkirim");
  } catch (err) {
    console.error("Gagal kirim SMS:", err);
  }
}