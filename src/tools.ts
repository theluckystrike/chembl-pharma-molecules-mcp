// Tool registry shared by the stdio and Cloudflare Worker entries.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  getDrugIndications,
  getDrugMechanisms,
  getMoleculeDetails,
  InputError,
  REPO,
  searchMolecules,
  searchTargets,
} from './core.js';
import type { FetchText } from './types.js';

export const VERSION = '1.0.1';

export const META = {
  alias: 'chembl-pharma-molecules',
  metaDescription:
    'Live EBI ChEMBL bioactive drug-like molecule lookup for clinical phases, physicochemical properties, drug mechanisms, biological targets, and clinical indications over MCP.',
  intro:
    'Live EBI ChEMBL REST lookup for bioactive drug-like molecules, clinical development phases, physicochemical properties, targets, mechanisms, and indications.',
};

export const TOOL_INFO = [
  {
    name: 'search_molecules',
    blurb: 'Search EBI ChEMBL bioactive molecules by preferred name with optional clinical phase filter.',
  },
  {
    name: 'get_molecule_details',
    blurb: 'Fetch full ChEMBL molecule profile (Ro5 properties, SMILES, InChIKey, ATC, approval year) by ChEMBL ID.',
  },
  {
    name: 'get_drug_mechanisms',
    blurb: 'Retrieve curated drug mechanisms of action, action types, and target ChEMBL IDs for a molecule.',
  },
  {
    name: 'search_targets',
    blurb: 'Search EBI ChEMBL biological drug targets (receptors, enzymes, proteins) by name and organism.',
  },
  {
    name: 'get_drug_indications',
    blurb: 'Retrieve clinical indications, MeSH headings, EFO terms, and max clinical phase for a ChEMBL molecule.',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok(data: Record<string, unknown> & { summary: string }) {
  return {
    content: [{ type: 'text' as const, text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text' as const, text: `${e instanceof InputError ? 'Error' : 'Upstream EBI ChEMBL API error'}: ${msg}` }],
  };
}

const wrap = <A>(fn: (a: A) => Promise<Record<string, unknown> & { summary: string }>) => async (a: A) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText: FetchText): McpServer {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'search_molecules',
    {
      title: 'Search EBI ChEMBL bioactive molecules',
      description:
        'Search EBI ChEMBL molecules by preferred name substring, returning ChEMBL IDs, max clinical phase, molecular properties, and SMILES.',
      inputSchema: {
        query: z.string().min(2).describe('Molecule name substring (e.g. "imatinib", "atorvastatin", "semaglutide").'),
        min_phase: z.number().min(0).max(4).optional().describe('Optional minimum clinical trial phase (0 to 4, where 4 is approved).'),
        limit: z.number().int().min(1).max(25).optional().describe('Max molecules to return (default 10).'),
      },
      annotations: { title: 'Search EBI ChEMBL bioactive molecules', ...RO },
    },
    wrap((a: any) => searchMolecules(fetchText, a))
  );

  server.registerTool(
    'get_molecule_details',
    {
      title: 'Get EBI ChEMBL molecule details',
      description:
        'Retrieve full physicochemical, structural, and regulatory details for a ChEMBL molecule ID (e.g. "CHEMBL941", "CHEMBL1487").',
      inputSchema: {
        chembl_id: z.string().describe('ChEMBL molecule ID (e.g. "CHEMBL941" for imatinib, "CHEMBL1487" for atorvastatin).'),
      },
      annotations: { title: 'Get EBI ChEMBL molecule details', ...RO },
    },
    wrap((a: any) => getMoleculeDetails(fetchText, a))
  );

  server.registerTool(
    'get_drug_mechanisms',
    {
      title: 'Get ChEMBL drug mechanisms of action',
      description:
        'Retrieve documented mechanisms of action, action types (e.g. INHIBITOR, AGONIST), and target ChEMBL IDs for a molecule.',
      inputSchema: {
        chembl_id: z.string().describe('ChEMBL molecule ID (e.g. "CHEMBL941").'),
        limit: z.number().int().min(1).max(25).optional().describe('Max mechanisms to return (default 10).'),
      },
      annotations: { title: 'Get ChEMBL drug mechanisms of action', ...RO },
    },
    wrap((a: any) => getDrugMechanisms(fetchText, a))
  );

  server.registerTool(
    'search_targets',
    {
      title: 'Search EBI ChEMBL biological drug targets',
      description:
        'Search ChEMBL protein, enzyme, and receptor targets by preferred name and optional organism filter, returning target ChEMBL IDs and UniProt accessions.',
      inputSchema: {
        query: z.string().min(2).describe('Target name substring (e.g. "EGFR", "tyrosine-protein kinase", "GLP-1").'),
        organism: z.string().optional().describe('Optional organism filter (e.g. "Homo sapiens").'),
        limit: z.number().int().min(1).max(25).optional().describe('Max targets to return (default 10).'),
      },
      annotations: { title: 'Search EBI ChEMBL biological drug targets', ...RO },
    },
    wrap((a: any) => searchTargets(fetchText, a))
  );

  server.registerTool(
    'get_drug_indications',
    {
      title: 'Get ChEMBL clinical drug indications',
      description:
        'Retrieve clinical indications (MeSH headings, EFO terms, and maximum clinical trial phase) for a ChEMBL molecule ID.',
      inputSchema: {
        chembl_id: z.string().describe('ChEMBL molecule ID (e.g. "CHEMBL941").'),
        limit: z.number().int().min(1).max(50).optional().describe('Max indications to return (default 15).'),
      },
      annotations: { title: 'Get ChEMBL clinical drug indications', ...RO },
    },
    wrap((a: any) => getDrugIndications(fetchText, a))
  );

  return server;
}
