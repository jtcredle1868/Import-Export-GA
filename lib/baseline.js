// Structured version of the supplied file "Georgia_Chemical_Trade_Strategic_Analysis.txt".
// Values are US dollars in billions unless a field name says otherwise.
//
// The file was damaged before it reached us: a renderer treated text between pairs of "$"
// signs as math and deleted it. `repairs` records every loss, what was put back, and why.
//   how: 'intact'    read directly from the file
//        'derived'   recomputed from figures that survived in the file
//        'external'  found in a public source outside the file
//        'live'      not recoverable from the file; filled by an API pull
//        'open'      still missing

export const AS_OF = 'Late 2026 file, with 2025 as the last full trade year';

export const tradeHistory = [
  [2014, 39.41, 83.88], [2015, 38.60, 88.70], [2016, 35.67, 86.18], [2017, 37.22, 91.26],
  [2018, 40.62, 98.62], [2019, 41.26, 101.85], [2020, 38.62, 98.73], [2021, 42.43, 123.42],
  [2022, 47.37, 148.44], [2023, 49.91, 136.86], [2024, 53.10, 145.60], [2025, 60.30, 150.40],
].map(([year, exports, imports]) => ({ year, exports, imports }));

export const chemicalShare = 0.0713; // NAICS 325 share of state exports implied by the file

// Port of Savannah values from the file. null = the file gives only a "below the top 10" cutoff.
export const chapters = [
  { hs: '28', name: 'Inorganic chemicals', exports: null, imports: null, players: 'BASF, USALCO, Kemira, PVS Technologies, Airgas' },
  { hs: '29', name: 'Organic chemicals', exports: 0.8471, imports: 1.656, how: 'derived', players: 'SNF, Syensqo, Bakelite Synthetics' },
  { hs: '30', name: 'Pharmaceuticals', exports: 1.3, imports: 4.4, players: 'Air and sea gateway through Atlanta and Savannah' },
  { hs: '31', name: 'Fertilizers', exports: null, imports: null, players: 'Haifa Group' },
  { hs: '32', name: 'Paints, dyes and pigments', exports: null, imports: null, players: 'PPG, Allnex, Cimbar, BASF' },
  { hs: '33', name: 'Essential oils and fragrance', exports: null, imports: null, players: 'Arboris, DRT America, CP Kelco' },
  { hs: '34', name: 'Soaps, surfactants and cleaners', exports: null, imports: null, players: 'Solenis, Ecolab' },
  { hs: '35', name: 'Starches, glues and enzymes', exports: null, imports: null, players: '' },
  { hs: '36', name: 'Explosives and matches', exports: null, imports: null, players: '' },
  { hs: '37', name: 'Photographic goods', exports: null, imports: null, players: '' },
  { hs: '38', name: 'Other chemical products', exports: 1.2, imports: null, players: 'Kraton, DRT America, Arboris, BASF, Solenis, Kemira' },
  { hs: '39', name: 'Plastics and resins', exports: 2.0, imports: 5.6, how: 'derived', players: 'SNF, Syensqo' },
  { hs: '40', name: 'Rubber', exports: null, imports: 3.1, players: '' },
  { hs: '47', name: 'Wood pulp', exports: 2.3, imports: null, players: 'International Paper and other kraft mills' },
];
export const cutoff = { exports: 1.2, imports: 2.6 };

// Savannah HS 29, two-way trade by partner, $ millions.
export const partners = {
  title: 'Organic chemicals (HS 29) through Savannah, exports plus imports, 2025',
  unit: 'millions', total: 2503.4,
  rows: [
    { name: 'China', value: 517.5, how: 'derived' }, { name: 'India', value: 363.7, how: 'derived' },
    { name: 'Germany', value: 177.3 }, { name: 'Spain', value: 175.5 }, { name: 'France', value: 166.6 },
    { name: 'Belgium', value: 150.7 }, { name: 'Netherlands', value: 119.8 },
  ],
};

