/**
 * PORTRAIT EYES — Procedural Oil-Painting & Change Engine
 * Renders 16 unique vintage horror portraits with authentic painterly shading,
 * ornate antique frames, craquelure varnish texture, and deterministic subtle changes.
 */
(function (global) {
  'use strict';

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function statesDiffer(a, b) {
    const keys = Object.keys(a);
    for (const k of keys) {
      if (a[k] !== b[k]) return true;
    }
    return false;
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  // Deterministic pseudo-random helper for consistent canvas brush grain & cracks per portrait
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function drawRoundedRectPath(ctx, x, y, w, h, radii) {
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, radii);
      return;
    }
    const r = Array.isArray(radii)
      ? radii
      : [radii || 0, radii || 0, radii || 0, radii || 0];
    const [tl, tr, br, bl] = [
      Math.min(r[0] || 0, w / 2, h / 2),
      Math.min(r[1] || 0, w / 2, h / 2),
      Math.min(r[2] || 0, w / 2, h / 2),
      Math.min(r[3] || 0, w / 2, h / 2)
    ];
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
  }

  /**
   * 16 Unique Original Portraits covering all 15 required categories + 1 bonus portrait.
   */
  const PORTRAIT_CATALOG = [
    {
      id: 'old_man',
      title: 'Lord Henrik',
      category: 'Old Man',
      seed: 101,
      frameStyle: 'dark_mahogany',
      skinBase: '#C8A889',
      skinShadow: '#6F4F39',
      hairColor: '#CFCAC0',
      eyeColor: '#5B6E7D',
      bgPalette: ['#1E1815', '#0D0B0A'],
      hasCompanion: false,
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'eyesSideways', minLevel: 1, label: 'Shifted Gaze', desc: 'His eyes now glance sharply to the side.', apply: (s) => { s.eyeGaze = 'left'; } },
        { key: 'eyesClosed', minLevel: 1, label: 'Closed Eyes', desc: 'His weary eyes have shut completely.', apply: (s) => { s.eyesClosed = true; } },
        { key: 'subtleSmile', minLevel: 1, label: 'Unsettling Smile', desc: 'A faint, knowing smile curls beneath his beard.', apply: (s) => { s.mouthMode = 'smile'; } },
        { key: 'headTilt', minLevel: 1, label: 'Tilted Head', desc: 'His head leans noticeably to one shoulder.', apply: (s) => { s.headTilt = 0.11; } },
        { key: 'partialShadow', minLevel: 2, label: 'Creeping Shadow', desc: 'Half of his face is swallowed in darkness.', apply: (s) => { s.partialShadow = true; } },
        { key: 'silhouetteBehind', minLevel: 2, label: 'Watching Figure', desc: 'A tall dark silhouette stands behind his chair.', apply: (s) => { s.silhouetteBehind = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Altered Attire', desc: 'His gold watch chain has turned crimson and his collar loosened.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'mysterious_woman',
      title: 'Lady Evelyn',
      category: 'Mysterious Woman',
      seed: 202,
      frameStyle: 'antique_gold',
      skinBase: '#D5B8A0',
      skinShadow: '#734E46',
      hairColor: '#1E1518',
      eyeColor: '#B27C3A',
      bgPalette: ['#23161D', '#0B090D'],
      hasCompanion: false,
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'eyesSideways', minLevel: 1, label: 'Shifted Gaze', desc: 'Her amber eyes dart silently toward the corner.', apply: (s) => { s.eyeGaze = 'right'; } },
        { key: 'subtleSmile', minLevel: 1, label: 'Subtle Smile', desc: 'Her lips curl into a secretive smirk.', apply: (s) => { s.mouthMode = 'smile'; } },
        { key: 'headTilt', minLevel: 1, label: 'Tilted Head', desc: 'Her veiled head tilts slightly toward you.', apply: (s) => { s.headTilt = -0.10; } },
        { key: 'newObject', minLevel: 2, label: 'Appeared Candle', desc: 'A lit tallow candle appeared behind her veil.', apply: (s) => { s.bgObject = 'candle'; } },
        { key: 'partialShadow', minLevel: 2, label: 'Half-Shadowed', desc: 'A cold shadow obscures the left side of her face.', apply: (s) => { s.partialShadow = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Crimson Brooch', desc: 'Her pearl cameo brooch has turned blood-red.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'young_child',
      title: 'Master Julian',
      category: 'Young Child',
      seed: 303,
      frameStyle: 'dark_mahogany',
      skinBase: '#DFC3AD',
      skinShadow: '#876354',
      hairColor: '#5B3926',
      eyeColor: '#3A2E2A',
      bgPalette: ['#1B1E24', '#0A0B0F'],
      hasCompanion: true, // Holds small wooden doll/horse
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'eyesSideways', minLevel: 1, label: 'Shifted Gaze', desc: 'The child looks sideways as if hearing footsteps.', apply: (s) => { s.eyeGaze = 'left'; } },
        { key: 'subtleSmile', minLevel: 1, label: 'Eerie Smile', desc: 'His innocent expression shifts to a wide unnatural grin.', apply: (s) => { s.mouthMode = 'strangeSmile'; } },
        { key: 'eyesClosed', minLevel: 1, label: 'Closed Eyes', desc: 'The boy’s dark eyes have closed.', apply: (s) => { s.eyesClosed = true; } },
        { key: 'figureDisappears', minLevel: 2, label: 'Vanished Doll', desc: 'The wooden toy doll in his hands has vanished.', apply: (s) => { s.companionPresent = false; } },
        { key: 'silhouetteBehind', minLevel: 2, label: 'Looming Shadow', desc: 'A tall figure stands behind him in the nursery gloom.', apply: (s) => { s.silhouetteBehind = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Darkened Collar', desc: 'His white sailor collar is now stained dark burgundy.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'victorian_gentleman',
      title: 'Lord Ashworth',
      category: 'Victorian Gentleman',
      seed: 404,
      frameStyle: 'antique_gold',
      skinBase: '#CEA98E',
      skinShadow: '#735042',
      hairColor: '#2E221D',
      eyeColor: '#4B5D55',
      bgPalette: ['#24171A', '#0D090B'],
      hasCompanion: false,
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'eyesSideways', minLevel: 1, label: 'Sideways Glance', desc: 'His eyes peer suspiciously to the right.', apply: (s) => { s.eyeGaze = 'right'; } },
        { key: 'expressionShift', minLevel: 1, label: 'Stern Scowl', desc: 'His brow furrows sharply in sudden anger.', apply: (s) => { s.browMode = 'furrowed'; s.mouthMode = 'tense'; } },
        { key: 'headTilt', minLevel: 1, label: 'Tilted Head', desc: 'His posture leans forward at an odd angle.', apply: (s) => { s.headTilt = 0.095; } },
        { key: 'newObject', minLevel: 2, label: 'Black Raven', desc: 'A black raven now perches on the bookshelf behind him.', apply: (s) => { s.bgObject = 'raven'; } },
        { key: 'partialShadow', minLevel: 2, label: 'Shadowed Brow', desc: 'Deep darkness covers half his face and monocle.', apply: (s) => { s.partialShadow = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Missing Monocle & Red Tie', desc: 'His gold monocle vanished and his cravat turned crimson.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'elderly_woman',
      title: 'Dowager Clara',
      category: 'Elderly Woman',
      seed: 505,
      frameStyle: 'dark_mahogany',
      skinBase: '#CBB6A4',
      skinShadow: '#6C5950',
      hairColor: '#B8B3AE',
      eyeColor: '#697782',
      bgPalette: ['#1B171D', '#0A090C'],
      hasCompanion: false,
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'eyesClosed', minLevel: 1, label: 'Closed Eyes', desc: 'Her pale eyes have slowly drifted shut.', apply: (s) => { s.eyesClosed = true; } },
        { key: 'subtleSmile', minLevel: 1, label: 'Crooked Smile', desc: 'Her pursed mouth curves into a thin, knowing grin.', apply: (s) => { s.mouthMode = 'smile'; } },
        { key: 'eyesSideways', minLevel: 1, label: 'Sideways Stare', desc: 'She watches something just outside the frame.', apply: (s) => { s.eyeGaze = 'left'; } },
        { key: 'newObject', minLevel: 2, label: 'Hourglass', desc: 'A dusty hourglass appeared on the shelf behind her.', apply: (s) => { s.bgObject = 'hourglass'; } },
        { key: 'silhouetteBehind', minLevel: 2, label: 'Watcher Behind', desc: 'A gaunt figure looms silently behind her lace cap.', apply: (s) => { s.silhouetteBehind = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Torn Lace Collar', desc: 'Her white lace collar turned black with a crimson pin.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'faceless_figure',
      title: 'The Unremembered',
      category: 'Faceless Figure',
      seed: 606,
      frameStyle: 'cracked_ebony',
      skinBase: '#BFA992',
      skinShadow: '#5C4D43',
      hairColor: '#19171B',
      eyeColor: '#09090D',
      bgPalette: ['#15161B', '#08080B'],
      hasCompanion: false,
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'headTilt', minLevel: 1, label: 'Head Tilted', desc: 'The blank face tilts menacingly to the side.', apply: (s) => { s.headTilt = -0.13; } },
        { key: 'expressionShift', minLevel: 1, label: 'Emerging Eyes', desc: 'Two hollow, dark eyes press faintly through the blank face.', apply: (s) => { s.emergeEyes = true; } },
        { key: 'partialShadow', minLevel: 2, label: 'Half-Shadowed', desc: 'Half of the smooth visage fades into pitch shadow.', apply: (s) => { s.partialShadow = true; } },
        { key: 'newObject', minLevel: 2, label: 'Blood Handprint', desc: 'A faint crimson handprint appeared on the wall behind.', apply: (s) => { s.bgObject = 'handprint'; } },
        { key: 'silhouetteBehind', minLevel: 2, label: 'Second Figure', desc: 'Another tall silhouette materialized behind its shoulder.', apply: (s) => { s.silhouetteBehind = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Crimson Scarf', desc: 'A dark blood-red cravat appeared at the collar.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'pale_woman',
      title: 'Isolde',
      category: 'Pale Woman',
      seed: 707,
      frameStyle: 'cracked_ebony',
      skinBase: '#DED4C8',
      skinShadow: '#6F7282',
      hairColor: '#121116',
      eyeColor: '#768EA6',
      bgPalette: ['#151B24', '#08090E'],
      hasCompanion: true, // White moth / moonlit rose behind
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'eyesSideways', minLevel: 1, label: 'Cold Glance', desc: 'Her icy blue eyes shifted sideways.', apply: (s) => { s.eyeGaze = 'right'; } },
        { key: 'expressionShift', minLevel: 1, label: 'Silent Gasp', desc: 'Her bloodless lips parted in a silent gasp.', apply: (s) => { s.mouthMode = 'parted'; s.browMode = 'wide'; } },
        { key: 'eyesClosed', minLevel: 1, label: 'Closed Eyes', desc: 'Her pale lids closed like a porcelain statue.', apply: (s) => { s.eyesClosed = true; } },
        { key: 'figureDisappears', minLevel: 2, label: 'Vanished Moon-Moth', desc: 'The pale moth perched near the window disappeared.', apply: (s) => { s.companionPresent = false; } },
        { key: 'partialShadow', minLevel: 2, label: 'Creeping Darkness', desc: 'A heavy shadow crept across her left cheek.', apply: (s) => { s.partialShadow = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Blood-Stained Veil', desc: 'Her ivory bridal shawl darkened to deep burgundy.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'royal_portrait',
      title: 'King Aurelius',
      category: 'Royal Portrait',
      seed: 808,
      frameStyle: 'antique_gold',
      skinBase: '#C79F82',
      skinShadow: '#6B4635',
      hairColor: '#36261E',
      eyeColor: '#5B4535',
      bgPalette: ['#2D141B', '#0B080A'],
      hasCompanion: false,
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'eyesSideways', minLevel: 1, label: 'Sideways Gaze', desc: 'The monarch glares off toward the left.', apply: (s) => { s.eyeGaze = 'left'; } },
        { key: 'subtleSmile', minLevel: 1, label: 'Cruel Smile', desc: 'A cold, mocking smile pulls at his mouth.', apply: (s) => { s.mouthMode = 'smile'; } },
        { key: 'headTilt', minLevel: 1, label: 'Crooked Crown', desc: 'His head and crown tilted slightly off-axis.', apply: (s) => { s.headTilt = 0.09; } },
        { key: 'newObject', minLevel: 2, label: 'Iron Key', desc: 'An antique iron key appeared hanging by the pillar.', apply: (s) => { s.bgObject = 'key'; } },
        { key: 'silhouetteBehind', minLevel: 2, label: 'Assassin Behind', desc: 'A hooded shadow stands behind the crimson drape.', apply: (s) => { s.silhouetteBehind = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Tarnished Mantle', desc: 'His ermine collar darkened and the crown gems turned red.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'mysterious_girl',
      title: 'Annabelle',
      category: 'Mysterious Girl',
      seed: 909,
      frameStyle: 'dark_mahogany',
      skinBase: '#DCC4B4',
      skinShadow: '#7A5E5B',
      hairColor: '#191418',
      eyeColor: '#3F564F',
      bgPalette: ['#1E161E', '#09080C'],
      hasCompanion: true, // Holds red rose / porcelain charm
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'headTilt', minLevel: 1, label: 'Tilted Head', desc: 'Her head cocked unnaturally to the side.', apply: (s) => { s.headTilt = 0.125; } },
        { key: 'subtleSmile', minLevel: 1, label: 'Strange Smile', desc: 'Her solemn mouth stretched into a wide eerie smile.', apply: (s) => { s.mouthMode = 'strangeSmile'; } },
        { key: 'eyesSideways', minLevel: 1, label: 'Shifted Gaze', desc: 'Her jade eyes look sideways beneath her bangs.', apply: (s) => { s.eyeGaze = 'right'; } },
        { key: 'figureDisappears', minLevel: 2, label: 'Missing Rose', desc: 'The crimson rose in her hand vanished.', apply: (s) => { s.companionPresent = false; } },
        { key: 'partialShadow', minLevel: 2, label: 'Darkened Face', desc: 'Deep shadow fell across half of her porcelain face.', apply: (s) => { s.partialShadow = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Crimson Ribbons', desc: 'Her black hair ribbons and collar turned blood-red.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'shadow_figure',
      title: 'The Umbral Guest',
      category: 'Shadow Figure',
      seed: 1010,
      frameStyle: 'cracked_ebony',
      skinBase: '#19181F',
      skinShadow: '#07070A',
      hairColor: '#0A0A0E',
      eyeColor: '#D8C8AA',
      bgPalette: ['#1D212B', '#09090D'],
      hasCompanion: true, // Pale clasped hands visible
      baseState: {
        eyeGaze: 'center',
        eyesClosed: true, // Hood originally pitch dark inside!
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'expressionShift', minLevel: 1, label: 'Pinpoint Eyes', desc: 'Two pale watching eyes opened inside the dark hood.', apply: (s) => { s.eyesClosed = false; s.emergeEyes = true; } },
        { key: 'headTilt', minLevel: 1, label: 'Bent Hood', desc: 'The hooded silhouette tilted forward curiously.', apply: (s) => { s.headTilt = -0.11; } },
        { key: 'figureDisappears', minLevel: 2, label: 'Vanished Hands', desc: 'Its pale clasped hands melted into the dark cloak.', apply: (s) => { s.companionPresent = false; } },
        { key: 'newObject', minLevel: 2, label: 'Glowing Candle', desc: 'A faint candle flame appeared in the doorway behind it.', apply: (s) => { s.bgObject = 'candle'; } },
        { key: 'silhouetteBehind', minLevel: 2, label: 'Twin Shadow', desc: 'A second dark silhouette emerged behind the doorframe.', apply: (s) => { s.silhouetteBehind = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Crimson Clasp', desc: 'A glowing blood-red clasp appeared on its cloak.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'old_artist',
      title: 'Maestro Bellini',
      category: 'Old Artist',
      seed: 1111,
      frameStyle: 'dark_mahogany',
      skinBase: '#C6A081',
      skinShadow: '#6A4834',
      hairColor: '#9D9790',
      eyeColor: '#4A3A2E',
      bgPalette: ['#201A15', '#0B0908'],
      hasCompanion: true, // Palette & brush in hand
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'eyesSideways', minLevel: 1, label: 'Sideways Gaze', desc: 'The painter’s intense eyes shifted toward the easel.', apply: (s) => { s.eyeGaze = 'left'; } },
        { key: 'expressionShift', minLevel: 1, label: 'Wide-Eyed Stare', desc: 'His brows shot up in sudden alarm.', apply: (s) => { s.browMode = 'wide'; s.mouthMode = 'parted'; } },
        { key: 'headTilt', minLevel: 1, label: 'Tilted Beret', desc: 'His head and velvet beret tilted sideways.', apply: (s) => { s.headTilt = 0.10; } },
        { key: 'figureDisappears', minLevel: 2, label: 'Missing Palette', desc: 'His wooden palette and paintbrush vanished from his hand.', apply: (s) => { s.companionPresent = false; } },
        { key: 'partialShadow', minLevel: 2, label: 'Shadowed Face', desc: 'Half of his weathered face slipped into shadow.', apply: (s) => { s.partialShadow = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Crimson Smock', desc: 'His ochre smock became stained with deep red paint.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'closed_eyes',
      title: 'The Sleeper',
      category: 'Portrait with Closed Eyes',
      seed: 1212,
      frameStyle: 'antique_gold',
      skinBase: '#D0B9A7',
      skinShadow: '#6F5A54',
      hairColor: '#44352E',
      eyeColor: '#8B202B', // Unsettling crimson/dark amber when opened!
      bgPalette: ['#171923', '#09090D'],
      hasCompanion: true, // Lit taper candle beside him
      baseState: {
        eyeGaze: 'center',
        eyesClosed: true, // ORIGINALLY CLOSED!
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'eyesClosed', minLevel: 1, label: 'Eyes Opened', desc: 'The Sleeper’s eyes snapped wide open and stare at you.', apply: (s) => { s.eyesClosed = false; } },
        { key: 'subtleSmile', minLevel: 1, label: 'Sleepwalker Smile', desc: 'A quiet, unsettling smile formed while his eyes stayed shut.', apply: (s) => { s.mouthMode = 'smile'; } },
        { key: 'headTilt', minLevel: 1, label: 'Head Raised/Tilted', desc: 'His resting head tilted sharply to one side.', apply: (s) => { s.headTilt = -0.115; } },
        { key: 'figureDisappears', minLevel: 2, label: 'Extinguished Candle', desc: 'The taper candle beside him disappeared.', apply: (s) => { s.companionPresent = false; } },
        { key: 'silhouetteBehind', minLevel: 2, label: 'Shadow Behind', desc: 'A dark figure now watches over the sleeper.', apply: (s) => { s.silhouetteBehind = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Opened + Crimson Eyes', desc: 'His eyes opened and his collar turned dark red.', apply: (s) => { s.eyesClosed = false; s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'strange_smile',
      title: 'The Jester of Blackwood',
      category: 'Portrait with a Strange Smile',
      seed: 1313,
      frameStyle: 'dark_mahogany',
      skinBase: '#D7BEA8',
      skinShadow: '#6F504A',
      hairColor: '#2A1D21',
      eyeColor: '#6D7A56',
      bgPalette: ['#28131A', '#0A080C'],
      hasCompanion: false,
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'strangeSmile', // ORIGINALLY HAS STRANGE SMILE!
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'raised',
        emergeEyes: false
      },
      mutations: [
        { key: 'expressionShift', minLevel: 1, label: 'Smile Vanished', desc: 'His strange grin dropped into a cold, deadpan stare.', apply: (s) => { s.mouthMode = 'neutral'; s.browMode = 'neutral'; } },
        { key: 'eyesSideways', minLevel: 1, label: 'Sideways Leer', desc: 'His eyes shifted sideways while keeping that grin.', apply: (s) => { s.eyeGaze = 'left'; } },
        { key: 'eyesClosed', minLevel: 1, label: 'Shut Eyes', desc: 'His eyelids shut tightly above his crooked grin.', apply: (s) => { s.eyesClosed = true; } },
        { key: 'partialShadow', minLevel: 2, label: 'Half-Shadowed', desc: 'Half of his grinning face plunged into shadow.', apply: (s) => { s.partialShadow = true; } },
        { key: 'newObject', minLevel: 2, label: 'Perched Raven', desc: 'A dark raven appeared behind his shoulder.', apply: (s) => { s.bgObject = 'raven'; } },
        { key: 'clothingChange', minLevel: 3, label: 'Blood Buttons', desc: 'His brass doublet buttons and collar turned crimson.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'unusual_expression',
      title: 'The Witness',
      category: 'Unusual Facial Expression',
      seed: 1414,
      frameStyle: 'cracked_ebony',
      skinBase: '#C8AE98',
      skinShadow: '#65514B',
      hairColor: '#3A312C',
      eyeColor: '#8292A9',
      bgPalette: ['#171D26', '#09090D'],
      hasCompanion: false,
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'parted', // ORIGINALLY STARTLED / UNUSUAL!
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'wide',
        emergeEyes: false
      },
      mutations: [
        { key: 'expressionShift', minLevel: 1, label: 'Sudden Calm', desc: 'His startled expression flattened into an eerie smile.', apply: (s) => { s.mouthMode = 'smile'; s.browMode = 'neutral'; } },
        { key: 'eyesSideways', minLevel: 1, label: 'Panicked Glance', desc: 'His wide eyes darted violently to the right.', apply: (s) => { s.eyeGaze = 'right'; } },
        { key: 'headTilt', minLevel: 1, label: 'Head Recoiled', desc: 'His head tilted sharply away from the viewer.', apply: (s) => { s.headTilt = 0.11; } },
        { key: 'silhouetteBehind', minLevel: 2, label: 'Pursuer Behind', desc: 'A shadowed figure appeared right behind his window.', apply: (s) => { s.silhouetteBehind = true; } },
        { key: 'newObject', minLevel: 2, label: 'Blood Handprint', desc: 'A faint handprint appeared on the windowpane.', apply: (s) => { s.bgObject = 'handprint'; } },
        { key: 'clothingChange', minLevel: 3, label: 'Torn Collar', desc: 'His high coat collar turned burgundy with a gold pin.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'dark_background',
      title: 'Brother Malakor',
      category: 'Dark Background Portrait',
      seed: 1515,
      frameStyle: 'cracked_ebony',
      skinBase: '#BFA691',
      skinShadow: '#4D3D35',
      hairColor: '#17151A',
      eyeColor: '#6C5949',
      bgPalette: ['#0B0B0F', '#040406'],
      hasCompanion: true, // Faint golden halo/symbol behind head
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'eyesClosed', minLevel: 1, label: 'Eyes Shut', desc: 'The monk closed his sunken eyes in silent prayer.', apply: (s) => { s.eyesClosed = true; } },
        { key: 'eyesSideways', minLevel: 1, label: 'Shifted Gaze', desc: 'His eyes glanced sideways out of the blackness.', apply: (s) => { s.eyeGaze = 'left'; } },
        { key: 'subtleSmile', minLevel: 1, label: 'Wicked Smile', desc: 'A thin unnatural smile cracked his solemn face.', apply: (s) => { s.mouthMode = 'smile'; } },
        { key: 'figureDisappears', minLevel: 2, label: 'Vanished Halo', desc: 'The faint tarnished halo behind his hood disappeared.', apply: (s) => { s.companionPresent = false; } },
        { key: 'newObject', minLevel: 2, label: 'Floating Candle', desc: 'A dim candle flame materialized in the dark void.', apply: (s) => { s.bgObject = 'candle'; } },
        { key: 'clothingChange', minLevel: 3, label: 'Crimson Habit', desc: 'His dark cowl trim turned deep blood-red.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    },
    {
      id: 'virtuoso',
      title: 'Maestro Moros',
      category: 'The Forgotten Virtuoso',
      seed: 1616,
      frameStyle: 'antique_gold',
      skinBase: '#D0B49F',
      skinShadow: '#6A5049',
      hairColor: '#1E1A1E',
      eyeColor: '#566473',
      bgPalette: ['#24141A', '#0A090D'],
      hasCompanion: true, // Violin resting at shoulder
      baseState: {
        eyeGaze: 'center',
        eyesClosed: false,
        mouthMode: 'neutral',
        headTilt: 0,
        partialShadow: false,
        bgObject: null,
        companionPresent: true,
        silhouetteBehind: false,
        clothingVariant: 0,
        browMode: 'neutral',
        emergeEyes: false
      },
      mutations: [
        { key: 'eyesSideways', minLevel: 1, label: 'Sideways Gaze', desc: 'The violinist glanced sharply to the side.', apply: (s) => { s.eyeGaze = 'right'; } },
        { key: 'headTilt', minLevel: 1, label: 'Tilted Head', desc: 'His head leaned steeply toward his shoulder.', apply: (s) => { s.headTilt = -0.11; } },
        { key: 'figureDisappears', minLevel: 2, label: 'Missing Violin', desc: 'The antique violin resting on his shoulder vanished.', apply: (s) => { s.companionPresent = false; } },
        { key: 'partialShadow', minLevel: 2, label: 'Half-Shadowed', desc: 'Heavy shadow engulfed half his face.', apply: (s) => { s.partialShadow = true; } },
        { key: 'silhouetteBehind', minLevel: 2, label: 'Stage Shadow', desc: 'A watching silhouette stepped behind the velvet curtain.', apply: (s) => { s.silhouetteBehind = true; } },
        { key: 'clothingChange', minLevel: 3, label: 'Red Cravat Pin', desc: 'His silver cravat pin and lapel turned crimson.', apply: (s) => { s.clothingVariant = 1; } }
      ]
    }
  ];

  /**
   * Draw antique oil canvas texture & craquelure varnish cracks
   */
  function drawCanvasTexture(ctx, x, y, w, h, seed) {
    const rand = mulberry32(seed);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // Subtle linen weave lines
    ctx.strokeStyle = 'rgba(216, 200, 170, 0.032)';
    ctx.lineWidth = 1;
    for (let px = x; px < x + w; px += 4) {
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px, y + h);
      ctx.stroke();
    }
    for (let py = y; py < y + h; py += 4) {
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
      ctx.stroke();
    }

    // Painterly age flecks
    for (let i = 0; i < 45; i++) {
      const fx = x + rand() * w;
      const fy = y + rand() * h;
      const r = 0.6 + rand() * 1.4;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(9,9,13,0.12)' : 'rgba(216,200,170,0.06)';
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine craquelure varnish cracks
    ctx.strokeStyle = 'rgba(9, 9, 13, 0.24)';
    ctx.lineWidth = 0.7;
    for (let c = 0; c < 7; c++) {
      let cx = x + rand() * w;
      let cy = y + rand() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      const segs = 4 + Math.floor(rand() * 4);
      for (let s = 0; s < segs; s++) {
        cx += (rand() - 0.5) * 26;
        cy += (rand() - 0.5) * 26;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Inner painting vignette
    const vig = ctx.createRadialGradient(
      x + w * 0.5, y + h * 0.44, w * 0.2,
      x + w * 0.5, y + h * 0.5, w * 0.78
    );
    vig.addColorStop(0, 'rgba(9,9,13,0)');
    vig.addColorStop(0.75, 'rgba(9,9,13,0.28)');
    vig.addColorStop(1, 'rgba(9,9,13,0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(x, y, w, h);

    ctx.restore();
  }

  /**
   * Draw ornate antique wooden / gold / cracked ebony frame
   */
  function drawAntiqueFrame(ctx, w, h, style) {
    const fw = Math.round(w * 0.085); // Frame thickness
    const innerX = fw;
    const innerY = fw;
    const innerW = w - fw * 2;
    const innerH = h - fw * 2;

    let outerColor = '#2A1B14';
    let midColor = '#4A3122';
    let rimColor = '#B28A50';
    let darkBevel = '#09090D';

    if (style === 'antique_gold') {
      outerColor = '#4A361B';
      midColor = '#8E6B38';
      rimColor = '#D8B67A';
      darkBevel = '#1C1309';
    } else if (style === 'cracked_ebony') {
      outerColor = '#121015';
      midColor = '#252129';
      rimColor = '#82715A';
      darkBevel = '#050507';
    }

    // Outer molding
    ctx.fillStyle = outerColor;
    ctx.fillRect(0, 0, w, fw);
    ctx.fillRect(0, h - fw, w, fw);
    ctx.fillRect(0, 0, fw, h);
    ctx.fillRect(w - fw, 0, fw, h);

    // Beveled mid frame band
    const pad = Math.round(fw * 0.25);
    ctx.strokeStyle = midColor;
    ctx.lineWidth = Math.round(fw * 0.42);
    ctx.strokeRect(pad + fw * 0.2, pad + fw * 0.2, w - (pad + fw * 0.2) * 2, h - (pad + fw * 0.2) * 2);

    // Outer highlight & inner dark lip
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(innerX - 2, innerY - 2, innerW + 4, innerH + 4);

    ctx.strokeStyle = darkBevel;
    ctx.lineWidth = 3;
    ctx.strokeRect(innerX + 1, innerY + 1, innerW - 2, innerH - 2);

    // Corner antique studs / filigree flourishes
    const corners = [
      [fw * 0.5, fw * 0.5],
      [w - fw * 0.5, fw * 0.5],
      [fw * 0.5, h - fw * 0.5],
      [w - fw * 0.5, h - fw * 0.5]
    ];
    for (const [cx, cy] of corners) {
      ctx.fillStyle = rimColor;
      ctx.beginPath();
      ctx.arc(cx, cy, fw * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = darkBevel;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Bottom brass nameplate plaque
    const plateW = Math.round(w * 0.36);
    const plateH = Math.round(fw * 0.58);
    const plateX = Math.round((w - plateW) * 0.5);
    const plateY = h - fw * 0.8;
    ctx.fillStyle = '#332515';
    ctx.fillRect(plateX, plateY, plateW, plateH);
    ctx.strokeStyle = '#B28A50';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(plateX, plateY, plateW, plateH);
  }

  /**
   * Draw painting interior background + optional uncanny background variations
   */
  function drawBackgroundScene(ctx, def, state, x, y, w, h) {
    // Rich gradient base
    const grad = ctx.createRadialGradient(
      x + w * 0.5, y + h * 0.38, w * 0.05,
      x + w * 0.5, y + h * 0.5, h * 0.72
    );
    grad.addColorStop(0, def.bgPalette[0]);
    grad.addColorStop(1, def.bgPalette[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Portrait-specific atmospheric setting
    ctx.save();
    if (def.id === 'old_man' || def.id === 'victorian_gentleman') {
      // Bookshelf / library paneling
      ctx.fillStyle = 'rgba(15, 11, 10, 0.55)';
      ctx.fillRect(x, y, w * 0.25, h);
      ctx.fillStyle = 'rgba(178, 138, 80, 0.12)';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(x + 8, y + h * (0.18 + i * 0.14), w * 0.18, 3);
      }
    } else if (def.id === 'mysterious_woman' || def.id === 'strange_smile') {
      // Stone Gothic arch behind subject
      ctx.strokeStyle = 'rgba(130, 146, 169, 0.12)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.42, w * 0.36, Math.PI, 0);
      ctx.stroke();
    } else if (def.id === 'young_child' || def.id === 'pale_woman' || def.id === 'unusual_expression') {
      // Dim arched window on right/left
      const wx = x + w * 0.66;
      const wy = y + h * 0.12;
      ctx.fillStyle = 'rgba(130, 146, 169, 0.16)';
      ctx.beginPath();
      drawRoundedRectPath(ctx, wx, wy, w * 0.24, h * 0.38, [w * 0.12, w * 0.12, 2, 2]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(9, 9, 13, 0.7)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(wx + w * 0.12, wy);
      ctx.lineTo(wx + w * 0.12, wy + h * 0.38);
      ctx.moveTo(wx, wy + h * 0.19);
      ctx.lineTo(wx + w * 0.24, wy + h * 0.19);
      ctx.stroke();
    } else if (def.id === 'royal_portrait' || def.id === 'virtuoso' || def.id === 'mysterious_girl') {
      // Draped velvet curtain on left
      ctx.fillStyle = 'rgba(72, 29, 41, 0.45)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w * 0.34, y);
      ctx.quadraticCurveTo(x + w * 0.18, y + h * 0.45, x + w * 0.28, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
    } else if (def.id === 'old_artist') {
      // Canvas & easel corner on left
      ctx.strokeStyle = 'rgba(178, 138, 80, 0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.12, y + h);
      ctx.lineTo(x + w * 0.22, y + h * 0.15);
      ctx.stroke();
      ctx.fillStyle = 'rgba(216, 200, 170, 0.12)';
      ctx.fillRect(x + w * 0.04, y + h * 0.22, w * 0.22, h * 0.32);
    } else if (def.id === 'shadow_figure') {
      // Interior doorframe behind the umbral guest
      ctx.fillStyle = 'rgba(9, 9, 13, 0.65)';
      ctx.fillRect(x + w * 0.18, y + h * 0.08, w * 0.64, h * 0.92);
      ctx.strokeStyle = 'rgba(130, 146, 169, 0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + w * 0.18, y + h * 0.08, w * 0.64, h * 0.92);
    } else if (def.id === 'dark_background' && state.companionPresent) {
      // Faint tarnished halo behind Brother Malakor
      ctx.strokeStyle = 'rgba(178, 138, 80, 0.26)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.38, w * 0.24, 0, Math.PI * 2);
      ctx.stroke();
    } else if (def.id === 'elderly_woman') {
      // Faded damask tapestry pattern
      ctx.strokeStyle = 'rgba(178, 138, 80, 0.08)';
      ctx.lineWidth = 1.2;
      for (let gx = x + 22; gx < x + w; gx += 34) {
        for (let gy = y + 22; gy < y + h; gy += 38) {
          ctx.beginPath();
          ctx.moveTo(gx, gy - 8);
          ctx.lineTo(gx + 6, gy);
          ctx.lineTo(gx, gy + 8);
          ctx.lineTo(gx - 6, gy);
          ctx.closePath();
          ctx.stroke();
        }
      }
    }

    // Companion background elements (can disappear when companionPresent === false)
    if (def.id === 'pale_woman' && state.companionPresent) {
      // Pale moon-moth near window
      const mx = x + w * 0.78;
      const my = y + h * 0.28;
      ctx.fillStyle = 'rgba(216, 200, 170, 0.78)';
      ctx.beginPath();
      ctx.ellipse(mx - 6, my, 6, 4, -0.35, 0, Math.PI * 2);
      ctx.ellipse(mx + 6, my, 6, 4, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    if (def.id === 'closed_eyes' && state.companionPresent) {
      // Lit taper candle beside The Sleeper
      const cx = x + w * 0.80;
      const cy = y + h * 0.58;
      const glow = ctx.createRadialGradient(cx, cy - 16, 2, cx, cy - 16, 36);
      glow.addColorStop(0, 'rgba(220, 170, 90, 0.45)');
      glow.addColorStop(1, 'rgba(220, 170, 90, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy - 16, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D8C8AA';
      ctx.fillRect(cx - 4, cy, 8, 36);
      ctx.fillStyle = '#E8B85D';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 8, 3.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Silhouette appearing behind the subject
    if (state.silhouetteBehind) {
      const sx = x + w * 0.74;
      const sy = y + h * 0.48;
      ctx.fillStyle = 'rgba(6, 6, 9, 0.88)';
      ctx.beginPath();
      ctx.ellipse(sx, sy - h * 0.12, w * 0.095, h * 0.095, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx - w * 0.16, y + h);
      ctx.quadraticCurveTo(sx - w * 0.12, sy - h * 0.02, sx, sy - h * 0.02);
      ctx.quadraticCurveTo(sx + w * 0.14, sy - h * 0.02, sx + w * 0.18, y + h);
      ctx.closePath();
      ctx.fill();
      // Subtle rim & watching eyes
      ctx.fillStyle = 'rgba(216, 200, 170, 0.62)';
      ctx.beginPath();
      ctx.arc(sx - 6, sy - h * 0.125, 1.8, 0, Math.PI * 2);
      ctx.arc(sx + 6, sy - h * 0.125, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // New appearing background objects
    if (state.bgObject === 'candle') {
      const cx = x + w * 0.21;
      const cy = y + h * 0.56;
      const glow = ctx.createRadialGradient(cx, cy - 14, 2, cx, cy - 14, 34);
      glow.addColorStop(0, 'rgba(230, 175, 92, 0.52)');
      glow.addColorStop(1, 'rgba(230, 175, 92, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy - 14, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D8C8AA';
      ctx.fillRect(cx - 3.5, cy, 7, 32);
      ctx.fillStyle = '#F2C36B';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 7, 3.2, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.bgObject === 'raven') {
      const rx = x + w * 0.77;
      const ry = y + h * 0.44;
      ctx.fillStyle = '#09090D';
      ctx.beginPath();
      ctx.ellipse(rx, ry, 13, 18, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rx - 5, ry - 18, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(rx - 12, ry - 19);
      ctx.lineTo(rx - 22, ry - 16);
      ctx.lineTo(rx - 11, ry - 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#D8C8AA';
      ctx.beginPath();
      ctx.arc(rx - 7, ry - 19, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.bgObject === 'hourglass') {
      const hx = x + w * 0.78;
      const hy = y + h * 0.48;
      ctx.strokeStyle = '#B28A50';
      ctx.lineWidth = 2;
      ctx.strokeRect(hx - 11, hy - 18, 22, 36);
      ctx.fillStyle = 'rgba(216, 200, 170, 0.42)';
      ctx.beginPath();
      ctx.moveTo(hx - 8, hy - 15);
      ctx.lineTo(hx + 8, hy - 15);
      ctx.lineTo(hx, hy);
      ctx.lineTo(hx + 8, hy + 15);
      ctx.lineTo(hx - 8, hy + 15);
      ctx.lineTo(hx, hy);
      ctx.closePath();
      ctx.fill();
    } else if (state.bgObject === 'key') {
      const kx = x + w * 0.22;
      const ky = y + h * 0.36;
      ctx.strokeStyle = '#B28A50';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(kx, ky, 7, 0, Math.PI * 2);
      ctx.moveTo(kx, ky + 7);
      ctx.lineTo(kx, ky + 28);
      ctx.lineTo(kx + 6, ky + 28);
      ctx.moveTo(kx, ky + 22);
      ctx.lineTo(kx + 5, ky + 22);
      ctx.stroke();
    } else if (state.bgObject === 'handprint') {
      const px = x + w * 0.76;
      const py = y + h * 0.30;
      ctx.fillStyle = 'rgba(139, 32, 43, 0.55)';
      ctx.beginPath();
      ctx.ellipse(px, py, 8, 10, -0.2, 0, Math.PI * 2);
      ctx.fill();
      for (let f = -2; f <= 2; f++) {
        ctx.beginPath();
        ctx.ellipse(px + f * 4.2, py - 13 + Math.abs(f) * 2, 1.8, 6.5, f * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /**
   * Draw detailed single eye (sclera, iris, pupil, catchlight, lids, brow)
   */
  function drawDetailedEye(ctx, ex, ey, ew, eh, eyeColor, state, isLeft, def) {
    if (def.id === 'faceless_figure') {
      if (state.emergeEyes) {
        // Faint terrifying eye-sockets pressing under skin
        ctx.fillStyle = 'rgba(38, 28, 25, 0.52)';
        ctx.beginPath();
        ctx.ellipse(ex, ey, ew * 0.85, eh * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(9, 9, 13, 0.72)';
        ctx.beginPath();
        ctx.arc(ex, ey, ew * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (def.id === 'shadow_figure') {
      if (!state.eyesClosed && state.emergeEyes) {
        ctx.fillStyle = '#E5D8B8';
        ctx.beginPath();
        ctx.ellipse(ex, ey, ew * 0.32, eh * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#09090D';
        ctx.beginPath();
        ctx.arc(ex, ey, ew * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // Hollow socket shading
    ctx.fillStyle = 'rgba(25, 16, 16, 0.36)';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 1, ew * 1.28, eh * 1.45, 0, 0, Math.PI * 2);
    ctx.fill();

    if (state.eyesClosed) {
      // Closed eyelid curve & lashes
      ctx.fillStyle = def.skinShadow;
      ctx.beginPath();
      ctx.ellipse(ex, ey, ew, eh * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1A1112';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ex - ew, ey);
      ctx.quadraticCurveTo(ex, ey + eh * 0.72, ex + ew, ey);
      ctx.stroke();

      // Subtle lashes
      ctx.lineWidth = 1;
      for (let i = -2; i <= 2; i++) {
        const lx = ex + i * (ew * 0.32);
        ctx.beginPath();
        ctx.moveTo(lx, ey + eh * 0.32);
        ctx.lineTo(lx + i * 1.2, ey + eh * 0.65);
        ctx.stroke();
      }
    } else {
      // Open eye sclera
      ctx.save();
      ctx.beginPath();
      const wideFactor = state.browMode === 'wide' ? 1.22 : 1.0;
      ctx.ellipse(ex, ey, ew, eh * wideFactor, 0, 0, Math.PI * 2);
      ctx.clip();

      const scleraGrad = ctx.createRadialGradient(ex, ey, 1, ex, ey, ew);
      scleraGrad.addColorStop(0, '#DFD7C8');
      scleraGrad.addColorStop(1, '#9E8E80');
      ctx.fillStyle = scleraGrad;
      ctx.fillRect(ex - ew, ey - eh * 1.5, ew * 2, eh * 3);

      // Gaze offset
      let gx = 0;
      if (state.eyeGaze === 'left') gx = -ew * 0.42;
      else if (state.eyeGaze === 'right') gx = ew * 0.42;

      const irisR = eh * 0.88;
      // Iris
      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      ctx.arc(ex + gx, ey, irisR, 0, Math.PI * 2);
      ctx.fill();

      // Dark limbal ring
      ctx.strokeStyle = 'rgba(9,9,13,0.75)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Pupil
      ctx.fillStyle = '#07070A';
      ctx.beginPath();
      ctx.arc(ex + gx, ey, irisR * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Specular catchlight
      ctx.fillStyle = 'rgba(245, 238, 222, 0.88)';
      ctx.beginPath();
      ctx.arc(ex + gx - irisR * 0.28, ey - irisR * 0.28, irisR * 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Upper lid shadow
      ctx.fillStyle = 'rgba(9, 9, 13, 0.34)';
      ctx.fillRect(ex - ew, ey - eh * 1.4, ew * 2, eh * 0.72);

      ctx.restore();

      // Upper eyelid crease
      ctx.strokeStyle = '#181012';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(ex - ew * 1.05, ey);
      ctx.quadraticCurveTo(ex, ey - eh * (state.browMode === 'wide' ? 1.35 : 1.05), ex + ew * 1.05, ey);
      ctx.stroke();
    }

    // Eyebrow
    const browOffset = state.browMode === 'wide' ? -eh * 1.85 : state.browMode === 'raised' ? -eh * 1.65 : state.browMode === 'furrowed' ? -eh * 1.05 : -eh * 1.38;
    const innerTilt = state.browMode === 'furrowed' ? 4 : state.browMode === 'raised' ? -4 : 0;
    ctx.strokeStyle = def.hairColor;
    ctx.lineWidth = def.id === 'old_man' ? 4.2 : (def.id === 'young_child' || def.id === 'mysterious_girl') ? 2.0 : 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(ex - ew * 1.15, ey + browOffset + 2);
      ctx.quadraticCurveTo(ex, ey + browOffset - 3, ex + ew * 0.95, ey + browOffset + innerTilt);
    } else {
      ctx.moveTo(ex - ew * 0.95, ey + browOffset + innerTilt);
      ctx.quadraticCurveTo(ex, ey + browOffset - 3, ex + ew * 1.15, ey + browOffset + 2);
    }
    ctx.stroke();
  }

  /**
   * Draw mouth according to portrait identity and expression state
   */
  function drawMouth(ctx, mx, my, mw, state, def) {
    if (def.id === 'faceless_figure') {
      if (state.emergeEyes) {
        ctx.strokeStyle = 'rgba(56, 40, 34, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(mx - mw * 0.55, my);
        ctx.quadraticCurveTo(mx, my + 2, mx + mw * 0.55, my);
        ctx.stroke();
      }
      return;
    }
    if (def.id === 'shadow_figure') return;

    ctx.save();
    const lipColor = def.id === 'pale_woman' ? '#8B5A5E' : def.id === 'mysterious_woman' || def.id === 'mysterious_girl' ? '#7E3940' : '#6A3F3A';

    if (state.mouthMode === 'parted') {
      ctx.fillStyle = '#180B0D';
      ctx.beginPath();
      ctx.ellipse(mx, my + 2, mw * 0.58, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = lipColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (state.mouthMode === 'strangeSmile') {
      ctx.strokeStyle = '#1A0B0D';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(mx - mw * 1.18, my - 5);
      ctx.quadraticCurveTo(mx, my + 10, mx + mw * 1.18, my - 6);
      ctx.stroke();
      ctx.strokeStyle = lipColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.9, my - 2);
      ctx.quadraticCurveTo(mx, my + 12, mx + mw * 0.9, my - 3);
      ctx.stroke();
    } else if (state.mouthMode === 'smile') {
      ctx.strokeStyle = '#241214';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.95, my - 2);
      ctx.quadraticCurveTo(mx, my + 6.5, mx + mw * 0.95, my - 2.5);
      ctx.stroke();
      ctx.fillStyle = lipColor;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(mx, my + 3, mw * 0.55, 2.5, 0, 0, Math.PI);
      ctx.fill();
    } else if (state.mouthMode === 'tense') {
      ctx.strokeStyle = '#221213';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.85, my + 1);
      ctx.lineTo(mx + mw * 0.85, my + 1);
      ctx.stroke();
    } else {
      // Neutral painted lips
      ctx.fillStyle = lipColor;
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.82, my);
      ctx.quadraticCurveTo(mx - mw * 0.3, my - 3.5, mx, my - 1.5);
      ctx.quadraticCurveTo(mx + mw * 0.3, my - 3.5, mx + mw * 0.82, my);
      ctx.quadraticCurveTo(mx, my + 5, mx - mw * 0.82, my);
      ctx.fill();
      ctx.strokeStyle = '#1B0E10';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.82, my);
      ctx.quadraticCurveTo(mx, my + 1.2, mx + mw * 0.82, my);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Draw bespoke attire, collars, jewelry, and props per character
   */
  function drawSubjectBody(ctx, def, state, cx, cy, scale) {
    const crimson = '#8B202B';
    const gold = '#B28A50';
    const alt = state.clothingVariant === 1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Neck
    if (def.id !== 'shadow_figure') {
      const neckGrad = ctx.createLinearGradient(-18, -10, 18, 30);
      neckGrad.addColorStop(0, def.skinShadow);
      neckGrad.addColorStop(0.55, def.skinBase);
      neckGrad.addColorStop(1, def.skinShadow);
      ctx.fillStyle = neckGrad;
      ctx.fillRect(-17, -16, 34, 48);
    }

    // Torso coat / dress base
    let coatColor = '#18161C';
    if (def.id === 'royal_portrait') coatColor = alt ? '#2E1117' : '#581924';
    else if (def.id === 'pale_woman') coatColor = alt ? '#481D29' : '#B9B3A9';
    else if (def.id === 'old_artist') coatColor = alt ? '#5E1B24' : '#5E4B35';
    else if (def.id === 'young_child') coatColor = '#1D222E';
    else if (def.id === 'strange_smile') coatColor = '#3A1520';
    else if (def.id === 'shadow_figure') coatColor = '#0A0A0E';

    ctx.fillStyle = coatColor;
    ctx.beginPath();
    ctx.moveTo(-98, 125);
    ctx.quadraticCurveTo(-86, 30, -34, 18);
    ctx.lineTo(34, 18);
    ctx.quadraticCurveTo(86, 30, 98, 125);
    ctx.closePath();
    ctx.fill();

    // Character-specific collars, props & clothing details
    if (def.id === 'old_man') {
      // High wool lapels + pocket chain
      ctx.fillStyle = '#292222';
      ctx.beginPath();
      ctx.moveTo(-26, 18); ctx.lineTo(-42, 68); ctx.lineTo(-10, 82); ctx.closePath();
      ctx.moveTo(26, 18); ctx.lineTo(42, 68); ctx.lineTo(10, 82); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = alt ? crimson : gold;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-44, 78);
      ctx.quadraticCurveTo(0, 102, 44, 78);
      ctx.stroke();
    } else if (def.id === 'mysterious_woman') {
      // Lace collar & cameo brooch
      ctx.fillStyle = '#120E12';
      ctx.beginPath();
      ctx.moveTo(-36, 22); ctx.lineTo(0, 58); ctx.lineTo(36, 22); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = alt ? crimson : '#D8C8AA';
      ctx.beginPath();
      ctx.ellipse(0, 46, 8, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (def.id === 'young_child') {
      // Sailor collar + optional wooden doll
      ctx.fillStyle = alt ? '#481D29' : '#D5C7B2';
      ctx.beginPath();
      ctx.moveTo(-48, 24); ctx.lineTo(-14, 24); ctx.lineTo(0, 56); ctx.lineTo(14, 24); ctx.lineTo(48, 24);
      ctx.lineTo(36, 58); ctx.lineTo(-36, 58); ctx.closePath();
      ctx.fill();
      if (state.companionPresent) {
        // Painted wooden doll held in corner
        ctx.fillStyle = '#8F6A4A';
        ctx.beginPath();
        ctx.arc(-44, 74, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#481D29';
        ctx.fillRect(-52, 84, 16, 28);
        ctx.fillStyle = '#09090D';
        ctx.beginPath();
        ctx.arc(-47, 73, 1.5, 0, Math.PI * 2);
        ctx.arc(-41, 73, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (def.id === 'victorian_gentleman') {
      // Crisp shirt V & silk cravat
      ctx.fillStyle = '#D8C8AA';
      ctx.beginPath();
      ctx.moveTo(-18, 16); ctx.lineTo(0, 66); ctx.lineTo(18, 16); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = alt ? crimson : '#481D29';
      ctx.beginPath();
      ctx.moveTo(-10, 20); ctx.lineTo(10, 20); ctx.lineTo(6, 62); ctx.lineTo(-6, 62); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(0, 34, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (def.id === 'elderly_woman') {
      // High ruffled lace collar
      ctx.fillStyle = alt ? '#18151A' : '#CFC3B0';
      ctx.beginPath();
      drawRoundedRectPath(ctx, -24, 6, 48, 26, 6);
      ctx.fill();
      ctx.fillStyle = alt ? crimson : gold;
      ctx.beginPath();
      ctx.arc(0, 36, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (def.id === 'faceless_figure') {
      if (alt) {
        ctx.fillStyle = crimson;
        ctx.beginPath();
        ctx.moveTo(-14, 16); ctx.lineTo(14, 16); ctx.lineTo(8, 65); ctx.lineTo(-8, 65); ctx.closePath();
        ctx.fill();
      }
    } else if (def.id === 'royal_portrait') {
      // Ermine trim + heavy gold chain of office
      ctx.fillStyle = alt ? '#6F5A4F' : '#DFD5C3';
      ctx.beginPath();
      ctx.moveTo(-66, 26); ctx.quadraticCurveTo(0, 56, 66, 26);
      ctx.lineTo(54, 48); ctx.quadraticCurveTo(0, 74, -54, 48); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = gold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-48, 42);
      ctx.quadraticCurveTo(0, 86, 48, 42);
      ctx.stroke();
    } else if (def.id === 'mysterious_girl') {
      // White collar + optional red rose
      ctx.fillStyle = alt ? crimson : '#D8C8AA';
      ctx.beginPath();
      ctx.moveTo(-28, 20); ctx.lineTo(0, 44); ctx.lineTo(28, 20); ctx.lineTo(20, 34); ctx.lineTo(-20, 34); ctx.closePath();
      ctx.fill();
      if (state.companionPresent) {
        ctx.strokeStyle = '#3B4F37';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(36, 115); ctx.lineTo(44, 68);
        ctx.stroke();
        ctx.fillStyle = crimson;
        ctx.beginPath();
        ctx.arc(45, 65, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (def.id === 'shadow_figure') {
      if (state.companionPresent) {
        // Faint pale clasped hands
        ctx.fillStyle = 'rgba(195, 180, 162, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-7, 86, 12, 8, 0.25, 0, Math.PI * 2);
        ctx.ellipse(7, 86, 12, 8, -0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      if (alt) {
        ctx.fillStyle = crimson;
        ctx.beginPath();
        ctx.arc(0, 30, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (def.id === 'old_artist') {
      if (state.companionPresent) {
        // Wooden palette & paint dabs
        ctx.fillStyle = '#6A472D';
        ctx.beginPath();
        ctx.ellipse(-48, 86, 22, 14, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = crimson; ctx.beginPath(); ctx.arc(-56, 84, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(-46, 80, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8292A9'; ctx.beginPath(); ctx.arc(-38, 88, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (def.id === 'closed_eyes') {
      ctx.fillStyle = alt ? crimson : '#C9BBA6';
      ctx.beginPath();
      ctx.moveTo(-22, 16); ctx.lineTo(0, 46); ctx.lineTo(22, 16); ctx.closePath();
      ctx.fill();
    } else if (def.id === 'strange_smile') {
      // Brass or blood-red doublet buttons
      for (let b = 0; b < 4; b++) {
        ctx.fillStyle = alt ? crimson : gold;
        ctx.beginPath();
        ctx.arc(0, 36 + b * 20, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (def.id === 'unusual_expression') {
      ctx.fillStyle = alt ? '#481D29' : '#25242B';
      ctx.beginPath();
      ctx.moveTo(-28, 10); ctx.lineTo(-12, 48); ctx.lineTo(12, 48); ctx.lineTo(28, 10);
      ctx.closePath();
      ctx.fill();
      if (alt) {
        ctx.fillStyle = gold;
        ctx.beginPath(); ctx.arc(0, 36, 4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (def.id === 'dark_background') {
      // Monk's deep cowl drape
      ctx.strokeStyle = alt ? crimson : '#332C28';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-36, 22); ctx.quadraticCurveTo(0, 58, 36, 22);
      ctx.stroke();
    } else if (def.id === 'virtuoso') {
      // Cravat pin
      ctx.fillStyle = '#D8C8AA';
      ctx.beginPath(); ctx.moveTo(-14, 16); ctx.lineTo(0, 52); ctx.lineTo(14, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = alt ? crimson : '#8292A9';
      ctx.beginPath(); ctx.arc(0, 34, 4, 0, Math.PI * 2); ctx.fill();
      if (state.companionPresent) {
        // Violin resting on left shoulder
        ctx.save();
        ctx.translate(46, 52);
        ctx.rotate(0.45);
        ctx.fillStyle = '#6A311B';
        ctx.beginPath();
        ctx.ellipse(0, -14, 16, 18, 0, 0, Math.PI * 2);
        ctx.ellipse(0, 14, 20, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#B28A50';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  /**
   * Draw complete head, facial anatomy, hair/headwear, and partial shadow
   */
  function drawSubjectHead(ctx, def, state, cx, cy, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.headTilt || 0);
    ctx.scale(scale, scale);

    const alt = state.clothingVariant === 1;

    // Back hair / veil / hood behind head
    if (def.id === 'mysterious_woman' || def.id === 'dark_background' || def.id === 'shadow_figure') {
      ctx.fillStyle = def.id === 'shadow_figure' ? '#08080C' : '#120E13';
      ctx.beginPath();
      ctx.ellipse(0, -6, 54, 66, 0, Math.PI * 0.9, Math.PI * 2.1);
      ctx.lineTo(58, 62);
      ctx.lineTo(-58, 62);
      ctx.closePath();
      ctx.fill();
    } else if (def.id === 'pale_woman') {
      ctx.fillStyle = '#111015';
      ctx.beginPath();
      ctx.ellipse(0, 6, 48, 62, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (def.id === 'mysterious_girl') {
      ctx.fillStyle = '#191418';
      ctx.beginPath();
      drawRoundedRectPath(ctx, -42, -52, 84, 96, 36);
      ctx.fill();
    }

    // Face silhouette proportions vary per character
    let faceW = 36;
    let faceH = 48;
    if (def.id === 'young_child' || def.id === 'mysterious_girl') {
      faceW = 34; faceH = 42;
    } else if (def.id === 'royal_portrait' || def.id === 'old_man') {
      faceW = 38; faceH = 50;
    } else if (def.id === 'dark_background' || def.id === 'elderly_woman') {
      faceW = 33; faceH = 49;
    }

    // Head base fill with directional chiaroscuro lighting
    const faceGrad = ctx.createRadialGradient(-10, -14, 6, 0, 0, 56);
    faceGrad.addColorStop(0, def.skinBase);
    faceGrad.addColorStop(1, def.skinShadow);
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, faceW, faceH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle cheek hollow / cheekbone sculpting (except faceless/shadow)
    if (def.id !== 'faceless_figure' && def.id !== 'shadow_figure') {
      ctx.fillStyle = 'rgba(42, 22, 22, 0.16)';
      ctx.beginPath();
      ctx.ellipse(-18, 12, 8, 13, 0.3, 0, Math.PI * 2);
      ctx.ellipse(18, 12, 8, 13, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nose anatomy
    if (def.id !== 'faceless_figure' && def.id !== 'shadow_figure') {
      ctx.strokeStyle = def.skinShadow;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(-2, 10);
      ctx.quadraticCurveTo(0, 14, 5, 11);
      ctx.stroke();
    }

    // Forehead / age wrinkles for older subjects
    if (def.id === 'old_man' || def.id === 'elderly_woman' || def.id === 'old_artist') {
      ctx.strokeStyle = 'rgba(55, 36, 28, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-16, -24); ctx.quadraticCurveTo(0, -27, 16, -24);
      ctx.moveTo(-13, -19); ctx.quadraticCurveTo(0, -22, 13, -19);
      ctx.stroke();
    }

    // Eyes
    drawDetailedEye(ctx, -14, -7, 8.2, 4.6, def.eyeColor, state, true, def);
    drawDetailedEye(ctx, 14, -7, 8.2, 4.6, def.eyeColor, state, false, def);

    // Lord Ashworth's gold monocle (disappears in clothingVariant 1)
    if (def.id === 'victorian_gentleman' && !alt) {
      ctx.strokeStyle = '#B28A50';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(14, -7, 10.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(24, -4);
      ctx.quadraticCurveTo(28, 22, 22, 46);
      ctx.stroke();
    }

    // Mouth
    drawMouth(ctx, 0, 23, 12, state, def);

    // Beards & Mustaches
    if (def.id === 'old_man') {
      ctx.fillStyle = def.hairColor;
      ctx.beginPath();
      ctx.moveTo(-28, 12);
      ctx.quadraticCurveTo(-30, 56, 0, 74);
      ctx.quadraticCurveTo(30, 56, 28, 12);
      ctx.quadraticCurveTo(0, 22, -28, 12);
      ctx.fill();
      // Re-draw mouth slightly visible inside beard
      drawMouth(ctx, 0, 21, 10, state, def);
    } else if (def.id === 'victorian_gentleman') {
      ctx.fillStyle = def.hairColor;
      ctx.beginPath();
      ctx.moveTo(0, 15);
      ctx.quadraticCurveTo(-16, 12, -24, 19);
      ctx.quadraticCurveTo(-12, 22, 0, 18);
      ctx.quadraticCurveTo(12, 22, 24, 19);
      ctx.quadraticCurveTo(16, 12, 0, 15);
      ctx.fill();
    } else if (def.id === 'royal_portrait') {
      ctx.fillStyle = def.hairColor;
      ctx.beginPath();
      ctx.moveTo(-22, 16);
      ctx.quadraticCurveTo(0, 54, 22, 16);
      ctx.quadraticCurveTo(0, 32, -22, 16);
      ctx.fill();
      drawMouth(ctx, 0, 22, 10, state, def);
    } else if (def.id === 'old_artist') {
      // Pointed goatee
      ctx.fillStyle = def.hairColor;
      ctx.beginPath();
      ctx.moveTo(-10, 28); ctx.lineTo(0, 52); ctx.lineTo(10, 28); ctx.closePath();
      ctx.fill();
    }

    // Foreground Hair & Headwear
    ctx.fillStyle = def.hairColor;
    if (def.id === 'young_child') {
      // Tousled curls
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(i * 10, -34 + Math.abs(i) * 3, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (def.id === 'mysterious_girl') {
      // Straight bangs + twin ribbons
      ctx.beginPath();
      ctx.moveTo(-36, -18);
      ctx.quadraticCurveTo(0, -56, 36, -18);
      ctx.lineTo(30, -16);
      ctx.lineTo(-30, -16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = alt ? '#8B202B' : '#18151A';
      ctx.beginPath();
      ctx.arc(-34, -22, 6, 0, Math.PI * 2);
      ctx.arc(34, -22, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (def.id === 'royal_portrait') {
      // Ornate jeweled gold crown
      ctx.fillStyle = '#B28A50';
      ctx.beginPath();
      ctx.moveTo(-34, -32);
      ctx.lineTo(-38, -62);
      ctx.lineTo(-18, -46);
      ctx.lineTo(0, -68);
      ctx.lineTo(18, -46);
      ctx.lineTo(38, -62);
      ctx.lineTo(34, -32);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#09090D';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = alt ? '#8B202B' : '#8292A9';
      ctx.beginPath();
      ctx.arc(0, -45, 4, 0, Math.PI * 2);
      ctx.arc(-20, -42, 3, 0, Math.PI * 2);
      ctx.arc(20, -42, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (def.id === 'old_artist') {
      // Velvet artist beret
      ctx.fillStyle = '#2A181D';
      ctx.beginPath();
      ctx.ellipse(-6, -38, 44, 18, -0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (def.id === 'elderly_woman') {
      // Silver parted hair + Victorian lace cap
      ctx.beginPath();
      ctx.arc(0, -18, 36, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#D8C8AA';
      ctx.beginPath();
      ctx.ellipse(0, -40, 28, 12, 0, Math.PI, 0);
      ctx.fill();
    } else if (def.id === 'mysterious_woman' || def.id === 'dark_background' || def.id === 'shadow_figure') {
      // Hood rim casting shadow over forehead
      ctx.fillStyle = def.id === 'shadow_figure' ? 'rgba(6,6,9,0.94)' : 'rgba(15, 11, 15, 0.88)';
      ctx.beginPath();
      ctx.ellipse(0, -10, 44, 54, 0, Math.PI * 0.92, Math.PI * 2.08);
      ctx.fill();
    } else if (def.id !== 'faceless_figure') {
      // Classic parted hair
      ctx.beginPath();
      ctx.moveTo(-36, -8);
      ctx.quadraticCurveTo(-36, -50, 0, -50);
      ctx.quadraticCurveTo(36, -50, 36, -8);
      ctx.quadraticCurveTo(16, -32, 0, -26);
      ctx.quadraticCurveTo(-16, -32, -36, -8);
      ctx.fill();
    }

    // Partial creeping shadow over half the face
    if (state.partialShadow) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, faceW + 2, faceH + 2, 0, 0, Math.PI * 2);
      ctx.clip();
      const shGrad = ctx.createLinearGradient(-16, 0, 28, 0);
      shGrad.addColorStop(0, 'rgba(9, 9, 13, 0)');
      shGrad.addColorStop(0.45, 'rgba(9, 9, 13, 0.72)');
      shGrad.addColorStop(1, 'rgba(9, 9, 13, 0.96)');
      ctx.fillStyle = shGrad;
      ctx.fillRect(-faceW - 4, -faceH - 4, (faceW + 4) * 2, (faceH + 4) * 2);
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Render a complete framed portrait onto a target CanvasRenderingContext2D
   */
  function renderPortraitToCanvas(canvas, def, state, width, height) {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, width, height);

    const fw = Math.round(width * 0.085);
    const ix = fw;
    const iy = fw;
    const iw = width - fw * 2;
    const ih = height - fw * 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy, iw, ih);
    ctx.clip();

    drawBackgroundScene(ctx, def, state, ix, iy, iw, ih);

    const scale = iw / 200;
    const bodyCx = ix + iw * 0.5;
    const bodyCy = iy + ih * 0.62;
    drawSubjectBody(ctx, def, state, bodyCx, bodyCy, scale);

    const headCx = ix + iw * 0.5;
    const headCy = iy + ih * 0.41;
    drawSubjectHead(ctx, def, state, headCx, headCy, scale);

    drawCanvasTexture(ctx, ix, iy, iw, ih, def.seed);
    ctx.restore();

    drawAntiqueFrame(ctx, width, height, def.frameStyle);
  }

  /**
   * Centralized Randomized Portrait Change Engine
   */
  const PortraitEngine = {
    catalog: PORTRAIT_CATALOG,

    createRoundPortraits: function (levelConfig) {
      const shuffled = shuffleArray(PORTRAIT_CATALOG);
      const chosen = shuffled.slice(0, levelConfig.portraitCount);

      // Build portrait instances with pristine original states
      const roundPortraits = chosen.map((def) => {
        const orig = deepClone(def.baseState);
        return {
          id: def.id,
          title: def.title,
          category: def.category,
          def: def,
          originalState: orig,
          changedState: deepClone(orig),
          isChanged: false,
          changeType: null,
          changeDescription: '',
          originalCanvas: document.createElement('canvas'),
          changedCanvas: document.createElement('canvas')
        };
      });

      // Render original canvases immediately
      for (const p of roundPortraits) {
        renderPortraitToCanvas(p.originalCanvas, p.def, p.originalState, 320, 410);
      }

      return roundPortraits;
    },

    applyChanges: function (roundPortraits, levelConfig) {
      // Restore all portraits cleanly before selecting changes
      for (const p of roundPortraits) {
        p.changedState = deepClone(p.originalState);
        p.isChanged = false;
        p.changeType = null;
        p.changeDescription = '';
      }

      // Select exactly changeCount unique indices
      const indices = shuffleArray(roundPortraits.map((_, i) => i));
      const selectedIndices = indices.slice(0, levelConfig.changeCount);

      for (const idx of selectedIndices) {
        const p = roundPortraits[idx];
        const eligible = p.def.mutations.filter((m) => m.minLevel <= levelConfig.level);
        const pool = shuffleArray(eligible.length > 0 ? eligible : p.def.mutations);

        let picked = null;
        for (const candidate of pool) {
          const probe = deepClone(p.originalState);
          candidate.apply(probe);
          if (statesDiffer(p.originalState, probe)) {
            picked = candidate;
            p.changedState = probe;
            break;
          }
        }

        if (!picked && pool.length > 0) {
          picked = pool[0];
          picked.apply(p.changedState);
        }

        p.isChanged = true;
        p.changeType = picked.label;
        p.changeDescription = picked.desc;

        // Level 3: 55% chance to compound a second non-conflicting subtle variation
        if (levelConfig.level >= 3 && Math.random() < 0.55) {
          const secondPool = pool.filter((m) =>
            m.key !== picked.key &&
            m.key !== 'eyesClosed' &&
            m.key !== 'expressionShift' &&
            !(picked.key === 'eyesClosed' && m.key === 'clothingChange' && p.id === 'closed_eyes')
          );
          if (secondPool.length > 0) {
            const second = secondPool[Math.floor(Math.random() * secondPool.length)];
            const compounded = deepClone(p.changedState);
            second.apply(compounded);
            if (statesDiffer(p.originalState, compounded)) {
              p.changedState = compounded;
              p.changeType = picked.label + ' + ' + second.label;
              p.changeDescription = picked.desc + ' ' + second.desc;
            }
          }
        }

        renderPortraitToCanvas(p.changedCanvas, p.def, p.changedState, 320, 410);
      }

      // Unchanged portraits reuse their exact original state visually
      for (const p of roundPortraits) {
        if (!p.isChanged) {
          renderPortraitToCanvas(p.changedCanvas, p.def, p.originalState, 320, 410);
        }
      }

      return selectedIndices;
    },

    renderHighResInspection: function (targetCanvas, portrait, showChangedState) {
      const state = showChangedState ? portrait.changedState : portrait.originalState;
      renderPortraitToCanvas(targetCanvas, portrait.def, state, 480, 615);
    },

    /**
     * Special Mysterious Central Portrait for Main Menu (eyes track mouse) and Level 3 Ending Reveal
     */
    renderCentralMenuPortrait: function (canvas, gazeX, gazeY, isRevealedTruth) {
      const w = canvas.width;
      const h = canvas.height;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, w, h);

      const def = {
        id: 'central_master',
        seed: 9999,
        frameStyle: isRevealedTruth ? 'cracked_ebony' : 'antique_gold',
        skinBase: isRevealedTruth ? '#CBB9AE' : '#C7A994',
        skinShadow: '#554246',
        hairColor: '#121015',
        eyeColor: isRevealedTruth ? '#8B202B' : '#B28A50',
        bgPalette: isRevealedTruth ? ['#2E0D15', '#060508'] : ['#1E1622', '#09090D']
      };

      const fw = Math.round(w * 0.085);
      const ix = fw, iy = fw, iw = w - fw * 2, ih = h - fw * 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(ix, iy, iw, ih);
      ctx.clip();

      const bgGrad = ctx.createRadialGradient(ix + iw * 0.5, iy + ih * 0.35, 10, ix + iw * 0.5, iy + ih * 0.5, ih * 0.72);
      bgGrad.addColorStop(0, def.bgPalette[0]);
      bgGrad.addColorStop(1, def.bgPalette[1]);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(ix, iy, iw, ih);

      const scale = iw / 200;
      const cx = ix + iw * 0.5;
      const cy = iy + ih * 0.44;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      // Hooded cloak & velvet mantle
      ctx.fillStyle = '#0D0B10';
      ctx.beginPath();
      ctx.moveTo(-105, 145);
      ctx.quadraticCurveTo(-78, 22, -46, -10);
      ctx.quadraticCurveTo(0, -72, 46, -10);
      ctx.quadraticCurveTo(78, 22, 105, 145);
      ctx.closePath();
      ctx.fill();

      // Gold/crimson clasp
      ctx.fillStyle = isRevealedTruth ? '#8B202B' : '#B28A50';
      ctx.beginPath();
      ctx.arc(0, 56, 7, 0, Math.PI * 2);
      ctx.fill();

      // Face
      const fg = ctx.createRadialGradient(-8, -14, 5, 0, -4, 50);
      fg.addColorStop(0, def.skinBase);
      fg.addColorStop(1, def.skinShadow);
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(0, -6, 35, 46, 0, 0, Math.PI * 2);
      ctx.fill();

      // Hood overhang
      ctx.fillStyle = 'rgba(9, 9, 13, 0.84)';
      ctx.beginPath();
      ctx.ellipse(0, -14, 42, 48, 0, Math.PI * 0.92, Math.PI * 2.08);
      ctx.fill();

      // Tracking Eyes
      for (const ex of [-13, 13]) {
        const ey = -11;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(ex, ey, 8.5, 4.8, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = '#DCD2C0';
        ctx.fillRect(ex - 10, ey - 8, 20, 16);
        const ox = Math.max(-3.6, Math.min(3.6, gazeX * 3.8));
        const oy = Math.max(-1.6, Math.min(1.6, gazeY * 1.8));
        ctx.fillStyle = def.eyeColor;
        ctx.beginPath();
        ctx.arc(ex + ox, ey + oy, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#07070A';
        ctx.beginPath();
        ctx.arc(ex + ox, ey + oy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(248, 240, 224, 0.9)';
        ctx.beginPath();
        ctx.arc(ex + ox - 1.3, ey + oy - 1.3, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#140E10';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 8.5, 4.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Nose & eerie smile
      ctx.strokeStyle = def.skinShadow;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -12); ctx.lineTo(-2, 7); ctx.lineTo(4, 9);
      ctx.stroke();

      ctx.strokeStyle = '#251014';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (isRevealedTruth) {
        ctx.moveTo(-13, 16);
        ctx.quadraticCurveTo(0, 27, 13, 16);
      } else {
        ctx.moveTo(-10, 19);
        ctx.quadraticCurveTo(0, 23, 10, 19);
      }
      ctx.stroke();

      ctx.restore();
      drawCanvasTexture(ctx, ix, iy, iw, ih, def.seed);
      ctx.restore();
      drawAntiqueFrame(ctx, w, h, def.frameStyle);
    }
  };

  global.PortraitEngine = PortraitEngine;
})(window);
