// Everything about you that is not a project or a post lives here.
export const site = {
  name: 'Lokeshwaran P',
  title: 'Lokeshwaran P, hardware and AI engineer',
  description:
    'Embedded firmware, signal processing, machine learning and backend work by Lokeshwaran P, a final-year Computer Science (AI/ML) student in Chennai.',
  headline: 'I build systems at the intersection of hardware and intelligence.',
  intro:
    'I’m Lokesh, a final-year Computer Science (AI/ML) student in Chennai. I work across firmware, signal processing, machine learning and backend services, mostly on problems that need all of them at once.',
  email: 'plokeshwaran@gmail.com',
  location: 'Chennai, India',
  github: 'https://github.com/cosmosapien200',
  linkedin: 'https://www.linkedin.com/in/lokeshwaran-prithivirajan-25a22128b',
  resume: '/resume.pdf',
}

export const bio = [
  'I started in 2018 with an Arduino Uno and a pile of small DIY builds. Python, Linux and Qt desktop apps came next, then web development, and eventually firmware for products that ship.',
  'That path is why I like systems that cross layers. A heart-sound recorder needs an analog front end, a DMA pipeline, a model small enough for an edge chip and an app someone can use. I enjoy working on every part of that.',
]

export const experience = [
  {
    role: 'Backend & Embedded Engineer',
    org: 'Emblock Tech',
    period: '2023 – 2025',
    points: [
      'Started on backend services with NestJS and PostgreSQL, then moved into ESP32 firmware as the product grew.',
      'Wrote firmware in C with ESP-IDF for IoT devices, using MQTT, BLE, UART, SPI and I2C for connectivity and telemetry.',
      'Traced integration issues across backend and device, and supported deployment of connected products.',
      'Led the frontend and embedded teams: code reviews and coordinating delivery across disciplines.',
    ],
  },
]

export const skills = [
  { area: 'Embedded & systems', items: 'ESP-IDF, FreeRTOS, ESP32, MQTT, BLE, UART, SPI, I2C, Linux, ARM systems' },
  { area: 'Machine learning', items: 'PyTorch, TensorFlow, Scikit-Learn, OpenCV, MediaPipe, computer vision, LLM applications, RAG' },
  { area: 'Backend & data', items: 'NestJS, Express.js, PostgreSQL, MongoDB, Redis, REST APIs, SQL' },
  { area: 'Languages', items: 'Python, TypeScript, JavaScript, C' },
  { area: 'Tools', items: 'Docker, Git, GitHub Actions, AWS (basic)' },
]

export const education = [
  { title: 'B.Tech, Computer Science Engineering (AI/ML)', org: 'VIT Chennai', period: '2023 – 2027' },
]

export const community = [
  { title: 'CloudOps Club, VIT Chennai', text: 'Organized hackathons and workshops on backend engineering, Linux, cloud platforms and AI-assisted development.' },
  { title: 'IBM Agentic AI Certification', text: 'LangChain, agentic workflows, retrieval systems, tool-calling agents and LLM application design.' },
]
