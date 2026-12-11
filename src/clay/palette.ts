/** 黏土 3D 的配色：和紙感介面同一組粉彩，飽和度略高，在米色底上才立得起來 */
export const INK = '#1d1b18'

export const CLAY = {
  cream: '#f6efe3',
  creamDeep: '#e6dccb',
  white: '#fffdf8',
  grey: '#d8d0c3',
  greyDeep: '#b9b0a2',
  blue: '#a8c8ee',
  blueDeep: '#6f9dd8',
  lav: '#cbb8ef',
  lavDeep: '#a48add',
  green: '#b6d98f',
  greenDeep: '#84b65a',
  yellow: '#f6d778',
  yellowDeep: '#e0b647',
  coral: '#f2a297',
  coralDeep: '#dd7366',
  red: '#e5604f',
  orange: '#f3a85c',
  peach: '#f8c3ad',
  plum: '#5d4d7d',
  plumDeep: '#463a60',
  slate: '#4a4640',
} as const

/** 黏土材質參數（給 <meshPhysicalMaterial {...clay(color)} />） */
export function clay(color: string, gloss = 0.28) {
  return {
    color,
    roughness: 0.62,
    metalness: 0,
    clearcoat: gloss,
    clearcoatRoughness: 0.55,
    envMapIntensity: 0.55,
  }
}

/** 封包（token）種類 */
export type TokenKind = 'request' | 'response' | 'malicious' | 'cookie' | 'mail' | 'empty' | 'safe' | 'layers' | 'frame' | 'task' | 'micro' | 'secret' | 'file'

export const TOKEN_COLOR: Record<TokenKind, string> = {
  request: CLAY.orange,
  response: CLAY.green,
  malicious: CLAY.red,
  cookie: '#d9a35f',
  mail: CLAY.white,
  empty: CLAY.grey,
  safe: CLAY.green,
  layers: CLAY.lav,
  frame: CLAY.blue,
  task: CLAY.yellow,
  micro: CLAY.lav,
  secret: CLAY.yellowDeep,
  file: CLAY.white,
}
