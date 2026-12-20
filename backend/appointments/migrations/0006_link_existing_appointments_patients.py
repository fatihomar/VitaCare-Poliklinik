from django.db import migrations


def link_existing_appointments_to_patients(apps, schema_editor):
    Appointment = apps.get_model('appointments', 'Appointment')
    User = apps.get_model('accounts', 'User')

    name_to_user_ids = {}
    for user in User.objects.filter(role='patient').only('id', 'first_name', 'last_name'):
        full_name = f"{user.first_name} {user.last_name}".strip().lower()
        if full_name:
            name_to_user_ids.setdefault(full_name, []).append(user.id)

    for appointment in Appointment.objects.filter(patient__isnull=True):
        key = (appointment.patient_name or '').strip().lower()
        matches = name_to_user_ids.get(key, [])
        # Only link when there is an unambiguous 1-to-1 exact match
        if len(matches) == 1:
            appointment.patient_id = matches[0]
            appointment.save(update_fields=['patient'])


def reverse_link_existing_appointments(apps, schema_editor):
    # Keep existing links intact or clear safely if rolling back 0006
    Appointment = apps.get_model('appointments', 'Appointment')
    Appointment.objects.update(patient=None)


class Migration(migrations.Migration):

    dependencies = [
        ('appointments', '0005_appointment_notes_appointment_patient_and_more'),
        ('accounts', '0002_user_role_doctorprofile'),
    ]

    operations = [
        migrations.RunPython(
            link_existing_appointments_to_patients,
            reverse_link_existing_appointments,
        ),
    ]
