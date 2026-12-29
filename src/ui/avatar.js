// Глава 3.2: Живой SVG-рендерер персонажа для жёлтого главного меню (цвет кожи, шапка, рубашка, брюки, 14 эмоций лица)

function renderHat(hat) {
  if (hat === 'bowler') {
    return `
      <ellipse cx="130" cy="70" rx="54" ry="8" fill="#14171d"/>
      <path d="M88 70 C88 28, 172 28, 172 70 Z" fill="#1a1e26"/>
      <rect x="89" y="61" width="82" height="6" rx="2" fill="#3a3f4a"/>
    `;
  }
  if (hat === 'fedora') {
    return `
      <ellipse cx="130" cy="72" rx="64" ry="9" fill="#161414"/>
      <path d="M92 71 L100 32 C110 24, 150 24, 160 32 L168 71 Z" fill="#1f1a19"/>
      <rect x="94" y="60" width="72" height="7" rx="2" fill="#8b2630"/>
    `;
  }
  if (hat === 'cap') {
    return `
      <path d="M84 72 C84 36, 176 36, 176 72 Z" fill="#1d241c"/>
      <path d="M84 68 L188 74 C194 75, 192 82, 180 82 L84 76 Z" fill="#121712"/>
    `;
  }
  if (hat === 'tophat') {
    return `
      <ellipse cx="130" cy="72" rx="60" ry="8" fill="#111116"/>
      <rect x="94" y="16" width="72" height="56" rx="5" fill="#181822"/>
      <rect x="94" y="57" width="72" height="8" fill="#f5c542"/>
    `;
  }
  return '';
}

