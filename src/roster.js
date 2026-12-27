// 32 named souls of the Marble Court. Each entry drives both the character's
// dossier and the physical differences in their model (skin, hair, beard,
// build and height).

export const ROSTER = {
  w: {
    k: [{
      name: 'King Aldous IV',
      title: 'The Steadfast',
      role: 'King of the Marble Court',
      story: 'Crowned on the breach of his own walls, Aldous still wears the gorget from the day he refused to retreat. Every soldier in the court knows he will be the last to leave the field.',
      look: { skin: 0xd2a27c, hair: 0x6d645e, eye: 0x4d5c4e, beard: 'full', hairStyle: 'cropped', build: 1.05, height: 1.03 },
    }],
    q: [{
      name: 'Queen Isolde of the Silver Ford',
      title: 'The Peacebinder',
      role: 'Queen of the Marble Court',
      story: 'She ended the Ten-Year Salt War with a marriage treaty and one well-placed arrow. Her court trusts her ledger more than any sword, and her mercy is always offered exactly once.',
      look: { skin: 0xe2b998, hair: 0x9a6a35, eye: 0x4a6b7c, beard: 'none', hairStyle: 'braid', build: 0.97, height: 1.0 },
    }],
    r: [
      {
        name: 'Sir Gareth Thorne',
        title: 'Warden of the West Tower',
        role: 'Tower Guard',
        story: 'He has held the West Tower through three winters and two betrayals. The scar across his shield was carved by the man he once called brother.',
        look: { skin: 0xc08f6d, hair: 0x3d2a1d, eye: 0x3d2a1d, beard: 'short', hairStyle: 'cropped', build: 1.06, height: 1.02 },
      },
      {
        name: 'Dame Mirelle Voss',
        title: 'Keeper of the Iron Gate',
        role: 'Tower Guard',
        story: "A blacksmith's daughter who took the gatekeeper's oath at fourteen, Mirelle has never once opened the gate before dawn. Her hammer rings louder than the morning bell.",
        look: { skin: 0x9a6b4d, hair: 0x241a15, eye: 0x3b2c1f, beard: 'none', hairStyle: 'braid', build: 1.0, height: 0.99 },
      },
    ],
    n: [
      {
        name: 'Sir Roland Ashby',
        title: 'The Falcon of the Vale',
        role: 'Cavalry',
        story: 'Roland won his spurs chasing raiders through the snowbound passes of the Vale. His grey destrier, Pilgrim, has carried him home from every campaign.',
        look: { skin: 0xd9ad8a, hair: 0x7a5634, eye: 0x4e6b86, beard: 'short', hairStyle: 'wavy', build: 1.03, height: 1.01 },
      },
      {
        name: 'Lady Ysolde Briar',
        title: 'The White Rose',
        role: 'Cavalry',
        story: "Ysolde rode to war in her brother's armor and returned in her own. Her mare, Briar-Rose, bites anyone who reaches for the reins without permission.",
        look: { skin: 0xe4bfa1, hair: 0xb98a4e, eye: 0x567a5e, beard: 'none', hairStyle: 'long', build: 0.96, height: 0.98 },
      },
    ],
    b: [
      {
        name: 'Fool Orin Quicktongue',
        title: "The King's Jester",
        role: 'Court Buffoon',
        story: 'Orin is the only man permitted to mock the King to his face. His motley hides a memory for secrets that has toppled two lords.',
        look: { skin: 0xcf9d78, hair: 0x8a3c22, eye: 0x5b6b3a, beard: 'moustache', hairStyle: 'cropped', build: 0.95, height: 0.97 },
      },
      {
        name: 'Mistress Fiora Bellwether',
        title: 'The Whispering Fool',
        role: 'Court Buffoon',
        story: 'Fiora joined the court as a tumbler and stayed as its keeper of whispers. Every bell on her hood is said to mark a secret she has kept.',
        look: { skin: 0xb98260, hair: 0x1d1612, eye: 0x7a5a2e, beard: 'none', hairStyle: 'wavy', build: 0.93, height: 0.96 },
      },
    ],
    // Foot soldiers, one for every pawn column (a1 through h1 in play order).
    p: [
      {
        name: 'Edric Vane',
        title: 'The Lenten Spearman',
        role: 'Foot Soldier',
        story: 'He left his fishing boat to answer the King\'s levy and has not seen the sea since. He keeps a strip of sailcloth in his sleeve for luck.',
        look: { skin: 0xd4a684, hair: 0x5c4128, eye: 0x4d6b7e, beard: 'stubble', hairStyle: 'cropped', build: 0.98, height: 0.99 },
      },
      {
        name: 'Willa Marrow',
        title: "The Ferryman's Daughter",
        role: 'Foot Soldier',
        story: 'Willa has crossed more rivers than most knights have roads. Her halberd once held a bridge against a dozen riders for an hour.',
        look: { skin: 0xe0b795, hair: 0x7a4624, eye: 0x4d6a4b, beard: 'none', hairStyle: 'braid', build: 0.94, height: 0.97 },
      },
      {
        name: 'Tomas Reed',
        title: "The Woodcutter's Son",
        role: 'Foot Soldier',
        story: 'He knows the weight of every tree in the royal forest, and his axe feels like home. His mother stitched his patches before every muster.',
        look: { skin: 0xc99a76, hair: 0x3a2a1c, eye: 0x503b24, beard: 'short', hairStyle: 'wavy', build: 1.02, height: 1.0 },
      },
      {
        name: 'Anselm Crow',
        title: 'The Bell-Ringer',
        role: 'Foot Soldier',
        story: 'Anselm rang the alarm bells at Grey Abbey until his hands bled. Now he swings a mace with the same steady rhythm.',
        look: { skin: 0xb98a68, hair: 0x2a2421, eye: 0x3f3a31, beard: 'full', hairStyle: 'bald', build: 1.0, height: 0.98 },
      },
      {
        name: 'Perrin Snow',
        title: 'The Orchard Guard',
        role: 'Foot Soldier',
        story: 'Perrin chased poachers from the King\'s orchards for nine years before the call to arms. He still smells of apples after every rain.',
        look: { skin: 0xe6c3a4, hair: 0xc7a26a, eye: 0x5c7d8c, beard: 'stubble', hairStyle: 'cropped', build: 0.97, height: 1.01 },
      },
      {
        name: 'Jory Pike',
        title: 'The River Watch',
        role: 'Foot Soldier',
        story: 'Jory guarded the fish weirs at the ford and learned to read the water like a page. He keeps a tally of every foe he has turned back.',
        look: { skin: 0x9d6d4e, hair: 0x1e1815, eye: 0x3a2a1c, beard: 'short', hairStyle: 'cropped', build: 1.03, height: 1.0 },
      },
      {
        name: 'Bram Holloway',
        title: "The Tinker's Apprentice",
        role: 'Foot Soldier',
        story: 'Bram can mend a pot, a strap, or a rib with whatever is at hand. His axe has a notch for every time someone called him a coward.',
        look: { skin: 0xca9b78, hair: 0x8b5a2b, eye: 0x5a6d4a, beard: 'moustache', hairStyle: 'wavy', build: 0.95, height: 0.96 },
      },
      {
        name: 'Hob Ferris',
        title: 'The Old Crusader',
        role: 'Foot Soldier',
        story: 'Hob came home from the eastern wars with no land and one good knee. He fights beside the young levy because someone must teach them to stand.',
        look: { skin: 0xa8795b, hair: 0xb8b2a6, eye: 0x4b5c62, beard: 'full', hairStyle: 'bald', build: 1.02, height: 0.97 },
      },
    ],
  },
  b: {
    k: [{
      name: 'King Malachar III',
      title: 'The Unbowed',
      role: 'King of the Obsidian Throne',
      story: 'He lost his crown twice and reclaimed it both times. Malachar keeps a candle burning for every soldier who died serving his house.',
      look: { skin: 0xb07f5f, hair: 0x2b2623, eye: 0x4a3a2a, beard: 'forked', hairStyle: 'cropped', build: 1.07, height: 1.04 },
    }],
    q: [{
      name: 'Queen Vesper of the Drowned March',
      title: 'The Veiled',
      role: 'Queen of the Obsidian Throne',
      story: 'Vesper was crowned in a flooded chapel and has not spoken a public oath since. Her enemies say the tide listens when she does.',
      look: { skin: 0xc9a184, hair: 0x1b1818, eye: 0x5d6d76, beard: 'none', hairStyle: 'long', build: 0.98, height: 1.01 },
    }],
    r: [
      {
        name: 'Sir Ulric Blackwood',
        title: 'Master of the North Tower',
        role: 'Tower Guard',
        story: 'Ulric served three kings and buried two of them. His warhammer is older than the throne itself, and he has never let it leave his sight.',
        look: { skin: 0x8f6248, hair: 0x1b1512, eye: 0x2f241b, beard: 'full', hairStyle: 'bald', build: 1.08, height: 1.03 },
      },
      {
        name: 'Dame Sable Wren',
        title: 'Matron of the Gates',
        role: 'Tower Guard',
        story: 'Sable took the black veil of the gate guard after saving her village from raiders. She counts every key on her belt before she sleeps.',
        look: { skin: 0x7f523b, hair: 0x16110f, eye: 0x2a1d15, beard: 'none', hairStyle: 'braid', build: 1.0, height: 0.99 },
      },
    ],
    n: [
      {
        name: 'Sir Kael Duskrider',
        title: 'The Night Herald',
        role: 'Cavalry',
        story: 'Kael rides the black destrier Morrow, whose hooves make no sound on stone. He carries his house banner only after sunset.',
        look: { skin: 0xa57658, hair: 0x1c1714, eye: 0x3d3328, beard: 'short', hairStyle: 'cropped', build: 1.03, height: 1.02 },
      },
      {
        name: 'Lady Morrigan Vane',
        title: 'The Black Thorn',
        role: 'Cavalry',
        story: 'Morrigan learned horsemanship in the border marshes, where a wrong turn is a grave. Her barding is lacquered with the pitch of her homeland.',
        look: { skin: 0xd0a586, hair: 0x2b1a17, eye: 0x5c6e5b, beard: 'none', hairStyle: 'long', build: 0.95, height: 0.98 },
      },
    ],
    b: [
      {
        name: 'Fool Skell the Unlucky',
        title: 'The Cursed Wit',
        role: 'Court Buffoon',
        story: 'Skell claims to have been struck by lightning twice and survived both. He jokes about death because he says death never found him funny.',
        look: { skin: 0xb88a6b, hair: 0x4b2e1b, eye: 0x6b5b3d, beard: 'moustache', hairStyle: 'cropped', build: 0.99, height: 1.0 },
      },
      {
        name: 'Mistress Belladonna Vex',
        title: 'The Poisoned Wit',
        role: 'Court Buffoon',
        story: 'Belladonna can turn a compliment into a threat before the wine is poured. The court laughs at her jokes and checks its cups afterward.',
        look: { skin: 0xa9785c, hair: 0x171312, eye: 0x4e5a5a, beard: 'none', hairStyle: 'wavy', build: 0.92, height: 0.97 },
      },
    ],
    p: [
      {
        name: 'Cedric Ash',
        title: 'The Grey Miller',
        role: 'Foot Soldier',
        story: 'Cedric ground the army\'s flour through the hardest winter in memory. He carries the millstone dust in his hair like a badge.',
        look: { skin: 0xd1a888, hair: 0xb9b4aa, eye: 0x566876, beard: 'stubble', hairStyle: 'cropped', build: 1.01, height: 1.0 },
      },
      {
        name: 'Osric Grim',
        title: 'The Bone-Setter',
        role: 'Foot Soldier',
        story: 'Osric mends broken limbs with iron nerve and a steady hand. He discovered he was a fine soldier because soldiers kept breaking.',
        look: { skin: 0x9a6d52, hair: 0x2b211b, eye: 0x392b1f, beard: 'short', hairStyle: 'cropped', build: 1.0, height: 1.01 },
      },
      {
        name: 'Vale Rookwood',
        title: 'The Gallows Bird',
        role: 'Foot Soldier',
        story: 'Vale was spared the rope when he agreed to serve in the van. He fights as though every battle is a second chance.',
        look: { skin: 0xc49a79, hair: 0x1f1915, eye: 0x4a4032, beard: 'stubble', hairStyle: 'wavy', build: 0.97, height: 0.98 },
      },
      {
        name: 'Maud Cinder',
        title: 'The Forge Girl',
        role: 'Foot Soldier',
        story: 'Maud grew up stoking the royal forges and knows how armor fails. She strikes for the weak seams and never misses twice.',
        look: { skin: 0xb07e5f, hair: 0x5f2e1b, eye: 0x5a4328, beard: 'none', hairStyle: 'braid', build: 0.95, height: 0.97 },
      },
      {
        name: 'Lothar Skein',
        title: "The Weaver's Son",
        role: 'Foot Soldier',
        story: 'Lothar can read a battle line like a loom and knows where it will fray. His old shield is patched with a blanket his sister wove.',
        look: { skin: 0xe0bb9c, hair: 0x8a6a42, eye: 0x617056, beard: 'moustache', hairStyle: 'cropped', build: 0.96, height: 1.0 },
      },
      {
        name: 'Nerissa Dunn',
        title: 'The Fen Trapper',
        role: 'Foot Soldier',
        story: 'Nerissa learned patience in the reed beds of the Drowned March. She waits for her moment the way a heron waits for a fish.',
        look: { skin: 0xc79b7d, hair: 0x2a1e18, eye: 0x425c52, beard: 'none', hairStyle: 'long', build: 0.93, height: 0.96 },
      },
      {
        name: "Gideon Pyke",
        title: "The Oathbreaker's Son",
        role: 'Foot Soldier',
        story: 'Gideon carries his father\'s shield to redeem a name he never chose. His sergeant says no man in the company holds a line longer.',
        look: { skin: 0xa6785c, hair: 0x33261c, eye: 0x3f3326, beard: 'short', hairStyle: 'cropped', build: 1.03, height: 1.02 },
      },
      {
        name: 'Berta Crowe',
        title: 'The Candle-Wright',
        role: 'Foot Soldier',
        story: 'Berta made the tallow candles that light the keep through the night. She keeps one stub in her pouch to remind her what she is fighting for.',
        look: { skin: 0xdcb393, hair: 0x3f2c1f, eye: 0x4e5e67, beard: 'none', hairStyle: 'braid', build: 0.96, height: 0.98 },
      },
    ],
  },
};

const FALLBACK_LOOK = {
  skin: 0xc99a78, hair: 0x3d2c1e, eye: 0x3a2a1d, beard: 'none',
  hairStyle: 'cropped', build: 1, height: 1,
};

export function characterFor(type, color, index = 0) {
  const list = ROSTER[color]?.[type] || [];
  const i = Math.max(0, Math.min(list.length - 1, index));
  const entry = list[i] || {
    name: 'Unknown Soul', title: 'The Unnamed', role: 'Court Retainer',
    story: 'No record of this soul survives in the court chronicle.',
  };
  return {
    ...entry,
    id: `${color}-${type}-${i}`,
    look: { ...FALLBACK_LOOK, ...(entry.look || {}) },
  };
}

export function profileById(id) {
  for (const color of ['w', 'b']) {
    for (const type of ['p', 'r', 'n', 'b', 'q', 'k']) {
      const list = ROSTER[color]?.[type] || [];
      for (let i = 0; i < list.length; i++) {
        if (`${color}-${type}-${i}` === id) return characterFor(type, color, i);
      }
    }
  }
  return null;
}
