import OAuthProvider from "@cloudflare/workers-oauth-provider";
import { McpAgent } from "agents/mcp";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { QontoClient } from "./client.js";
import { registerOrganizationTools } from "./tools/organization.js";
import { registerTransactionTools } from "./tools/transactions.js";
import { registerAttachmentTools } from "./tools/attachments.js";
import { registerBeneficiaryTools } from "./tools/beneficiaries.js";
import { registerClientTools } from "./tools/clients.js";
import { registerInvoiceTools } from "./tools/invoices.js";
import { registerLabelTools } from "./tools/labels.js";
import { registerMembershipTools } from "./tools/memberships.js";
import { registerRequestTools } from "./tools/requests.js";
import { registerStatementTools } from "./tools/statements.js";
import { registerTransferTools } from "./tools/transfers.js";
import { GitHubHandler } from "./github-handler.js";
import type { Props } from "./utils.js";

const MCP_PATH = "/b2f365f8d562bcb63504b070dd1275d5";

export class QontoMCP extends McpAgent<Env, Record<string, never>, Props> {
  server = new McpServer({
    name: "Qonto MCP",
    version: "1.0.0",
  });

  async init() {
    const client = new QontoClient(this.env);

    registerOrganizationTools(this.server, client);
    registerTransactionTools(this.server, client);
    registerAttachmentTools(this.server, client);
    registerBeneficiaryTools(this.server, client);
    registerClientTools(this.server, client);
    registerInvoiceTools(this.server, client);
    registerLabelTools(this.server, client);
    registerMembershipTools(this.server, client);
    registerRequestTools(this.server, client);
    registerStatementTools(this.server, client);
    registerTransferTools(this.server, client);
  }
}

export default new OAuthProvider({
  apiHandler: QontoMCP.serve(MCP_PATH),
  apiRoute: MCP_PATH,
  authorizeEndpoint: "/authorize",
  clientRegistrationEndpoint: "/register",
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  defaultHandler: GitHubHandler as any,
  tokenEndpoint: "/token",
});
