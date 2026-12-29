import type { Metadata } from 'next';
import { RegisterForm } from '@/components/auth/register-form';

export const metadata: Metadata = {
  title: 'Create account · Fintrack',
  description: 'Create a private Fintrack account secured by Firebase Authentication.',
};

export default function RegisterPage() {
  return <RegisterForm />;
}
