import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useMe } from '@/features/auth/api';

export function StudentDashboardPage() {
  const { data: user } = useMe();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Student dashboard</CardTitle>
        <CardDescription>
          Welcome, {user?.firstName}. This is a placeholder for the student
          panel.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
