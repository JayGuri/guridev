import {
  SiPython, SiTypescript, SiJavascript, SiC, SiCplusplus, SiOpenjdk, SiPytorch, SiTensorflow,
  SiScikitlearn, SiPandas, SiNumpy, SiOpencv, SiHuggingface, SiReact, SiNextdotjs, SiThreedotjs,
  SiTailwindcss, SiNodedotjs, SiFastapi, SiStrapi, SiApachekafka, SiApacheflink, SiDocker,
  SiGithubactions, SiMongodb, SiPostgresql, SiRedis, SiEspressif, SiArduino, SiSympy,
  SiMaplibre, SiCesium, SiWebgl, SiFlutter, SiSolidity, SiMediapipe,
} from 'react-icons/si';
import { TbDatabase, TbSql, TbSparkles, TbAntenna, TbGauge, TbTemperature, TbMapPin, TbMathFunction, TbLambda } from 'react-icons/tb';

// Brand marks for the toolkit, in colours lifted enough to read on the dark screen.
// Tools with no brand mark get a plain glyph for what they are (a sensor, a
// solver), in the neutral ink. Never a made-up badge.
const NEUTRAL = 'rgba(230, 236, 238, 0.72)';
const ICONS = {
  Python: [SiPython, '#FFD43B'],
  TypeScript: [SiTypescript, '#4A8FE0'],
  JavaScript: [SiJavascript, '#F7DF1E'],
  C: [SiC, '#A8B9CC'],
  'C++': [SiCplusplus, '#659AD2'],
  Java: [SiOpenjdk, '#F29111'],
  SQL: [TbSql, NEUTRAL],
  PyTorch: [SiPytorch, '#EE4C2C'],
  TensorFlow: [SiTensorflow, '#FF8F00'],
  'scikit-learn': [SiScikitlearn, '#F7931E'],
  Pandas: [SiPandas, '#E70488'],
  NumPy: [SiNumpy, '#4DABCF'],
  OpenCV: [SiOpencv, '#8A74FF'],
  'Hugging Face': [SiHuggingface, '#FFD21E'],
  'LLM APIs': [TbSparkles, NEUTRAL],
  React: [SiReact, '#61DAFB'],
  'Next.js': [SiNextdotjs, '#FFFFFF'],
  'Three.js': [SiThreedotjs, '#FFFFFF'],
  'WebGL 2': [SiWebgl, '#D9605A'],
  MapLibre: [SiMaplibre, '#6FA3D8'],
  CesiumJS: [SiCesium, '#6CADDF'],
  MediaPipe: [SiMediapipe, '#3FB6C8'],
  Flutter: [SiFlutter, '#4FC0F5'],
  Solidity: [SiSolidity, '#B8BEC4'],
  'Tailwind CSS': [SiTailwindcss, '#38BDF8'],
  'Node.js': [SiNodedotjs, '#5FA04E'],
  FastAPI: [SiFastapi, '#1FBFAD'],
  Strapi: [SiStrapi, '#8E75FF'],
  Kafka: [SiApachekafka, '#FFFFFF'],
  Flink: [SiApacheflink, '#E6526F'],
  Docker: [SiDocker, '#2496ED'],
  'GitHub Actions': [SiGithubactions, '#2088FF'],
  MongoDB: [SiMongodb, '#47A248'],
  PostgreSQL: [SiPostgresql, '#6D8CF0'],
  MySQL: [TbDatabase, '#5FA0D0'],
  Redis: [SiRedis, '#FF4438'],
  'ESP32-S3': [SiEspressif, '#E7352C'],
  Arduino: [SiArduino, '#22B7BD'],
  LoRa: [TbAntenna, NEUTRAL],
  BMP388: [TbGauge, NEUTRAL],
  DS18B20: [TbTemperature, NEUTRAL],
  GPS: [TbMapPin, NEUTRAL],
  Z3: [TbMathFunction, NEUTRAL],
  cvc5: [TbMathFunction, NEUTRAL],
  SymPy: [SiSympy, '#6BBF59'],
  'Lean 4': [TbLambda, NEUTRAL],
};

export default function TechIcon({ name }) {
  const hit = ICONS[name];
  if (!hit) return null;
  const [Icon, color] = hit;
  return <Icon className="tk-icon" style={{ color }} aria-hidden="true" />;
}

export const techColor = (name) => ICONS[name]?.[1];
