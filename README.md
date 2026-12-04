# chembl-pharma-molecules-mcp

Live EBI ChEMBL bioactive drug-like molecule lookup over Model Context Protocol (MCP). Medicinal chemists, biotech R&D groups, pharmacology analysts, and drug discovery AI agents can search compounds by name, inspect Rule-of-Five physicochemical properties and SMILES strings, pull mechanisms of action, find protein targets, and review clinical indications with zero API keys and zero sign-up. It connects right away.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free hosted Cloudflare Worker endpoint.

```text
https://chembl-pharma-molecules-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `search_molecules` | Search EBI ChEMBL bioactive molecules by preferred name with optional clinical phase filter |
| `get_molecule_details` | Fetch full ChEMBL compound metadata, physicochemical properties, SMILES, and ATC codes |
| `get_drug_mechanisms` | Retrieve curated drug mechanisms of action, action types, and target ChEMBL IDs |
| `search_targets` | Search EBI ChEMBL biological drug targets by name and organism with UniProt accessions |
| `get_drug_indications` | Retrieve clinical indications, MeSH headings, EFO terms, and max clinical trial phase |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "chembl-pharma-molecules": {
      "url": "https://chembl-pharma-molecules-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run the server locally on Node 20 or newer over stdio.

```bash
npm install
npm run build
npm start
```

## Compliance and reliability

Every upstream request queries `www.ebi.ac.uk/chembl/api/data/` with a polite `User-Agent` header (`mcpstamp-chembl/1.0.1 (hello@mcpstamp.com)`) and automatic retry on transient network or 5xx errors. Cloudflare edge caching applies only to HTTP 2xx responses, so upstream faults don't linger in cache. All five tools declare read-only, non-destructive, idempotent, open-world annotations, and the Worker negotiates future protocol versions down to the SDK version cleanly.

## More MCP servers and readiness check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and client setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.chembl-pharma-molecules-mcp) with hosted commercial servers and priority endpoints.
