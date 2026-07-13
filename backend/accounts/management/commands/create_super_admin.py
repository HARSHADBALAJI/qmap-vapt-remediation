from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from accounts.models import UserProfile

# ADDED FOR SUPER ADMIN MODULE
class Command(BaseCommand):
    help = 'Creates the initial Super Admin user for QMAP'

    def handle(self, *args, **options):
        email = "admin@qmap.com"
        password = "Admin@123"
        full_name = "System Administrator"

        if User.objects.filter(email=email).exists():
            self.stdout.write(self.style.WARNING(
                f"Super Admin already exists: {email}"
            ))
            return

        user = User.objects.create_user(
            username=email,
            email=email,
            password=password,
            is_active=True
        )
        UserProfile.objects.create(
            user=user,
            role="Super Admin",
            full_name=full_name
        )

        self.stdout.write(self.style.SUCCESS(
            f"Super Admin created successfully:\n"
            f"  Email:    {email}\n"
            f"  Password: {password}\n"
            f"  Role:     Super Admin\n"
            f"  Name:     {full_name}"
        ))
