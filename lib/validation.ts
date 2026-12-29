import { z } from 'zod';
import type {
  AccountType,
  BudgetPeriod,
  CategoryType,
  RecurringFrequency,
  SupportedCurrency,
  ThemePreference,
  TransactionStatus,
  TransactionType,
} from '@/types';

/**
 * Constants synchronized with firebase-blueprint.json and firestore.rules.
 */
export const SCHEMA_LIMITS = {
  id: { min: 1, max: 128, pattern: /^[a-zA-Z0-9_-]+$/ },
  email: { min: 3, max: 254, pattern: /^[^@\s]+@[^@\s]+\.[^@\s]+$/ },
  displayName: { min: 1, max: 80 },
  photoURL: { max: 500 },
  accountName: { min: 1, max: 80 },
  institution: { max: 80 },
  categoryName: { min: 1, max: 60 },
  hexColor: { length: 7, pattern: /^#[0-9a-fA-F]{6}$/ },
  icon: { max: 40 },
  description: { min: 1, max: 160 },
  notes: { max: 500 },
  budgetName: { min: 1, max: 80 },
  goalName: { min: 1, max: 80 },
  monthKey: { length: 7, pattern: /^[0-9]{4}-[0-9]{2}$/ },
  amount: { min: 0.01, max: 1_000_000_000 },
  nonNegativeAmount: { min: 0, max: 1_000_000_000 },
  balance: { min: -1_000_000_000, max: 1_000_000_000 },
  passwordMin: 8,
  passwordMax: 128,
} as const;

export const DEFAULT_CURRENCY: SupportedCurrency = 'BDT';

export const SUPPORTED_CURRENCIES: readonly SupportedCurrency[] = [
  'BDT',
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'JPY',
  'INR',
  'SGD',
] as const;

export const CURRENCY_LABELS: Record<SupportedCurrency, string> = {
  BDT: '৳ BDT — Bangladeshi Taka',
  USD: 'US Dollar (USD)',
  EUR: 'Euro (EUR)',
  GBP: 'British Pound (GBP)',
  CAD: 'Canadian Dollar (CAD)',
  AUD: 'Australian Dollar (AUD)',
  JPY: 'Japanese Yen (JPY)',
  INR: 'Indian Rupee (INR)',
  SGD: 'Singapore Dollar (SGD)',
};

export const ACCOUNT_TYPES: readonly AccountType[] = [
  'checking',
  'savings',
  'credit',
  'investment',
  'cash',
  'other',
] as const;

export const CATEGORY_TYPES: readonly CategoryType[] = [
  'income',
  'expense',
] as const;

export const TRANSACTION_TYPES: readonly TransactionType[] = [
  'income',
  'expense',
  'transfer',
] as const;

export const TRANSACTION_STATUSES: readonly TransactionStatus[] = [
  'completed',
  'scheduled',
  'cancelled',
] as const;

export const BUDGET_PERIODS: readonly BudgetPeriod[] = [
  'monthly',
  'quarterly',
  'yearly',
] as const;

export const RECURRING_FREQUENCIES: readonly RecurringFrequency[] = [
  'weekly',
  'biweekly',
  'monthly',
  'quarterly',
  'yearly',
] as const;

export const RECURRING_FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  weekly: 'Weekly',
  biweekly: 'Every 2 weeks',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

export const THEME_PREFERENCES: readonly ThemePreference[] = [
  'dark',
  'light',
] as const;

export const idSchema = z
  .string()
  .min(SCHEMA_LIMITS.id.min)
  .max(SCHEMA_LIMITS.id.max)
  .regex(SCHEMA_LIMITS.id.pattern, 'Identifier contains invalid characters.');

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(SCHEMA_LIMITS.email.min, 'Enter a valid email address.')
    .max(SCHEMA_LIMITS.email.max, 'Email address is too long.')
    .regex(SCHEMA_LIMITS.email.pattern, 'Enter a valid email address.'),
  password: z
    .string()
    .min(1, 'Enter your password.')
    .max(SCHEMA_LIMITS.passwordMax, 'Password is too long.'),
});

export const registerSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(SCHEMA_LIMITS.displayName.min, 'Enter your name.')
      .max(
        SCHEMA_LIMITS.displayName.max,
        `Name must be ${SCHEMA_LIMITS.displayName.max} characters or fewer.`
      ),
    email: z
      .string()
      .trim()
      .min(SCHEMA_LIMITS.email.min, 'Enter a valid email address.')
      .max(SCHEMA_LIMITS.email.max, 'Email address is too long.')
      .regex(SCHEMA_LIMITS.email.pattern, 'Enter a valid email address.'),
    password: z
      .string()
      .min(
        SCHEMA_LIMITS.passwordMin,
        `Password must be at least ${SCHEMA_LIMITS.passwordMin} characters.`
      )
      .max(SCHEMA_LIMITS.passwordMax, 'Password is too long.'),
    confirmPassword: z.string().min(1, 'Confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(SCHEMA_LIMITS.displayName.min, 'Display name cannot be empty.')
    .max(
      SCHEMA_LIMITS.displayName.max,
      `Display name must be ${SCHEMA_LIMITS.displayName.max} characters or fewer.`
    ),
  currency: z.enum(SUPPORTED_CURRENCIES),
  themePreference: z.enum(THEME_PREFERENCES),
});

