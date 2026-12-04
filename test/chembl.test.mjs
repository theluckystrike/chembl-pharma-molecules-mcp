import test from 'node:test';
import assert from 'node:assert/strict';
import {
  searchMolecules,
  getMoleculeDetails,
  getDrugMechanisms,
  searchTargets,
  getDrugIndications,
  InputError,
} from '../dist/core.js';

const sampleMol = {
  molecule_chembl_id: 'CHEMBL941',
  pref_name: 'IMATINIB',
  molecule_type: 'Small molecule',
  max_phase: '4.0',
  first_approval: 2001,
  black_box_warning: 0,
  oral: true,
  parenteral: false,
  atc_classifications: ['L01EA01'],
  molecule_properties: {
    full_mwt: '493.62',
    alogp: '4.59',
    hba: 7,
    hbd: 2,
    psa: '86.28',
    num_ro5_violations: 0,
    qed_weighted: '0.39',
    full_molformula: 'C29H31N7O',
  },
  molecule_structures: {
    canonical_smiles: 'Cc1ccc(NC(=O)c2ccc(CN3CCN(C)CC3)cc2)cc1Nc1nccc(-c2cccnc2)n1',
    standard_inchi_key: 'KTUFNOKKBVMGRW-UHFFFAOYSA-N',
  },
  molecule_synonyms: [{ molecule_synonym: 'GLEEVEC', syn_type: 'TRADE_NAME' }],
};

test('searchMolecules formats ChEMBL molecule properties', async () => {
  const mock = async () => JSON.stringify({ page_meta: { total_count: 1 }, molecules: [sampleMol] });
  const res = await searchMolecules(mock, { query: 'imatinib', min_phase: 4 });
  assert.equal(res.total_matches, 1);
  assert.equal(res.molecules[0].molecule_chembl_id, 'CHEMBL941');
  assert.equal(res.molecules[0].max_phase, 4);
  assert.equal(res.molecules[0].molecular_weight, 493.62);
});

test('getMoleculeDetails validates ID and parses synonyms', async () => {
  const mock = async () => JSON.stringify(sampleMol);
  const res = await getMoleculeDetails(mock, { chembl_id: 'chembl941' });
  assert.equal(res.found, true);
  assert.equal(res.molecule?.synonyms[0], 'GLEEVEC');
  await assert.rejects(() => getMoleculeDetails(mock, { chembl_id: 'BAD123' }), InputError);
});

test('getDrugMechanisms parses mechanism_of_action', async () => {
  const mock = async () =>
    JSON.stringify({
      page_meta: { total_count: 1 },
      mechanisms: [
        {
          mechanism_of_action: 'Tyrosine-protein kinase ABL inhibitor',
          action_type: 'INHIBITOR',
          target_chembl_id: 'CHEMBL1862',
          direct_interaction: 1,
          disease_efficacy: 1,
          max_phase: 4,
        },
      ],
    });
  const res = await getDrugMechanisms(mock, { chembl_id: 'CHEMBL941' });
  assert.equal(res.returned, 1);
  assert.equal(res.mechanisms[0].action_type, 'INHIBITOR');
});

test('searchTargets extracts UniProt accessions', async () => {
  const mock = async () =>
    JSON.stringify({
      page_meta: { total_count: 1 },
      targets: [
        {
          target_chembl_id: 'CHEMBL203',
          pref_name: 'Epidermal growth factor receptor erbB1',
          target_type: 'SINGLE PROTEIN',
          organism: 'Homo sapiens',
          tax_id: 9606,
          target_components: [{ accession: 'P00533' }],
        },
      ],
    });
  const res = await searchTargets(mock, { query: 'EGFR', organism: 'Homo sapiens' });
  assert.equal(res.targets[0].uniprot_accessions[0], 'P00533');
});

test('getDrugIndications extracts MeSH and EFO indications', async () => {
  const mock = async () =>
    JSON.stringify({
      page_meta: { total_count: 1 },
      drug_indications: [
        {
          mesh_id: 'D015464',
          mesh_heading: 'Leukemia, Myelogenous, Chronic, BCR-ABL Positive',
          efo_id: 'EFO:0000339',
          efo_term: 'chronic myeloid leukemia',
          max_phase_for_ind: '4.0',
        },
      ],
    });
  const res = await getDrugIndications(mock, { chembl_id: 'CHEMBL941' });
  assert.equal(res.indications[0].max_phase_for_ind, 4);
  assert.equal(res.indications[0].mesh_id, 'D015464');
});
