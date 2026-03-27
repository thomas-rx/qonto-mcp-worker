interface Env {
  // Qonto API
  QONTO_API_KEY: string;
  QONTO_ORGANIZATION_ID: string;
  QONTO_THIRDPARTY_HOST?: string;
  QONTO_STAGING_TOKEN?: string;
  // GitHub OAuth
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  COOKIE_ENCRYPTION_KEY: string;
  // Cloudflare bindings
  OAUTH_KV: KVNamespace;
  MCP_OBJECT: DurableObjectNamespace<import("./src/index").QontoMCP>;
}
