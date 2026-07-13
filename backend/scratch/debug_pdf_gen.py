import os
import django
import sys

# Setup django
sys.path.append('c:/Users/Vimala/Desktop/qmap_app/backend')
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from context_audit.models import AuditSlot
from django.template.loader import render_to_string
from xhtml2pdf import pisa
from io import BytesIO

def test_pdf_gen(slot_id):
    try:
        slot = AuditSlot.objects.get(id=slot_id)
        print(f"Testing for slot: {slot.unit_name}")
        
        # Mock data
        exec_data = slot.execution_data or {}
        rows = exec_data.get('checklistRows', [])
        stats = {
            "NC": 0,
            "Observation": 0,
            "OFI": 0,
            "Compliance": 0
        }
        
        grouped_rows = {}
        for r in rows:
            if r.get('finding'):
                dept = r.get('deptName') or r.get('ownerDept') or 'General / Project-Wide'
                if dept not in grouped_rows:
                    grouped_rows[dept] = []
                grouped_rows[dept].append(r)

        context = {
            'audit': slot,
            'meta': {
                'project_head': 'Test Head', 
                'hod_name': 'Test HOD', 
                'ai_summary': {'Summary_Intro': 'Test Summary', 'Conclusion': 'Test Conclusion'},
                'execution_summary_text': 'Test Exec Summary',
                'document_number': 'DOC-001',
                'date_of_report': '2026-05-05'
            },
            'charts': {'pie_chart': 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'bar_chart': 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='},
            'profiles': {},
            'stats': stats,
            'grouped_rows': grouped_rows,
            'rows': rows,
            'is_internal': ' — ' in (slot.unit_name or ''),
        }
        
        with open('debug_output.txt', 'w') as f:
            f.write("Testing for slot: " + str(slot.unit_name) + "\n")
            f.write("Rendering template...\n")
            try:
                html_string = render_to_string('context_audit/report_template.html', context)
                f.write("Template rendered successfully.\n")
            except Exception as e:
                f.write(f"Template rendering failed: {str(e)}\n")
                import traceback
                f.write(traceback.format_exc())
                return
            
            f.write("Generating PDF...\n")
            pdf_file = BytesIO()
            pisa_status = pisa.CreatePDF(html_string, dest=pdf_file)
            
            if pisa_status.err:
                f.write(f"PDF Generation failed with error code: {pisa_status.err}\n")
            else:
                f.write("PDF Generated successfully.\n")
            
    except Exception as e:
        print(f"An error occurred: {str(e)}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    test_pdf_gen(227)
