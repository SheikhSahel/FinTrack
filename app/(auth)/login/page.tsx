import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/login-form';

export const metadata: Metadata = {
  title: 'Sign in · Fintrack',
  description: 'Sign in to access your Fintrack personal finance workspace.',
};

export default function LoginPage() {
  return <LoginForm />;
}
