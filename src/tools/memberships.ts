import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type QontoClient, toText } from "../client.js";

export function registerMembershipTools(server: McpServer, client: QontoClient) {
  server.tool(
    "list_qonto_memberships",
    "List organization members",
    {
      page: z.number().int().positive().optional(),
      per_page: z.number().int().min(1).max(100).optional(),
    },
    async (params) => toText(await client.get("/v2/memberships", params)),
  );
}
