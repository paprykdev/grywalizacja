import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LoginForm } from './login-form';

describe('LoginForm', () => {
  it('shows validation errors and does not submit invalid data', async () => {
    const onSubmit = vi.fn();
    render(<LoginForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('E-mail'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Enter a valid e-mail')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it('submits valid data', async () => {
    const onSubmit = vi.fn();
    render(<LoginForm onSubmit={onSubmit} />);
    await userEvent.type(
      screen.getByLabelText('E-mail'),
      'student@example.com',
    );
    await userEvent.type(screen.getByLabelText('Password'), 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(onSubmit).toHaveBeenCalledWith(
      {
        email: 'student@example.com',
        password: 'password',
      },
      expect.anything(),
    );
  });
  it('shows server error alert when errorMessage is provided', async () => {
    render(
      <LoginForm
        onSubmit={vi.fn()}
        errorMessage="Invalid e-mail or password"
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Invalid e-mail or password',
    );
  });
});
