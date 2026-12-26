const variants: Record<string, string> = {
  刂: '刀', 钅: '金', 礻: '示', 亻: '人', 饣: '食', 徹: '彻', 巛: '川', 𤴓: '正', '⺼': '肉',
};

export function familyBase(piece: string) {
  return variants[piece] ?? piece;
}

export function isSound(role: string) {
  return role === 'p' || role === 'a';
}

export function phoneticFamilies(
  pairs: Record<string, { phonetic: string }>,
  shapes: Record<string, { chars: string; roles: string }>,
) {
  const abbreviations = new Map<string, string>();
  const members = new Map<string, Set<string>>();
  const bases = new Map<string, Set<string>>();
  function add(char: string, piece: string) {
    const base = familyBase(piece);
    if (!members.has(base)) members.set(base, new Set());
    if (!bases.has(char)) bases.set(char, new Set());
    members.get(base)!.add(char);
    bases.get(char)!.add(base);
  }
  for (const [char, pair] of Object.entries(pairs)) add(char, pair.phonetic);
  for (const [char, shape] of Object.entries(shapes)) {
    Array.from(shape.chars).forEach((piece, i) => {
      if (isSound(shape.roles[i])) add(char, piece);
      if (shape.roles[i] === 'a') abbreviations.set(familyBase(piece), piece);
    });
  }
  return { members, bases, abbreviations };
}
