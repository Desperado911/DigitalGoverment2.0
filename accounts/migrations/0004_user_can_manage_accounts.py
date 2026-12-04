from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('accounts', '0003_user_auth_version')]
    operations = [migrations.AddField(
        model_name='user', name='can_manage_accounts',
        field=models.BooleanField(default=False, verbose_name='Управляет доступами сотрудников'),
    )]
