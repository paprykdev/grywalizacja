import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useLogin, getDashboardPath, useMe } from '../api';
import { LoginForm } from '../components/login-form';
import { Navigate } from 'react-router';

export function LoginPage() {
  const { data: user, isError } = useMe();
  const login = useLogin();

  if (!isError && user) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }
  return (
    <div className="grid min-h-svh bg-background p-4 lg:grid-cols-2 lg:p-6">
      {/* Left brand panel from Figma (hidden on small screens) */}
      <div className="hidden flex-col justify-center rounded-3xl bg-[#192a20] px-16 text-[#e7f0e9] lg:flex">
        <div className="mb-6 h-1.5 w-14 rounded-full bg-[#bce69f]" />
        <h1 className="text-5xl font-semibold tracking-tight">Gamification</h1>
      </div>

      {/* Right column with centered login card */}
      <div className="flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-3xl">Log in</CardTitle>
          </CardHeader>
          <CardContent>
            <LoginForm
              onSubmit={(values) => login.mutate(values)}
              isPending={login.isPending}
              errorMessage={login.error?.message}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
