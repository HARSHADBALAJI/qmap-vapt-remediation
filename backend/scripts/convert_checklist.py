import sys
import json

# Pasted data from prompt (first parts shown)
raw_text = r"""Par.	Paragraph Title	Clause No.	Clause Title	Description	Current Evidence	Finding	Owner/ Department	Area of Finding	Applicable documents	Impact	Likelihood	Risk Rating	Compliance	Action	Action Status	Question	References	Evidence	Self Assessment	Closure Date	Documented information	shall
4	Context of the organization	4.1	Understanding the organization and its context	The organization shall determine external and internal issues that are relevant to its purpose and its strategic direction and that affect its ability to achieve the intended result(s) of its quality management system.		Observation	Quality			Critical	Almost Certain	#REF!	No	 		Has the organization determined external and internal issues, relevant to its purpose and its strategic direction, that affect its ability to achieve the intended results?					FALSE	TRUE
4	Context of the organization	4.1	Understanding the organization and its context	The organization shall monitor and review information about these external and internal issues.		Observation	Execution -Pavements						Yes			Is the organization monitoring and reviewing information about external and internal issues?					FALSE	TRUE
4	Context of the organization	4.2	Understanding the needs and expectations of interested parties	"Due to their effect or potential effect on the organization’s ability to consistently provide products and services that meet customer and applicable statutory and regulatory requirements, the organization shall determine:
a) the interested parties that are relevant to the quality management system;
b) the requirements of these interested parties that are relevant to the quality management system."		Opportunities for Improvement	Execution -Structures						Yes			"Has the organization determined:
a) the interested parties that are relevant to the quality management system;
b) the requirements of these interested parties that are relevant to the quality management system.

N.B.: Interested parties are those that have effects or potential effects on the organization’s ability to consistently provide products and services that meet customer and applicable statutory and regulatory requirements (e.g. suppliers, subcontractors, service providers)."					FALSE	TRUE
4	Context of the organization	4.2	Understanding the needs and expectations of interested parties	The organization shall monitor and review information about these interested parties and their relevant requirements.		Compliance	Stores						N/A			Does the organization monitor and review information about interested parties and their relevant requirements?					FALSE	TRUE
4	Context of the organization	4.3	Determining the scope of the quality management system	The organization shall determine the boundaries and applicability of the quality management system to establish its scope.		Nonconformity	IR		LT-TI-RBF-SBG-SCM-DOC-QM-HOF-PRO-001-0, 24/11/2023				Yes			Has the organization determined the boundaries and applicability of the quality management system to establish its scope?					FALSE	TRUE
4	Context of the organization	4.3	Determining the scope of the quality management system	"When determining this scope, the organization shall consider:
a) the external and internal issues referred to in 4.1;
b) the requirements of relevant interested parties referred to in 4.2;
c) the products and services of the organization."		Observation	ISD						Yes			"Has the organization considered the following, when determining the QMS scope:
a) the external and internal issues referred to in 4.1;
b) the requirements of relevant interested parties referred to in 4.2;
c) the products and services of the organization."	"4.1: The organization shall monitor and review information about these external and internal issues.

4.2: Due to their effect or potential effect on the organization’s ability to consistently provide products and services that meet customer and applicable statutory and regulatory requirements, the organization shall determine:
a) the interested parties that are relevant to the quality management system;
b) the requirements of these interested parties that are relevant to the quality management system.
The organization shall monitor and review information about these interested parties and their relevant requirements."				FALSE	TRUE
4	Context of the organization	4.3	Determining the scope of the quality management system	The organization shall apply all the requirements of this International Standard if they are applicable within the determined scope of its quality management system.		Compliance	Quality						No			Has the organization applied or applies all the requirements of this International Standard if they are applicable within the determined scope of its quality management system?					FALSE	TRUE
4	Context of the organization	4.3	Determining the scope of the quality management system	The scope of the organization’s quality management system shall be available and be maintained as documented information.		Compliance	Execution -Pavements		LT-TI-RBF-SBG-SCM-DOC-QM-HOF-PRO-001-0, 24/11/2023				No			Is the scope of the organization’s quality management system available and maintained as documented information?					TRUE	TRUE
4	Context of the organization	4.3	Determining the scope of the quality management system	The scope shall state the types of products and services covered, and provide justification for any requirement of this International Standard that the organization determines is not applicable to the scope of its quality management system.		Observation	Execution -Structures		LT-TI-RBF-SBG-SCM-DOC-QM-HOF-PRO-001-0, 24/11/2023				Yes			Does the scope state the types of products and services covered, and provide justification for any requirement of this International Standard that the organization determines is not applicable to the scope of its quality management system?					FALSE	TRUE
4	Context of the organization	4.4.1	Quality management system and its processes	The organization shall establish, implement, maintain and continually improve a quality management system, including the processes needed and their interactions, in accordance with the requirements of this International Standard.		Nonconformity	Stores						Yes			"Has the organization established and implemented a quality management system, including the processes needed and their interactions, in accordance with the requirements of this International Standard?
Is the QMS being maintained and continually improved?"					FALSE	TRUE
4	Context of the organization	4.4.1	Quality management system and its processes	The organization shall determine the processes needed for the quality management system and their application throughout the organization, 		Compliance	IR						Yes			Has the organization determined the processes needed for the quality management system and their application throughout the organization?					FALSE	TRUE
"""

lines = raw_text.strip().split("\n")
header = lines[0].split("\t")
data = []

import csv
import io

f = io.StringIO(raw_text)
reader = csv.DictReader(f, delimiter='\t')

for row in reader:
    data.append({
        "par": row.get("Par.", ""),
        "paragraphTitle": row.get("Paragraph Title", ""),
        "clauseNo": row.get("Clause No.", ""),
        "clauseTitle": row.get("Clause Title", ""),
        "description": row.get("Description", "").strip('"'),
        "finding": row.get("Finding", ""),
        "ownerDept": row.get("Owner/ Department", ""),
        "areaOfFinding": row.get("Area of Finding", ""),
        "applicableDocs": row.get("Applicable documents", ""),
        "impact": row.get("Impact", ""),
        "likelihood": row.get("Likelihood", ""),
        "riskRating": row.get("Risk Rating", ""),
        "compliance": row.get("Compliance", ""),
        "question": row.get("Question", "").strip('"'),
        "references": row.get("References", "").strip('"'),
        "docInfo": row.get("Documented information", ""),
        "shall": row.get("shall", ""),
        "evidence": "", "action": "", "actionStatus": "", "closureDate": ""
    })

js_content = "export const iso9001Checklist = " + json.dumps(data, indent=2) + ";"
with open(r'c:\Users\Vimala\Desktop\qmap_app 5\qmap_app\qmap_app\src\data\iso9001Checklist.js', 'w', encoding='utf-8') as fs:
    fs.write(js_content)

print("Checklist JS file updated successfully.")