export const sector = [
  { label: 'Chemical output', value: '$15.09B', note: '6th largest Georgia manufacturing sector, 14th in the US', source: 'American Chemistry Council' },
  { label: 'Gross regional product', value: '$11.0B', note: 'Direct value added', source: 'Lightcast 2026 Q4 via SelectGeorgia' },
  { label: 'Chemical sites', value: '305', note: 'Clustered in Savannah, Augusta and metro Atlanta', source: 'Georgia Power Economic Development, 2026' },
  { label: 'Direct jobs', value: '24,600', note: 'ACC counts 20,280 on an earlier, narrower basis', source: 'Lightcast 2026 Q4' },
  { label: 'Job growth to 2036', value: '+11%', note: 'US chemical average is +4%', source: 'Lightcast 2026 Q4' },
  { label: 'Average wage', value: '$37.29/hr', note: '9.7% below the US chemical average of $41.28', source: 'Lightcast 2026 Q4' },
];

export const assumptions = {
  gas: { 2026: 3.42, 2027: 2.91 }, // Henry Hub, $/MMBtu, ACC Mid-Year 2026 Outlook
  resinGrowth: { 2026: 0.7, 2027: 1.9 }, exportPriceYoY: 6.3,
  bear2028: 4.4, bull2028: 5.6,
};

