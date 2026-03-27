import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type QontoClient, toText } from "../client.js";

export function registerLabelTools(server: McpServer, client: QontoClient) {
  server.tool(
    "list_qonto_labels",
    "List transaction labels",
    {
      page: z.number().int().positive().optional(),
      per_page: z.number().int().min(1).max(100).optional(),
    },
    async (params) => toText(await client.get("/v2/labels", params)),
  );

  server.tool(
    "get_qonto_label",
    "Get a single label by ID",
    { label_id: z.string() },
    async ({ label_id }) =>
      toText(await client.get(`/v2/labels/${label_id}`)),
  );
}
