import express from "express";
import morgan from "morgan";
import channel from "./mq.js";
import sendEmail from "./email.js";

const app = express();
app.use(morgan("dev"));

app.get("/", (req, res) => {
  res.send("Hello from Notification Service!");
});

app.get("/_status/healthz", (req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/_status/readyz", (req, res) => {
  res.status(200).json({ status: "ready" });
});

channel.consume("auth_notification_queue", async (msg) => {
  if (msg === null) {
    console.log("Received null message");
    return;
  }

  try {
    const messageContent = JSON.parse(msg.content.toString());

    console.log("Received message:", messageContent);

    const { userId, timestamp, email, action } = messageContent;

    if (!email || !timestamp) {
      throw new Error("Invalid notification payload");
    }

    const subject = "New Login Notification";

    const text = `A new login was detected for your account at ${timestamp}. If this was not you, please secure your account immediately.`;

    const html = `
      <p>A new login was detected for your account at 
      <strong>${timestamp}</strong>.</p>
      <p>If this was not you, please secure your account immediately.</p>
    `;

    await sendEmail(email, subject, text, html);

    channel.ack(msg);

    console.log(`Notification sent successfully to ${email}`);
  } catch (error) {
    console.error("Error processing message:", error);

    // Reject the message without requeuing.
    channel.nack(msg, false, false);
  }
});
export default app;
