// One system diagram per project, drawn by Diagram.astro. Each has a wide and a
// narrow (phone) layout in pixels, so text is never scaled below its drawn size by much.
// Facts come from the project's write-up; change both together.
export type Pt = [number, number]
/** A box. The first line is its name, the rest describe it. */
export interface Node { x: number; y: number; w: number; h: number; text: string[] }
export interface Group { x: number; y: number; w: number; h: number; title: string }
export interface Note { x: number; y: number; text: string; anchor?: 'start' | 'middle' | 'end'; strong?: boolean }
export interface Edge { pts: Pt[]; arrow?: boolean; dashed?: boolean }
export interface Layout { w: number; h: number; nodes?: Node[]; groups?: Group[]; edges?: Edge[]; notes?: Note[] }
export interface Diagram { label: string; caption: string; wide: Layout; narrow: Layout }

const n = (x: number, y: number, w: number, h: number, ...text: string[]): Node => ({ x, y, w, h, text })
const g = (x: number, y: number, w: number, h: number, title: string): Group => ({ x, y, w, h, title })
const e = (...pts: Pt[]): Edge => ({ pts, arrow: true })
const wire = (...pts: Pt[]): Edge => ({ pts })
const t = (x: number, y: number, text: string, anchor: Note['anchor'] = 'middle', strong = false): Note => ({ x, y, text, anchor, strong })

/** A sequence diagram between two parties: the ScanForge scan. */
function scan(w: number, a: number, b: number): Layout {
  const mid = (a + b) / 2, box = Math.min(180, w / 2 - 10)
  const msg = (y: number, text: string, from: number, to: number) => ({ edge: e([from, y], [to, y]), note: t(mid, y - 8, text, 'middle', true) })
  const msgs = [msg(100, 'START', a, b), msg(216, 'SHOOT', b, a), msg(312, 'NEXT', a, b), msg(392, 'END', b, a)]
  return {
    w, h: 424,
    nodes: [n(a - box / 2, 0, box, 58, 'Phone app', 'Flutter'), n(b - box / 2, 0, box, 58, 'Turntable', 'ESP32, stepper')],
    groups: [g(0, 128, w, 224, 'repeat, 72 photos in all')],
    edges: [{ pts: [[a, 58], [a, 424]], dashed: true }, { pts: [[b, 58], [b, 424]], dashed: true }, ...msgs.map((m) => m.edge)],
    notes: [...msgs.map((m) => m.note), t(b - 10, 176, 'turn 5°, stop', 'end'), t(a + 10, 268, 'take photo', 'start')],
  }
}

const bits = (x: number, y: number, size: number, from: number): { nodes: Node[] } => ({
  nodes: Array.from({ length: 8 }, (_, i) => n(x + i * size, y, size, 40, String(from - i))),
})

