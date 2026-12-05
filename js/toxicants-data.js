// Generated from research/toxicants.json and research/references.md (toxicants study, 2026-12-05).
// Triggers mark a food TYPE that can carry a contaminant, never a specific pack. Do not edit by hand.
export const TOXICANTS = {
 "as_of": "2026-12-05",
 "grades": {
  "A": "Established",
  "B": "Probable",
  "C": "Contested",
  "D": "Limited",
  "E": "Reassuring: no harm found at real exposure"
 },
 "records": [
  {
   "id": "chlorpyrifos",
   "name": "Chlorpyrifos",
   "class": "pesticide",
   "grade": "B",
   "eu": "banned",
   "us": "11 crops only since 1 July 2025; all tolerances stay until EPA finalises its 2024 revocation proposal",
   "message": "An insecticide banned in the EU for effects on children's brain development.",
   "summary": "Prenatal exposure linked to lower IQ and developmental delay in three birth cohorts; EFSA could set no safe level.",
   "triggers": {
    "labels_exempt": [
     "organic"
    ]
   },
   "refs": [
    11,
    12,
    13,
    14
   ]
  },
  {
   "id": "organophosphates",
   "name": "Organophosphate insecticides (malathion, diazinon)",
   "class": "pesticide",
   "grade": "B-C",
   "eu": "mostly withdrawn",
   "us": "several registered",
   "message": "Older insecticides, mostly withdrawn in the EU.",
   "summary": "IARC 2A; children's exposure associated with ADHD in one US survey.",
   "triggers": {
    "labels_exempt": [
     "organic"
    ]
   },
   "refs": [
    4,
    24
   ]
  },
  {
   "id": "glyphosate",
   "name": "Glyphosate",
   "class": "pesticide",
   "grade": "C (occupational); D-E (dietary)",
   "eu": "approved to Dec 2033",
   "us": "registered; 2020 decision withdrawn 2022; new health assessment expected early 2027",
   "message": "The most used weedkiller. Agencies disagree on cancer hazard; dietary exposure is far below safety limits.",
   "summary": "IARC 2A from occupational data; EFSA 2023 found no critical concern; the largest cohort (54,251 applicators) found no link with any cancer including NHL.",
   "triggers": {
    "ingredients": [
     "oat",
     "wheat",
     "soy",
     "lentil",
     "chickpea",
     "maize",
     "corn"
    ],
    "labels_exempt": [
     "organic"
    ]
   },
   "refs": [
    4,
    5,
    6,
    7,
    8,
    9,
    10
   ]
  },
  {
   "id": "atrazine",
   "name": "Atrazine",
   "class": "pesticide",
   "grade": "B",
   "eu": "banned (2004)",
   "us": "in use",
   "message": "A maize weedkiller banned in the EU; mainly a drinking-water issue.",
   "summary": "IARC 2A (Nov 2025); endocrine effects in animals; exposure mainly via drinking water.",
   "triggers": {},
   "refs": [
    18
   ]
  },
  {
   "id": "paraquat",
   "name": "Paraquat",
   "class": "pesticide",
   "grade": "B (occupational)",
   "eu": "banned (2007)",
   "us": "restricted use; EPA review opened Jan 2026",
   "message": "A weedkiller banned in the EU. The risk is to farm workers, not from eating food.",
   "summary": "Acutely lethal; occupational use associated with Parkinson's disease. Dietary residue is not the concern.",
   "triggers": {},
   "refs": [
    19
   ]
  },
  {
   "id": "neonicotinoids",
   "name": "Neonicotinoids",
   "class": "pesticide",
   "grade": "A (bees); D (human health)",
   "eu": "three banned outdoors; import MRLs at detection limit from Mar 2026",
   "us": "in use",
   "message": "Insecticides restricted in the EU to protect bees.",
   "summary": "Established harm to pollinators; human data sparse; in 2024 EFSA proposed a fivefold cut to the acetamiprid safe intake.",
   "triggers": {
    "labels_exempt": [
     "organic"
    ]
   },
   "refs": [
    15,
    16,
    17
   ]
  },
  {
   "id": "24d",
   "name": "2,4-D",
   "class": "pesticide",
   "grade": "D",
   "eu": "approved",
   "us": "registered",
   "message": null,
   "summary": "IARC 2B.",
   "triggers": {},
   "refs": [
    20
   ]
  },
  {
   "id": "mancozeb_chlorothalonil",
   "name": "Mancozeb and chlorothalonil",
   "class": "pesticide",
   "grade": "B",
   "eu": "not renewed (2020, 2019)",
   "us": "registered",
   "message": "Fungicides no longer approved in the EU.",
   "summary": "Reproductive toxicity (mancozeb); carcinogenicity and groundwater concerns (chlorothalonil).",
   "triggers": {},
   "refs": [
    23
   ]
  },
  {
   "id": "pesticide_residues_general",
   "name": "Pesticide residues in general",
   "class": "pesticide",
   "grade": "E (within limits)",
   "eu": "MRLs, default 0.01 mg/kg",
   "us": "EPA tolerances",
   "message": "Most foods carry no residue or residues within legal limits. Washing and peeling reduce them. Eating fruit and vegetables is strongly beneficial either way.",
   "summary": "EU 2024: 96-98% of samples within limits, risk to consumers rated low. Imports exceed limits more often.",
   "triggers": {
    "labels_exempt": [
     "organic"
    ]
   },
   "refs": [
    1,
    2,
    3,
    21,
    22,
    82,
    83
   ]
  },
  {
   "id": "lead",
   "name": "Lead",
   "class": "heavy_metal",
   "grade": "A",
   "eu": "maximum levels",
   "us": "baby food action levels 10-20 ppb (guidance)",
   "message": "This type of food can contain traces of lead. Matters most for babies and young children.",
   "summary": "No safe level; lowers children's IQ, raises adult blood pressure.",
   "triggers": {
    "categories": [
     "baby-foods",
     "spices",
     "cinnamon",
     "root-vegetables",
     "cocoa",
     "dark-chocolate"
    ]
   },
   "refs": [
    32,
    33,
    35
   ]
  },
  {
   "id": "arsenic",
   "name": "Inorganic arsenic",
   "class": "heavy_metal",
   "grade": "A",
   "eu": "0.15 mg/kg polished rice; 0.10 mg/kg rice for infant food",
   "us": "100 ppb, infant rice cereal only",
   "message": "Rice naturally absorbs arsenic. Vary grains, and avoid rice drinks for young children. Organic does not lower it.",
   "summary": "Carcinogen (skin, bladder, lung); EFSA 2024: current intakes raise concern.",
   "triggers": {
    "ingredients": [
     "rice",
     "rice flour",
     "rice syrup",
     "rice milk",
     "hijiki"
    ],
    "categories": [
     "rice",
     "rice-cakes",
     "rice-drinks",
     "infant-cereals"
    ]
   },
   "refs": [
    34,
    35,
    36
   ]
  },
  {
   "id": "cadmium",
   "name": "Cadmium",
   "class": "heavy_metal",
   "grade": "A",
   "eu": "maximum levels; fertiliser limit 60 mg/kg P2O5",
   "us": "no federal food limit",
   "message": "Cocoa and some other foods accumulate cadmium from soil. Moderate regular intake.",
   "summary": "Kidney and bone toxicity; IARC group 1; average EU intake near the tolerable limit.",
   "triggers": {
    "categories": [
     "dark-chocolate",
     "cocoa",
     "rice",
     "shellfish",
     "offal",
     "seaweed"
    ]
   },
   "refs": [
    25,
    26,
    35,
    77
   ]
  },
  {
   "id": "methylmercury",
   "name": "Methylmercury",
   "class": "heavy_metal",
   "grade": "A",
   "eu": "maximum levels",
   "us": "FDA/EPA fish advice",
   "message": "High-mercury fish. Avoid in pregnancy and for young children.",
   "summary": "Harms the developing brain.",
   "triggers": {
    "ingredients": [
     "swordfish",
     "shark",
     "marlin",
     "king mackerel",
     "bigeye tuna",
     "tilefish"
    ]
   },
   "refs": [
    35,
    37
   ]
  },
  {
   "id": "nitrate_water_veg",
   "name": "Nitrate (fertiliser origin)",
   "class": "fertiliser",
   "grade": "A (infants, water); E (vegetables)",
   "eu": "limits for leafy veg and baby food",
   "us": "drinking water 10 mg/L as N",
   "message": null,
   "summary": "High nitrate in well water harms infants; nitrate from vegetables is not a concern.",
   "triggers": {},
   "refs": [
    27,
    35,
    38
   ]
  },
  {
   "id": "beef_hormones",
   "name": "Growth hormone implants in beef",
   "class": "hormone",
   "grade": "C",
   "eu": "banned incl. imports",
   "us": "six approved",
   "message": "Beef from countries that allow growth hormones (banned in the EU). Scientific bodies disagree on any risk.",
   "summary": "JECFA/FDA: residues negligible. EU committee: estradiol a complete carcinogen, others unquantifiable. No human harm shown.",
   "triggers": {
    "categories": [
     "beef"
    ],
    "origin": [
     "US",
     "CA",
     "AU"
    ],
    "labels_exempt": [
     "organic",
     "no-added-hormones"
    ]
   },
   "refs": [
    40,
    41,
    42
   ]
  },
  {
   "id": "rbst",
   "name": "rbST / rBGH in dairy",
   "class": "hormone",
   "grade": "E (human); A (animal welfare)",
   "eu": "banned (welfare)",
   "us": "approved, low use",
   "message": null,
   "summary": "Milk judged safe by JECFA; raises mastitis and lameness in cows.",
   "triggers": {
    "categories": [
     "dairy"
    ],
    "origin": [
     "US"
    ],
    "labels_exempt": [
     "organic",
     "rbst-free"
    ]
   },
   "refs": [
    43
   ]
  },
  {
   "id": "ractopamine",
   "name": "Ractopamine",
   "class": "veterinary_drug",
   "grade": "C",
   "eu": "banned",
   "us": "approved",
   "message": null,
   "summary": "Codex MRLs exist; EFSA found the human data insufficient.",
   "triggers": {
    "categories": [
     "pork",
     "beef",
     "turkey"
    ],
    "origin": [
     "US"
    ],
    "labels_exempt": [
     "organic",
     "ractopamine-free"
    ]
   },
   "refs": [
    44
   ]
  },
  {
   "id": "antibiotics",
   "name": "Routine antibiotics in livestock",
   "class": "veterinary_drug",
   "grade": "A (antimicrobial resistance)",
   "eu": "growth promotion banned 2006; group prevention banned 2022; imports from 3 Sep 2026",
   "us": "growth promotion barred 2017 for medically important drugs",
   "message": "Raised without routine antibiotics helps slow antibiotic resistance.",
   "summary": "Drives resistant bacteria; 1.27 million deaths attributable to resistance worldwide in 2019. Restricting farm use cuts resistance 10-15% in animals and 24% in people, mostly farm workers. Residues in food are rarely the issue.",
   "triggers": {
    "categories": [
     "meat",
     "poultry",
     "farmed-fish"
    ],
    "labels_exempt": [
     "organic",
     "raised-without-antibiotics"
    ]
   },
   "refs": [
    45,
    46,
    47
   ]
  },
  {
   "id": "gmo",
   "name": "Genetically modified ingredients",
   "class": "gmo",
   "grade": "E",
   "eu": "label mandatory above 0.9%",
   "us": "'bioengineered' disclosure with exemptions",
   "message": "Contains or may contain GM ingredients. Major scientific reviews find approved GM foods as safe to eat as conventional ones. Shown for your information.",
   "summary": "Approved GM foods show no evidence of harm versus conventional. Not a toxicant. Herbicide-tolerant traits increased glyphosate use; Bt traits reduced insecticide use.",
   "triggers": {
    "ingredients": [
     "soy",
     "maize",
     "corn",
     "canola",
     "rapeseed",
     "sugar beet",
     "cottonseed"
    ],
    "labels": [
     "contains-gmo",
     "bioengineered"
    ],
    "labels_exempt": [
     "organic",
     "non-gmo"
    ]
   },
   "refs": [
    48,
    49,
    50,
    51,
    52,
    53,
    54,
    55,
    56
   ]
  },
  {
   "id": "aflatoxin",
   "name": "Aflatoxins",
   "class": "mycotoxin",
   "grade": "A",
   "eu": "4 ug/kg total",
   "us": "20 ppb",
   "message": null,
   "summary": "Potent liver carcinogen; no safe dose.",
   "triggers": {
    "ingredients": [
     "peanut",
     "pistachio",
     "maize",
     "dried fig",
     "brazil nut"
    ]
   },
   "refs": [
    35,
    57
   ]
  },
  {
   "id": "acrylamide",
   "name": "Acrylamide",
   "class": "process_contaminant",
   "grade": "B (animal); C (human)",
   "eu": "mandatory mitigation, benchmarks",
   "us": "voluntary guidance",
   "message": "Fried and baked starchy foods form acrylamide. A reason to keep them occasional.",
   "summary": "Forms in fried/baked starchy food; animal carcinogen; human studies mostly null.",
   "triggers": {
    "categories": [
     "crisps",
     "chips",
     "french-fries",
     "biscuits",
     "crackers",
     "breakfast-cereals",
     "coffee-substitutes"
    ]
   },
   "refs": [
    58
   ]
  },
  {
   "id": "pah",
   "name": "Polycyclic aromatic hydrocarbons",
   "class": "process_contaminant",
   "grade": "A (hazard); B (dietary)",
   "eu": "maximum levels",
   "us": "no general limits",
   "message": "Smoked foods contain combustion by-products.",
   "summary": "Benzo[a]pyrene is IARC group 1.",
   "triggers": {
    "ingredients": [
     "smoked"
    ],
    "categories": [
     "smoked-meats",
     "smoked-fish"
    ]
   },
   "refs": [
    35,
    65
   ]
  },
  {
   "id": "glycidyl_3mcpd",
   "name": "Glycidyl and 3-MCPD esters",
   "class": "process_contaminant",
   "grade": "B",
   "eu": "maximum levels",
   "us": "none",
   "message": "Refined palm oil tends to carry more refining by-products than other oils.",
   "summary": "Formed in refined oils, highest in palm; glycidol genotoxic.",
   "triggers": {
    "ingredients": [
     "palm oil",
     "palm fat",
     "palm kernel"
    ]
   },
   "refs": [
    64
   ]
  },
  {
   "id": "dioxins",
   "name": "Dioxins and PCBs",
   "class": "environmental_contaminant",
   "grade": "A",
   "eu": "maximum levels",
   "us": "PCB action levels",
   "message": null,
   "summary": "Accumulate in animal fat; EU intake limit cut sevenfold in 2018.",
   "triggers": {
    "categories": [
     "fish-liver",
     "eel"
    ]
   },
   "refs": [
    35,
    68
   ]
  },
  {
   "id": "pfas",
   "name": "PFAS",
   "class": "environmental_contaminant",
   "grade": "A-B",
   "eu": "food maximum levels; packaging restriction Aug 2026",
   "us": "no food limits",
   "message": null,
   "summary": "Reduced vaccine response; PFOA IARC group 1; toddlers and children most exposed.",
   "triggers": {
    "categories": [
     "fish",
     "eggs",
     "shellfish",
     "offal"
    ]
   },
   "refs": [
    39,
    59,
    60
   ]
  },
  {
   "id": "bpa",
   "name": "Bisphenol A",
   "class": "food_contact",
   "grade": "C",
   "eu": "banned in food contact from 2025 (transition to 2026-2028)",
   "us": "permitted",
   "message": "Can linings may contain bisphenols. The EU is phasing them out.",
   "summary": "EFSA cut safe intake 20,000-fold in 2023; other agencies disagree.",
   "triggers": {
    "packaging": [
     "can",
     "tin",
     "metal"
    ]
   },
   "refs": [
    61
   ]
  },
  {
   "id": "phthalates",
   "name": "Phthalates",
   "class": "food_contact",
   "grade": "B",
   "eu": "restricted",
   "us": "nine authorised",
   "message": null,
   "summary": "Anti-androgenic in animals.",
   "triggers": {},
   "refs": [
    62
   ]
  },
  {
   "id": "moah",
   "name": "Mineral oil aromatic hydrocarbons",
   "class": "food_contact",
   "grade": "D",
   "eu": "action limits",
   "us": "none",
   "message": null,
   "summary": "Possible genotoxic fraction; data gaps.",
   "triggers": {},
   "refs": [
    66
   ]
  },
  {
   "id": "microplastics",
   "name": "Micro- and nanoplastics",
   "class": "food_contact",
   "grade": "D",
   "eu": "none",
   "us": "none",
   "message": null,
   "summary": "WHO: evidence insufficient to assess risk.",
   "triggers": {},
   "refs": [
    63
   ]
  },
  {
   "id": "ochratoxin",
   "name": "Ochratoxin A and other mycotoxins",
   "class": "mycotoxin",
   "grade": "B",
   "eu": "maximum levels",
   "us": "partial guidance",
   "message": null,
   "summary": "Kidney toxicity; possible genotoxicity.",
   "triggers": {},
   "refs": [
    35,
    67
   ]
  },
  {
   "id": "nitrites",
   "name": "Nitrites and nitrates in cured meat",
   "class": "additive",
   "grade": "A (processed meat); B (nitrite)",
   "eu": "permitted; limits lowered Oct 2025",
   "us": "permitted",
   "message": "Cured with nitrite. Processed meat is an established cause of bowel cancer; keep it occasional.",
   "summary": "Processed meat is IARC group 1: +18% colorectal cancer per 50 g/day.",
   "triggers": {
    "categories": [
     "processed-meats"
    ]
   },
   "refs": [
    28,
    29,
    30,
    31
   ]
  },
  {
   "id": "e171",
   "name": "Titanium dioxide",
   "class": "additive",
   "grade": "C",
   "eu": "banned (2022)",
   "us": "permitted",
   "message": "Not permitted in EU food. Experts disagree on the risk.",
   "summary": "EFSA could not rule out genotoxicity; JECFA 2023 found it acceptable.",
   "triggers": {},
   "refs": [
    69
   ]
  },
  {
   "id": "e127",
   "name": "Erythrosine / FD&C Red No. 3",
   "class": "additive",
   "grade": "D",
   "eu": "cherries only",
   "us": "revoked; out of food by 15 Jan 2027",
   "message": "Being removed from US food on animal evidence.",
   "summary": "Thyroid tumours in male rats by a rat-specific mechanism; removed in the US under the Delaney Clause.",
   "triggers": {},
   "refs": [
    71
   ]
  },
  {
   "id": "southampton",
   "name": "Southampton six colours",
   "class": "additive",
   "grade": "C",
   "eu": "warning label",
   "us": "permitted; voluntary phase-out by end 2027",
   "message": "May affect activity and attention in some children (EU warning).",
   "summary": "Small increase in hyperactivity in some children in one randomised trial.",
   "triggers": {},
   "refs": [
    70,
    71
   ]
  },
  {
   "id": "bvo",
   "name": "Brominated vegetable oil",
   "class": "additive",
   "grade": "B",
   "eu": "never permitted",
   "us": "revoked Aug 2024",
   "message": "No longer permitted in the US or EU.",
   "summary": "Accumulates in fat; thyroid effects in animals.",
   "triggers": {
    "ingredients": [
     "brominated vegetable oil"
    ]
   },
   "refs": [
    72
   ]
  },
  {
   "id": "bromate",
   "name": "Potassium bromate",
   "class": "additive",
   "grade": "B",
   "eu": "banned",
   "us": "permitted federally; California ban 2027",
   "message": "Banned in the EU; possible carcinogen.",
   "summary": "Animal carcinogen; IARC 2B.",
   "triggers": {
    "ingredients": [
     "potassium bromate",
     "bromated flour"
    ]
   },
   "refs": [
    73
   ]
  },
  {
   "id": "aspartame",
   "name": "Aspartame",
   "class": "additive",
   "grade": "C-E",
   "eu": "permitted",
   "us": "permitted",
   "message": "Classed 'possibly carcinogenic' on limited evidence; safety bodies kept the intake limit unchanged.",
   "summary": "IARC 2B on limited evidence; JECFA kept ADI 40 mg/kg.",
   "triggers": {},
   "refs": [
    74
   ]
  },
  {
   "id": "emulsifiers",
   "name": "CMC and polysorbate 80",
   "class": "additive",
   "grade": "D",
   "eu": "permitted",
   "us": "permitted",
   "message": "Early research on gut effects; not established.",
   "summary": "Gut effects in mice and one small human trial.",
   "triggers": {},
   "refs": [
    75
   ]
  },
  {
   "id": "sulphites",
   "name": "Sulphites",
   "class": "additive",
   "grade": "A (sensitive people); D (general)",
   "eu": "permitted, labelled",
   "us": "permitted, labelled",
   "message": "Can trigger reactions in sensitive people.",
   "summary": "Trigger reactions in sensitive asthmatics; EFSA 2022 data gaps.",
   "triggers": {},
   "refs": [
    76
   ]
  },
  {
   "id": "organic",
   "name": "Organic certification",
   "class": "modifier",
   "grade": "A (lower exposure); D (health outcomes)",
   "eu": "Reg 2018/848",
   "us": "USDA NOP",
   "message": "Organic: lower pesticide exposure, no GM ingredients, no growth hormones.",
   "summary": "Residues about four times less frequent and cadmium significantly lower; health benefit not proven. No effect on arsenic, mercury, mycotoxins, acrylamide.",
   "triggers": {
    "labels": [
     "organic"
    ]
   },
   "refs": [
    77,
    78,
    79,
    80,
    81
   ]
  }
 ],
 "refs": {
  "1": "EFSA (2026). The 2024 European Union report on pesticide residues in food. EFSA Journal. doi:10.2903/j.efsa.2026.10054. Summary: https://www.efsa.europa.eu/en/news/pesticide-residues-food-latest-data-released",
  "2": "USDA Agricultural Marketing Service (6 Jan 2026). Pesticide Data Program Annual Summary, Calendar Year 2024. https://www.ams.usda.gov/pdp",
  "3": "US FDA (30 Sep 2026). Pesticide Residue Monitoring Program Report, Fiscal Year 2024. https://www.fda.gov/food/hfp-constituent-updates/fda-releases-fy-2024-pesticide-residue-monitoring-report",
  "4": "IARC (2017). Monographs Vol. 112: Some organophosphate insecticides and herbicides (glyphosate, malathion, diazinon: Group 2A).",
  "5": "EFSA (2023). Peer review of the pesticide risk assessment of the active substance glyphosate. EFSA Journal 21(7):8164. Renewal: Commission Implementing Regulation (EU) 2023/2660.",
  "6": "US EPA (2020). Glyphosate Interim Registration Review Decision; NRDC v. EPA, 9th Cir., 17 June 2022 (human-health portion vacated); EPA withdrew the interim decision in September 2022. New assessment expected early 2027 (EPA and HHS news release, 23 Sept 2026).",
  "7": "Andreotti G et al. (2018). Glyphosate use and cancer incidence in the Agricultural Health Study. J Natl Cancer Inst 110(5):509-516.",
  "8": "Zhang L et al. (2019). Exposure to glyphosate-based herbicides and risk for non-Hodgkin lymphoma: a meta-analysis. Mutat Res Rev 781:186-206.",
  "9": "Retraction Watch (4 Dec 2025). Retraction of Williams GM, Kroes R, Munro IC (2000), Regul Toxicol Pharmacol 31:117-165. https://retractionwatch.com/2025/12/04/glyphosate-safety-article-retracted-elsevier-monsanto-ghostwriting",
  "10": "Monsanto Co. v. Durnell, US Supreme Court, 25 June 2026 (7-2). https://www.npr.org/2026/06/25/g-s1-120233/supreme-court-monsanto-roundup-decision",
  "11": "EFSA (2019). Statement on the available outcomes of the human health assessment of chlorpyrifos. EFSA Journal 17(8):5809. Non-renewal: Regulation (EU) 2020/18; MRLs: Regulation (EU) 2020/1085.",
  "12": "Rauh V et al. (2011) Environ Health Perspect 119:1196-1201; Bouchard MF et al. (2011) EHP 119:1189-1195; Engel SM et al. (2011) EHP 119:1182-1188.",
  "13": "US EPA. Chlorpyrifos; Tolerance Revocations, 86 FR 48315 (2021); Red River Valley Sugarbeet Growers v. EPA, 8th Cir. (Nov 2023); Reinstatement of Tolerances, 89 FR 7625 (Feb 2024); proposed rule, Dec 2024. EPA chlorpyrifos FAQ, updated 24 Aug 2026: use limited to 11 crops from 1 July 2025; tolerances remain until a final rule.",
  "14": "Commission Delegated Regulation (EU) 2026/1423 adding chlorpyrifos to the POPs Regulation (EU) 2019/1021; follows the 2025 Stockholm Convention Annex A listing. https://www.ul.com/news/ec-publishes-delegated-regulation-20261423-chlorpyrifos",
  "15": "EFSA (2018). Neonicotinoid bee risk conclusions (EFSA Journal 16(2):5177-5179); Regulations (EU) 2018/783-785; MRLs: Regulation (EU) 2023/334.",
  "16": "EFSA (2024). Statement on the toxicological properties and maximum residue levels of acetamiprid. EFSA Journal 22(5):8759.",
  "17": "Cimino AM et al. (2017). Effects of neonicotinoid pesticide exposure on human health: a systematic review. Environ Health Perspect 125:155-162.",
  "18": "IARC (21 Nov 2025). Monographs Vol. 140: atrazine, alachlor (2A), vinclozolin (2B). Lancet Oncol, doi:10.1016/S1470-2045(25)00702-8. https://www.iarc.who.int/news-events/iarc-monographs-evaluation-of-the-carcinogenicity-of-atrazine-alachlor-and-vinclozolin. EU: Commission Decision 2004/248/EC.",
  "19": "Tanner CM et al. (2011). Rotenone, paraquat, and Parkinson's disease. Environ Health Perspect 119:866-872. EU: Court of First Instance, case T-229/04 (2007). 2026 US status: https://www.drugwatch.com/news/2026/01/12/epa-to-review-safety-of-paraquat-as-parkinsons-lawsuits-mount",
  "20": "IARC (2018). Monographs Vol. 113: DDT, lindane and 2,4-D.",
  "21": "EFSA (2020). Cumulative dietary risk characterisation of pesticides that have acute effects on the nervous system / chronic effects on the thyroid. EFSA Journal 18(4):6087 and 6088.",
  "22": "Keikotlhaile BM et al. (2010). Effects of food processing on pesticide residues in fruits and vegetables: a meta-analysis. Food Chem Toxicol 48:1-6.",
  "23": "Commission Implementing Regulations (EU) 2020/2087 (mancozeb) and (EU) 2019/677 (chlorothalonil).",
  "24": "Bouchard MF et al. (2010). Attention-deficit/hyperactivity disorder and urinary metabolites of organophosphate pesticides. Pediatrics 125:e1270-e1277.",
  "25": "EFSA (2009). Cadmium in food. EFSA Journal 980; EFSA (2011) Statement on tolerable weekly intake for cadmium, EFSA Journal 9(2):1975.",
  "26": "Regulation (EU) 2019/1009 on EU fertilising products.",
  "27": "EFSA (2008). Nitrate in vegetables. EFSA Journal 689.",
  "28": "EFSA (2017). Re-evaluation of nitrites (E249-250) and nitrates (E251-252) as food additives. EFSA Journal 15(6):4786 and 4787.",
  "29": "Bouvard V et al. (2015). Carcinogenicity of consumption of red and processed meat. Lancet Oncol 16:1599-1600; IARC Monographs Vol. 114 (2018).",
  "30": "EFSA (2023). Risk assessment of N-nitrosamines in food. EFSA Journal 21(3):7884.",
  "31": "Commission Regulation (EU) 2023/2108 on nitrites and nitrates as food additives.",
  "32": "EFSA (2010). Lead in food. EFSA Journal 8(4):1570.",
  "33": "US FDA (Jan 2025). Action Levels for Lead in Processed Food Intended for Babies and Young Children: Guidance for Industry.",
  "34": "EFSA (2024). Update of the risk assessment of inorganic arsenic in food. EFSA Journal 22(1):8488.",
  "35": "Commission Regulation (EU) 2023/915 on maximum levels for certain contaminants in food.",
  "36": "US FDA (2020). Inorganic Arsenic in Rice Cereals for Infants: Action Level. Guidance for Industry.",
  "37": "EFSA (2012). Mercury and methylmercury in food. EFSA Journal 10(12):2985; FDA and EPA, Advice about Eating Fish.",
  "38": "WHO. Guidelines for Drinking-water Quality, 4th ed. (nitrate); Ward MH et al. (2018). Drinking water nitrate and human health: an updated review. Int J Environ Res Public Health 15:1557.",
  "39": "US EPA (Jan 2025). Draft Sewage Sludge Risk Assessment for PFOA and PFOS.",
  "40": "Council Directive 96/22/EC as amended by 2003/74/EC; EU Scientific Committee on Veterinary Measures relating to Public Health, opinion of 30 April 1999 (reviewed 2000, 2002); EFSA Journal (2007) 510.",
  "41": "JECFA (1999). 52nd meeting, WHO Technical Report Series 893; US FDA, Steroid Hormone Implants Used for Growth in Food-Producing Animals.",
  "42": "WTO disputes DS26 and DS48, EC - Measures Concerning Meat and Meat Products (Hormones).",
  "43": "JECFA (2013). 78th meeting, WHO Technical Report Series 988 (recombinant bovine somatotropins); Council Decision 1999/879/EC; FDA approval of Posilac, 1993.",
  "44": "Codex Alimentarius Commission, 35th session (2012), MRLs for ractopamine; EFSA Journal (2009) 1041.",
  "45": "Regulation (EC) 1831/2003; Regulation (EU) 2019/6; Delegated Regulation (EU) 2023/905 (https://agrinfo.eu/book-of-reports/rules-on-prohibited-antimicrobials-in-imported-animal-products/); US FDA Guidance for Industry #213.",
  "46": "Murray CJL et al. (2022). Global burden of bacterial antimicrobial resistance in 2019. Lancet 399:629-655.",
  "47": "Tang KL et al. (2017). Restricting the use of antibiotics in food-producing animals and its associations with antibiotic resistance. Lancet Planet Health 1:e316-e327.",
  "48": "National Academies of Sciences, Engineering, and Medicine (2016). Genetically Engineered Crops: Experiences and Prospects.",
  "49": "European Commission (2010). A Decade of EU-funded GMO Research (2001-2010).",
  "50": "WHO (2014). Frequently asked questions on genetically modified foods.",
  "51": "Seralini G-E et al. (2012) Food Chem Toxicol 50:4221-4231, retracted 2013; Steinberg P et al. (2019). Lack of adverse effects in subchronic and chronic toxicity/carcinogenicity studies on the glyphosate-resistant genetically modified maize NK603 in Wistar Han RCC rats. Arch Toxicol 93:1095-1139.",
  "52": "Snell C et al. (2012). Assessment of the health impact of GM plant diets in long-term and multigenerational animal feeding trials. Food Chem Toxicol 50:1134-1148.",
  "53": "Benbrook CM (2016). Trends in glyphosate herbicide use in the United States and globally. Environ Sci Eur 28:3; † Klumper W, Qaim M (2014). A meta-analysis of the impacts of genetically modified crops. PLoS ONE 9:e111629.",
  "54": "Regulations (EC) 1829/2003 and 1830/2003; US National Bioengineered Food Disclosure Standard, 7 CFR Part 66.",
  "55": "EU regulation on plants obtained by new genomic techniques, OJ L 2026/1388. Summary: https://www.osborneclarke.com/insights/eu-approves-lighter-touch-regulation-gene-editing-plants-after-long-legislative-process",
  "56": "US CDC (2001). Investigation of Human Health Effects Associated with Potential Exposure to Genetically Modified Corn (StarLink).",
  "57": "IARC Monographs Vol. 100F (aflatoxins); EFSA (2020) EFSA Journal 18(3):6040; US FDA Compliance Policy Guide Sec. 555.400.",
  "58": "EFSA (2015). Acrylamide in food. EFSA Journal 13(6):4104; Commission Regulation (EU) 2017/2158; Pelucchi C et al. (2015). Dietary acrylamide and cancer risk: an updated meta-analysis. Int J Cancer 136:2912-2922.",
  "59": "EFSA (2020). Risk to human health related to the presence of perfluoroalkyl substances in food. EFSA Journal 18(9):6223; Regulation (EU) 2022/2388; Zahm S et al. (2024). Carcinogenicity of PFOA and PFOS. Lancet Oncol 25:16-17 (IARC Vol. 135).",
  "60": "US FDA (28 Feb 2024). Market phase-out of grease-proofing substances containing PFAS; Regulation (EU) 2025/40 on packaging and packaging waste.",
  "61": "EFSA (2023). Re-evaluation of the risks to public health related to the presence of bisphenol A in foodstuffs. EFSA Journal 21(4):6857; Commission Regulation (EU) 2024/3190 (https://trade.ec.europa.eu/access-to-markets/en/content/eu-prohibition-use-and-trade-bisphenol-20-january-2025); US FDA, Bisphenol A (BPA): Use in Food Contact Application.",
  "62": "EFSA (2019). Update of the risk assessment of phthalates for use in food contact materials. EFSA Journal 17(12):5838.",
  "63": "WHO (2022). Dietary and inhalation exposure to nano- and microplastic particles and potential implications for human health; Marfella R et al. (2024). Microplastics and nanoplastics in atheromas and cardiovascular events. N Engl J Med 390:900-910.",
  "64": "EFSA (2016) EFSA Journal 14(5):4426 and (2018) 16(1):5083 on 3-MCPD and glycidyl esters; Commission Regulation (EU) 2020/1322.",
  "65": "EFSA (2008). Polycyclic aromatic hydrocarbons in food. EFSA Journal 724; IARC Monographs Vol. 100F (benzo[a]pyrene).",
  "66": "EFSA (2023). Update of the risk assessment of mineral oil hydrocarbons in food. EFSA Journal 21(9):8215.",
  "67": "EFSA (2020). Risk assessment of ochratoxin A in food. EFSA Journal 18(5):6113.",
  "68": "EFSA (2018). Risk for animal and human health related to the presence of dioxins and dioxin-like PCBs in feed and food. EFSA Journal 16(11):5333.",
  "69": "EFSA (2021). Safety assessment of titanium dioxide (E171) as a food additive. EFSA Journal 19(5):6585; Commission Regulation (EU) 2022/63; JECFA 97th meeting (2023).",
  "70": "McCann D et al. (2007). Food additives and hyperactive behaviour in 3-year-old and 8/9-year-old children in the community. Lancet 370:1560-1567; Regulation (EC) 1333/2008, Annex V.",
  "71": "US FDA. Revocation of FD&C Red No. 3 (15 Jan 2025); Tracking Food Industry Pledges to Remove Petroleum-Based Food Dyes (current 16 Oct 2026), https://www.fda.gov/food/color-additives-information-consumers/tracking-food-industry-pledges-remove-petroleum-based-food-dyes; press release 22 July 2026 (Orange B, Citrus Red No. 2).",
  "72": "US FDA (July 2024). Revocation of authorization for use of brominated vegetable oil in food, effective 2 Aug 2024.",
  "73": "IARC Monographs Vol. 73 (potassium bromate, Group 2B); California Food Safety Act, AB 418 (2023), effective 1 Jan 2027.",
  "74": "Riboli E et al. (2023). Carcinogenicity of aspartame, methyleugenol, and isoeugenol. Lancet Oncol 24:848-850 (IARC Vol. 134); JECFA 96th meeting (2023).",
  "75": "Chassaing B et al. (2015) Nature 519:92-96; Chassaing B et al. (2022) Gastroenterology 162:743-756.",
  "76": "EFSA (2022). Follow-up of the re-evaluation of sulfur dioxide and sulfites (E220-228). EFSA Journal 20(11):7594.",
  "77": "Baranski M et al. (2014). Higher antioxidant and lower cadmium concentrations and lower incidence of pesticide residues in organically grown crops. Br J Nutr 112:794-811.",
  "78": "Smith-Spangler C et al. (2012). Are organic foods safer or healthier than conventional alternatives? Ann Intern Med 157:348-366.",
  "79": "Baudry J et al. (2018). Association of frequency of organic food consumption with cancer risk. JAMA Intern Med 178:1597-1606; Bradbury KE et al. (2014). Organic food consumption and the incidence of cancer in a large prospective study of women in the UK. Br J Cancer 110:2321-2326.",
  "80": "Lu C et al. (2006) Environ Health Perspect 114:260-263; Hyland C et al. (2019) Environ Res 171:568-575.",
  "81": "Regulation (EU) 2018/848 on organic production; USDA National Organic Program, 7 CFR Part 205.",
  "82": "Aune D et al. (2017). Fruit and vegetable intake and the risk of cardiovascular disease, total cancer and all-cause mortality. Int J Epidemiol 46:1029-1056.",
  "83": "Winter CK, Katz JM (2011). Dietary exposure to pesticide residues from commodities alleged to contain the highest contamination levels. J Toxicol 2011:589674."
 }
};
