import { BASS_SWATCH_HEX, type BassColorSwatch, type BassProductCardItem } from "./bassData";

export type BassCollectionKey =
  | "all"
  | "best-sellers"
  | "headphones"
  | "earbuds"
  | "speakers"
  | "home-audio"
  | "hi-fi"
  | "wireless"
  | "accessories";

export interface BassFullProduct extends BassProductCardItem {
  sku: string;
  category: Exclude<BassCollectionKey, "all" | "best-sellers" | "wireless">;
  collections: BassCollectionKey[];
  priceNum: number;
  tagline: string;
  description: string;
  specs: { label: string; value: string }[];
  inTheBox: string;
  repairNote: string;
  gallery: string[];
}

export const BASS_CART_THEME = {
  brandName: "BASS",
  currencySymbol: "$",
  headingFont: '"Bass Space Grotesk", "Space Grotesk", sans-serif',
  bodyFont: '"Bass Geist", "Geist", sans-serif',
  monoFont: '"Bass Geist Mono", "Geist Mono", monospace',
  bg: "#0B0B0C",
  surface: "#141416",
  fg: "#FAFAFA",
  muted: "#A3A3A3",
  accent: "#FF5A1F",
  accentFg: "#0B0B0C",
  border: "#26262A",
  radius: "2px",
} as const;

const M = (filename: string) => `/shopify-ref/bass/${filename}`;

export const BASS_COLLECTIONS_META: Record<
  BassCollectionKey,
  { title: string; eyebrow: string; description: string; bannerDesktop: string; bannerMobile: string }
> = {
  all: {
    title: "All gear",
    eyebrow: "Bass · Complete catalogue",
    description:
      "Every headphone, speaker, turntable, amplifier and repairable accessory engineered to the same honest acoustic curve.",
    bannerDesktop: M("bass-ed-lineup_219c32.jpg"),
    bannerMobile: M("bass-hero-1-m_3adcd7.jpg"),
  },
  "best-sellers": {
    title: "Best sellers",
    eyebrow: "Most listened",
    description:
      "Our flagship listening essentials — from 60-hour adaptive noise-cancelling headphones to self-contained hi-fi stereo systems.",
    bannerDesktop: M("bass-hero-1-d_3dbbd3.jpg"),
    bannerMobile: M("bass-hero-1-m_3adcd7.jpg"),
  },
  headphones: {
    title: "Headphones",
    eyebrow: "Over-ear monitoring & travel",
    description:
      "Beryllium-coated dynamic and planar magnetic over-ear headphones machined from bead-blasted aluminium and built with eleven screws, zero glue.",
    bannerDesktop: M("bass-hero-1-d_3dbbd3.jpg"),
    bannerMobile: M("bass-cat-headphones_d058a8.jpg"),
  },
  earbuds: {
    title: "Earbuds",
    eyebrow: "True wireless in-ear",
    description:
      "11 mm custom drivers with adaptive noise cancelling, wind-resistant beamforming microphones and pocketable machined cases.",
    bannerDesktop: M("bass-cat-earbuds_0bef5b.jpg"),
    bannerMobile: M("bass-cat-earbuds_0bef5b.jpg"),
  },
  speakers: {
    title: "Speakers",
    eyebrow: "Portable, multi-room & stereo",
    description:
      "Acoustically transparent weave enclosures tuned for deep low-end extension — from IP67 portable Bass Go to active stereo Bass Shelf.",
    bannerDesktop: M("bass-hero-3-d_d9293f.jpg"),
    bannerMobile: M("bass-hero-3-m_0d5e45.jpg"),
  },
  "home-audio": {
    title: "Home audio",
    eyebrow: "Cinema & living room",
    description:
      "Dolby Atmos soundbars and 28 Hz wireless subwoofers that disappear visually and anchor the room sonically.",
    bannerDesktop: M("bass-ed-film_5514bb.jpg"),
    bannerMobile: M("bass-cat-home-audio_5ed141.jpg"),
  },
  "hi-fi": {
    title: "Hi-fi",
    eyebrow: "Turntables, DACs & active stereo",
    description:
      "Precision belt-drive vinyl playback, balanced Class-A desktop amplification and studio-grade active monitors.",
    bannerDesktop: M("bass-hero-2-d_32bb38.jpg"),
    bannerMobile: M("bass-hero-2-m_c57cd7.jpg"),
  },
  wireless: {
    title: "Wireless",
    eyebrow: "Bluetooth 5.4 & Wi-Fi",
    description:
      "Lossless aptX wireless listening with instant two-device multipoint and single-tap stereo pairing.",
    bannerDesktop: M("bass-ed-outdoor_eedf64.jpg"),
    bannerMobile: M("bass-hero-3-m_0d5e45.jpg"),
  },
  accessories: {
    title: "Accessories",
    eyebrow: "Stands, cases & cables",
    description:
      "Machined aluminium stands, moulded travel cases and braided OFC cables engineered for daily use.",
    bannerDesktop: M("bass-cat-accessories_a73e90.jpg"),
    bannerMobile: M("bass-cat-accessories_a73e90.jpg"),
  },
};