// impact and likelihood are 1-4. They are analyst judgments: the file rates some as
// Critical / High / Moderate-High, and the rest are set here from its narrative.
export const factors = [
  { id: 'tariffs', name: 'Tariffs and trade actions', kind: 'Policy', impact: 4, likelihood: 4, fileRating: 'Critical', regulators: ['ustr', 'cbp'],
    summary: 'Broad and reciprocal tariffs since April 2025, plus 2026 Section 301 excess-capacity reviews, raise landed cost on chemical inputs and invite retaliation against exports.',
    evidence: ['China and India supply 35.2% of Savannah organic chemical trade ($881.2M of $2.5B).', 'SNF appears in USTR Section 301 proceedings as an importer of precursors.', 'The US–Vietnam framework caps duties at 20%, with some lines at zero.'],
    actions: ['Use foreign-trade zones and duty drawback on re-exported polymers.', 'Qualify second sources for HS 29 inputs outside China.'] },
  { id: 'safety', name: 'Reactive chemical storage rules', kind: 'Regulation', impact: 4, likelihood: 4, fileRating: 'Critical', regulators: ['csb', 'osha', 'epa', 'nfpa', 'epd'],
    summary: 'The July 2026 CSB report on the BioLab Conyers fire pushes to bring reactive oxidizers under OSHA PSM and EPA RMP, closing a 24-year gap.',
    evidence: ['17,000 people evacuated and 90,000 told to shelter in place on 29 September 2024.', 'More than 1,100 corroded sprinkler heads; stock rose from a planned 6.2M lb to nearly 14M lb.', 'OSHA proposed $61,473 in penalties.'],
    actions: ['Audit oxidizer storage, sprinkler condition and inventory caps now.', 'Budget for ventilation and thermal detection.'] },
  { id: 'pfas', name: 'PFAS reporting (TSCA 8(a)(7))', kind: 'Regulation', impact: 3, likelihood: 4, fileRating: 'High', regulators: ['epa'],
    summary: 'Importers and makers of PFAS since 2011 must report. An April 2026 rule moved the start of submissions to 60 days after the revised rule takes effect.',
    evidence: ['Covers at least 1,462 PFAS, 770 of them active.', 'Proposed exemptions: 0.1% or less, imported articles, R&D, impurities, byproducts.', 'Bulk fluoropolymers such as PVDF stay in scope.'],
    actions: ['Screen incoming HS 29 and 38 formulations for PFAS above 0.1%.', 'Assemble 2011–2022 import records.'] },
  { id: 'air', name: 'Air toxics and wastewater (HON, EtO)', kind: 'Regulation', impact: 3, likelihood: 3, fileRating: 'High', regulators: ['epa', 'epd'],
    summary: 'EPA closed the startup, shutdown and malfunction exemption for HON wastewater in August 2026 and is scrutinizing ethylene oxide controls.',
    evidence: ['Raises emission-control spending and monitoring at synthetic organic plants.'],
    actions: ['Re-check startup and shutdown procedures against the HON wastewater standard.'] },
  { id: 'overcapacity', name: 'Global petrochemical overcapacity', kind: 'Market', impact: 3, likelihood: 4, regulators: [],
    summary: 'Chinese oversupply is holding down spreads for commodity resins and intermediates.',
    evidence: ['BASF earned a 2.74% EBIT margin in 2025.', 'LyondellBasell sales fell 9.7%, Westlake 10.3%, LANXESS 10.9%, INEOS 11.6%.', 'US resin output is forecast at +0.7% in 2026 and +1.9% in 2027.'],
    actions: ['Shift mix toward specialty and certified bio-based grades.'] },
  { id: 'gas', name: 'Natural gas and feedstock cost', kind: 'Cost', impact: 3, likelihood: 2, regulators: [], direction: 'support',
    summary: 'US gas stays structurally cheaper than European gas, which supports Georgia producers. A price spike would erode that edge.',
    evidence: ['Henry Hub forecast: $3.42/MMBtu in 2026 and $2.91 in 2027 (ACC).'],
    actions: ['Model margins at gas $1/MMBtu above forecast.'] },
  { id: 'logistics', name: 'Port and freight capacity', kind: 'Logistics', impact: 2, likelihood: 3, regulators: ['cbp', 'gpa'], direction: 'support',
    summary: 'A $4.5B, ten-year port program adds berths and inland rail, while trucking capacity out of Georgia is tightening.',
    evidence: ['Savannah heads toward 9.5M TEU of annual capacity.', 'The $127M Blue Ridge Connector rail port serves Gainesville.', 'Outbound van load-to-truck ratio passed 5.5 in October 2025.'],
    actions: ['Shift suitable inland freight to the Blue Ridge Connector.'] },
  { id: 'eu', name: 'EU sustainability requirements', kind: 'Market access', impact: 2, likelihood: 3, fileRating: 'Moderate–High', regulators: ['ec'],
    summary: 'Buyers in Europe increasingly ask for Scope 3 data and ISCC PLUS certification, which works like a non-tariff barrier.',
    evidence: ['Syensqo made 65% of 2025 sales from sustainable solutions.', 'Kraton sells ISCC PLUS pine chemicals into the European green-premium market.'],
    actions: ['Prepare audited product carbon footprints for EU-bound grades.'] },
  { id: 'snur', name: 'New-use rules (TSCA SNURs)', kind: 'Regulation', impact: 2, likelihood: 3, fileRating: 'Moderate–High', regulators: ['epa'],
    summary: 'Newly designated substances need EPA notice before import or processing, which adds lead time.',
    evidence: ['Batch issued 3 November 2025 (RIN 2070-AB27).'],
    actions: ['Check new substances against SNUR listings before placing orders.'] },
  { id: 'ev', name: 'EV and battery materials demand', kind: 'Demand', impact: 3, likelihood: 3, regulators: [], direction: 'support',
    summary: 'Georgia battery plants pull in specialty polymers such as PVDF binders and PPS compounds.',
    evidence: ['Syensqo expanded Ryton PPS in Augusta in May 2025.', 'Syensqo and Orbia have a PVDF venture.', 'Kraton launched TOFA thermal fluids for EVs in late 2025.'],
    actions: ['Track battery plant ramp dates against polymer capacity.'] },
];

