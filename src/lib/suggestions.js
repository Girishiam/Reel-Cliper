import { useCallback, useState } from 'react';

const KEY = 'reelclipper.suggestions.v1';

export const DEFAULT_SUGGESTIONS = [
  // one-word, funny, with emojis
  'Why 😂', 'Chaos 😹', 'Nope 💀', 'Oops 😬', 'Bruh 💀', 'Yikes 😳', 'Dead 💀', 'Goofy 🤪',
  'Menace 😈', 'Clueless 🤡', 'Dramatic 🎭', 'Betrayed 😭', 'Cooked 🔥', 'Doomed ☠️', 'Slippery 🧼', 'Splash 💦',
  'Zoomies 💨', 'Gravity 🍎', 'Plot twist 🌀', 'Panic 😱', 'Regret 😔', 'Genius 🧠', 'Legend 👑', 'Ninja 🥷',
  'Sneaky 🥷', 'Silly 🤪', 'Sus 👀', 'Smooth 😎', 'Unreal 🔥', 'Epic 🔥', 'Wild 🐯', 'Fail 💀',
  'Karma 😏', 'Oopsie 🙈', 'Hiss 🐍', 'Zoom 🚀', 'Flop 🫠', 'Yeet 🚀', 'Boing 🦘', 'Plop 💧',
  'Wobbly 🥴', 'Dizzy 😵‍💫', 'Whoosh 🌪️', 'Crash 💥', 'Spicy 🌶️', 'Drama 🍿', 'Sleepy 😴', 'Confused 🤔',
  'Cute 🥹', 'Scary 😱', 'Smart 🧠', 'Lucky 🍀', 'Wow 😲', 'Brave 💪', 'Funny 😂', 'Happy 💀',
  'Nah 🙅', 'Help 🆘', 'Rip 🪦', 'Ouch 🤕', 'Bonk 🔨', 'Splat 💥', 'Smack 👋', 'Thud 🪨',
  'Kaboom 💣', 'Zonk 😵', 'Dang 😤', 'Heck 😠', 'Oh no 😰', 'Uh oh 😬', 'Whoops 🫢', 'Sorry 🥺',
  'Meh 😐', 'Lol 🤣', 'Lmao 💀', 'Haha 😆', 'Hehe 😏', 'Wtf 🤯', 'Omg 😱', 'Bro 🤨',
  'Sis 💅', 'Bestie 🫶', 'Idiot 🤡', 'Clown 🤡', 'Goofball 🤪', 'Weirdo 👽', 'Gremlin 👹', 'Goblin 👺',
  'Demon 😈', 'Angel 😇', 'Villain 🦹', 'Hero 🦸', 'Boss 😎', 'King 👑', 'Queen 👸', 'Royal 👑',
  'Lazy 🦥', 'Sloth 🦥', 'Chonky 🐖', 'Floof ☁️', 'Fluffy 🧸', 'Tiny 🐜', 'Mighty 💪', 'Beast 🦁',
  'Tiger 🐯', 'Lion 🦁', 'Panther 🐆', 'Shadow 🌑', 'Ghost 👻', 'Spooky 🎃', 'Haunted 🏚️', 'Cursed 💀',
  'Blessed 🙏', 'Unlucky 🌧️', 'Chill 🧊', 'Hot 🔥', 'Cold 🥶', 'Wet 💦', 'Soggy 🌊', 'Swim 🏊',
  'Dive 🤿', 'Jump 🦘', 'Leap 🐸', 'Fly ✈️', 'Soar 🦅', 'Fall 🍂', 'Tumble 🌀', 'Roll 🎲',
  'Spin 🌀', 'Twirl 💃', 'Dance 🕺', 'Boogie 🪩', 'Groove 🎶', 'Sing 🎤', 'Meow 🐱', 'Purr 😻',
  'Hiss 😾', 'Growl 🐾', 'Pounce 🐾', 'Stalk 👀', 'Hunt 🏹', 'Attack ⚔️', 'Sneak 🤫', 'Hide 🙈',
  'Peek 👀', 'Stare 😶', 'Blink 😑', 'Judge 🧐', 'Shock 😳', 'Gasp 😮', 'Scream 🗣️', 'Cry 😭',
  'Laugh 😂', 'Smile 😊', 'Grin 😁', 'Smirk 😏', 'Wink 😉', 'Kiss 😘', 'Hug 🤗', 'Love 😍',
  'Heart ❤️', 'Sweet 🍬', 'Yum 😋', 'Snack 🍿', 'Hungry 🍗', 'Greedy 🤑', 'Rich 💰', 'Fancy 🎩',
  'Cool 😎', 'Swag 🧢', 'Sigma 🗿', 'Alpha 🐺', 'Based 🗿', 'Slay 💅', 'Iconic ✨', 'Peak 🏔️',
  'Pure ✨', 'Magic 🪄', 'Wizard 🧙', 'Genie 🧞', 'Alien 👽', 'Robot 🤖', 'Turbo ⚡', 'Rocket 🚀',
  'Boom 💥', 'Bang 💥', 'Zap ⚡', 'Pow 👊', 'Wham 💢', 'Crunch 🍪', 'Slip 🍌', 'Trip 🪤',
  'Stuck 🪤', 'Trapped 🕸️', 'Lost 🧭', 'Late ⏰', 'Fast 🏃', 'Slow 🐢', 'Speedy 💨', 'Rocketcat 🚀',
  'Nope 🙅', 'Never 🚫', 'Always 🔁', 'Again 🔄', 'Replay ⏪', 'Rewind ⏪', 'Legendary 🏆', 'Insane 🤯',
  'Crazy 🤪', 'Mad 😡', 'Angry 😠', 'Jealous 😒', 'Shy 🙈', 'Brave 🦸', 'Proud 🦚', 'Smug 😼',
  'Plotting 🧠', 'Scheming 😈', 'Trouble 🚨', 'Danger ⚠️', 'Mission 🎯', 'Target 🎯', 'Bullseye 🎯', 'Miss 😅',
  'Win 🏆', 'Lose 💔', 'Tie 🤝', 'Round 2 🔁', 'Boss level 🎮', 'Final 🏁',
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