export const BASS_ALL_PRODUCTS: readonly BassFullProduct[] = [
  {
    handle: "bass-one",
    sku: "BASS-ONE-CAR",
    title: "Bass One",
    price: "$349.00",
    priceNum: 349,
    category: "headphones",
    collections: ["all", "best-sellers", "headphones", "wireless"],
    tagline: "Wireless over-ear, noise cancelling, 60 hours.",
    description:
      "Wireless over-ear headphones with 40 mm beryllium-coated dynamic drivers, 8-microphone adaptive noise cancelling, 60 hours of battery life and one machined 64-step aluminium dial for volume and playback. Built with eleven Torx screws and zero glue.",
    primaryImage: M("bass-p-bass-one-carbon_4692f7.jpg"),
    hoverImage: M("bass-p-bass-one-carbon-v2_559a7e.jpg"),
    gallery: [
      M("bass-p-bass-one-carbon_4692f7.jpg"),
      M("bass-p-bass-one-carbon-v2_559a7e.jpg"),
      M("bass-p-bass-one-bone_fda996.jpg"),
      M("bass-p-bass-one-ember_8a4e82.jpg"),
      M("bass-dt-dial_3f4f6f.jpg"),
    ],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-one-carbon_4692f7.jpg") },
      { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-one-bone_fda996.jpg") },
      { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-one-ember_8a4e82.jpg") },
    ],
    specs: [
      { label: "Drivers", value: "40 mm beryllium-coated dynamic" },
      { label: "Frequency range", value: "10 Hz – 40 kHz" },
      { label: "Noise cancelling", value: "8-mic adaptive ANC (-44 dB)" },
      { label: "Battery", value: "60 h ANC on · 5 min = 5 h" },
      { label: "Wireless", value: "Bluetooth 5.4 · aptX Lossless · Multipoint" },
      { label: "Weight", value: "268 g" },
    ],
    inTheBox: "Bass One headphones, USB-C audio/charge cable (1.2 m), 3.5 mm braided analogue lead, soft transport pouch, quick-start card.",
    repairNote: "11 Torx T6 screws, no glue. Replacement cushions, battery module and drivers stocked for 7 years. 2-year full warranty.",
  },
  {
    handle: "bass-one-studio",
    sku: "BASS-STD-CAR",
    title: "Bass One Studio",
    price: "$279.00",
    priceNum: 279,
    category: "headphones",
    collections: ["all", "headphones", "hi-fi"],
    tagline: "Wired open-back planar magnetic reference headphones.",
    description:
      "Designed for mixing, mastering and deep desk listening sessions. Custom 50 mm ultra-thin planar magnetic transducers deliver vanishingly low 0.05 % distortion and ruler-flat transient response across the entire audible band.",
    primaryImage: M("bass-p-bass-one-carbon-v2_559a7e.jpg"),
    hoverImage: M("bass-p-bass-one-carbon_4692f7.jpg"),
    gallery: [
      M("bass-p-bass-one-carbon-v2_559a7e.jpg"),
      M("bass-p-bass-one-carbon_4692f7.jpg"),
      M("bass-ed-exploded_3fa81a.jpg"),
    ],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-one-carbon-v2_559a7e.jpg") },
    ],
    specs: [
      { label: "Drivers", value: "50 mm planar magnetic" },
      { label: "Impedance", value: "32 Ω · 98 dB/mW" },
      { label: "Connection", value: "Dual-entry 3.5 mm + 6.35 mm adapter" },
      { label: "Distortion", value: "< 0.05 % @ 1 kHz" },
      { label: "Weight", value: "312 g" },
    ],
    inTheBox: "Bass One Studio headphones, 2.0 m braided OFC cable, screw-on 6.35 mm studio adapter, acoustic calibration sheet.",
    repairNote: "Modular headband yoke, ear pads and dual-entry jacks serviceable in under three minutes.",
  },
  {
    handle: "bass-buds",
    sku: "BASS-BUD-CAR",
    title: "Bass Buds",
    price: "$179.00",
    priceNum: 179,
    category: "earbuds",
    collections: ["all", "best-sellers", "earbuds", "wireless"],
    tagline: "True wireless in-ear with adaptive ANC and 36 h case.",
    description:
      "Pocket-sized precision. 11 mm dynamic transducers paired with six acoustic microphones suppress commuter rumble while preserving vocal clarity. Five-point ergonomic geometry weighs just 5.2 g per bud.",
    primaryImage: M("bass-p-bass-buds-carbon_b38c19.jpg"),
    hoverImage: M("bass-p-bass-buds-carbon-v2_68b290.jpg"),
    gallery: [
      M("bass-p-bass-buds-carbon_b38c19.jpg"),
      M("bass-p-bass-buds-carbon-v2_68b290.jpg"),
      M("bass-p-bass-buds-bone_48fd04.jpg"),
      M("bass-p-bass-buds-ember_e6aef7.jpg"),
    ],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-buds-carbon_b38c19.jpg") },
      { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-buds-bone_48fd04.jpg") },
      { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-buds-ember_e6aef7.jpg") },
    ],
    specs: [
      { label: "Drivers", value: "11 mm custom dynamic" },
      { label: "Noise cancelling", value: "Adaptive hybrid ANC + Transparency" },
      { label: "Battery", value: "9 h buds · 36 h with Qi2 case" },
      { label: "Wireless", value: "Bluetooth 5.4 · Multipoint" },
      { label: "Weight", value: "5.2 g per bud" },
    ],
    inTheBox: "Bass Buds, wireless charging case, 4 pairs silicone & memory foam ear tips, USB-C charge cable.",
    repairNote: "Individual left/right buds and charging case replaceable separately under our 7-year parts commitment.",
  },
  {
    handle: "bass-buds-sport",
    sku: "BASS-SPT-CAR",
    title: "Bass Buds Sport",
    price: "$149.00",
    priceNum: 149,
    category: "earbuds",
    collections: ["all", "earbuds", "wireless"],
    tagline: "Locked-in IP68 fit with wind-cancelling call mics.",
    description:
      "Built for rain, tempo runs and daily mileage. Micro-textured stabiliser fins stay planted through sprints without pressure hotspots, while hydrophobic acoustic mesh blocks sweat and wind noise.",
    primaryImage: M("bass-p-bass-buds-sport-carbon_b964ff.jpg"),
    hoverImage: M("bass-p-bass-buds-sport-bone_dbcc6c.jpg"),
    gallery: [
      M("bass-p-bass-buds-sport-carbon_b964ff.jpg"),
      M("bass-p-bass-buds-sport-bone_dbcc6c.jpg"),
    ],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-buds-sport-carbon_b964ff.jpg") },
      { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-buds-sport-bone_dbcc6c.jpg") },
    ],
    specs: [
      { label: "Ingress rating", value: "IP68 dust & waterproof" },
      { label: "Drivers", value: "10 mm titanium-dome dynamic" },
      { label: "Battery", value: "10 h buds · 32 h total" },
      { label: "Calls", value: "4-mic wind-shielded array" },
      { label: "Weight", value: "5.8 g per bud" },
    ],
    inTheBox: "Bass Buds Sport, compact rugged case, 3 wing sizes, 4 tip sizes, USB-C cable.",
    repairNote: "Replaceable fins, mesh guards and individual buds available directly from Bass Support.",
  },
  {
    handle: "bass-go",
    sku: "BASS-GO-CAR",
    title: "Bass Go",
    price: "$129.00",
    priceNum: 129,
    category: "speakers",
    collections: ["all", "best-sellers", "speakers", "wireless"],
    tagline: "Take the low end outside. 20 h battery, 540 g, IP67.",
    description:
      "A rugged portable Bluetooth 5.4 speaker with dual opposing passive radiators that deliver real sub-bass outdoors. Submersible to one metre for thirty minutes and pairs with a second Bass Go for instant stereo.",
    primaryImage: M("bass-p-bass-go-carbon_0b0f58.jpg"),
    hoverImage: M("bass-p-bass-go-carbon-v2_df3241.jpg"),
    gallery: [
      M("bass-p-bass-go-carbon_0b0f58.jpg"),
      M("bass-p-bass-go-carbon-v2_df3241.jpg"),
      M("bass-p-bass-go-bone_4d911c.jpg"),
      M("bass-p-bass-go-ember_bda328.jpg"),
      M("bass-ed-outdoor_eedf64.jpg"),
    ],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-go-carbon_0b0f58.jpg") },
      { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-go-bone_4d911c.jpg") },
      { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-go-ember_bda328.jpg") },
    ],
    specs: [
      { label: "Battery", value: "20 h continuous playback" },
      { label: "Weight", value: "540 g" },
      { label: "Rating", value: "IP67 waterproof & dustproof" },
      { label: "Drivers", value: "52 mm racetrack + dual passive radiators" },
      { label: "Pairing", value: "Bluetooth 5.4 · One-tap stereo pair" },
    ],
    inTheBox: "Bass Go speaker, braided carry loop, USB-C charge cable.",
    repairNote: "User-replaceable silicone bumper and serviceable battery pack backed by 2-year warranty.",
  },
  {
    handle: "bass-room",
    sku: "BASS-RM-CAR",
    title: "Bass Room",
    price: "$299.00",
    priceNum: 299,
    category: "speakers",
    collections: ["all", "speakers", "wireless"],
    tagline: "A wireless speaker that tunes itself to the room.",
    description:
      "Wrapped in acoustically transparent technical weave, Bass Room measures room reflections using built-in calibration microphones and adjusts its crossover in real time. Stream over Wi-Fi, AirPlay 2, Spotify Connect or Bluetooth 5.4.",
    primaryImage: M("bass-p-bass-room-carbon_39dc0d.jpg"),
    hoverImage: M("bass-p-bass-room-carbon-v2_bf3537.jpg"),
    gallery: [
      M("bass-p-bass-room-carbon_39dc0d.jpg"),
      M("bass-p-bass-room-carbon-v2_bf3537.jpg"),
      M("bass-p-bass-room-bone_4664ee.jpg"),
      M("bass-dt-fabric_d0868f.jpg"),
    ],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-room-carbon_39dc0d.jpg") },
      { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-room-bone_4664ee.jpg") },
    ],
    specs: [
      { label: "Amplification", value: "90 W bi-amped Class-D" },
      { label: "Calibration", value: "Automatic room boundary EQ" },
      { label: "Streaming", value: "Wi-Fi 6 · AirPlay 2 · Bluetooth 5.4" },
      { label: "Inputs", value: "3.5 mm line-in / mini-optical" },
      { label: "Weight", value: "2.4 kg" },
    ],
    inTheBox: "Bass Room speaker, woven mains power cable (2 m), quick-setup guide.",
    repairNote: "Removable acoustic fabric grille and modular amplifier board serviceable without specialist glue.",
  },
  {
    handle: "bass-shelf",
    sku: "BASS-SHF-CAR",
    title: "Bass Shelf",
    price: "$549.00",
    priceNum: 549,
    category: "speakers",
    collections: ["all", "best-sellers", "speakers", "hi-fi"],
    tagline: "Two active stereo speakers with built-in amp and phono stage.",
    description:
      "Two speakers, an amp inside, and a phono input for the deck. Bass Shelf is the whole system: 160 W of low-distortion bi-amplified power, 5.25-inch woven drivers, silk-dome tweeters, HDMI ARC, optical, Bluetooth 5.4 and dedicated moving-magnet phono.",
    primaryImage: M("bass-p-bass-shelf-carbon_5fb27f.jpg"),
    hoverImage: M("bass-p-bass-shelf-carbon-v2_613546.jpg"),
    gallery: [
      M("bass-p-bass-shelf-carbon_5fb27f.jpg"),
      M("bass-p-bass-shelf-carbon-v2_613546.jpg"),
      M("bass-p-bass-shelf-walnut_5b4091.jpg"),
      M("bass-ed-living_dfe658.jpg"),
    ],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-shelf-carbon_5fb27f.jpg") },
      { label: "Walnut", hex: BASS_SWATCH_HEX.Walnut!, image: M("bass-p-bass-shelf-walnut_5b4091.jpg") },
    ],
    specs: [
      { label: "Output power", value: "160 W RMS (4 × 40 W bi-amped)" },
      { label: "Frequency response", value: "38 Hz – 30 kHz (±2 dB)" },
      { label: "Phono input", value: "Dedicated MM phono preamplifier" },
      { label: "Digital inputs", value: "HDMI eARC · Optical · USB-C · BT 5.4" },
      { label: "Subwoofer out", value: "Wireless link to Bass Sub + RCA" },
    ],
    inTheBox: "Pair of Bass Shelf speakers (active + passive), 3 m braided interconnect, mains lead, isolation pads, machined remote.",
    repairNote: "Rear-mounted amplifier plate removes with 8 hex bolts for straightforward field servicing.",
  },
  {
    handle: "bass-bar",
    sku: "BASS-BAR-CAR",
    title: "Bass Bar",
    price: "$449.00",
    priceNum: 449,
    category: "home-audio",
    collections: ["all", "best-sellers", "home-audio"],
    tagline: "Low-profile Dolby Atmos cinema bar with dialogue clarity.",
    description:
      "Seven precision drivers — including dedicated upward-firing height channels — housed in a rigid 58 mm extruded aluminium chassis. Connects via a single HDMI eARC cable and links wirelessly to Bass Sub.",
    primaryImage: M("bass-p-bass-bar-carbon_bc8eaa.jpg"),
    hoverImage: M("bass-p-bass-bar-carbon-v2_f70364.jpg"),
    gallery: [
      M("bass-p-bass-bar-carbon_bc8eaa.jpg"),
      M("bass-p-bass-bar-carbon-v2_f70364.jpg"),
      M("bass-ed-film_5514bb.jpg"),
    ],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-bar-carbon_bc8eaa.jpg") },
    ],
    specs: [
      { label: "Architecture", value: "3.1.2 Dolby Atmos · 7 drivers" },
      { label: "Inputs", value: "HDMI eARC · Optical · Wi-Fi · BT 5.4" },
      { label: "Dimensions", value: "960 × 58 × 104 mm" },
      { label: "Mounting", value: "Flush wall bracket included" },
    ],
    inTheBox: "Bass Bar soundbar, Ultra High Speed HDMI cable, wall mount kit, mains power cord.",
    repairNote: "Modular power supply and acoustic grille replaceable without disassembly of main driver array.",
  },
  {
    handle: "bass-sub",
    sku: "BASS-SUB-CAR",
    title: "Bass Sub",
    price: "$399.00",
    priceNum: 399,
    badge: "Pre-order",
    category: "home-audio",
    collections: ["all", "home-audio", "wireless"],
    tagline: "Wireless 28 Hz force-cancelling subwoofer. Pairs in one tap.",
    description:
      "Dual force-cancelling 8-inch long-throw drivers eliminate cabinet vibration so you hear pure 28 Hz sub-bass without rattling shelves. Pairs wirelessly in one tap with Bass Bar, Bass Shelf or Bass Room.",
    primaryImage: M("bass-p-bass-sub-carbon_7ef2f6.jpg"),
    hoverImage: M("bass-ed-film_5514bb.jpg"),
    gallery: [
      M("bass-p-bass-sub-carbon_7ef2f6.jpg"),
      M("bass-ed-film_5514bb.jpg"),
    ],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-sub-carbon_7ef2f6.jpg") },
    ],
    specs: [
      { label: "Low extension", value: "28 Hz (-3 dB)" },
      { label: "Drivers", value: "Dual 8-inch force-cancelling" },
      { label: "Amplifier", value: "300 W RMS Class-D" },
      { label: "Link", value: "Ultra-low-latency 5 GHz wireless + RCA" },
    ],
    inTheBox: "Bass Sub wireless subwoofer, braided mains cord, damped rubber feet.",
    repairNote: "Pre-order ships within 3 weeks. Covered by our 30-night home trial and 2-year warranty.",
  },
  {
    handle: "bass-deck",
    sku: "BASS-DCK-CAR",
    title: "Bass Deck",
    price: "$429.00",
    priceNum: 429,
    category: "hi-fi",
    collections: ["all", "best-sellers", "hi-fi"],
    tagline: "Belt drive, built-in phono stage, Bluetooth out.",
    description:
      "Machined die-cast aluminium platter, carbon-fibre tonearm with factory-aligned moving-magnet cartridge, switchable RIAA phono preamplifier and lossless Bluetooth 5.4 transmitter so you can spin vinyl straight to speakers or headphones.",
    primaryImage: M("bass-p-bass-deck-carbon_8676da.jpg"),
    hoverImage: M("bass-p-bass-deck-carbon-v2_22a35b.jpg"),
    gallery: [
      M("bass-p-bass-deck-carbon_8676da.jpg"),
      M("bass-p-bass-deck-carbon-v2_22a35b.jpg"),
      M("bass-p-bass-deck-bone_7f30ce.jpg"),
      M("bass-dt-needle_3cb94d.jpg"),
    ],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-deck-carbon_8676da.jpg") },
      { label: "Bone", hex: BASS_SWATCH_HEX.Bone!, image: M("bass-p-bass-deck-bone_7f30ce.jpg") },
    ],
    specs: [
      { label: "Drive", value: "Optical-speed-regulated belt drive (33⅓ / 45)" },
      { label: "Cartridge", value: "Pre-aligned elliptical MM cartridge" },
      { label: "Phono stage", value: "Switchable built-in RIAA pre-amp" },
      { label: "Wireless", value: "Bluetooth 5.4 aptX Adaptive out" },
      { label: "Wow & flutter", value: "< 0.08 %" },
    ],
    inTheBox: "Bass Deck turntable, aluminium platter, silicone mat, dust cover, RCA phono cable, external low-noise PSU.",
    repairNote: "Standard 1/2-inch headshell mount and user-replaceable drive belt and stylus.",
  },
  {
    handle: "bass-amp",
    sku: "BASS-AMP-CAR",
    title: "Bass Amp",
    price: "$249.00",
    priceNum: 249,
    category: "hi-fi",
    collections: ["all", "hi-fi"],
    tagline: "Desktop DAC and balanced Class-A headphone amplifier.",
    description:
      "Machined from solid billet aluminium with a weighted 64-step relay volume knob. Drives everything from sensitive in-ear monitors to demanding 600 Ω planar studio headphones with 0.0004 % THD+N.",
    primaryImage: M("bass-p-bass-amp-carbon_b8268f.jpg"),
    hoverImage: M("bass-p-bass-amp-carbon-v2_e523a1.jpg"),
    gallery: [
      M("bass-p-bass-amp-carbon_b8268f.jpg"),
      M("bass-p-bass-amp-carbon-v2_e523a1.jpg"),
      M("bass-p-bass-amp-aluminium_cee90a.jpg"),
      M("bass-dt-knob_26a745.jpg"),
    ],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-amp-carbon_b8268f.jpg") },
      { label: "Aluminium", hex: BASS_SWATCH_HEX.Aluminium!, image: M("bass-p-bass-amp-aluminium_cee90a.jpg") },
    ],
    specs: [
      { label: "DAC", value: "32-bit / 768 kHz PCM · DSD512" },
      { label: "Output", value: "4.4 mm balanced (2.4 W @ 32 Ω) + 6.35 mm" },
      { label: "Volume control", value: "Weighted 64-step R-2R relay ladder" },
      { label: "Chassis", value: "CNC bead-blasted aluminium" },
    ],
    inTheBox: "Bass Amp desktop DAC/amp, braided USB-C to USB-C data cable, power supply, rubber feet.",
    repairNote: "Fully screw-assembled billet housing with modular USB-C input board.",
  },
  {
    handle: "bass-stand",
    sku: "BASS-STD-ALU",
    title: "Bass Stand",
    price: "$59.00",
    priceNum: 59,
    category: "accessories",
    collections: ["all", "accessories"],
    tagline: "Bead-blasted solid aluminium headphone stand.",
    description:
      "Weighted desk stand with a contoured silicone headband cradle that distributes pressure evenly so cushions keep their shape over years of daily use.",
    primaryImage: M("bass-p-bass-stand-aluminium_d84013.jpg"),
    hoverImage: M("bass-p-bass-stand-aluminium_d84013.jpg"),
    gallery: [M("bass-p-bass-stand-aluminium_d84013.jpg")],
    swatches: [
      { label: "Aluminium", hex: BASS_SWATCH_HEX.Aluminium!, image: M("bass-p-bass-stand-aluminium_d84013.jpg") },
    ],
    specs: [
      { label: "Material", value: "Anodised 6061 aluminium + matte silicone" },
      { label: "Height", value: "265 mm" },
      { label: "Weight", value: "620 g weighted base" },
    ],
    inTheBox: "Bass Stand, hex key, anti-slip base pad.",
    repairNote: "Two-piece bolted aluminium construction — built to outlast decades of gear.",
  },
  {
    handle: "bass-case",
    sku: "BASS-CAS-CAR",
    title: "Bass Case",
    price: "$39.00",
    priceNum: 39,
    category: "accessories",
    collections: ["all", "accessories"],
    tagline: "Compression-moulded hard travel shell for Bass One.",
    description:
      "Weather-resistant ballistic nylon shell with a microfibre-lined cradle and magnetic cable pocket engineered specifically for Bass One and Bass One Studio.",
    primaryImage: M("bass-p-bass-case-carbon_1b17aa.jpg"),
    hoverImage: M("bass-p-bass-case-carbon_1b17aa.jpg"),
    gallery: [M("bass-p-bass-case-carbon_1b17aa.jpg")],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-case-carbon_1b17aa.jpg") },
    ],
    specs: [
      { label: "Exterior", value: "Ballistic weave · YKK AquaGuard zip" },
      { label: "Interior", value: "Moulded microfibre + cable divider" },
      { label: "Weight", value: "210 g" },
    ],
    inTheBox: "Bass Case travel shell.",
    repairNote: "2-year warranty covering zip hardware and stitching.",
  },
  {
    handle: "bass-cable",
    sku: "BASS-CBL-CAR",
    title: "Bass Cable",
    price: "$29.00",
    priceNum: 29,
    category: "accessories",
    collections: ["all", "accessories"],
    tagline: "Tangle-free braided OFC 3.5 mm audio cable (1.5 m).",
    description:
      "Oxygen-free copper conductors wrapped in low-microphonics acoustic textile braid with machined anodised barrels and gold-plated 3.5 mm TRS connectors.",
    primaryImage: M("bass-p-bass-cable-carbon_a3aed1.jpg"),
    hoverImage: M("bass-p-bass-cable-carbon_a3aed1.jpg"),
    gallery: [M("bass-p-bass-cable-carbon_a3aed1.jpg")],
    swatches: [
      { label: "Carbon", hex: BASS_SWATCH_HEX.Carbon!, image: M("bass-p-bass-cable-carbon_a3aed1.jpg") },
      { label: "Ember", hex: BASS_SWATCH_HEX.Ember!, image: M("bass-p-bass-cable-carbon_a3aed1.jpg") },
    ],
    specs: [
      { label: "Length", value: "1.5 m" },
      { label: "Conductors", value: "99.99% oxygen-free copper" },
      { label: "Terminations", value: "Machined aluminium 3.5 mm TRS" },
    ],
    inTheBox: "Bass Cable (1.5 m), silicone cable tie.",
    repairNote: "Strain-relieved aluminium collars backed by 2-year warranty.",
  },
];

