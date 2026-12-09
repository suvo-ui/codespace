import { Router } from "express";
import agent from "../agents/code.agent.js";

const agentRouter = Router();

agentRouter.post("/invoke", async (req, res) => {
  try {
    const { message, projectId } = req.body;

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    const response = await agent.stream(
      {
        messages: [
          {
            role: "user",
            content: message,
          },
        ],
      },
      {
        context: { projectId },
        streamMode: "custom",
      },
    );

    for await (const chunk of response) {
      console.log(chunk);
      res.write(`data:${chunk}\n\n`);
    }

    res.end();
  } catch (error) {
    console.error("Error invoking the agent:", error.message);

    if (res.headersSent) {
      if (!res.writableEnded) {
        res.write('event: error\ndata:' + JSON.stringify({ message: error.message }) + '\n\n');
        res.end();
      }
      return;
    }

    res.status(500).json({ message: error.message });
  }
});

export default agentRouter;
