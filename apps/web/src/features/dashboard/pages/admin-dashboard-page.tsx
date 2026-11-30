import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useMe } from '@/features/auth/api';

export function AdminDashboardPage() {
  const { data: user } = useMe();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Admin dashboard</CardTitle>
        <CardDescription>
          Welcome, {user?.firstName}. This is a placeholder for the admin panel.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
