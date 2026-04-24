import { sendSMS } from "@/lib/sms";

export async function POST(req: Request) {
  const body = await req.json();

  await sendSMS(
    `ALERT ${body.sensor_id} ${body.status} (${body.value} cm)`
  );

  return Response.json({ success: true });
}