export const companies = [
  { id: 'basf', name: 'BASF Corporation', parent: 'BASF SE, Germany (public)', role: 'Importer and producer', site: '8 Georgia sites', tier: 1, exposure: ['tariffs', 'overcapacity', 'pfas', 'air', 'gas'], echo: 'BASF',
    about: 'Catalysts, kaolin minerals, coatings and agricultural products, supplied through Savannah.',
    facts: [['2025 sales', '$69.80B (−2.9%)'], ['EBIT margin', '2.74%, about $1.91B'], ['Net income', '$1.89B'], ['Capital spending', '$4.71B, 6.75% of sales'], ['R&D', '$2.33B, 3.34% of sales'], ['ROCE', '5.8%, against a 10% cost of capital'], ['Equity ratio', '45.1%']], source: 'ChemAnalyst 2026 and BASF reports, group-wide',
    swot: { Strengths: ['Integrated production network and global scale', 'Georgia port access paired with captive kaolin'], Weaknesses: ['Thin 2025 profitability', 'European energy and regulatory drag'], Opportunities: ['Shift output to lower-cost US gas', 'Southeast EV and battery demand'], Threats: ['Chinese overcapacity', 'Tariffs on cross-border intermediates', 'HON, PFAS and storage rules'] } },
  { id: 'snf', name: 'SNF Holding Company (Chemtall)', parent: 'SNF Group, France (private)', role: 'Exporter and producer', site: 'Riceboro, Liberty County', tier: 1, exposure: ['tariffs', 'safety', 'logistics'], echo: 'CHEMTALL',
    about: 'Largest plant in the SNF network, making more than 1,000 water-soluble polymers for water treatment, energy, mining and farming.',
    facts: [['Workforce', '1,001–5,000 group band; about 1,500 in Liberty County'], ['Distance to port', 'About 25 miles from Savannah'], ['Expansion', 'Second Savannah shipping facility, about 200 jobs'], ['Revenue', 'Not disclosed']], source: 'Company and local economic development records cited in the file',
    swot: { Strengths: ['World-leading single-site polymer capacity', 'Close to port, with a second facility coming'], Weaknesses: ['Output concentrated at one hurricane-exposed site', 'Depends on imported monomers'], Opportunities: ['Tighter water and mining discharge rules', 'ASEAN exports through Savannah'], Threats: ['Section 301 duties on Asian monomers', 'Local rivals Solenis, Kemira and Ecolab', 'Tougher permitting after BioLab'] } },
  { id: 'syensqo', name: 'Syensqo Specialty Polymers USA', parent: 'Syensqo, Belgium (public)', role: 'Exporter and producer', site: 'Augusta', tier: 1, exposure: ['pfas', 'ev', 'tariffs', 'eu'], echo: 'SOLVAY',
    about: 'Ryton PPS, PPA, PEEK compounding and PVDF fluoropolymers for EV, aerospace and electronics.',
    facts: [['2025 underlying EBITDA', '€1.2B (2024: €1.41B)'], ['Gross margin', '33.8% (2024)'], ['Free cash flow', '€356M'], ['New product share', '20% of sales'], ['Sustainable solutions', '65% of sales']], source: 'Syensqo 2025 Integrated Report, group-wide',
    swot: { Strengths: ['High-margin specialty mix'], Weaknesses: ['Relies on cross-border fluorochemical inputs'], Opportunities: ['Georgia battery plants'], Threats: ['PFAS disclosure and restrictions on fluoropolymers'] } },
  { id: 'kraton', name: 'Kraton Corporation', parent: 'DL Chemical, South Korea', role: 'Exporter and producer', site: 'Savannah', tier: 1, exposure: ['eu', 'ev', 'overcapacity'], echo: 'KRATON',
    about: 'Refines crude tall oil and turpentine from Southern pine into fatty acids, tackifiers and terpenes.',
    facts: [['Bio-based products', 'More than 160 USDA BioPreferred'], ['EcoVadis', 'Six Platinum awards in a row (September 2026)'], ['Pricing', 'Five price increases in 2026']], source: 'Company releases cited in the file',
    swot: { Strengths: ['Regional pine feedstock', 'Certified bio-based range'], Weaknesses: ['Feedstock tied to kraft pulp output'], Opportunities: ['EU green premium', 'EV thermal fluids'], Threats: ['Pulp mill closures reducing tall oil supply'] } },
  { id: 'bakelite', name: 'Bakelite Synthetics', parent: 'Private', role: 'Headquarters', site: 'Atlanta', tier: 1, exposure: ['tariffs', 'overcapacity', 'air'], echo: 'BAKELITE',
    about: 'Phenolic and urea resins for building, farming, electronics and industry.',
    facts: [['Revenue', '$706.6M (directory estimate)'], ['Workforce', '1,001–5,000 worldwide; 52% in the US']], source: 'ZoomInfo estimate, November 2026',
    swot: { Strengths: ['Plants on several continents'], Weaknesses: ['Tied to construction cycles'], Opportunities: ['Reshoring of building materials'], Threats: ['Resin precursor duties'] } },
  ...[
    ['kemira', 'Kemira Water Solutions', 'Water treatment', 'KEMIRA'], ['solenis', 'Solenis', 'Water and paper chemicals', 'SOLENIS'],
    ['usalco', 'USALCO', 'Aluminum-based water treatment', 'USALCO'], ['pvs', 'PVS Technologies', 'Inorganic reagents, Augusta', 'PVS'],
    ['ppg', 'PPG', 'Coatings, Savannah', 'PPG'], ['allnex', 'Allnex USA', 'Coating resins, Alpharetta', 'ALLNEX'],
    ['drt', 'DRT America', 'Pine derivatives, Savannah', 'DRT'], ['arboris', 'Arboris', 'Plant sterols, Savannah', 'ARBORIS'],
    ['cimbar', 'Cimbar Performance Minerals', 'Mineral additives, Chatsworth', 'CIMBAR'], ['cpkelco', 'CP Kelco', 'Hydrocolloids, Atlanta', 'CP KELCO'],
    ['haifa', 'Haifa Group', 'Specialty fertilizers', 'HAIFA'], ['airgas', 'Airgas', 'Industrial gases', 'AIRGAS'],
  ].map(([id, name, about, echo]) => ({ id, name, about, echo, tier: 2 })),
];

