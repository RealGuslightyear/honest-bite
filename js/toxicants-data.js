// Generated from research/toxicants.json and research/references.md (toxicants study, 2026-12-03).
// Triggers mark a food TYPE that can carry a contaminant, never a specific pack. Do not edit by hand.
export const TOXICANTS = {
 "as_of": "2026-12-03",
 "grades": {
  "A": "Established",
  "B": "Probable",
  "C": "Contested",
  "D": "Limited",
  "E": "Reassuring: no harm found at real exposure"
 },
 "records": [
  {
   "id": "glyphosate",
   "name": "Glyphosate",
   "grade": "C (occupational); D-E (dietary)",
   "eu": "approved to Dec 2033",
   "us": "registered",
   "message": "The most used weedkiller. Agencies disagree on cancer hazard; dietary exposure is far below safety limits.",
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
   "id": "lead",
   "name": "Lead",
   "grade": "A",
   "eu": "maximum levels",
   "us": "baby food action levels 10-20 ppb (guidance)",
   "message": "This type of food can contain traces of lead. Matters most for babies and young children.",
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
   "grade": "A",
   "eu": "0.15 mg/kg polished rice; 0.10 mg/kg rice for infant food",
   "us": "100 ppb, infant rice cereal only",
   "message": "Rice naturally absorbs arsenic. Vary grains, and avoid rice drinks for young children. Organic does not lower it.",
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
   "grade": "A",
   "eu": "maximum levels; fertiliser limit 60 mg/kg P2O5",
   "us": "no federal food limit",
   "message": "Cocoa and some other foods accumulate cadmium from soil. Moderate regular intake.",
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
   "grade": "A",
   "eu": "maximum levels",
   "us": "FDA/EPA fish advice",
   "message": "High-mercury fish. Avoid in pregnancy and for young children.",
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
   "id": "beef_hormones",
   "name": "Growth hormone implants in beef",
   "grade": "C",
   "eu": "banned incl. imports",
   "us": "six approved",
   "message": "Beef from countries that allow growth hormones (banned in the EU). Scientific bodies disagree on any risk.",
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
   "id": "antibiotics",
   "name": "Routine antibiotics in livestock",
   "grade": "A (antimicrobial resistance)",
   "eu": "growth promotion banned 2006; group prevention banned 2022; imports from 3 Sep 2026",
   "us": "growth promotion barred 2017 for medically important drugs",
   "message": "Raised without routine antibiotics helps slow antibiotic resistance.",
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
   "id": "acrylamide",
   "name": "Acrylamide",
   "grade": "B (animal); C (human)",
   "eu": "mandatory mitigation, benchmarks",
   "us": "voluntary guidance",
   "message": "Fried and baked starchy foods form acrylamide. A reason to keep them occasional.",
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
   "grade": "A (hazard); B (dietary)",
   "eu": "maximum levels",
   "us": "no general limits",
   "message": "Smoked foods contain combustion by-products.",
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
   "grade": "B",
   "eu": "maximum levels",
   "us": "none",
   "message": "Refined palm oil tends to carry more refining by-products than other oils.",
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
   "id": "bpa",
   "name": "Bisphenol A",
   "grade": "C",
   "eu": "banned in food contact from 2025 (transition to 2026-2028)",
   "us": "permitted",
   "message": "Can linings may contain bisphenols. The EU is phasing them out.",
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
   "id": "nitrites",
   "name": "Nitrites and nitrates in cured meat",
   "grade": "A (processed meat); B (nitrite)",
   "eu": "permitted; limits lowered Oct 2025",
   "us": "permitted",
   "message": "Cured with nitrite. Processed meat is an established cause of bowel cancer; keep it occasional.",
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
   "id": "bvo",
   "name": "Brominated vegetable oil",
   "grade": "B",
   "eu": "never permitted",
   "us": "revoked Aug 2024",
   "message": "No longer permitted in the US or EU.",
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
   "grade": "B",
   "eu": "banned",
   "us": "permitted federally; California ban 2027",
   "message": "Banned in the EU; possible carcinogen.",
   "triggers": {
    "ingredients": [
     "potassium bromate",
     "bromated flour"
    ]
   },
   "refs": [
    73
   ]
  }
 ],
 "refs": {
  "4": "IARC (2017). Monographs Vol. 112: Some organophosphate insecticides and herbicides (glyphosate, malathion, diazinon: Group 2A).",
  "5": "EFSA (2023). Peer review of the pesticide risk assessment of the active substance glyphosate. EFSA Journal 21(7):8164. Renewal: Commission Implementing Regulation (EU) 2023/2660.",
  "6": "US EPA (2020). Glyphosate Interim Registration Review Decision; NRDC v. EPA, 9th Cir., 17 June 2022 (human-health portion vacated).",
  "7": "Andreotti G et al. (2018). Glyphosate use and cancer incidence in the Agricultural Health Study. J Natl Cancer Inst 110(5):509-516.",
  "8": "Zhang L et al. (2019). Exposure to glyphosate-based herbicides and risk for non-Hodgkin lymphoma: a meta-analysis. Mutat Res Rev 781:186-206.",
  "9": "Retraction Watch (4 Dec 2025). Retraction of Williams GM, Kroes R, Munro IC (2000), Regul Toxicol Pharmacol 31:117-165. https://retractionwatch.com/2025/12/04/glyphosate-safety-article-retracted-elsevier-monsanto-ghostwriting",
  "10": "Monsanto Co. v. Durnell, US Supreme Court, 25 June 2026 (7-2). https://www.npr.org/2026/06/25/g-s1-120233/supreme-court-monsanto-roundup-decision",
  "25": "EFSA (2009). Cadmium in food. EFSA Journal 980; EFSA (2011) Statement on tolerable weekly intake for cadmium, EFSA Journal 9(2):1975.",
  "26": "Regulation (EU) 2019/1009 on EU fertilising products.",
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
  "40": "Council Directive 96/22/EC as amended by 2003/74/EC; EU Scientific Committee on Veterinary Measures relating to Public Health, opinion of 30 April 1999 (reviewed 2000, 2002); EFSA Journal (2007) 510.",
  "41": "JECFA (1999). 52nd meeting, WHO Technical Report Series 893; US FDA, Steroid Hormone Implants Used for Growth in Food-Producing Animals.",
  "42": "WTO disputes DS26 and DS48, EC - Measures Concerning Meat and Meat Products (Hormones).",
  "45": "Regulation (EC) 1831/2003; Regulation (EU) 2019/6; Delegated Regulation (EU) 2023/905 (https://agrinfo.eu/book-of-reports/rules-on-prohibited-antimicrobials-in-imported-animal-products/); US FDA Guidance for Industry #213.",
  "46": "Murray CJL et al. (2022). Global burden of bacterial antimicrobial resistance in 2019. Lancet 399:629-655.",
  "47": "Tang KL et al. (2017). Restricting the use of antibiotics in food-producing animals and its associations with antibiotic resistance. Lancet Planet Health 1:e316-e327.",
  "58": "EFSA (2015). Acrylamide in food. EFSA Journal 13(6):4104; Commission Regulation (EU) 2017/2158; Pelucchi C et al. (2015). Dietary acrylamide and cancer risk: an updated meta-analysis. Int J Cancer 136:2912-2922.",
  "61": "EFSA (2023). Re-evaluation of the risks to public health related to the presence of bisphenol A in foodstuffs. EFSA Journal 21(4):6857; Commission Regulation (EU) 2024/3190 (https://trade.ec.europa.eu/access-to-markets/en/content/eu-prohibition-use-and-trade-bisphenol-20-january-2025); US FDA, Bisphenol A (BPA): Use in Food Contact Application.",
  "64": "EFSA (2016) EFSA Journal 14(5):4426 and (2018) 16(1):5083 on 3-MCPD and glycidyl esters; Commission Regulation (EU) 2020/1322.",
  "65": "EFSA (2008). Polycyclic aromatic hydrocarbons in food. EFSA Journal 724; IARC Monographs Vol. 100F (benzo[a]pyrene).",
  "72": "US FDA (July 2024). Revocation of authorization for use of brominated vegetable oil in food, effective 2 Aug 2024.",
  "73": "IARC Monographs Vol. 73 (potassium bromate, Group 2B); California Food Safety Act, AB 418 (2023), effective 1 Jan 2027.",
  "77": "Baranski M et al. (2014). Higher antioxidant and lower cadmium concentrations and lower incidence of pesticide residues in organically grown crops. Br J Nutr 112:794-811."
 }
};
