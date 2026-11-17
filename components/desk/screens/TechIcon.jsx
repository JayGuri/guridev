import {
  SiPython, SiTypescript, SiJavascript, SiC, SiCplusplus, SiOpenjdk, SiMysql, SiPytorch, SiTensorflow,
  SiScikitlearn, SiPandas, SiNumpy, SiOpencv, SiHuggingface, SiReact, SiNextdotjs, SiThreedotjs,
  SiTailwindcss, SiNodedotjs, SiFastapi, SiStrapi, SiApachekafka, SiApacheflink, SiDocker,
  SiGithubactions, SiMongodb, SiPostgresql, SiRedis, SiEspressif, SiArduino, SiSympy,
} from 'react-icons/si';

// Brand marks for the toolkit, in colours lifted enough to read on the dark screen.
// Anything without a mark gets a two-letter badge in the screen's accent.
const ICONS = {
  Python: [SiPython, '#FFD43B'],
  TypeScript: [SiTypescript, '#4A8FE0'],
  JavaScript: [SiJavascript, '#F7DF1E'],
  C: [SiC, '#A8B9CC'],
  'C++': [SiCplusplus, '#659AD2'],
  Java: [SiOpenjdk, '#F29111'],
  SQL: [SiMysql, '#5FA0D0'],
  PyTorch: [SiPytorch, '#EE4C2C'],
  TensorFlow: [SiTensorflow, '#FF8F00'],
  'scikit-learn': [SiScikitlearn, '#F7931E'],
  Pandas: [SiPandas, '#E70488'],
  NumPy: [SiNumpy, '#4DABCF'],
  OpenCV: [SiOpencv, '#8A74FF'],
  'Hugging Face': [SiHuggingface, '#FFD21E'],
  React: [SiReact, '#61DAFB'],
  'Next.js': [SiNextdotjs, '#FFFFFF'],
  'Three.js': [SiThreedotjs, '#FFFFFF'],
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
  MySQL: [SiMysql, '#5FA0D0'],
  Redis: [SiRedis, '#FF4438'],
  'ESP32-S3': [SiEspressif, '#E7352C'],
  Arduino: [SiArduino, '#22B7BD'],
  SymPy: [SiSympy, '#6BBF59'],
};

export default function TechIcon({ name }) {
  const hit = ICONS[name];
  if (!hit) {
    return <span className="tk-mono" aria-hidden="true">{name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2)}</span>;
  }
  const [Icon, color] = hit;
  return <Icon className="tk-icon" style={{ color }} aria-hidden="true" />;
}

export const techColor = (name) => ICONS[name]?.[1];
