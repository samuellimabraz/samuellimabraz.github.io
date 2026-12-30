/** the texts and lists of the first page that are not projects */

/** first line of the page */
export const INTRO = 'I work on computer vision and robotics, and I like it most when the output of a model changes what a machine does.';

export const ABOUT = [
  'I work on computer vision and robotics, and I like it most when the output of a model changes what a machine does. I started in industrial automation, studied Computer Engineering at UNIFEI, joined its drone team, Black Bee Drones, in 2023, and have been building perception and navigation systems since then. I write PID controllers, integrate visual odometry and depth cameras, process images with OpenCV, and run detection and segmentation models on the computer the drone carries. ROS 2 connects these parts so the drone can complete a mission indoors, without GPS. When a flight fails, the cause can be a late detection, a poor pose estimate, vibration or a badly tuned gain, so part of my time goes into the logs, the control and the mechanics.',
  'I also work on models outside robotics. I train and compare detectors, and I fine-tune language and vision-language models with LoRA and QLoRA. I convert the models to ONNX, OpenVINO or TensorRT for servers and small boards, and serve them with NVIDIA Triton.',
  'When I want to understand something well, I like to build it from scratch. I publish my code, models, datasets and technical writing when I can.',
  'Away from the computer I like the farm, horses and animals, playing blues on the guitar, tennis, and reading about astronomy.',
];

/**
 * Pictures beside the text, like prints on a table. The later ones lie over the earlier ones.
 * "left", "top" and "width" are percentages of the width of the whole group, and "ratio" is width divided by height
 */
export const ABOUT_PHOTOS = [
  { photo: 'cbr25-arena', left: 0, top: 0, width: 66, ratio: 1.6, alt: 'Working on the drone code at CBR 2025', position: '45% 40%' },
  { photo: 'sae25-me', left: 59, top: 11, width: 41, ratio: 0.78, alt: 'Samuel beside the drone at SAE EletroQuad 2025', position: '50% 40%' },
  { photo: 'riding', left: 0, top: 77, width: 52, ratio: 1.2, alt: 'Riding a horse', position: '50% 50%' },
  { photo: 'sae25-blade', left: 9, top: 34, width: 37, ratio: 0.85, alt: 'A propeller with the word cavalaria written on it by hand', position: '50% 50%' },
  { photo: 'farm-valley', left: 24, top: 103, width: 76, ratio: 2.1, alt: 'The valley at the farm', position: '50% 70%' },
  { photo: 'portrait', left: 42, top: 58, width: 58, ratio: 1.25, alt: 'Samuel in the Black Bee Drones shirt', position: '56% 30%' },
];

export interface Place {
  place: string;
  /** name of a file in src/media/photos */
  logo: string;
  roles: { title: string; when: string; text: string }[];
}

/** the most recent first. Several roles in the same place share one logo */
export const EXPERIENCE: Place[] = [
  {
    place: 'Black Bee Drones, UNIFEI',
    logo: 'logo-blackbee',
    roles: [
      { title: 'Robotics Engineer', when: 'Apr 2023 to today', text: 'I lead the development of Nectar SDK and write perception, navigation and control for autonomous missions, mostly indoors and without GPS. I work with cameras, depth, visual SLAM and models that run on the drone, and I help new members with their first missions.' },
    ],
  },
  {
    place: 'Chunkr, remote',
    logo: 'logo-chunkr',
    roles: [
      { title: 'Machine Learning Engineer', when: 'Jun 2025 to Jun 2026', text: 'I trained and evaluated the models that find the parts of a document and put them in reading order, and wrote the public article and benchmark. I also prepared the data and served the models on GPU.' },
    ],
  },
  {
    place: 'Tech4Humans',
    logo: 'logo-tech4humans',
    roles: [
      { title: 'Machine Learning Engineer', when: 'Feb 2025 to Jul 2025', text: 'I fine-tuned vision-language models of up to 8 billion parameters to read fields from Brazilian documents, served them on GPU, and published the signature detector with its report.' },
      { title: 'AI Engineer Intern', when: 'Aug 2024 to Jan 2025', text: 'I built the signature detector, from the dataset to the server. I also compared ways of fine-tuning language models with little memory and wrote about the results.' },
    ],
  },
  {
    place: 'Fundação Asimo, UNIFEI',
    logo: 'logo-asimo',
    roles: [
      { title: 'Teaching member', when: 'Apr 2023 to Dec 2024', text: 'I taught programming and electronics to students in public schools, and helped them prepare for the Brazilian Robotics Olympiad.' },
    ],
  },
];

