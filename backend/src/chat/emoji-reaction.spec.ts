import { isEmojiReaction } from './chat.service';

describe('emoji reaction validation', () => {
  it.each(['\u{1F44D}\u{1F3FD}', '\u{1F469}\u200D\u{1F4BB}', '\u{1F1E7}\u{1F1E9}', '1\uFE0F\u20E3', '\u2764\uFE0F'])('accepts one emoji: %s', (emoji) => {
    expect(isEmojiReaction(emoji)).toBe(true);
  });
  it.each(['', 'hello', '1', '\u{1F44D}\u{1F44D}', '\u{1F44D}hello'])('rejects non-emoji or multiple characters: %s', (value) => {
    expect(isEmojiReaction(value)).toBe(false);
  });
});
