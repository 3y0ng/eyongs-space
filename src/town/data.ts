// Everything the town and the plain page say. Change the words here and both update.
export interface Place {
  id: string; name: string; when: string; text: string; facts: [string, string][];
  x: number; z: number; w?: number; d?: number; h?: number; // where the building stands and how big it is
  cart?: [x: number, z: number]; // where its cartridge is hidden
  link?: [label: string, href: string]; photo?: string;
}

export const places: Place[] = [
  {
    id: 'curilo', name: 'Curilo Pocket', when: 'Now', x: 0, z: -9, w: 17, d: 4, h: 11, cart: [10, -10.5],
    text: 'A handheld games console for kids aged 6 to 12. It teaches maths, reading and coding through play, and it has no web browser, no AI chatbot and nothing to buy.',
    facts: [['My part', 'Co-founder, with Andrew Kallasmae'], ['On it', '200+ games and books'], ['Price', 'A$150, open for pre-order']],
    link: ['curilo.com', 'https://curilo.com'],
  },
  {
    id: 'studio', name: 'Curilo Studio', when: 'Now', x: 17, z: -9, w: 8, d: 5, h: 7, cart: [22.5, -10.5],
    text: 'Describe a game to your coding agent, play it on a Curilo Pocket within the hour, then say what to change. Each game runs in a sandbox with no network access.',
    facts: [['Works with', 'Claude Code, Codex, Gemini CLI, Cursor and others']],
    link: ['studio.curilo.com', 'https://studio.curilo.com'],
  },
  {
    id: 'lee', name: 'Lee Education', when: 'Before', x: -17, z: -9, w: 9, d: 5, h: 6, cart: [-22.5, -10.5],
    text: 'I started tutoring from my living room as a college freshman to support my family. Within three years it had four locations. My younger brother runs it now.',
    facts: [['Locations', '4'], ['Students', 'More than 500'], ['Revenue', '$500k a year']],
    link: ['lee.education', 'https://lee.education'],
  },
  {
    id: 'eyongdj', name: 'EyongDJ', when: '2026', x: 15, z: 3, w: 7, d: 5, h: 5, cart: [19.5, 1.5],
    text: 'A live DJ for study cafes. It picks music to suit the time of day, the weather and how busy the room is, and staff steer it from a controller styled after an OP-1.',
    facts: [['Runs on', 'A Raspberry Pi and the cafe\'s Sonos speakers']],
  },
  {
    id: 'library', name: 'Essays', when: 'Writing', x: -15, z: 3, w: 6, d: 4, h: 5, cart: [-19.5, 1.5],
    text: 'I write about teaching, AI and what running a tutoring company showed me about how kids learn.',
    facts: [['Start with', 'AI Didn\'t Break Literacy, We Did']],
    link: ['Read the essays', '/essays/'],
  },
  {
    id: 'house', name: 'My house', when: 'About', x: -8, z: 11, w: 6, d: 4, h: 4.5, cart: [-3.9, 9.5],
    text: 'I\'m E-Yong, a builder based in Australia. I like making things for people I know well: kids, my grandpa, other founders.',
    facts: [['GitHub', 'github.com/3y0ng'], ['LinkedIn', 'linkedin.com/in/e-yong-lee']],
    link: ['Say hello on LinkedIn', 'https://www.linkedin.com/in/e-yong-lee/'],
  },
  {
    id: 'footlib', name: 'Footlib', when: '2026', x: 8, z: 11, w: 7, d: 4, h: 5, cart: [12.5, 12.5],
    text: 'Search a hard drive full of video by what\'s on screen or what somebody said, and get back the file and the timecode. It runs on your own Mac and never uploads anything.',
    facts: [['Open source', 'A Claude Code plugin']],
    link: ['github.com/3y0ng/footlib', 'https://github.com/3y0ng/footlib'],
  },
  {
    id: 'grandpa', name: 'Grandpa\'s place', when: '2026', x: -19, z: 13, w: 6, d: 4, h: 4, cart: [-23.5, 14.5],
    text: 'A site for my 80-year-old grandfather in Singapore, who speaks Mandarin and Hokkien. It reads him the news, and it has his TV channels, the weather and a few games.',
    facts: [],
    link: ['See the site', 'https://3y0ng.github.io/grandpa-sg-site/'],
  },
  {
    id: 'treehouse', name: 'Worktree World', when: '2026', x: 19, z: 12, w: 4, d: 4, h: 8, cart: [22.5, 10.5],
    text: 'Turns every git repo on my Mac into an island and every worktree into a treehouse, so I can see at a glance which coding agents need me.',
    facts: [['Made with', 'Three.js and a small Node server']],
  },
  {
    id: 'groundwork', name: 'Groundwork', when: '2026', x: -27, z: -2, w: 6, d: 5, h: 6, cart: [-31.5, -0.5],
    text: 'A customer-discovery skill for Claude Code. It weighs how strong your interview evidence really is, and it won\'t let a compliment count as proof.',
    facts: [['Open source', 'MIT licensed']],
    link: ['github.com/3y0ng/groundwork', 'https://github.com/3y0ng/groundwork'],
  },
  {
    id: 'givemap', name: 'GiveMap', when: 'Experiment', x: 27, z: -3, w: 4, d: 4, h: 9, cart: [30.5, -4.5],
    text: 'An experiment that turns effective giving into a spy mission, to see whether a game gets people more interested in where their money goes.',
    facts: [],
    link: ['givemap.quest', 'https://givemap.quest'],
  },
  {
    id: 'pyreel', name: 'Pyreel', when: 'Past', x: 27, z: 5.5, w: 8, d: 3, h: 7, cart: [31.5, 5.5],
    text: 'I worked on tools that showed which parts of a video ad were doing the work. I\'ve since moved on to Curilo.',
    facts: [],
  },
];

export const hello: Place = {
  id: 'eyong', name: 'E-Yong', when: '', x: 2.2, z: 11.5,
  text: 'Hi, I\'m E-Yong. I make Curilo Pocket, a games console that teaches kids maths, reading and coding. It\'s the big building up the path. Have a wander, and Mikey will keep you company.',
  facts: [['Hidden', '12 cartridges, one near each building. Find them all to unlock a game.']],
};
