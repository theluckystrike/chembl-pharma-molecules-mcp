// Pure domain logic for EBI ChEMBL REST API (https://www.ebi.ac.uk/chembl/api/data/).
import type { FetchText } from './types.js';

export const REPO = 'chembl-pharma-molecules-mcp';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=gh.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

export const CHEMBL_BASE = 'https://www.ebi.ac.uk/chembl/api/data';

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

interface ChemblMolecule {
  molecule_chembl_id?: string;
  pref_name?: string | null;
  molecule_type?: string | null;
  max_phase?: number | string | null;
  first_approval?: number | null;
  black_box_warning?: number | null;
  oral?: boolean;
  parenteral?: boolean;
  orphan?: number | null;
  atc_classifications?: string[];
  molecule_properties?: {
    full_mwt?: string | number | null;
    alogp?: string | number | null;
    hba?: number | null;
    hbd?: number | null;
    psa?: string | number | null;
    num_ro5_violations?: number | null;
    qed_weighted?: string | number | null;
    full_molformula?: string | null;
  } | null;
  molecule_structures?: {
    canonical_smiles?: string | null;
    standard_inchi_key?: string | null;
  } | null;
  molecule_synonyms?: Array<{ molecule_synonym?: string; syn_type?: string }>;
}

function validateChemblId(id: string): string {
  const clean = id.trim().toUpperCase();
  if (!/^CHEMBL\d{1,10}$/.test(clean)) {
    throw new InputError('chembl_id must look like "CHEMBL941" or "CHEMBL1487".');
  }
  return clean;
}

function formatMolecule(m: ChemblMolecule) {
  return {
    molecule_chembl_id: m.molecule_chembl_id ?? null,
    pref_name: m.pref_name ?? null,
    molecule_type: m.molecule_type ?? null,
    max_phase: m.max_phase != null ? Number(m.max_phase) : null,
    first_approval: m.first_approval ?? null,
    black_box_warning: Boolean(m.black_box_warning),
    oral: Boolean(m.oral),
    parenteral: Boolean(m.parenteral),
    atc_classifications: m.atc_classifications ?? [],
    formula: m.molecule_properties?.full_molformula ?? null,
    molecular_weight: m.molecule_properties?.full_mwt != null ? Number(m.molecule_properties.full_mwt) : null,
    alogp: m.molecule_properties?.alogp != null ? Number(m.molecule_properties.alogp) : null,
    ro5_violations: m.molecule_properties?.num_ro5_violations ?? null,
    canonical_smiles: m.molecule_structures?.canonical_smiles ?? null,
    inchi_key: m.molecule_structures?.standard_inchi_key ?? null,
  };
}

export async function searchMolecules(
  fetchText: FetchText,
  args: { query: string; min_phase?: number; limit?: number }
) {
  const q = args.query.trim();
  if (q.length < 2) {
    throw new InputError('query must be at least 2 characters (e.g. "imatinib", "atorvastatin", "semaglutide").');
  }
  const limit = args.limit ?? 10;
  if (!Number.isInteger(limit) || limit < 1 || limit > 25) {
    throw new InputError('limit must be an integer between 1 and 25.');
  }
  const params = new URLSearchParams({ pref_name__icontains: q, limit: String(limit) });
  if (args.min_phase !== undefined) {
    if (args.min_phase < 0 || args.min_phase > 4) {
      throw new InputError('min_phase must be between 0 and 4.');
    }
    params.set('max_phase__gte', String(args.min_phase));
  }
  const url = `${CHEMBL_BASE}/molecule.json?${params.toString()}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 86400, timeoutMs: 20000 })) as {
    page_meta?: { total_count?: number };
    molecules?: ChemblMolecule[];
  };
  const molecules = (raw.molecules ?? []).map(formatMolecule);
  const total = raw.page_meta?.total_count ?? molecules.length;

  const summary =
    molecules.length > 0
      ? `Found ${total} ChEMBL molecule(s) matching "${q}"; returning ${molecules.length}.`
      : `No ChEMBL molecules matched "${q}".`;

  return { summary, query: q, total_matches: total, returned: molecules.length, molecules, source_url: url };
}

export async function getMoleculeDetails(fetchText: FetchText, args: { chembl_id: string }) {
  const id = validateChemblId(args.chembl_id);
  const url = `${CHEMBL_BASE}/molecule/${id}.json`;
  try {
    const raw = JSON.parse(await fetchText(url, { cacheTtl: 86400, timeoutMs: 20000 })) as ChemblMolecule;
    const detail = {
      ...formatMolecule(raw),
      hba: raw.molecule_properties?.hba ?? null,
      hbd: raw.molecule_properties?.hbd ?? null,
      psa: raw.molecule_properties?.psa != null ? Number(raw.molecule_properties.psa) : null,
      qed_weighted: raw.molecule_properties?.qed_weighted != null ? Number(raw.molecule_properties.qed_weighted) : null,
      synonyms: (raw.molecule_synonyms ?? []).slice(0, 12).map((s) => s.molecule_synonym ?? '').filter(Boolean),
    };
    const summary = `${detail.molecule_chembl_id}: ${detail.pref_name ?? 'Unnamed'} (${detail.molecule_type ?? 'unknown type'}, max phase ${detail.max_phase ?? 'N/A'}, approved ${detail.first_approval ?? 'N/A'}).`;
    return { summary, found: true, molecule: detail, source_url: url };
  } catch (e) {
    if (/HTTP 404/.test((e as Error).message)) {
      return { summary: `No ChEMBL molecule found for ${id}.`, found: false, molecule: null, source_url: url };
    }
    throw e;
  }
}

export async function getDrugMechanisms(fetchText: FetchText, args: { chembl_id: string; limit?: number }) {
  const id = validateChemblId(args.chembl_id);
  const limit = args.limit ?? 10;
  if (!Number.isInteger(limit) || limit < 1 || limit > 25) {
    throw new InputError('limit must be an integer between 1 and 25.');
  }
  const url = `${CHEMBL_BASE}/mechanism.json?molecule_chembl_id=${id}&limit=${limit}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 86400, timeoutMs: 20000 })) as {
    page_meta?: { total_count?: number };
    mechanisms?: Array<{
      mechanism_of_action?: string;
      action_type?: string;
      target_chembl_id?: string | null;
      site_id?: number | null;
      direct_interaction?: number | null;
      disease_efficacy?: number | null;
      max_phase?: number | null;
    }>;
  };
  const mechanisms = (raw.mechanisms ?? []).map((m) => ({
    mechanism_of_action: m.mechanism_of_action ?? null,
    action_type: m.action_type ?? null,
    target_chembl_id: m.target_chembl_id ?? null,
    direct_interaction: Boolean(m.direct_interaction),
    disease_efficacy: Boolean(m.disease_efficacy),
    max_phase: m.max_phase ?? null,
  }));
  const total = raw.page_meta?.total_count ?? mechanisms.length;
  const summary =
    mechanisms.length > 0
      ? `Found ${total} mechanism(s) of action for ${id}: ${mechanisms[0].mechanism_of_action ?? 'see details'}.`
      : `No curated mechanisms of action found for ${id}.`;

  return { summary, chembl_id: id, total_matches: total, returned: mechanisms.length, mechanisms, source_url: url };
}

