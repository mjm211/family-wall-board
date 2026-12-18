/*
  The kids' characters, drawn here so they look the same on every screen
  (an emoji looks different on Android, iPhone and a laptop).
  A kid's `character` in data.js names one of these; anything else, such as
  a plain emoji, is shown as it is.

  Each drawing outlines its shapes once with a thick stroke and then fills
  them again on top, so overlapping parts read as one outlined shape.
*/
window.BOARD_CHARACTERS = {
  dragon: `
<svg class="char-svg dragon" viewBox="0 0 100 100" aria-hidden="true">
  <path d="M40 52 C34 36 24 26 14 22 C18 30 14 34 18 40 C12 42 12 48 16 52 C12 56 16 62 22 62 Z"
        fill="#7fdca2" stroke="#1f7a40" stroke-width="3" stroke-linejoin="round"/>
  <path d="M18 40 L34 48 M16 52 L32 54" stroke="#1f7a40" stroke-width="2" fill="none" stroke-linecap="round"/>
  <g fill="#ff9f2e" stroke="#b85c00" stroke-width="2" stroke-linejoin="round">
    <path d="M44 30 L40 20 L50 25 Z"/><path d="M36 42 L28 36 L38 32 Z"/>
    <path d="M30 56 L20 54 L28 47 Z"/><path d="M24 68 L14 70 L20 61 Z"/>
  </g>
  <g class="outline" stroke="#1f7a40" stroke-width="6" stroke-linejoin="round" fill="#1f7a40">
    <path d="M30 84 C18 86 8 82 8 70 C8 64 12 62 14 62"/>
    <path d="M14 62 L4 58 L10 70 Z"/>
    <ellipse cx="46" cy="74" rx="24" ry="20"/>
    <circle cx="62" cy="40" r="22"/>
    <ellipse cx="80" cy="47" rx="15" ry="11"/>
    <ellipse cx="36" cy="93" rx="9" ry="5"/><ellipse cx="60" cy="93" rx="9" ry="5"/>
  </g>
  <g fill="#3dbb6a">
    <path d="M30 84 C18 86 8 82 8 70 C8 64 12 62 14 62" fill="none" stroke="#3dbb6a" stroke-width="5" stroke-linecap="round"/>
    <path d="M14 62 L4 58 L10 70 Z" fill="#ff9f2e"/>
    <ellipse cx="46" cy="74" rx="24" ry="20"/>
    <circle cx="62" cy="40" r="22"/>
    <ellipse cx="80" cy="47" rx="15" ry="11"/>
    <ellipse cx="36" cy="93" rx="9" ry="5"/><ellipse cx="60" cy="93" rx="9" ry="5"/>
  </g>
  <ellipse cx="54" cy="77" rx="13" ry="14" fill="#ffe08a"/>
  <path d="M44 72 H64 M42 79 H66 M45 86 H63" stroke="#e0b440" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="68" cy="70" rx="5" ry="7" fill="#3dbb6a" stroke="#1f7a40" stroke-width="2.5" transform="rotate(-25 68 70)"/>
  <g fill="#fff4d6" stroke="#b85c00" stroke-width="2" stroke-linejoin="round">
    <path d="M50 24 L44 6 L58 20 Z"/><path d="M66 19 L70 2 L75 22 Z"/>
  </g>
  <ellipse cx="66" cy="36" rx="7" ry="8.5" fill="#fff"/>
  <ellipse cx="68" cy="37" rx="4.5" ry="6" fill="#1b2a3a"/>
  <circle cx="69.5" cy="34" r="1.8" fill="#fff"/>
  <ellipse cx="56" cy="50" rx="5" ry="3" fill="#ff8fa3" opacity=".7"/>
  <circle cx="87" cy="42" r="1.6" fill="#1f7a40"/><circle cx="91" cy="44" r="1.6" fill="#1f7a40"/>
  <path d="M70 54 Q78 59 88 53" stroke="#1f7a40" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <g class="puff" fill="#fff" stroke="#c9d3dc" stroke-width="1.5">
    <circle cx="96" cy="36" r="3"/><circle cx="99" cy="29" r="2"/>
  </g>
</svg>`,

  unicorn: `
<svg class="char-svg unicorn" viewBox="0 0 100 100" aria-hidden="true">
  <path class="outline" fill="#c2477e" stroke="#c2477e" stroke-width="6" stroke-linejoin="round"
        d="M40 99 C40 88 36 76 32 68 C24 67 14 66 11 59 C7 52 12 44 18 40 C24 32 32 26 42 24
           L50 12 L56 26 C64 30 70 38 74 50 C77 62 78 80 78 99 Z"/>
  <path fill="#ffd6e8"
        d="M40 99 C40 88 36 76 32 68 C24 67 14 66 11 59 C7 52 12 44 18 40 C24 32 32 26 42 24
           L50 12 L56 26 C64 30 70 38 74 50 C77 62 78 80 78 99 Z"/>
  <path d="M50 15 L54 25" stroke="#ffb3d1" stroke-width="3" stroke-linecap="round"/>
  <g stroke="#7a2e8f" stroke-width="2" stroke-linejoin="round">
    <path fill="#ff5fa2" d="M48 24 C58 18 70 22 72 32 C66 30 62 32 60 36 Z"/>
    <path fill="#c56cff" d="M60 34 C72 30 82 38 80 48 C76 44 70 44 68 48 Z"/>
    <path fill="#ff8ac0" d="M68 46 C80 44 90 54 86 64 C82 58 76 58 74 62 Z"/>
    <path fill="#a78bff" d="M73 60 C86 60 94 72 88 82 C84 76 78 76 76 80 Z"/>
    <path fill="#ff5fa2" d="M76 78 C88 80 94 92 90 99 L77 99 Z"/>
    <path fill="#c56cff" d="M44 26 C40 18 46 14 52 18 C50 22 48 24 46 28 Z"/>
  </g>
  <g transform="translate(0 4) rotate(-18 40 14)">
    <path d="M34 26 L40 -4 L46 26 Z" fill="#ffd54a" stroke="#c99400" stroke-width="2" stroke-linejoin="round"/>
    <path d="M35 20 L44 16 M36 13 L43 9 M38 6 L42 3" stroke="#c99400" stroke-width="2" stroke-linecap="round"/>
  </g>
  <path d="M28 44 Q34 38 40 44" stroke="#4a1d3a" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M28 43 L25 40 M32 40.5 L31 37 M37 40.5 L38 37" stroke="#4a1d3a" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="32" cy="54" rx="6" ry="3.5" fill="#ff7eb3" opacity=".75"/>
  <ellipse cx="16" cy="54" rx="2" ry="2.6" fill="#c2477e"/>
  <path d="M14 61 Q20 65 26 62" stroke="#c2477e" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <g class="sparkles" fill="#ffd54a" stroke="#ff5fa2" stroke-width="1">
    <path class="s1" d="M12 8 L14 15 L21 17 L14 19 L12 26 L10 19 L3 17 L10 15 Z"/>
    <path class="s2" d="M88 4 L89.6 9.4 L95 11 L89.6 12.6 L88 18 L86.4 12.6 L81 11 L86.4 9.4 Z"/>
    <path class="s3" d="M8 76 L9.4 80.6 L14 82 L9.4 83.4 L8 88 L6.6 83.4 L2 82 L6.6 80.6 Z"/>
    <path class="s4" d="M95 34 L96 37 L99 38 L96 39 L95 42 L94 39 L91 38 L94 37 Z"/>
  </g>
</svg>`
};
