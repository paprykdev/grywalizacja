import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useMe } from '@/features/auth/api';

export function TeacherDashboardPage() {
  const { data: user } = useMe();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Teacher dashboard</CardTitle>
        <CardDescription>
          Welcome, {user?.firstName}. This is a placeholder for the teacher
          panel.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