export const createAccountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(SCHEMA_LIMITS.accountName.min)
    .max(SCHEMA_LIMITS.accountName.max),
  type: z.enum(ACCOUNT_TYPES),
  institution: z.string().trim().max(SCHEMA_LIMITS.institution.max).optional(),
  balance: z
    .number()
    .finite()
    .min(SCHEMA_LIMITS.balance.min)
    .max(SCHEMA_LIMITS.balance.max),
  currency: z.enum(SUPPORTED_CURRENCIES),
});

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(SCHEMA_LIMITS.categoryName.min)
    .max(SCHEMA_LIMITS.categoryName.max),
  type: z.enum(CATEGORY_TYPES),
  color: z.string().regex(SCHEMA_LIMITS.hexColor.pattern),
  icon: z.string().trim().max(SCHEMA_LIMITS.icon.max).optional(),
  isDefault: z.boolean().default(false),
});

export const createTransactionSchema = z
  .object({
    accountId: idSchema,
    destinationAccountId: idSchema.optional(),
    categoryId: idSchema,
    type: z.enum(TRANSACTION_TYPES),
    status: z.enum(TRANSACTION_STATUSES).optional(),
    isRefund: z.boolean().optional(),
    amount: z
      .number()
      .finite()
      .min(SCHEMA_LIMITS.amount.min)
      .max(SCHEMA_LIMITS.amount.max),
    currency: z.enum(SUPPORTED_CURRENCIES),
    description: z
      .string()
      .trim()
      .min(SCHEMA_LIMITS.description.min)
      .max(SCHEMA_LIMITS.description.max),
    notes: z.string().trim().max(SCHEMA_LIMITS.notes.max).optional(),
    occurredAt: z.date(),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'transfer') {
      if (!data.destinationAccountId) {
        ctx.addIssue({
          code: 'custom',
          path: ['destinationAccountId'],
          message: 'Select a destination account for the transfer.',
        });
      } else if (data.destinationAccountId === data.accountId) {
        ctx.addIssue({
          code: 'custom',
          path: ['destinationAccountId'],
          message: 'Source and destination accounts must be different.',
        });
      }
      if (data.isRefund) {
        ctx.addIssue({
          code: 'custom',
          path: ['isRefund'],
          message: 'Transfers cannot be marked as refunds.',
        });
      }
    } else if (data.destinationAccountId) {
      ctx.addIssue({
        code: 'custom',
        path: ['destinationAccountId'],
        message: 'Destination account is only allowed for transfers.',
      });
    }
  });

export const createBudgetSchema = z.object({
  categoryId: idSchema,
  name: z
    .string()
    .trim()
    .min(SCHEMA_LIMITS.budgetName.min)
    .max(SCHEMA_LIMITS.budgetName.max),
  limitAmount: z
    .number()
    .finite()
    .min(SCHEMA_LIMITS.amount.min)
    .max(SCHEMA_LIMITS.amount.max),
  currency: z.enum(SUPPORTED_CURRENCIES),
  period: z.enum(BUDGET_PERIODS),
  monthKey: z.string().regex(SCHEMA_LIMITS.monthKey.pattern),
});

export const createSavingsGoalSchema = z.object({
  name: z
    .string()
    .trim()
    .min(SCHEMA_LIMITS.goalName.min, 'Enter a goal name.')
    .max(SCHEMA_LIMITS.goalName.max, 'Goal name is too long.'),
  targetAmount: z
    .number()
    .finite()
    .min(SCHEMA_LIMITS.amount.min, 'Target amount must be greater than zero.')
    .max(SCHEMA_LIMITS.amount.max),
  currentAmount: z
    .number()
    .finite()
    .min(SCHEMA_LIMITS.nonNegativeAmount.min, 'Saved amount cannot be negative.')
    .max(SCHEMA_LIMITS.nonNegativeAmount.max),
  currency: z.enum(SUPPORTED_CURRENCIES),
  targetDate: z.date().optional(),
  isActive: z.boolean().optional(),
  notes: z.string().trim().max(SCHEMA_LIMITS.notes.max).optional(),
});

export const createRecurringTransactionSchema = z.object({
  description: z
    .string()
    .trim()
    .min(SCHEMA_LIMITS.description.min, 'Enter a description.')
    .max(SCHEMA_LIMITS.description.max, 'Description is too long.'),
  amount: z
    .number()
    .finite()
    .min(SCHEMA_LIMITS.amount.min, 'Amount must be greater than zero.')
    .max(SCHEMA_LIMITS.amount.max),
  currency: z.enum(SUPPORTED_CURRENCIES),
  type: z.enum(['income', 'expense']),
  categoryId: idSchema,
  accountId: idSchema.optional(),
  frequency: z.enum(RECURRING_FREQUENCIES),
  nextDueDate: z.date(),
  isActive: z.boolean().optional(),
  notes: z.string().trim().max(SCHEMA_LIMITS.notes.max).optional(),
});

export function assertSafeHttpUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim().slice(0, SCHEMA_LIMITS.photoURL.max);
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type UpdateProfileFormValues = z.infer<typeof updateProfileSchema>;
