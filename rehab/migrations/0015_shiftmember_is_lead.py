from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('rehab', '0014_merge_functions_and_planning')]
    operations = [
        migrations.AddField(
            model_name='shiftmember', name='is_lead',
            field=models.BooleanField(default=False, verbose_name='Старший смены'),
        ),
    ]