function renderFace(faceId) {
  switch (faceId) {
    case 'smile':
      return `
        <path d="M100 97 Q108 93 116 97" stroke="#181515" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M144 97 Q152 93 160 97" stroke="#181515" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <circle cx="109" cy="110" r="5" fill="#161414"/>
        <circle cx="151" cy="110" r="5" fill="#161414"/>
        <path d="M112 132 Q130 144 148 132" stroke="#5b1e23" stroke-width="4" fill="none" stroke-linecap="round"/>
      `;
    case 'laugh':
      return `
        <path d="M98 94 Q108 88 118 94" stroke="#181515" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M142 94 Q152 88 162 94" stroke="#181515" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M101 112 Q109 103 117 112" stroke="#161414" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M143 112 Q151 103 159 112" stroke="#161414" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M106 126 Q130 156 154 126 Z" fill="#7d1f2b" stroke="#221214" stroke-width="3"/>
        <path d="M111 128 Q130 133 149 128" stroke="#f7f2e8" stroke-width="4" fill="none" stroke-linecap="round"/>
      `;
    case 'wink':
      return `
        <path d="M98 97 Q108 92 118 96" stroke="#181515" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M142 92 Q152 86 162 94" stroke="#181515" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M101 111 Q109 105 117 111" stroke="#161414" stroke-width="4" fill="none" stroke-linecap="round"/>
        <circle cx="151" cy="110" r="5.5" fill="#161414"/>
        <path d="M114 134 Q134 142 150 128" stroke="#5b1e23" stroke-width="4" fill="none" stroke-linecap="round"/>
      `;
    case 'sly':
      return `
        <path d="M98 96 L118 100" stroke="#181515" stroke-width="4" stroke-linecap="round"/>
        <path d="M142 98 L162 91" stroke="#181515" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="109" cy="110" rx="6" ry="3.5" fill="#161414"/>
        <ellipse cx="151" cy="110" rx="6" ry="3.5" fill="#161414"/>
        <path d="M116 135 Q138 136 150 127" stroke="#5b1e23" stroke-width="4" fill="none" stroke-linecap="round"/>
      `;
    case 'angry':
      return `
        <path d="M96 92 L119 103" stroke="#181515" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M164 92 L141 103" stroke="#181515" stroke-width="4.5" stroke-linecap="round"/>
        <ellipse cx="109" cy="111" rx="5.5" ry="4" fill="#161414"/>
        <ellipse cx="151" cy="111" rx="5.5" ry="4" fill="#161414"/>
        <path d="M112 138 Q130 126 148 138" stroke="#561414" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      `;
    case 'rage':
      return `
        <path d="M94 89 L121 105" stroke="#181515" stroke-width="5" stroke-linecap="round"/>
        <path d="M166 89 L139 105" stroke="#181515" stroke-width="5" stroke-linecap="round"/>
        <circle cx="109" cy="112" r="5" fill="#9e1111"/>
        <circle cx="151" cy="112" r="5" fill="#9e1111"/>
        <rect x="110" y="128" width="40" height="16" rx="5" fill="#6b1016" stroke="#181414" stroke-width="3"/>
        <line x1="112" y1="136" x2="148" y2="136" stroke="#f5eee0" stroke-width="3"/>
      `;
    case 'sad':
      return `
        <path d="M98 101 L118 93" stroke="#181515" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M162 101 L142 93" stroke="#181515" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="109" cy="112" r="4.8" fill="#161414"/>
        <circle cx="151" cy="112" r="4.8" fill="#161414"/>
        <path d="M114 140 Q130 128 146 140" stroke="#4b2626" stroke-width="4" fill="none" stroke-linecap="round"/>
      `;
    case 'cry':
      return `
        <path d="M98 101 L118 93" stroke="#181515" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M162 101 L142 93" stroke="#181515" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M101 113 Q109 108 117 113" stroke="#161414" stroke-width="4" fill="none"/>
        <path d="M143 113 Q151 108 159 113" stroke="#161414" stroke-width="4" fill="none"/>
        <path d="M104 117 L101 136" stroke="#62c4ff" stroke-width="5" stroke-linecap="round" opacity="0.9"/>
        <path d="M156 117 L159 136" stroke="#62c4ff" stroke-width="5" stroke-linecap="round" opacity="0.9"/>
        <ellipse cx="130" cy="138" rx="14" ry="9" fill="#5c1b23"/>
      `;
    case 'shock':
      return `
        <path d="M98 86 Q108 79 118 86" stroke="#181515" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M142 86 Q152 79 162 86" stroke="#181515" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <circle cx="109" cy="109" r="9" fill="#f7f4ee" stroke="#161414" stroke-width="2.5"/>
        <circle cx="151" cy="109" r="9" fill="#f7f4ee" stroke="#161414" stroke-width="2.5"/>
        <circle cx="109" cy="109" r="4" fill="#161414"/>
        <circle cx="151" cy="109" r="4" fill="#161414"/>
        <ellipse cx="130" cy="137" rx="10" ry="13" fill="#4f171f"/>
      `;
    case 'bored':
      return `
        <line x1="98" y1="98" x2="118" y2="98" stroke="#181515" stroke-width="4" stroke-linecap="round"/>
        <line x1="142" y1="98" x2="162" y2="98" stroke="#181515" stroke-width="4" stroke-linecap="round"/>
        <path d="M101 110 H117 A8 7 0 0 1 101 110 Z" fill="#161414"/>
        <path d="M143 110 H159 A8 7 0 0 1 143 110 Z" fill="#161414"/>
        <line x1="116" y1="135" x2="144" y2="132" stroke="#4c2c28" stroke-width="4" stroke-linecap="round"/>
      `;
    case 'cool':
      return `
        <rect x="92" y="100" width="34" height="20" rx="5" fill="#111319" stroke="#f5c542" stroke-width="2"/>
        <rect x="134" y="100" width="34" height="20" rx="5" fill="#111319" stroke="#f5c542" stroke-width="2"/>
        <line x1="126" y1="107" x2="134" y2="107" stroke="#f5c542" stroke-width="3"/>
        <path d="M114 134 Q134 143 150 129" stroke="#5b1e23" stroke-width="4" fill="none" stroke-linecap="round"/>
      `;
    case 'pout':
      return `
        <path d="M97 95 L118 102" stroke="#181515" stroke-width="4" stroke-linecap="round"/>
        <path d="M163 95 L142 102" stroke="#181515" stroke-width="4" stroke-linecap="round"/>
        <circle cx="109" cy="111" r="5" fill="#161414"/>
        <circle cx="151" cy="111" r="5" fill="#161414"/>
        <ellipse cx="130" cy="136" rx="13" ry="5" fill="#5e2324"/>
      `;
    case 'fear':
      return `
        <path d="M97 94 Q108 82 119 94" stroke="#181515" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M141 94 Q152 82 163 94" stroke="#181515" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <circle cx="109" cy="110" r="8" fill="#f7f4ee" stroke="#161414" stroke-width="2"/>
        <circle cx="151" cy="110" r="8" fill="#f7f4ee" stroke="#161414" stroke-width="2"/>
        <circle cx="109" cy="110" r="3" fill="#161414"/>
        <circle cx="151" cy="110" r="3" fill="#161414"/>
        <path d="M112 138 Q121 130 130 138 Q139 130 148 138" stroke="#42191c" stroke-width="4" fill="none" stroke-linecap="round"/>
      `;
    default: // neutral
      return `
        <line x1="99" y1="96" x2="117" y2="96" stroke="#181515" stroke-width="3.5" stroke-linecap="round"/>
        <line x1="143" y1="96" x2="161" y2="96" stroke="#181515" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="109" cy="110" r="4.8" fill="#161414"/>
        <circle cx="151" cy="110" r="4.8" fill="#161414"/>
        <line x1="115" y1="135" x2="145" y2="135" stroke="#4e2624" stroke-width="4" stroke-linecap="round"/>
      `;
  }
}

