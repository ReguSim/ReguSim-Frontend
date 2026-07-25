import { describe, expect, it } from 'vitest';
import { demoResults, initialDemoChats } from './demoFixtures';

describe('scenario fixture coverage', () => {
  it('provides a modeled condition and seeded question-and-answer history for every mapped entity', () => {
    const chatByStakeholder = new Map(initialDemoChats.map((chat) => [chat.stakeholderId, chat]));

    expect(demoResults.reactions).toHaveLength(8);
    for (const reaction of demoResults.reactions) {
      expect(reaction.modeledRisk).toBeGreaterThanOrEqual(0);
      expect(reaction.modeledReadiness).toBeGreaterThan(0);
      expect(reaction.reasoningFactors).not.toHaveLength(0);

      const chat = chatByStakeholder.get(reaction.stakeholderId);
      expect(chat?.messages.some(({ role }) => role === 'user')).toBe(true);
      expect(chat?.messages.some(({ role }) => role === 'assistant')).toBe(true);
    }
  });
});
