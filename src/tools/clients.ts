import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type QontoClient, toText } from "../client.js";

export function registerClientTools(server: McpServer, client: QontoClient) {
  server.tool(
    "get_clients",
    "List invoice clients",
    {
      current_page: z.number().int().positive().optional(),
      per_page: z.number().int().min(1).max(100).optional(),
    },
    async (params) => toText(await client.get("/v2/clients", params)),
  );

  server.tool(
    "get_client",
    "Get a single client by ID",
    { client_id: z.string() },
    async ({ client_id }) =>
      toText(await client.get(`/v2/clients/${client_id}`)),
  );
}