// Listed US peers used as margin benchmarks. The Georgia anchors are private or listed abroad.
export const peers = [
  { name: 'Ecolab', cik: '0000031462', baseline: { year: 2025, revenue: 16.08, operating: 2.74 } },
  { name: 'Sherwin-Williams', cik: '0000089800', baseline: { year: 2025, revenue: 23.57, operating: 3.34 } },
  { name: 'PPG', cik: '0000079879' }, { name: 'LyondellBasell', cik: '0001489393' }, { name: 'Westlake', cik: '0001262823' },
];

export const regulators = [
  { id: 'epa', name: 'Environmental Protection Agency', level: 'Federal', fr: 'environmental-protection-agency', url: 'https://www.epa.gov/chemicals-under-tsca',
    role: 'Runs TSCA import certification, PFAS reporting, new-use rules, air toxics standards and the Risk Management Program.',
    now: 'PFAS reporting start reset by an April 2026 rule. HON wastewater exemption closed in August 2026.' },
  { id: 'osha', name: 'Occupational Safety and Health Administration', level: 'Federal', fr: 'occupational-safety-and-health-administration', url: 'https://www.osha.gov/process-safety-management',
    role: 'Enforces Process Safety Management and workplace chemical hazard rules.',
    now: 'Pressed by the CSB to add reactive oxidizers to Process Safety Management.' },
  { id: 'csb', name: 'Chemical Safety and Hazard Investigation Board', level: 'Federal', fr: 'chemical-safety-and-hazard-investigation-board', url: 'https://www.csb.gov',
    role: 'Investigates chemical accidents and makes recommendations. It cannot issue fines or rules.',
    now: 'Final BioLab Conyers report issued July 2026 with seven recommendations.' },
  { id: 'ustr', name: 'US Trade Representative', level: 'Federal', fr: 'trade-representative-office-of-united-states', url: 'https://ustr.gov/issue-areas/enforcement/section-301-investigations',
    role: 'Leads Section 301 investigations and negotiates trade terms.',
    now: '2026 excess-capacity reviews, including Mexico and Cambodia.' },
  { id: 'cbp', name: 'Customs and Border Protection', level: 'Federal', fr: 'u-s-customs-and-border-protection', url: 'https://www.cbp.gov/trade',
    role: 'Collects duties, checks TSCA certification at entry and supervises foreign-trade zones and drawback.',
    now: 'Applying reciprocal and Section 301 duties at Savannah, Brunswick and Atlanta.' },
  { id: 'epd', name: 'Georgia Environmental Protection Division', level: 'State', url: 'https://epd.georgia.gov',
    role: 'Issues Georgia air, water and waste permits and enforces delegated federal programs.',
    now: 'Closer review of chemical storage permits since BioLab.' },
  { id: 'gpa', name: 'Georgia Ports Authority', level: 'State', url: 'https://gaports.com',
    role: 'Operates Savannah and Brunswick. An operator rather than a regulator, but its terminal rules bind shippers.',
    now: '$4.5B expansion. Bulk chemical tonnage rose to 136,001 tons in FY25 from 112,389.' },
  { id: 'nfpa', name: 'National Fire Protection Association', level: 'Standards', url: 'https://www.nfpa.org',
    role: 'Writes the fire and hazardous materials codes (NFPA 400 and 13) that local authorities adopt.',
    now: 'Asked to revise storage limits for Class 1 oxidizers.' },
  { id: 'ec', name: 'European Commission', level: 'Foreign', url: 'https://environment.ec.europa.eu',
    role: 'Sets sustainability disclosure and chemical market-access rules for goods sold in the EU.',
    now: 'Taxonomy reporting active. CSRD adoption in Germany pending in the file.' },
];

