const wrap = (body: string, w = 320, h = 240): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`,
  )}`;

export const artworkPlant = wrap(`
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#232326"/>
      <stop offset="1" stop-color="#0A0A0A"/>
    </linearGradient>
  </defs>
  <rect width="320" height="240" fill="url(#bg)"/>
  <ellipse cx="160" cy="200" rx="88" ry="13" fill="#000" opacity=".5"/>
  <path d="M160 198 V118" stroke="#6E6856" stroke-width="6" stroke-linecap="round"/>
  <path d="M160 152 C120 148 94 118 98 82 C136 86 156 116 160 152Z" fill="#B8E068"/>
  <path d="M160 126 C198 122 222 94 218 60 C182 64 164 92 160 126Z" fill="#E67550"/>
  <path d="M160 172 C126 170 106 148 108 118 C140 120 156 144 160 172Z" fill="#9EC5E5"/>
  <circle cx="246" cy="52" r="10" fill="#F8D856" opacity=".85"/>
`);

export const artworkWaves = wrap(`
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9EC5E5"/>
      <stop offset="1" stop-color="#F5EED8"/>
    </linearGradient>
  </defs>
  <rect width="320" height="240" fill="url(#sky)"/>
  <circle cx="238" cy="64" r="26" fill="#F8D856"/>
  <path d="M0 170 C60 138 110 198 170 166 C230 134 270 178 320 152 V240 H0Z" fill="#F5EED8" opacity=".9"/>
  <path d="M0 198 C70 168 120 220 190 190 C250 164 290 198 320 184 V240 H0Z" fill="#E67550" opacity=".55"/>
`);

export const artworkSun = wrap(`
  <rect width="320" height="240" fill="#161618"/>
  <circle cx="160" cy="120" r="58" fill="#F8D856"/>
  <g stroke="#F8D856" stroke-width="7" stroke-linecap="round" opacity=".8">
    <path d="M160 32 V14"/>
    <path d="M160 226 V208"/>
    <path d="M72 120 H54"/>
    <path d="M266 120 H248"/>
    <path d="M98 58 L86 46"/>
    <path d="M234 194 L222 182"/>
    <path d="M222 46 L234 58"/>
    <path d="M86 182 L98 194"/>
  </g>
  <circle cx="160" cy="120" r="24" fill="#161618" opacity=".25"/>
`);

export const artworkDots = wrap(`
  <rect width="320" height="240" fill="#0A0A0A"/>
  <g fill="#B8E068">
    <circle cx="60" cy="60" r="9"/><circle cx="120" cy="60" r="9"/><circle cx="180" cy="60" r="9"/><circle cx="240" cy="60" r="9"/>
    <circle cx="60" cy="120" r="9"/><circle cx="120" cy="120" r="9"/><circle cx="180" cy="120" r="9"/><circle cx="240" cy="120" r="9"/>
    <circle cx="60" cy="180" r="9"/><circle cx="120" cy="180" r="9"/><circle cx="180" cy="180" r="9"/><circle cx="240" cy="180" r="9"/>
  </g>
  <circle cx="240" cy="120" r="26" fill="#E67550"/>
`);
