/* Explicit short names for the exam views (mock, timed round), where the default (the part of the option text before the first colon
   or " → ") is missing or unfair. Key: "<question id>:<step index>:<option index>" (0-based) → [English, Hebrew]. */
module.exports = {
  'T3-BRADY-CAVB78:0:1': ['2:1 AV block', 'חסם AV 2:1'],
  'T1-BRADY-RATE:0:2': ['2:1 AV block', 'חסם AV 2:1'],
  'T1-BRADY-MOBITZ1:0:3': ['2:1 AV block', 'חסם AV 2:1'],
  'T1-BRADY-MOBITZ2:0:3': ['2:1 AV block', 'חסם AV 2:1'],
  'T1-BRADY-21:0:0': ['2:1 AV block', 'חסם AV 2:1'],
  'T1-BRADY-CAVB:0:1': ['2:1 AV block', 'חסם AV 2:1'],
  'T1-CHAMB-LAE:0:3': ['2:1 AV block', 'חסם AV 2:1'],
  'E-BRADY-AVB1-LOOK:0:2': ['2:1 AV block', 'חסם AV 2:1'],
  'E-TACHY-AF-STROKE:0:0': ['Rate control + anticoagulation', 'בקרת קצב + נוגדי קרישה'],
  'E-TACHY-AF-STROKE:0:1': ['Rate control only', 'בקרת קצב בלבד'],
  'E-TACHY-AF-STROKE:0:2': ['Adenosine', 'אדנוזין'],
  'E-TACHY-AF-STROKE:0:3': ['Vagal manoeuvre', 'תמרון ואגלי'],
  'E-TACHY-PAC-MEASURE:0:0': ['Shorter than 2 normal R–R', 'קצר מ-2 מרווחי R–R תקינים'],
  'E-TACHY-PAC-MEASURE:0:1': ['Exactly 2 normal R–R', 'בדיוק 2 מרווחי R–R תקינים'],
  'E-TACHY-PAC-MEASURE:0:2': ['QRS wider than 120 ms', 'QRS רחב מ-120 ms'],
  'E-TACHY-PAC-MEASURE:0:3': ['Next sinus P missing', 'P סינוסי הבא חסר'],
  'E-TACHY-VT-WIDE:0:0': ['Monomorphic VT', 'VT מונומורפי']
};
