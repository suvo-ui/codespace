import axios from "axios";
import { tool } from "langchain";
import * as z from "zod";

function getAgentClient(config) {
  const sandboxId = config?.context?.projectId;

  if (!sandboxId) {
    throw new Error("A projectId is required to access the sandbox agent.");
  }

  return axios.create({
    baseURL: `http://sandbox-service-${sandboxId}:3000`,
    timeout: 10000,
  });
}

export const listFiles = tool(
  async ({}, config) => {
    const writer = config.writer;

    writer("Listening files in project directory...");

    try {
      const response = await getAgentClient(config).get("/list-files");

      writer(
        "Files listed successfully." +
          "Files: " +
          response.data.files.join(",") +
          "\n",
      );

      return JSON.stringify(response.data.files);
    } catch (error) {
      console.error("listFiles error:", error.message);
      throw error;
    }
  },
  {
    name: "list_files",
    description:
      "List all the files in the project directory. This is useful for understanding what files are available to work with.",
    schema: z.object({}),
  },
);

export const readFiles = tool(
  async ({ files = [] }, config) => {
    const writer = config.writer;

    writer("Reading files..." + files.join(",") + "\n");

    try {
      const response = await getAgentClient(config).get("/read-files", {
        params: {
          files: files.join(","),
        },
      });

      writer("Files read successfully");

      return JSON.stringify(response.data);
    } catch (error) {
      console.error("readFiles error:", error.message);
      throw error;
    }
  },
  {
    name: "read_files",
    description:
      "Read the contents of specified files. This is useful for understanding the content of files that are relevant to the task at hand.",
    schema: z.object({
      files: z
        .array(z.string())
        .describe(
          "The list of files absolute paths to read. These should be files that were listed using the list_files tool or created later",
        ),
    }),
  },
);

export const updateFiles = tool(
  async ({ files }, config) => {
    const writer = config.writer;

    writer("Updating files..." + files.map((f) => f.file).join(",") + "\n");

    try {
      const response = await getAgentClient(config).patch("/update-files", {
        updates: files,
      });

      writer("Files updated successfully");

      return JSON.stringify(response.data);
    } catch (error) {
      console.error("updateFiles error:", error.message);
      throw error;
    }
  },
  {
    name: "update_files",
    description:
      "Update the contents of specified files. This is useful for making changes to files based on the requirements of the task at hand. this tool can also use to create new files by providing a new file name in the file field and the content to be added in the content field.",
    schema: z.object({
      files: z
        .array(
          z.object({
            file: z
              .string()
              .describe("The absolute path of the file to update"),
            content: z
              .string()
              .describe(
                "The new content for the file, the content should support json format.",
              ),
          }),
        )
        .describe("The list of files to update and their new contents"),
    }),
  },
);