export function renderAvatarSVG(avatar, isPrime = false) {
  const skin = avatar?.skin || '#d4ab8c';
  const shirt = avatar?.shirt || '#24334b';
  const pants = avatar?.pants || '#17191f';
  const hat = avatar?.hat || 'fedora';
  const face = avatar?.face || 'smile';

  const crown = isPrime
    ? `<text x="130" y="20" text-anchor="middle" font-size="28" filter="drop-shadow(0 2px 4px rgba(0,0,0,0.35))">👑</text>`
    : '';

  return `
    <svg viewBox="0 0 260 360" class="menu-avatar-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Мягкая тень под персонажем -->
      <ellipse cx="130" cy="342" rx="74" ry="12" fill="rgba(17,17,17,0.2)"/>

      <!-- Ноги / Брюки -->
      <rect x="86" y="246" width="38" height="90" rx="14" fill="${pants}"/>
      <rect x="136" y="246" width="38" height="90" rx="14" fill="${pants}"/>
      <rect x="78" y="324" width="48" height="16" rx="8" fill="#111216"/>
      <rect x="134" y="324" width="48" height="16" rx="8" fill="#111216"/>

      <!-- Торс / Рубашка -->
      <path d="M62 178 C66 154, 96 146, 130 146 C164 146, 194 154, 198 178 L206 254 C206 266, 194 272, 180 272 L80 272 C66 272, 54 266, 54 254 Z" fill="${shirt}"/>
      <!-- Воротник -->
      <path d="M108 150 L130 184 L152 150 Z" fill="#f3ece0"/>
      <path d="M126 168 L130 218 L134 168 Z" fill="#8b2630"/>

      <!-- Руки -->
      <path d="M66 168 L42 238 C38 250, 56 258, 62 244 L80 188 Z" fill="${shirt}"/>
      <path d="M194 168 L218 238 C222 250, 204 258, 198 244 L180 188 Z" fill="${shirt}"/>
      <circle cx="50" cy="248" r="14" fill="${skin}"/>
      <circle cx="210" cy="248" r="14" fill="${skin}"/>

      <!-- Шея -->
      <rect x="114" y="132" width="32" height="24" rx="10" fill="${skin}"/>

      <!-- Голова и уши -->
      <circle cx="80" cy="112" r="11" fill="${skin}"/>
      <circle cx="180" cy="112" r="11" fill="${skin}"/>
      <ellipse cx="130" cy="106" rx="48" ry="50" fill="${skin}"/>
      <!-- Нос -->
      <ellipse cx="130" cy="118" rx="7" ry="6" fill="rgba(0,0,0,0.08)"/>

      <!-- Лицо (14 эмоций) -->
      ${renderFace(face)}

      <!-- Шляпа -->
      ${renderHat(hat)}
      ${crown}
    </svg>
  `;
}
