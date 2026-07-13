from django.apps import AppConfig


class ContextAuditConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'context_audit'

    def ready(self):
        import context_audit.signals
