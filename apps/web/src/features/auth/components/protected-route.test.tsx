import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { createQueryClient, Providers } from '@/app/providers';
import { routes } from '@/app/router';

import type { AuthUser, UserRole } from '../api';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeUser(role: UserRole): AuthUser {
  return {
    id: 1,
    email: `${role.toLowerCase()}@example.com`,
    firstName: 'Jan',
    lastName: 'Kowalski',
    role,
    status: 'ACTIVE',
  };
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Providers client={createQueryClient()}>
      <RouterProvider router={router} />
    </Providers>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('session and protected routes', () => {
  it('redirects unauthenticated users to /login', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({ message: 'Unauthorized' }, 401),
    );

    renderAt('/student');
    expect(
      await screen.findByRole('button', { name: 'Log in' }),
    ).toBeInTheDocument();
  });

  it('redirects a user with the wrong role to their own dashboard', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(makeUser('STUDENT')),
    );

    renderAt('/admin');
    expect(await screen.findByText('Student dashboard')).toBeInTheDocument();
  });

  it('allows a user with a matching role to view the page', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse(makeUser('TEACHER')),
    );

    renderAt('/teacher');
    expect(await screen.findByText('Teacher dashboard')).toBeInTheDocument();
  });

  it('redirects to the role dashboard after successful login', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      if (input === '/api/auth/login') {
        return Promise.resolve(jsonResponse(makeUser('TEACHER')));
      }
      return Promise.resolve(jsonResponse({ message: 'Unauthorized' }, 401));
    });

    renderAt('/login');
    await userEvent.type(
      screen.getByLabelText('E-mail'),
      'teacher@example.com',
    );
    await userEvent.type(screen.getByLabelText('Password'), 'Password123!');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Teacher dashboard')).toBeInTheDocument();
  });

  it('logs out and redirects back to /login', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      if (input === '/api/auth/logout') {
        return Promise.resolve(jsonResponse({ ok: true }));
      }
      return Promise.resolve(jsonResponse(makeUser('ADMIN')));
    });

    renderAt('/admin');
    expect(await screen.findByText('Admin dashboard')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(
      await screen.findByRole('button', { name: 'Log in' }),
    ).toBeInTheDocument();
  });
});
