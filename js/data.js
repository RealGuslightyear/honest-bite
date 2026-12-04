// Reference lists used by the scoring engine.
// Levels: "high" = real safety concern (banned somewhere, IARC listed, strong evidence),
// "moderate" = debated / limit intake, "low" = no known concern at normal intake.
// Sources: EFSA re-evaluations, IARC monographs, Southampton study (azo dyes), EU 2022 ban on E171.

export const ADDITIVES = {
  E102: ["Tartrazine", "high", "Azo dye linked to hyperactivity in children; EU requires a warning label."],
  E104: ["Quinoline yellow", "high", "Dye linked to hyperactivity in children; EU warning label."],
  E110: ["Sunset yellow", "high", "Azo dye linked to hyperactivity in children; EU warning label."],
  E122: ["Azorubine", "high", "Azo dye linked to hyperactivity in children; EU warning label."],
  E123: ["Amaranth", "high", "Dye banned in the USA."],
  E124: ["Ponceau 4R", "high", "Azo dye linked to hyperactivity in children; EU warning label."],
  E127: ["Erythrosine", "high", "Dye affecting the thyroid; banned in US foods from 2027."],
  E128: ["Red 2G", "high", "Dye withdrawn in the EU over cancer concerns."],
  E129: ["Allura red", "high", "Azo dye linked to hyperactivity in children; EU warning label."],
  E171: ["Titanium dioxide", "high", "Banned in EU food since 2022; possible DNA damage."],
  E173: ["Aluminium", "high", "Aluminium accumulates in the body."],
  E249: ["Potassium nitrite", "high", "Forms nitrosamines; processed meat is an IARC group 1 carcinogen."],
  E250: ["Sodium nitrite", "high", "Forms nitrosamines; processed meat is an IARC group 1 carcinogen."],
  E251: ["Sodium nitrate", "high", "Converts to nitrite; linked to colorectal cancer risk."],
  E252: ["Potassium nitrate", "high", "Converts to nitrite; linked to colorectal cancer risk."],
  E284: ["Boric acid", "high", "Toxic to reproduction."],
  E285: ["Sodium tetraborate", "high", "Toxic to reproduction."],
  E319: ["TBHQ", "high", "Synthetic antioxidant with immune system concerns."],
  E320: ["BHA", "high", "IARC possible carcinogen (group 2B); suspected hormone disruptor."],
  E321: ["BHT", "high", "Suspected hormone disruptor."],
  E924: ["Potassium bromate", "high", "IARC possible carcinogen; banned in the EU."],
  E950: ["Acesulfame K", "moderate", "Artificial sweetener; effects on gut bacteria under study."],
  E951: ["Aspartame", "moderate", "IARC possible carcinogen (group 2B, 2023)."],
  E952: ["Cyclamate", "moderate", "Artificial sweetener, banned in the USA."],
  E954: ["Saccharin", "moderate", "Artificial sweetener."],
  E955: ["Sucralose", "moderate", "Artificial sweetener; breakdown products under study."],
  E961: ["Neotame", "moderate", "Artificial sweetener."],
  E962: ["Aspartame-acesulfame salt", "moderate", "Artificial sweetener."],
  E132: ["Indigotine", "moderate", "Synthetic dye."],
  E133: ["Brilliant blue", "moderate", "Synthetic dye."],
  E142: ["Green S", "moderate", "Synthetic dye."],
  E150C: ["Ammonia caramel", "moderate", "May contain 4-MEI, a possible carcinogen."],
  E150D: ["Sulphite ammonia caramel", "moderate", "May contain 4-MEI, a possible carcinogen."],
  E151: ["Brilliant black", "moderate", "Synthetic azo dye."],
  E155: ["Brown HT", "moderate", "Synthetic azo dye."],
  E210: ["Benzoic acid", "moderate", "Can form benzene with vitamin C."],
  E211: ["Sodium benzoate", "moderate", "Can form benzene with vitamin C; linked to hyperactivity."],
  E212: ["Potassium benzoate", "moderate", "Can form benzene with vitamin C."],
  E220: ["Sulphur dioxide", "moderate", "Sulphites can trigger asthma and intolerance."],
  E221: ["Sodium sulphite", "moderate", "Sulphites can trigger asthma and intolerance."],
  E222: ["Sodium bisulphite", "moderate", "Sulphites can trigger asthma and intolerance."],
  E223: ["Sodium metabisulphite", "moderate", "Sulphites can trigger asthma and intolerance."],
  E224: ["Potassium metabisulphite", "moderate", "Sulphites can trigger asthma and intolerance."],
  E226: ["Calcium sulphite", "moderate", "Sulphites can trigger asthma and intolerance."],
  E228: ["Potassium bisulphite", "moderate", "Sulphites can trigger asthma and intolerance."],
  E338: ["Phosphoric acid", "moderate", "High phosphate intake linked to heart and kidney risk."],
  E339: ["Sodium phosphates", "moderate", "High phosphate intake linked to heart and kidney risk."],
  E340: ["Potassium phosphates", "moderate", "High phosphate intake linked to heart and kidney risk."],
  E341: ["Calcium phosphates", "moderate", "High phosphate intake linked to heart and kidney risk."],
  E385: ["Calcium disodium EDTA", "moderate", "Chelating agent; limit intake."],
  E407: ["Carrageenan", "moderate", "May inflame the gut."],
  E407A: ["Processed eucheuma seaweed", "moderate", "May inflame the gut."],
  E433: ["Polysorbate 80", "moderate", "Emulsifier that may disturb gut bacteria."],
  E450: ["Diphosphates", "moderate", "High phosphate intake linked to heart and kidney risk."],
  E451: ["Triphosphates", "moderate", "High phosphate intake linked to heart and kidney risk."],
  E452: ["Polyphosphates", "moderate", "High phosphate intake linked to heart and kidney risk."],
  E466: ["Carboxymethyl cellulose", "moderate", "Emulsifier that may disturb gut bacteria."],
  E471: ["Mono- and diglycerides of fatty acids", "moderate", "Emulsifier linked to heart risk in a 2023 study."],
  E472E: ["DATEM", "moderate", "Emulsifier under study."],
  E481: ["Sodium stearoyl lactylate", "moderate", "Emulsifier under study."],
  E482: ["Calcium stearoyl lactylate", "moderate", "Emulsifier under study."],
  E621: ["Monosodium glutamate", "low", "Flavour enhancer; some people report sensitivity."],
  E635: ["Sodium ribonucleotides", "moderate", "Flavour enhancer; may cause rashes."],
};

