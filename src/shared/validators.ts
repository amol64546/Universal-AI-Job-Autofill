import { z } from 'zod';
import { CandidateProfile } from './types';

export const AIFieldMappingSchema = z.object({
  fieldId: z.string().min(1),
  profileKey: z.string().min(1),
  confidence: z.number().min(0).max(1),
  reason: z.string(),
  requiresUserConfirmation: z.boolean(),
});

export const AIFieldMappingResponseSchema = z.array(AIFieldMappingSchema);

export const AICustomAnswerSchema = z.object({
  fieldId: z.string().optional(),
  question: z.string().min(1),
  answer: z.string(),
  confidence: z.number().min(0).max(1),
  sourceFields: z.array(z.string()),
  requiresUserInput: z.boolean(),
});

export const AICustomAnswerResponseSchema = z.array(AICustomAnswerSchema);

export const AIJobDescriptionSchema = z.object({
  title: z.string().default(''),
  company: z.string().default(''),
  location: z.string().default(''),
  employmentType: z.string().default(''),
  experienceRequirements: z.string().default(''),
  requiredSkills: z.array(z.string()).default([]),
  responsibilities: z.array(z.string()).default([]),
});

export const AIResumeParseSchema = z.object({
  fullName: z.string().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  currentCity: z.string().optional(),
  currentCountry: z.string().optional(),
  linkedinUrl: z.string().optional(),
  githubUrl: z.string().optional(),
  portfolioUrl: z.string().optional(),
  currentJobTitle: z.string().optional(),
  totalExperience: z.string().optional(),
  currentCompany: z.string().optional(),
  previousCompany: z.string().optional(),
  programmingLanguages: z.array(z.string()).optional(),
  frameworks: z.array(z.string()).optional(),
  databases: z.array(z.string()).optional(),
  cloudTechnologies: z.array(z.string()).optional(),
  toolsAndTechnologies: z.array(z.string()).optional(),
  education: z
    .array(
      z.object({
        degree: z.string().default(''),
        university: z.string().default(''),
        graduationYear: z.string().default(''),
        gpa: z.string().optional(),
      }),
    )
    .optional(),
  summary: z.string().optional(),
});

export function calculateProfileCompletion(profile: CandidateProfile): number {
  const checkpoints: boolean[] = [
    Boolean(profile.fullName.trim() || (profile.firstName.trim() && profile.lastName.trim())),
    Boolean(profile.email.trim()),
    Boolean(profile.phone.trim()),
    Boolean(profile.currentCity.trim()),
    Boolean(profile.currentCountry.trim()),
    Boolean(profile.linkedinUrl.trim()),
    Boolean(profile.currentJobTitle.trim()),
    Boolean(profile.totalExperience.trim()),
    Boolean(profile.currentCompany.trim()),
    Boolean(profile.noticePeriod.trim()),
    Boolean(profile.expectedCTC.trim()),
    Boolean(profile.workAuthorization.trim()),
    profile.programmingLanguages.length > 0 || profile.frameworks.length > 0,
    profile.education.length > 0,
  ];
  const completed = checkpoints.filter(Boolean).length;
  return Math.round((completed / checkpoints.length) * 100);
}

export function isValidUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidEmail(value: string): boolean {
  if (!value.trim()) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
