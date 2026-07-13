import os, django, sys

sys.path.append(os.getcwd())
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'qmap_backend.settings')
django.setup()

from django.contrib.auth.models import User
from context_audit.models import BusinessUnit, Department, ProjectAssignment

INTERNAL_QA_MANAGER_CHART = {
    "MABP": "mabpqamanager@gmail.com",
    "MAHSR C-6": "mahsrc6qamanager@gmail.com",
    "SIGS": "sigsqamanager@gmail.com",
}

HO_USER_CHART = {
    "Digital": {
        "HOD": "digitalhod@gmail.com",
        "COORDINATOR": "digitalcoordinator@gmail.com",
    },
}

HQ_PROJECT_CHART = {
    "MAHSR C-6": {
        "PROJECT_MANAGER": "mahsrc6pm@gmail.com",
        "QMS_COORDINATOR": "mahsrc6qamanager@gmail.com",
    },
    "MABP": {
        "PROJECT_MANAGER": "mabppm@gmail.com",
        "QMS_COORDINATOR": "mabpqamanager@gmail.com",
    },
    "SIGS": {
        "PROJECT_MANAGER": "sigspm@gmail.com",
        "QMS_COORDINATOR": "sigsqamanager@gmail.com",
    },
}

DEPT_USER_CHART = {
    "MAHSR C-6": {
        "Planning": {
            "HOD": "mahsrc6planninghod@gmail.com",
            "COORDINATOR": "mahsrc6planningcoordinator@gmail.com",
        },
        "Stores": {
            "HOD": "mahsrc6storeshod@gmail.com",
            "COORDINATOR": "mahsrc6storescoordinator@gmail.com",
        },
    },
    "MABP": {
        "Planning": {
            "HOD": "mabpplanninghod@gmail.com",
            "COORDINATOR": "mabpplanningcoordinator@gmail.com",
        },
        "Stores": {
            "HOD": "mabpstoreshod@gmail.com",
            "COORDINATOR": "mabpstorescoordinator@gmail.com",
        },
    },
    "SIGS": {
        "Planning": {
            "HOD": "sigsplanninghod@gmail.com",
            "COORDINATOR": "sigsplanningcoordinator@gmail.com",
        },
        "Stores": {
            "HOD": "sigsstoreshod@gmail.com",
            "COORDINATOR": "sigsstorescoodinator@gmail.com",
        },
    },
}

def get_user(email):
    user = User.objects.filter(email__iexact=email).first()
    if not user:
        print(f"  WARNING: User '{email}' not found - skipping")
    return user

def get_unit(name, unit_type='project'):
    return BusinessUnit.objects.filter(name__iexact=name).first()

def get_dept(name):
    return Department.objects.filter(name__iexact=name).first()

def create_assignment(user, unit, dept, role):
    if not user:
        return
    obj, created = ProjectAssignment.objects.get_or_create(
        user=user,
        unit=unit,
        department=dept,
        role=role,
    )
    if created:
        print(f"  Created: {user.email} -> {role} @ {unit.name if unit else 'Global'}")
    else:
        print(f"  Exists: {user.email} -> {role} @ {unit.name if unit else 'Global'}")

def seed():
    print("Seeding Internal QA Managers...")
    for proj, email in INTERNAL_QA_MANAGER_CHART.items():
        user = get_user(email)
        unit = get_unit(proj, 'project')
        create_assignment(user, unit, None, 'internal_qa_manager')

    print("\nSeeding HQ Function Users...")
    for func, roles in HO_USER_CHART.items():
        unit = get_unit(func, 'hq_function')
        for role_key, email in roles.items():
            role = 'hq_hod' if role_key == 'HOD' else 'hq_coordinator'
            user = get_user(email)
            create_assignment(user, unit, None, role)

    print("\nSeeding HQ Project Users...")
    for proj, roles in HQ_PROJECT_CHART.items():
        unit = get_unit(proj, 'project')
        for role_key, email in roles.items():
            role = 'project_manager' if role_key == 'PROJECT_MANAGER' else 'qms_coordinator'
            user = get_user(email)
            create_assignment(user, unit, None, role)

    print("\nSeeding Department Users...")
    for proj, depts in DEPT_USER_CHART.items():
        unit = get_unit(proj, 'project')
        for dept_name, roles in depts.items():
            dept = get_dept(dept_name)
            for role_key, email in roles.items():
                role = 'hod' if role_key == 'HOD' else 'coordinator'
                user = get_user(email)
                create_assignment(user, unit, dept, role)

    print("\nDone seeding assignments!")

if __name__ == '__main__':
    seed()
