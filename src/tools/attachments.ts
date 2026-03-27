import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type QontoClient, toText } from "../client.js";

export function registerAttachmentTools(server: McpServer, client: QontoClient) {
  server.tool(
    "get_qonto_attachment",
    "Get an attachment by ID. Returns a download URL valid for 30 minutes.",
    { attachment_id: z.string() },
    async ({ attachment_id }) =>
      toText(await client.get(`/v2/attachments/${attachment_id}`)),
  );
}
