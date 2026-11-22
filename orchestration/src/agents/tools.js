import axios from "axios";
import { tool } from "langchain";
import * as z from "zod";

const agentClient = axios.create({
  baseURL: "http://127.0.0.1",
  headers: {
    Host: "01a20321-6aeb-7385-84c3-ba9e7f48c46c.agent.localhost",
  },
  timeout: 10000,
});

export const listFiles = tool(
  async () => {
    console.log("Using listFiles tool.");

    try {
      const response = await agentClient.get("/list-files");

      console.log("Files:", response.data.files);

      return JSON.stringify(response.data.files);
    } catch (error) {
      console.error("listFiles error:", error.message);
      throw error;
    }
  },
  {
    name: "list_files",
    description: "List all files in the project directory.",
    schema: z.object({}),
  },
);

export const readFiles = tool(
  async ({ files }) => {
    console.log("Using readFiles tool.");

    try {
      const response = await agentClient.get("/read-files", {
        params: {
          files: files.join(","),
        },
      });

      console.log("Read files:", response.data);

      return JSON.stringify(response.data);
    } catch (error) {
      console.error("readFiles error:", error.message);
      throw error;
    }
  },
  {
    name: "read_files",
    description: "Read the contents of specified project files.",
    schema: z.object({
      files: z.array(z.string()),
    }),
  },
);

export const updateFiles = tool(
  async ({ files }) => {
    console.log("Using updateFiles tool.");

    try {
      const response = await agentClient.patch("/update-files", {
        updates: files,
      });

      console.log("Updated files:", response.data);

      return JSON.stringify(response.data);
    } catch (error) {
      console.error("updateFiles error:", error.message);
      throw error;
    }
  },
  {
    name: "update_files",
    description: "Update or create project files with the provided contents.",
    schema: z.object({
      files: z.array(
        z.object({
          file: z.string(),
          content: z.string(),
        }),
      ),
    }),
  },
);