// Matching: keywords of 5+ letters match any word starting with them; shorter ones match the word or its plural.
// Names for common additives with no known concern at normal intake (shown in grey).
export const LOW_NAMES = {
  E100: "Curcumin", E101: "Riboflavin", E120: "Carmine", E140: "Chlorophylls", E141: "Copper chlorophylls",
  E160A: "Carotenes", E160B: "Annatto", E160C: "Paprika extract", E162: "Beetroot red", E163: "Anthocyanins",
  E170: "Calcium carbonate", E200: "Sorbic acid", E202: "Potassium sorbate", E260: "Acetic acid", E262: "Sodium acetates",
  E270: "Lactic acid", E290: "Carbon dioxide", E296: "Malic acid", E300: "Ascorbic acid (vitamin C)", E301: "Sodium ascorbate",
  E306: "Tocopherols (vitamin E)", E307: "Alpha-tocopherol", E322: "Lecithins", E325: "Sodium lactate", E327: "Calcium lactate",
  E330: "Citric acid", E331: "Sodium citrates", E332: "Potassium citrates", E333: "Calcium citrates", E334: "Tartaric acid",
  E392: "Rosemary extract", E401: "Sodium alginate", E406: "Agar", E410: "Locust bean gum", E412: "Guar gum",
  E414: "Gum arabic", E415: "Xanthan gum", E418: "Gellan gum", E420: "Sorbitol", E422: "Glycerol", E440: "Pectins",
  E460: "Cellulose", E461: "Methyl cellulose", E464: "Hydroxypropyl methyl cellulose", E472A: "Acetic acid esters of mono- and diglycerides",
  E472B: "Lactic acid esters of mono- and diglycerides", E472C: "Citric acid esters of mono- and diglycerides", E476: "Polyglycerol polyricinoleate",
  E500: "Sodium carbonates", E501: "Potassium carbonates", E503: "Ammonium carbonates", E504: "Magnesium carbonates",
  E509: "Calcium chloride", E516: "Calcium sulphate", E524: "Sodium hydroxide", E551: "Silicon dioxide", E570: "Fatty acids",
  E575: "Glucono-delta-lactone", E627: "Disodium guanylate", E631: "Disodium inosinate", E941: "Nitrogen", E948: "Oxygen",
  E960: "Steviol glycosides (stevia)", E965: "Maltitol", E967: "Xylitol", E968: "Erythritol", E1400: "Dextrin",
  E1404: "Oxidised starch", E1412: "Distarch phosphate", E1414: "Acetylated distarch phosphate", E1420: "Acetylated starch",
  E1422: "Acetylated distarch adipate", E1442: "Hydroxypropyl distarch phosphate", E1450: "Starch sodium octenyl succinate",
};

// Food types with high / low pesticide residue (EU EFSA reports, US EWG "Dirty Dozen / Clean Fifteen").
export const PESTICIDE_HIGH = [
  "strawberr", "spinach", "kale", "collard", "grape", "raisin", "apple", "peach", "nectarine",
  "pear", "cherr", "pepper", "chili", "celery", "tomato", "blueberr", "lettuce",
  "rocket", "tea", "goji", "raspberr", "currant", "mandarin", "citrus", "orange", "lemon", "oat", "wheat",
];
export const PESTICIDE_LOW = [
  "avocado", "corn", "pineapple", "onion", "papaya", "pea", "asparagus", "melon", "kiwi", "cabbage",
  "mushroom", "mango", "watermelon", "carrot", "water", "salt", "sugar", "honey",
];

export const ORGANIC_RE = /organic|(^|:)bio($|-)|agriculture-biologique|biologico|biologique|demeter|bioland|naturland|eu-ecolabel-organic|soil-association|ab-agriculture/;

export const ALLERGENS = [
  ["gluten", "Gluten"], ["milk", "Milk"], ["eggs", "Eggs"], ["nuts", "Tree nuts"], ["peanuts", "Peanuts"],
  ["soybeans", "Soy"], ["fish", "Fish"], ["crustaceans", "Crustaceans"], ["molluscs", "Molluscs"],
  ["celery", "Celery"], ["mustard", "Mustard"], ["sesame-seeds", "Sesame"],
  ["sulphur-dioxide-and-sulphites", "Sulphites"], ["lupin", "Lupin"],
];

// Child-sensitive additives (Southampton six + sweeteners + caffeine handled in scoring).
export const KIDS_AVOID = ["E102", "E104", "E110", "E122", "E124", "E129", "E211", "E950", "E951", "E955"];
