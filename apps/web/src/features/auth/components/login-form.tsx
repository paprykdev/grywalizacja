import { zodResolver } from '@hookform/resolvers/zod';
import { CircleAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { loginFormSchema, type LoginFormValues } from '../schemas';

type LoginFormProps = {
  onSubmit: (data: LoginFormValues) => void;
  isPending?: boolean;
  errorMessage?: string;
};

export function LoginForm({
  onSubmit,
  isPending = false,
  errorMessage,
}: LoginFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/15 p-3 text-sm text-foreground"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
            <div>
              <p className="font-semibold text-destructive">Login failed</p>
              <p className="text-muted-foreground">{errorMessage}</p>
            </div>
          </div>
        )}
        <Field data-invalid={!!errors.email || !!errorMessage}>
          <FieldLabel htmlFor="email">E-mail</FieldLabel>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            aria-invalid={!!errors.email || !!errorMessage}
            {...register('email')}
          />
          <FieldError errors={[errors.email]} />
        </Field>
        <Field data-invalid={!!errors.password || !!errorMessage}>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!errors.password || !!errorMessage}
            {...register('password')}
          />
          <FieldError errors={[errors.password]} />
        </Field>
        <Button type="submit" disabled={isPending} className="w-full">
          {isPending ? 'Logging in...' : 'Log in'}
        </Button>
      </FieldGroup>
    </form>
  );
}