export function normalizeBassCollection(raw?: string | null): BassCollectionKey {
  const s = (raw ?? "").trim().toLowerCase();
  if (!s || s === "all" || s === "catalog") return "all";
  if (s.includes("best") || s.includes("hit") || s.includes("хит")) return "best-sellers";
  if (s.includes("headphone") || s.includes("наушн")) return "headphones";
  if (s.includes("earbud") || s.includes("bud") || s.includes("вкладыш")) return "earbuds";
  if (s.includes("speaker") || s.includes("колонк")) return "speakers";
  if (s.includes("home") || s.includes("cinema") || s.includes("bar") || s.includes("sub")) return "home-audio";
  if (s.includes("hi-fi") || s.includes("hifi") || s.includes("deck") || s.includes("amp") || s.includes("vinyl")) return "hi-fi";
  if (s.includes("wireless") || s.includes("беспровод")) return "wireless";
  if (s.includes("access") || s.includes("stand") || s.includes("case") || s.includes("cable") || s.includes("аксес")) return "accessories";
  return "all";
}

export function findBassProductByHandle(handle: string): BassFullProduct {
  const clean = handle.trim().toLowerCase();
  const exact = BASS_ALL_PRODUCTS.find((p) => p.handle.toLowerCase() === clean);
  if (exact) return exact;
  const partial = BASS_ALL_PRODUCTS.find(
    (p) => clean.includes(p.handle.toLowerCase()) || p.title.toLowerCase() === clean,
  );
  if (partial) return partial;
  let hash = 0;
  for (let i = 0; i < clean.length; i++) hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  return BASS_ALL_PRODUCTS[hash % BASS_ALL_PRODUCTS.length] ?? BASS_ALL_PRODUCTS[0]!;
}

export function getBassSwatchesForHandle(handle: string): BassColorSwatch[] {
  return findBassProductByHandle(handle).swatches;
}
