import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { type QontoClient, toText } from "../client.js";

export function registerOrganizationTools(server: McpServer, client: QontoClient) {
  server.tool(
    "get_qonto_organization",
    "Get the organization details including bank accounts",
    {},
    async () => toText(await client.get("/v2/organization")),
  );
}
