import uuid
from django.db import migrations, models


def assign_keys(apps, schema_editor):
    Member = apps.get_model('rehab', 'ShiftMember')
    for member in Member.objects.using(schema_editor.connection.alias).all().iterator():
        member.member_key = uuid.uuid4()
        member.save(using=schema_editor.connection.alias, update_fields=['member_key'])


class Migration(migrations.Migration):
    dependencies = [('rehab', '0012_seed_three_shifts')]
    operations = [
        migrations.AddField(model_name='shiftmember', name='member_key', field=models.UUIDField(null=True, editable=False, db_index=True)),
        migrations.RunPython(assign_keys, migrations.RunPython.noop),
        migrations.AlterField(model_name='shiftmember', name='member_key', field=models.UUIDField(default=uuid.uuid4, editable=False, db_index=True)),
    ]
