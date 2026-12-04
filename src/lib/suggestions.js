import { useCallback, useState } from 'react';

const KEY = 'reelclipper.suggestions.v1';

export const DEFAULT_SUGGESTIONS = [
  // one-word, funny
  'Why 😂', 'Chaos 😹', 'Nope 💀', 'Oops 😬', 'Bruh 💀', 'Yikes 😳', 'Dead 💀', 'Goofy 🤪',
  'Menace 😈', 'Clueless 🤡', 'Dramatic 🎭', 'Betrayed 😭', 'Cooked 🔥', 'Doomed ☠️', 'Slippery 🧼', 'Splash 💦',
  'Zoomies 💨', 'Gravity 🍎', 'Plot twist 🌀', 'Panic 😱', 'Regret 😔', 'Genius 🧠', 'Legend 👑', 'Ninja 🥷',
  'Sneaky 🥷', 'Silly 🤪', 'Sus 👀', 'Smooth 😎', 'Unreal 🔥', 'Epic 🔥', 'Wild 🐯', 'Fail 💀',
  'Karma 😏', 'Oopsie 🙈', 'Hiss 🐍', 'Zoom 🚀', 'Flop 🫠', 'Yeet 🚀', 'Boing 🦘', 'Plop 💧',
  'Wobbly 🥴', 'Dizzy 😵‍💫', 'Whoosh 🌪️', 'Crash 💥', 'Spicy 🌶️', 'Drama 🍿', 'Sleepy 😴', 'Confused 🤔',
  'Cute 🥹', 'Scary 😱', 'Smart 🧠', 'Lucky 🍀', 'Wow 😲', 'Brave 💪', 'Funny 😂', 'Happy 💀',
  // phrases
  'Not now 😂', 'Direct hit 💀', 'So close 😭', 'Perfect 😮', 'What was that 😂',
  // levels / tiers
  'Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5',
  'S Tier', 'A Tier', 'B Tier', 'C Tier', 'D Tier'
];

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}

/** Your own saved suggestions live in localStorage on this device. */
export function useSuggestions() {
  const [custom, setCustom] = useState(load);
  const persist = (next) => {
    setCustom(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const add = useCallback((t) => {
    const s = t.trim();
    if (!s) return;
    persist([s, ...load().filter((x) => x !== s)].slice(0, 60));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const remove = useCallback((t) => {
    persist(load().filter((x) => x !== t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { custom, add, remove };
}
