import openpyxl
import json

file_path = r"C:\Users\Vimala\Desktop\qmap_app 5\Audit Checklist - Site (1).xlsx"
wb = openpyxl.load_workbook(file_path, data_only=True)
sheet = wb.active

data = []
# Assuming header is on row 1
for row_idx, row in enumerate(sheet.iter_rows(values_only=True), start=1):
    if row_idx == 1:
        headers = row
        continue
    
    # Just grab relevant columns
    # 0: Par, 1: Paragraph Title, 2: Clause No, 3: Clause Title, 4: Description
    # 5: Current Evidence, 6: Finding, 7: Owner, 8: Area, 9: Applicable docs
    # 10: Impact, 11: Likelihood, 12: Risk Rating, 13: Compliance, 14: Action
    # 15: Action Status, 16: Question, 17: References, 18: Evidence, 19: Self Assessment
    # 20: Closure Date, 21: Documented info, 22: shall
    
    par = str(row[0]) if row[0] is not None else ""
    if not par or par.strip() == "":
        continue
        
    data.append({
        "id": row_idx,
        "par": par,
        "paragraphTitle": str(row[1]) if row[1] is not None else "",
        "clauseNo": str(row[2]) if row[2] is not None else "",
        "clauseTitle": str(row[3]) if row[3] is not None else "",
        "description": str(row[4]) if row[4] is not None else "",
        "currentEvidence": str(row[5]) if row[5] is not None else "",
        "finding": str(row[6]) if row[6] is not None else "",
        "ownerDept": str(row[7]) if row[7] is not None else "",
        "areaOfFinding": str(row[8]) if row[8] is not None else "",
        "applicableDocs": str(row[9]) if row[9] is not None else "",
        "impact": str(row[10]) if row[10] is not None else "",
        "likelihood": str(row[11]) if row[11] is not None else "",
        "riskRating": str(row[12]) if row[12] is not None else "",
        "compliance": str(row[13]) if row[13] is not None else "",
        "question": str(row[16]) if row[16] is not None else "",
        "references": str(row[17]) if row[17] is not None else "",
        "docInfo": str(row[21]) if row[21] is not None else "",
        "shall": str(row[22]) if row[22] is not None else "",
        "action": "",
        "actionStatus": "",
        "evidence": "",
        "closureDate": ""
    })

js_content = "export const iso9001Checklist = " + json.dumps(data, indent=2) + ";\n"
out_path = r"c:\Users\Vimala\Desktop\qmap_app 5\qmap_app\qmap_app\src\data\iso9001Checklist.js"
with open(out_path, "w", encoding="utf-8") as f:
    f.write(js_content)

print(f"Successfully processed {len(data)} rows.")