export const EDUCATION: Place[] = [
  {
    place: 'Universidade Federal de Itajubá',
    logo: 'logo-unifei',
    roles: [
      { title: 'Computer Engineering', when: 'Mar 2022 to Dec 2025', text: 'I finished the five year program in four, with an average of 8.93 out of 10, in the top 6% of graduates.' },
    ],
  },
  {
    place: 'Instituto Federal de Minas Gerais',
    logo: 'logo-ifmg',
    roles: [
      { title: 'Industrial Automation, technical high school', when: 'Jan 2019 to Feb 2022', text: 'My first contact with programming, electronics and robotics.' },
    ],
  },
];

export const PUBLICATIONS = [
  { title: 'Quantum assistant, specialization of multimodal vision-language models for quantum computing', about: 'Expert Systems with Applications, volume 333, with Prof. João Paulo R. R. Leite', year: '2026', url: 'https://doi.org/10.1016/j.eswa.2026.133931' },
  { title: 'DART, a family of lightweight CNNs for fast detection in resource-constrained UAV navigation', about: 'Brazilian Symposium on Robotics, João Pessoa, second author. Presented in November and waiting to appear on IEEE Xplore', year: '2026', url: 'https://www.natalnet.br/sbr2026/#schedule' },
  { title: 'Fine-tuning Transformer models with PEFT', about: 'Hugging Face and AI News Brazil', year: '2025', url: 'https://huggingface.co/blog/samuellimabraz/peft-methods' },
];

/** the image is a file in src/media/photos and the full certificate is in public/certificates */
export const CERTIFICATES = [
  { title: 'Quantum Enigmas', by: 'IBM SkillsBuild', when: 'Jun 2025', image: 'certificate-quantum-enigmas', file: '/certificates/quantum-enigmas.jpg', verify: 'https://www.credly.com/go/Ka7BZAaU' },
  { title: 'Basics of Quantum Information', by: 'IBM', when: 'Mar 2025', image: 'certificate-ibm-quantum-information', file: '/certificates/ibm-quantum-information.jpg', verify: 'https://www.credly.com/badges/8be64d2f-241e-4c82-9855-abf4343b3c00' },
  { title: 'Generative AI with Large Language Models', by: 'Amazon Web Services', when: 'Dec 2024', image: 'certificate-generative-ai-llm', file: '/certificates/generativeai-llm-.jpg', verify: 'https://www.coursera.org/verify/LG93SUN2FOYV' },
  { title: 'Finetuning Transformer Models', by: 'Codecademy', when: 'Aug 2024', image: 'certificate-finetuning-transformers', file: '/certificates/finetune-codeacademy.jpg', verify: 'https://www.codecademy.com/profiles/core1125022600/certificates/c48eab73789f42f49e97464d5ffdeb06' },
  { title: 'Deep Learning Specialization', by: 'DeepLearning.AI', when: 'Jul 2024', image: 'certificate-dl-specialization', file: '/certificates/dl-specialization.jpg', verify: 'https://coursera.org/share/c41cc5a69d2f652411004575c01b7645' },
  { title: 'OpenCV Bootcamp', by: 'OpenCV University', when: 'Jun 2024', image: 'certificate-opencv-bootcamp', file: '/certificates/opencv-bootcamp.jpg', verify: 'https://courses.opencv.org/certificates/36b9a0bf22a543f4824d483951ca7761' },
  { title: 'Machine Learning Specialization', by: 'DeepLearning.AI', when: 'Nov 2023', image: 'certificate-ml-specialization', file: '/certificates/ml-specialization.jpg', verify: 'https://coursera.org/share/c1412dd699127cb2b3627a73d493eb87' },
];