export const repairs = [
  { where: 'Opening summary', lost: 'Total 2025 trade; figure cut to "150.4 billion"', restored: '$210.7B ($60.3B exports + $150.4B imports)', how: 'derived', basis: 'Trade table, 2025 row' },
  { where: 'Trade table, 2014–2025', lost: 'Total trade column and minus signs on the balance', restored: 'All 12 rows recomputed', how: 'derived', basis: 'Exports ± imports; every surviving balance matches' },
  { where: 'NAICS 325 trade value', lost: 'Leading digits before "57 billion"', restored: null, how: 'live', source: 'census', basis: 'Census state trade by NAICS' },
  { where: 'NAICS 325 exports, 2025–2028', lost: 'Three of four values and the 2025 label', restored: '$4.30B, $4.50B, $4.79B, $5.09B', how: 'derived', basis: 'All equal 7.13% of the state trend line' },
  { where: 'Trend equation', lost: 'The whole formula, plus 2026 and 2028 totals', restored: 'E = 50.62 + 4.147 × (year − 2023); $63.06B, $67.21B, $71.36B', how: 'derived', basis: 'Refitted from the table; R² of 0.9662 matches the file' },
  { where: 'Savannah HS 39 exports', lost: 'Dollar value', restored: 'About $2.0B', how: 'derived', basis: '$7.65B total less HS 29, 30, 38 and 47; rounding ±$0.2B' },
  { where: 'Savannah HS 39 imports', lost: 'Dollar value; only "3.6B net port deficit" survives', restored: 'About $5.6B', how: 'derived', basis: '$2.0B exports plus the deficit; low confidence' },
  { where: 'Savannah HS 29 total and imports', lost: 'Total trade', restored: '$2,503M total, $1,656M imports', how: 'derived', basis: '$881.2M is 35.2% of the total' },
  { where: 'China and India, HS 29', lost: 'Labels separated from values', restored: 'China $517.5M, India $363.7M', how: 'derived', basis: 'The two add up to the stated $881.2M' },
  { where: 'HS 28, 31, 32, 33, 34, 35 and others', lost: 'File says values need a manual portal extract', restored: null, how: 'live', source: 'census', basis: 'The Census API publishes these by state down to 6 digits' },
  { where: 'BASF financials', lost: 'Labels shifted: "EBIT 1.89B" and "Capex 2.33B"', restored: 'EBIT $1.91B, net income $1.89B, capex $4.71B, R&D $2.33B', how: 'derived', basis: 'The margin and ratio figures given elsewhere in the file' },
  { where: 'OSHA penalty, BioLab', lost: 'Amount', restored: '$61,473 proposed', how: 'external', basis: 'OSHA news release, 7 April 2025', url: 'https://www.osha.gov/news/newsreleases/atlanta/20250407' },
  { where: 'Henry Hub forecast', lost: '2026 value in one passage', restored: '$3.42 (2026), $2.91 (2027)', how: 'derived', basis: 'Intact in the file’s PESTLE table' },
  { where: 'Van spot rate, October 2025', lost: 'Spot rate; only a $2.41 contract rate survives', restored: null, how: 'open', basis: 'Published by paid freight-data services' },
  { where: 'US–China and US–Vietnam trade totals', lost: 'Parts of both sentences', restored: null, how: 'open', basis: 'National context only; not used in the app' },
  { where: 'European gas price comparison', lost: 'The European price', restored: null, how: 'open', basis: 'Not used in the app' },
];
