'use client';

import ProfileForm from '@/components/profile/ProfileForm';
import StudentPage from '@/components/v2student/legacy/StudentPage';

export default function WelcomePage() {
  return (
    <StudentPage access="student" width="narrow">
      <ProfileForm />
    </StudentPage>
  );
}
