from datetime import date
from django.db import migrations


def seed_shifts(apps, schema_editor):
    Member = apps.get_model('rehab', 'ShiftMember')
    groups = {
        1: [('Ардак', 'консультант'), ('Шарипхан', 'интерн'), ('Мустафа', 'волонтер'), ('Жасулан', 'волонтер'), ('Жалгас', 'волонтер'), ('Аслан', 'интерн')],
        2: [('Серик', 'волонтер'), ('Мияз', 'волонтер'), ('Антон', 'волонтер'), ('Абай', 'интерн'), ('Жандос', 'волонтер'), ('Манас', 'интерн')],
        3: [('Валера', 'интерн'), ('Микаэль', 'интерн'), ('Владимир', 'волонтер'), ('Жармухан', 'интерн'), ('Данияр', 'волонтер'), ('Батырхан', 'волонтер')],
    }
    for shift, roster in groups.items():
        for full_name, role in roster:
            Member.objects.get_or_create(full_name=full_name, shift=shift, start_date=date(2026, 11, 1), defaults={'role': role})


class Migration(migrations.Migration):
    dependencies = [('rehab', '0011_dutyday_shiftmember_dutyexception_weeklydynamics')]
    operations = [migrations.RunPython(seed_shifts, migrations.RunPython.noop)]
