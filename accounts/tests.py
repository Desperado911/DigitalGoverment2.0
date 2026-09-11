from django.test import TestCase

from accounts.models import User
from accounts.serializers import MeSerializer


class MeSerializerTest(TestCase):
    def test_serializer_handles_user_without_person(self):
        user = User.objects.create_user(username='no_person', password='secret')

        serializer = MeSerializer(user)
        data = serializer.data

        self.assertIsNone(data['full_name'])
        self.assertIsNone(data['current_status'])
        self.assertIsNone(data['current_status_display'])
