import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .max(80, "Name must be 80 characters or fewer")
      .optional(),
    email: z.string().trim().email("Enter a valid email address"),
    password: z
      .string()
      .min(10, "Account password must be at least 10 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(10, "New account password must be at least 10 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const customFolderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Folder name must be at least 2 characters")
    .max(80, "Folder name must be 80 characters or fewer"),
  acronym: z
    .string()
    .trim()
    .max(16, "Acronym must be 16 characters or fewer")
    .optional(),
  section: z.enum(["I", "II", "III", "IV", "root"]),
});

export const proformaSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Note title is required")
    .max(120, "Title must be 120 characters or fewer"),
  part: z
    .enum([
      "part-1-background",
      "part-2-office-bearers",
      "part-3-leader-dossiers",
      "part-4-running-notes",
    ])
    .nullable()
    .optional(),
  content: z
    .string()
    .trim()
    .min(1, "Note content cannot be empty")
    .max(100000, "Note exceeds maximum length"),
});

export const passphraseSchema = z.object({
  passphrase: z
    .string()
    .min(12, "Master passphrase should be at least 12 characters"),
});

export const recoverySchema = z.object({
  recoveryKey: z
    .string()
    .trim()
    .min(16, "Enter your full RAO-XXXX-... recovery key"),
  newPassphrase: z
    .string()
    .min(12, "New master passphrase must be at least 12 characters"),
});
