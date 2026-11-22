import { ChatOpenAI } from "@langchain/openai";
import { listFiles, readFiles, updateFiles } from "./tools.js";
import { createAgent } from "langchain";

const model = new ChatOpenAI({
  model: process.env.OPENAI_MODEL || "gpt-4o",
  apiKey: process.env.OPENAI_API_KEY,
});

const agent = createAgent({
  model,
  tools: [listFiles, readFiles, updateFiles],
});

await agent.invoke({
  messages: [{ role: "user", content: "make the ui of the snake game hd" }],
});
