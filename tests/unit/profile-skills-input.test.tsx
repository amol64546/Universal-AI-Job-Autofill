import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProfileSettings } from '../../src/options/ProfileSettings';
import { getCandidateProfile } from '../../src/storage/profile-storage';

describe('ProfileSettings Skills CSV Input', () => {
  it('allows typing commas, spaces, and multiple skill entries and saves them', async () => {
    render(<ProfileSettings />);

    const langInput = (await screen.findByPlaceholderText('TypeScript, Python, Java')) as HTMLInputElement;

    fireEvent.change(langInput, { target: { value: 'TypeScript,' } });
    expect(langInput.value).toBe('TypeScript,');

    fireEvent.change(langInput, { target: { value: 'TypeScript, Node.js, C++' } });
    expect(langInput.value).toBe('TypeScript, Node.js, C++');

    const saveBtn = screen.getByRole('button', { name: /save profile/i });
    fireEvent.click(saveBtn);

    await waitFor(async () => {
      const saved = await getCandidateProfile();
      expect(saved.programmingLanguages).toEqual(['TypeScript', 'Node.js', 'C++']);
    });
  });
});