export const diagrams: Record<string, Diagram> = {
  pcgkolect: {
    label: 'A piezo sensor feeds an MCP6002 analog front end and a PCM1803A converter into an ESP32-S3 over I2S at 48 kHz; the ESP32-S3 sends USB audio to a PC, exchanges BLE control and Wi-Fi files with a phone app, and streams 8 kHz audio over UART to an RV1103, where a 1D U-Net and a Viterbi decoder mark each heartbeat usable or rejected.',
    caption: 'The ESP32-S3 keeps the audio timing and the radios, and the RV1103 judges every beat.',
    wide: {
      w: 1040, h: 500,
      groups: [g(720, 0, 320, 290, 'ESP32-S3'), g(360, 372, 680, 128, 'RV1103')],
      nodes: [
        n(0, 40, 140, 58, 'Piezo sensor', 'on the chest'), n(200, 40, 150, 58, 'MCP6002', 'analog front end'), n(420, 40, 140, 58, 'PCM1803A', 'audio ADC'),
        n(740, 40, 280, 58, 'Ring buffer', 'filled by one producer'),
        n(740, 180, 134, 90, 'One core', 'audio and', 'link tasks'), n(886, 180, 134, 90, 'Other core', 'Wi-Fi', 'and BLE'),
        n(420, 140, 140, 42, 'PC'), n(420, 206, 140, 74, 'Phone app', 'datasets and', 'recording'),
        n(760, 404, 260, 78, '1D U-Net on the NPU', 'every 20 ms: S1, systole,', 'S2, diastole or noise'),
        n(380, 404, 260, 78, 'Viterbi decoder', 'heartbeats, each usable', 'or rejected'),
      ],
      edges: [e([140, 69], [200, 69]), e([350, 69], [420, 69]), e([560, 69], [720, 69]), e([720, 161], [560, 161]), e([720, 226], [560, 226]), e([560, 262], [720, 262]), e([880, 290], [880, 404]), e([760, 443], [640, 443])],
      notes: [t(640, 60, 'I2S, DMA'), t(640, 88, '48 kHz'), t(640, 153, 'USB audio'), t(640, 218, 'Wi-Fi files'), t(640, 254, 'BLE control'),
        t(868, 324, 'UART, up to 4 Mbaud', 'end'), t(868, 344, '8 kHz framed audio', 'end'), t(700, 435, 'labels')],
    },
    narrow: {
      w: 340, h: 842,
      groups: [g(0, 264, 340, 200, 'ESP32-S3'), g(0, 640, 340, 202, 'RV1103')],
      nodes: [
        n(70, 0, 200, 54, 'Piezo sensor', 'on the chest'), n(70, 80, 200, 54, 'MCP6002', 'analog front end'), n(70, 160, 200, 54, 'PCM1803A', 'audio ADC'),
        n(20, 296, 300, 54, 'Ring buffer', 'filled by one producer'),
        n(20, 364, 144, 86, 'One core', 'audio and', 'link tasks'), n(176, 364, 144, 86, 'Other core', 'Wi-Fi', 'and BLE'),
        n(0, 512, 120, 46, 'PC'), n(210, 512, 130, 46, 'Phone app'),
        n(20, 672, 300, 76, '1D U-Net on the NPU', 'every 20 ms: S1, systole,', 'S2, diastole or noise'),
        n(20, 776, 300, 54, 'Viterbi decoder', 'usable or rejected beats'),
      ],
      edges: [e([170, 54], [170, 80]), e([170, 134], [170, 160]), e([170, 214], [170, 264]), e([44, 464], [44, 512]), e([224, 464], [224, 512]), e([330, 512], [330, 464]), e([170, 464], [170, 672]), e([170, 748], [170, 776])],
      notes: [t(180, 244, 'I2S DMA, 48 kHz', 'start'), t(52, 492, 'USB audio', 'start'), t(232, 492, 'Wi-Fi', 'start'), t(322, 492, 'BLE', 'end'),
        t(180, 591, 'UART to 4 Mbaud', 'start'), t(180, 611, '8 kHz framed', 'start')],
    },
  },
  beattag: {
    label: 'An enrolment recording and a new recording are each turned into an embedding, the distance between the two embeddings is compared, and the person is accepted if it is small enough and rejected otherwise.',
    caption: 'Verification is a distance between the heartbeat you enrolled and the one you present now.',
    wide: {
      w: 1040, h: 188,
      nodes: [
        n(0, 0, 180, 58, 'Enrolment', 'heart sounds'), n(240, 0, 140, 58, 'Embed', 'audio to vector'), n(440, 0, 190, 58, 'Enrolled embedding', 'kept for later'),
        n(0, 130, 180, 58, 'New recording', 'heart sounds'), n(240, 130, 140, 58, 'Embed', 'audio to vector'), n(440, 130, 190, 58, 'New embedding', 'to be checked'),
        n(690, 65, 150, 58, 'Compare', 'distance'),
        n(900, 0, 140, 58, 'Accept', 'close enough'), n(900, 130, 140, 58, 'Reject', 'too far apart'),
      ],
      edges: [e([180, 29], [240, 29]), e([380, 29], [440, 29]), e([180, 159], [240, 159]), e([380, 159], [440, 159]),
        e([630, 29], [765, 29], [765, 65]), e([630, 159], [765, 159], [765, 123]), e([840, 80], [870, 80], [870, 29], [900, 29]), e([840, 108], [870, 108], [870, 159], [900, 159])],
    },
    narrow: {
      w: 340, h: 458,
      nodes: [
        n(0, 0, 160, 54, 'Enrolment', 'heart sounds'), n(180, 0, 160, 54, 'New recording', 'heart sounds'),
        n(0, 80, 160, 54, 'Embed', 'audio to vector'), n(180, 80, 160, 54, 'Embed', 'audio to vector'),
        n(0, 160, 160, 54, 'Enrolled', 'embedding'), n(180, 160, 160, 54, 'New', 'embedding'),
        n(70, 278, 200, 54, 'Compare', 'distance'),
        n(0, 404, 160, 54, 'Accept', 'close enough'), n(180, 404, 160, 54, 'Reject', 'too far apart'),
      ],
      edges: [e([80, 54], [80, 80]), e([260, 54], [260, 80]), e([80, 134], [80, 160]), e([260, 134], [260, 160]),
        e([80, 214], [80, 246], [130, 246], [130, 278]), e([260, 214], [260, 246], [210, 246], [210, 278]), e([130, 332], [130, 366], [80, 366], [80, 404]), e([210, 332], [210, 366], [260, 366], [260, 404])],
    },
  },
  weberrand: {
    label: 'An agent hands WebErrand a chore in one MCP call; WebErrand tries a skill cache, then direct steps, then the local Qwen3.5-4B model, falling through only when one cannot finish, acts in a browser, and checks the page state to decide whether the chore succeeded.',
    caption: 'Three paths are tried cheapest first, and only the last one runs a model.',
    wide: {
      w: 1040, h: 300,
      groups: [],
      nodes: [
        n(0, 0, 140, 74, 'Your agent', 'Claude or any', 'MCP client'),
        n(270, 0, 240, 74, 'Skill cache', 'replay a similar chore', 'no inference'),
        n(270, 112, 240, 74, 'Direct steps', 'named steps, plain code', 'no inference'),
        n(270, 224, 240, 74, 'Local model', 'Qwen3.5-4B plans a batch', 'on a consumer GPU'),
        n(690, 112, 120, 74, 'Browser', 'does the', 'actions'),
        n(870, 112, 170, 74, 'Check', 'page state decides,', 'not the model'),
      ],
      edges: [e([140, 37], [270, 37]), e([390, 74], [390, 112]), e([390, 186], [390, 224]),
        wire([510, 37], [660, 37], [660, 149]), wire([510, 261], [660, 261], [660, 149]), e([510, 149], [690, 149]), e([810, 149], [870, 149])],
      notes: [t(205, 28, 'one MCP call'), t(402, 97, 'if it can’t finish', 'start'), t(402, 209, 'if it can’t finish', 'start'),
        t(585, 28, 'replay'), t(585, 140, 'resolved steps'), t(585, 252, 'planned actions')],
    },
    narrow: {
      w: 340, h: 576,
      nodes: [
        n(0, 0, 280, 54, 'Your agent', 'Claude or any MCP client'),
        n(0, 100, 280, 74, 'Skill cache', 'replay a similar chore', 'no inference'),
        n(0, 208, 280, 74, 'Direct steps', 'named steps, plain code', 'no inference'),
        n(0, 316, 280, 74, 'Local model', 'Qwen3.5-4B plans a batch', 'on a consumer GPU'),
        n(40, 430, 260, 54, 'Browser', 'does the actions'),
        n(40, 516, 260, 58, 'Check', 'page state decides success'),
      ],
      edges: [e([140, 54], [140, 100]), e([140, 174], [140, 208]), e([140, 282], [140, 316]),
        wire([280, 137], [320, 137], [320, 410]), wire([280, 245], [320, 245]), wire([280, 353], [320, 353]), e([320, 410], [170, 410], [170, 430]), e([170, 484], [170, 516])],
      notes: [t(152, 82, 'one MCP call', 'start'), t(152, 196, 'if it can’t finish', 'start'), t(152, 304, 'if it can’t finish', 'start')],
    },
  },
  scanforge: {
    label: 'Sequence over Bluetooth Low Energy: the phone app sends START; then, 72 times, the turntable rotates 5 degrees and replies SHOOT, and the app takes a photo and sends NEXT; finally the turntable sends END.',
    caption: 'The whole conversation is four short strings over one BLE service.',
    wide: scan(640, 110, 530),
    narrow: scan(340, 80, 260),
  },
  stegochat: {
    label: 'A local language model writes cover conversation, sentence embeddings pick the closest image from a meme library, the message is embedded in that image by LSB or DCT, and the recipient extracts the message from it.',
    caption: 'The cover is chosen to fit the chat, so the image carrying the message looks ordinary.',
    wide: {
      w: 1040, h: 216,
      nodes: [
        n(0, 128, 160, 74, 'Local LLM', 'writes cover', 'conversation'),
        n(240, 128, 200, 74, 'Meme library', 'closest match by', 'sentence embeddings'),
        n(560, 0, 150, 58, 'Message', 'your private text'),
        n(560, 128, 150, 74, 'Embed', 'LSB pixels or', 'DCT coefficients'),
        n(780, 128, 100, 74, 'Image', 'looks', 'normal'),
        n(930, 128, 110, 74, 'Extract', 'by the', 'recipient'),
        n(910, 0, 130, 58, 'Message', 'recovered'),
      ],
      edges: [e([160, 165], [240, 165]), e([440, 165], [560, 165]), e([635, 58], [635, 128]), e([710, 165], [780, 165]), e([880, 165], [930, 165]), e([985, 128], [985, 58])],
      notes: [t(200, 156, 'chat'), t(500, 156, 'cover image')],
    },
    narrow: {
      w: 340, h: 552,
      nodes: [
        n(0, 0, 190, 54, 'Local LLM', 'writes cover chat'),
        n(0, 92, 190, 74, 'Meme library', 'closest match by', 'sentence embeddings'),
        n(210, 102, 130, 54, 'Message', 'private text'),
        n(60, 228, 220, 74, 'Embed', 'LSB pixels or', 'DCT coefficients'),
        n(60, 338, 220, 54, 'Image', 'looks normal'),
        n(60, 418, 220, 54, 'Extract', 'by the recipient'),
        n(60, 498, 220, 54, 'Message', 'recovered'),
      ],
      edges: [e([95, 54], [95, 92]), e([95, 166], [95, 228]), e([245, 156], [245, 228]), e([170, 302], [170, 338]), e([170, 392], [170, 418]), e([170, 472], [170, 498])],
      notes: [t(105, 203, 'cover image', 'start')],
    },
  },
  quickdisplay: {
    label: 'Scripts on the PC send readings to a Node.js backend, which publishes over MQTT to an ESP32; the ESP32 bit-bangs chip select, clock and data to chained MAX7219 modules, sending 16-bit words whose high byte is a register and low byte its value.',
    caption: 'Any program that can send a message can light the display, one 16-bit word at a time.',
    wide: {
      w: 1040, h: 236,
      nodes: [
        n(0, 8, 140, 76, 'PC scripts', 'CPU, GPU', 'readings'), n(220, 8, 140, 76, 'Node.js', 'backend'), n(450, 8, 130, 76, 'ESP32', 'own GPIO', 'driver'),
        n(720, 8, 130, 76, 'MAX7219', 'LED module'), n(910, 8, 130, 76, 'MAX7219', 'chained on'),
        ...bits(192, 158, 41, 15).nodes, ...bits(520, 158, 41, 7).nodes,
      ],
      edges: [e([140, 46], [220, 46]), e([360, 46], [450, 46]), e([580, 24], [720, 24]), e([580, 52], [720, 52]), e([580, 80], [720, 80]), e([850, 46], [910, 46]),
        wire([192, 210], [192, 216], [516, 216], [516, 210]), wire([524, 210], [524, 216], [848, 216], [848, 210])],
      notes: [t(180, 37, 'send'), t(405, 37, 'MQTT'), t(650, 18, 'CS'), t(650, 46, 'CLK'), t(650, 74, 'DIN'),
        t(520, 144, 'One word on DIN, bit 15 first', 'middle', true), t(354, 234, 'high byte: register'), t(686, 234, 'low byte: value')],
    },
    narrow: {
      w: 340, h: 622,
      nodes: [
        n(60, 0, 220, 54, 'PC scripts', 'CPU, GPU readings'), n(60, 90, 220, 54, 'Node.js', 'backend'), n(60, 180, 220, 54, 'ESP32', 'own GPIO driver'),
        n(60, 296, 220, 54, 'MAX7219', 'LED module'), n(60, 380, 220, 54, 'MAX7219', 'chained on'),
        ...bits(2, 482, 42, 15).nodes, ...bits(2, 560, 42, 7).nodes,
      ],
      edges: [e([170, 54], [170, 90]), e([170, 144], [170, 180]), e([90, 234], [90, 296]), e([170, 234], [170, 296]), e([250, 234], [250, 296]), e([170, 350], [170, 380])],
      notes: [t(180, 77, 'send', 'start'), t(180, 167, 'MQTT', 'start'), t(98, 270, 'CS', 'start'), t(178, 270, 'CLK', 'start'), t(258, 270, 'DIN', 'start'),
        t(170, 464, 'One word on DIN, bit 15 first', 'middle', true), t(170, 542, 'high byte: register'), t(170, 620, 'low byte: value')],
    },
  },
  'celestial-catalogue': {
    label: 'A catalogue of 119,614 stars is filtered by distance, magnitude or luminosity, or combined with your coordinates and the current time to find what is above the horizon, and either result is shown in a text menu.',
    caption: 'One catalogue answers two kinds of question, both from the same terminal menu.',
    wide: {
      w: 1040, h: 278,
      nodes: [
        n(0, 56, 200, 58, 'Star catalogue', '119,614 stars'),
        n(340, 0, 280, 58, 'Filter', 'distance, magnitude, luminosity'),
        n(340, 112, 280, 58, 'Above the horizon?', 'which constellations show'),
        n(340, 220, 280, 58, 'You', 'coordinates and current time'),
        n(800, 56, 240, 58, 'Text menu', 'results in the terminal'),
      ],
      edges: [e([200, 85], [270, 85], [270, 29], [340, 29]), e([200, 85], [270, 85], [270, 141], [340, 141]), e([480, 220], [480, 170]),
        e([620, 29], [710, 29], [710, 85], [800, 85]), e([620, 141], [710, 141], [710, 85], [800, 85])],
    },
    narrow: {
      w: 340, h: 364,
      nodes: [
        n(0, 0, 160, 74, 'Star catalogue', '119,614 stars'), n(180, 0, 160, 74, 'You', 'coordinates', 'and time'),
        n(0, 144, 160, 92, 'Filter', 'distance,', 'magnitude,', 'luminosity'), n(180, 144, 160, 92, 'Above the', 'horizon?'),
        n(50, 306, 240, 58, 'Text menu', 'results in the terminal'),
      ],
      edges: [e([60, 74], [60, 144]), e([110, 74], [110, 108], [220, 108], [220, 144]), e([290, 74], [290, 144]),
        e([80, 236], [80, 270], [140, 270], [140, 306]), e([260, 236], [260, 270], [200, 270], [200, 306])],
    },
  },
}
