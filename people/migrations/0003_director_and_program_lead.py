from django.db import migrations, models

CHOICES = [
    ('resident', 'Резидент'), ('volunteer', 'Волонтёр'), ('intern', 'Интерн'),
    ('consultant', 'Консультант'), ('senior_consultant', 'Старший консультант'),
    ('chief', 'Начальник'), ('director', 'Директор'),
    ('program_lead', 'Руководитель программы'), ('admin', 'Админ'),
]


class Migration(migrations.Migration):
    dependencies = [('people', '0002_person_id_number_person_iin')]
    operations = [
        migrations.AlterField(model_name='person', name='current_status', field=models.CharField(
            choices=CHOICES, default='resident', max_length=32,
            help_text='Заполняется автоматически из истории статусов, вручную не менять.', verbose_name='Текущий статус',
        )),
        migrations.AlterField(model_name='statushistory', name='status', field=models.CharField(
            choices=CHOICES, max_length=32, verbose_name='Статус',
        )),
    ]