export async function searchTargets(
  fetchText: FetchText,
  args: { query: string; organism?: string; limit?: number }
) {
  const q = args.query.trim();
  if (q.length < 2) {
    throw new InputError('query must be at least 2 characters (e.g. "EGFR", "kinase", "GLP-1").');
  }
  const limit = args.limit ?? 10;
  if (!Number.isInteger(limit) || limit < 1 || limit > 25) {
    throw new InputError('limit must be an integer between 1 and 25.');
  }
  const params = new URLSearchParams({ pref_name__icontains: q, limit: String(limit) });
  if (args.organism?.trim()) {
    params.set('organism__icontains', args.organism.trim());
  }
  const url = `${CHEMBL_BASE}/target.json?${params.toString()}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 86400, timeoutMs: 20000 })) as {
    page_meta?: { total_count?: number };
    targets?: Array<{
      target_chembl_id?: string;
      pref_name?: string;
      target_type?: string;
      organism?: string;
      tax_id?: number;
      target_components?: Array<{ accession?: string; component_description?: string }>;
    }>;
  };
  const targets = (raw.targets ?? []).map((t) => ({
    target_chembl_id: t.target_chembl_id ?? null,
    pref_name: t.pref_name ?? null,
    target_type: t.target_type ?? null,
    organism: t.organism ?? null,
    tax_id: t.tax_id ?? null,
    uniprot_accessions: (t.target_components ?? []).map((c) => c.accession ?? '').filter(Boolean),
  }));
  const total = raw.page_meta?.total_count ?? targets.length;
  const summary =
    targets.length > 0
      ? `Found ${total} ChEMBL biological target(s) matching "${q}"; returning ${targets.length}.`
      : `No ChEMBL targets matched "${q}".`;

  return { summary, query: q, total_matches: total, returned: targets.length, targets, source_url: url };
}

export async function getDrugIndications(fetchText: FetchText, args: { chembl_id: string; limit?: number }) {
  const id = validateChemblId(args.chembl_id);
  const limit = args.limit ?? 15;
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new InputError('limit must be an integer between 1 and 50.');
  }
  const url = `${CHEMBL_BASE}/drug_indication.json?molecule_chembl_id=${id}&limit=${limit}`;
  const raw = JSON.parse(await fetchText(url, { cacheTtl: 86400, timeoutMs: 20000 })) as {
    page_meta?: { total_count?: number };
    drug_indications?: Array<{
      mesh_id?: string;
      mesh_heading?: string;
      efo_id?: string | null;
      efo_term?: string | null;
      max_phase_for_ind?: number | string | null;
    }>;
  };
  const indications = (raw.drug_indications ?? []).map((i) => ({
    mesh_id: i.mesh_id ?? null,
    mesh_heading: i.mesh_heading ?? null,
    efo_id: i.efo_id ?? null,
    efo_term: i.efo_term ?? null,
    max_phase_for_ind: i.max_phase_for_ind != null ? Number(i.max_phase_for_ind) : null,
  }));
  const total = raw.page_meta?.total_count ?? indications.length;
  const summary =
    indications.length > 0
      ? `Found ${total} clinical indication(s) for ${id}; returning ${indications.length}.`
      : `No clinical drug indications found for ${id}.`;

  return { summary, chembl_id: id, total_matches: total, returned: indications.length, indications, source_url: url };
}
