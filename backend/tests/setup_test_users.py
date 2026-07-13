import django, os, sys
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
sys.path.append('.')
django.setup()
from django.contrib.auth.models import User
from accounts.models import UserProfile
from context_audit.models import BusinessUnit, Department, ProjectAssignment

def create_user(email, password, role, full_name=''):
    if User.objects.filter(email=email).exists():
        u = User.objects.get(email=email)
        print(f'  EXISTS: {email}')
        return u
    u = User.objects.create_user(username=email, email=email, password=password)
    UserProfile.objects.create(user=u, role=role, full_name=full_name or email.split('@')[0])
    print(f'  CREATED: {email} as {role}')
    return u

print('=== Creating Users ===')
create_user('mahsrc6qamanager@gmail.com', 'Mahsrc6qamanager@123', 'Internal QA Manager', 'MAHSR C-6 QA Manager')
create_user('mabpqamanager@gmail.com', 'Mabpqamanager@123', 'Internal QA Manager', 'MABP QA Manager')
create_user('sigsqamanager@gmail.com', 'Sigsqamanager@123', 'Internal QA Manager', 'SIGS QA Manager')
create_user('auditoruser1@gmail.com', 'Auditor@123', 'Auditor', 'Lead Auditor')
create_user('auditoruser2@gmail.com', 'Auditor@123', 'Auditor', 'Support Auditor')
create_user('auditoruser3@gmail.com', 'Auditor@123', 'Auditor', 'Auditor 3')
create_user('mahsrc6planninghod@gmail.com', 'Mahsrc6planninghod@123', 'Auditee', 'Planning HOD')
create_user('mahsrc6planningcoordinator@gmail.com', 'Mahsrc6planningcoordinator@123', 'Auditee', 'Planning Coordinator')
create_user('mahsrc6storeshod@gmail.com', 'Mahsrc6storeshod@123', 'Auditee', 'Stores HOD')
create_user('mahsrc6storescoordinator@gmail.com', 'Mahsrc6storescoordinator@123', 'Auditee', 'Stores Coordinator')
create_user('mahsrc6pm@gmail.com', 'Mahsrc6pm@123', 'Auditee', 'MAHSR C-6 PM')
create_user('hqqamanageruser@gmail.com', 'Hqqamanager@123', 'HQ QA Manager', 'HQ QA Manager')
create_user('digitalhod@gmail.com', 'Digitalhod@123', 'Auditee', 'Digital HOD')
create_user('digitalcoordinator@gmail.com', 'Digitalcoordinator@123', 'Auditee', 'Digital Coordinator')

print()
print('=== Seeding ProjectAssignments ===')
def assign(user_email, unit_name, dept_name, role):
    user = User.objects.filter(email=user_email).first()
    if not user:
        print(f'  SKIP: user {user_email} not found')
        return
    unit = BusinessUnit.objects.filter(name=unit_name).first() if unit_name else None
    dept = Department.objects.filter(name=dept_name).first() if dept_name else None
    obj, created = ProjectAssignment.objects.get_or_create(user=user, unit=unit, department=dept, role=role)
    print(f'  {"CREATED" if created else "EXISTS"}: {user_email} -> {role} @ {unit_name}/{dept_name}')

assign('mahsrc6qamanager@gmail.com', 'MAHSR C-6', None, 'internal_qa_manager')
assign('mabpqamanager@gmail.com', 'MABP', None, 'internal_qa_manager')
assign('sigsqamanager@gmail.com', 'SIGS', None, 'internal_qa_manager')
assign('mahsrc6pm@gmail.com', 'MAHSR C-6', None, 'project_manager')
assign('mahsrc6qamanager@gmail.com', 'MAHSR C-6', None, 'qms_coordinator')
assign('mahsrc6planninghod@gmail.com', 'MAHSR C-6', 'Planning', 'hod')
assign('mahsrc6planningcoordinator@gmail.com', 'MAHSR C-6', 'Planning', 'coordinator')
assign('mahsrc6storeshod@gmail.com', 'MAHSR C-6', 'Stores', 'hod')
assign('mahsrc6storescoordinator@gmail.com', 'MAHSR C-6', 'Stores', 'coordinator')

# Also add assignments for HQ users
assign('digitalhod@gmail.com', 'Digital', None, 'hq_hod')
assign('digitalcoordinator@gmail.com', 'Digital', None, 'hq_coordinator')

print()
print('=== Final User Summary ===')
for u in User.objects.all().order_by('id'):
    profile = u.profile if hasattr(u, 'profile') else None
    role = profile.role if profile else 'NO PROFILE'
    print(f'{u.id:3d} | {u.email:45s} | {role}')
