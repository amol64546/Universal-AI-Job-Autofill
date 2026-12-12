import { describe, it, expect } from 'vitest';
import { EMPTY_PROFILE } from '../../src/shared/constants';
import { CandidateProfile, NormalizedField } from '../../src/shared/types';
import { mapAllFieldsDeterministically, mapFieldDeterministically } from '../../src/content/field-mapper';

const sampleProfile: CandidateProfile = {
  ...EMPTY_PROFILE,
  fullName: 'Ada Lovelace',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  phone: '+1-555-0100',
  currentCompany: 'Analytical Engines Inc',
  totalExperience: '6',
  expectedCTC: '$180,000',
  noticePeriod: '30 days',
  workAuthorization: 'Yes',
  linkedinUrl: 'https://linkedin.com/in/adalovelace',
};

function makeField(overrides: Partial<NormalizedField>): NormalizedField {
  return {
    fieldId: 'f-1',
    type: 'text',
    label: '',
    placeholder: '',
    name: '',
    id: '',
    required: false,
    currentValue: '',
    options: [],
    visible: true,
    disabled: false,
    section: '',
    surroundingText: '',
    isCustomQuestion: false,
    ...overrides,
  };
}

describe('Field Mapper', () => {
  it('maps exact and synonym labels with high confidence', () => {
    const cases: Array<[string, string, string]> = [
      ['Legal First Name', 'firstName', 'Ada'],
      ['Current Employer', 'currentCompany', 'Analytical Engines Inc'],
      ['Years of Experience', 'totalExperience', '6'],
      ['Notice Period', 'noticePeriod', '30 days'],
      ['Expected Salary', 'expectedCTC', '$180,000'],
      ['Are you currently authorized to work?', 'workAuthorization', 'Yes'],
      ['LinkedIn Profile', 'linkedinUrl', 'https://linkedin.com/in/adalovelace'],
    ];

    for (const [label, expectedKey, expectedVal] of cases) {
      const mapping = mapFieldDeterministically(makeField({ label }), sampleProfile);
      expect(mapping.profileKey).toBe(expectedKey);
      expect(mapping.suggestedValue).toBe(expectedVal);
      expect(mapping.confidence).toBeGreaterThanOrEqual(0.85);
      expect(mapping.accepted).toBe(true);
    }
  });

  it('infers email and phone from input type when label is ambiguous', () => {
    const emailMap = mapFieldDeterministically(
      makeField({ type: 'email', label: 'Contact' }),
      sampleProfile,
    );
    expect(emailMap.profileKey).toBe('email');
    expect(emailMap.suggestedValue).toBe('ada@example.com');
    expect(emailMap.source).toBe('context');

    const telMap = mapFieldDeterministically(
      makeField({ type: 'tel', label: 'Reach you at' }),
      sampleProfile,
    );
    expect(telMap.profileKey).toBe('phone');
    expect(telMap.suggestedValue).toBe('+1-555-0100');
  });

  it('handles missing profile information by requiring user confirmation', () => {
    const emptyEmailProfile = { ...sampleProfile, email: '' };
    const mapping = mapFieldDeterministically(
      makeField({ label: 'Email Address', type: 'email' }),
      emptyEmailProfile,
    );
    expect(mapping.profileKey).toBe('email');
    expect(mapping.suggestedValue).toBe('');
    expect(mapping.requiresUserConfirmation).toBe(true);
    expect(mapping.accepted).toBe(false);
  });

  it('flags custom questions as CUSTOM_QUESTION without fabricating answers', () => {
    const mapping = mapFieldDeterministically(
      makeField({
        type: 'textarea',
        label: 'Why do you want to work with us?',
        isCustomQuestion: true,
      }),
      sampleProfile,
    );
    expect(mapping.profileKey).toBe('CUSTOM_QUESTION');
    expect(mapping.suggestedValue).toBe('');
    expect(mapping.requiresUserInput).toBe(true);
    expect(mapping.accepted).toBe(false);
  });

  it('handles duplicate field labels distinctly by fieldId', () => {
    const fields = [
      makeField({ fieldId: 'f-edu-1', label: 'University', section: 'Education 1' }),
      makeField({ fieldId: 'f-edu-2', label: 'University', section: 'Education 2' }),
    ];
    const mappings = mapAllFieldsDeterministically(fields, sampleProfile);
    expect(mappings).toHaveLength(2);
    expect(mappings[0].fieldId).toBe('f-edu-1');
    expect(mappings[1].fieldId).toBe('f-edu-2');
  });
});
