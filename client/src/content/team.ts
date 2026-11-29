export interface TeamMember {
  id: string;
  name: string;
  title: string;
  bio: string;
  portrait: string;
  email?: string;
  github?: string;
  linkedin?: string;
  portfolio?: string;
  isLead?: boolean;
  isProjectManager?: boolean;
}

export const teamMembers: TeamMember[] = [
  {
    id: 'mahmoud-hassan',
    name: 'Mahmoud Hassan',
    title: 'Full Stack Developer',
    bio: 'Junior Full-Stack Developer and Computer Science student with hands-on experience in building web applications using React.js, Node.js, and Express.js. Currently working as a freelance developer and pursuing DEPI training with Rowad Misr. Completed ITI React training, with additional knowledge of databases, Docker, DevOps, Python, and Generative AI. Passionate about building practical applications and continuously improving software development skills.',
    portrait: '/team/mahmoud-hassan.jpg',
    email: 'mahmoudalassiouty1@gmail.com',
    github: 'https://github.com/Mahmoud-Elassuty',
    linkedin: 'https://www.linkedin.com/in/mahmoud-hassan17',
    portfolio: 'https://mahmoud-portfolio-react.vercel.app/',
    isLead: true,
    isProjectManager: true,
  },
  {
    id: 'ahmed-shawky',
    name: 'Ahmed Shawky',
    title: 'Junior React Front-End Developer',
    bio: "Hi, I'm Ahmed, a Junior React Front-End Developer passionate about building fast, responsive, and user-friendly websites. I focus on clean code, accessibility, and great user experiences while delivering quality work and maintaining clear communication with clients.",
    portrait: '/team/ahmed-shawky.webp',
    email: 'ahmedshawky10001@gmail.com',
    github: 'https://github.com/ahmedshawky10001-svg',
    linkedin: 'https://www.linkedin.com/in/ahmed-shawky-a6a4ab356',
  },
  {
    id: 'esraa-osama',
    name: 'Esraa Osama',
    title: 'Junior React Frontend Developer',
    bio: "I'm Esraa Osama, a Computer Science student and Junior React Frontend Developer. I'm passionate about web development, creating responsive websites, and writing clean, efficient code. I enjoy learning new technologies, solving problems, and continuously improving my technical skills.",
    portrait: '/team/esraa-osama.webp',
    email: 'esraakonswa803@gmail.com',
    github: 'https://github.com/esraakonswa',
    linkedin: 'https://www.linkedin.com/in/esraa-osama-konswa-2728a7348/',
  },
  {
    id: 'mahmoud-mordi',
    name: 'Mahmoud Mordi',
    title: 'React Frontend Developer',
    bio: "I'm Mahmoud, a Computer Science student and React Frontend trainee in the DEPI initiative. I enjoy building structured, user-friendly interfaces, backed by a solid foundation in problem solving that helps me write cleaner code and approach technical challenges analytically.",
    portrait: '/team/mahmoud-mordi.png',
    email: 'mahmoud.mm.mordi@gmail.com',
    github: 'https://github.com/Mahmoud-Mordi',
    linkedin: 'https://www.linkedin.com/in/mahmoudmmordi',
  },
  {
    id: 'saif-alsharkawy',
    name: 'Saif AlSharkawy',
    title: 'React Front-End Developer',
    bio: "Hi, I'm Saif Alsharkawy, an aspiring React Front-End Developer passionate about building fast, responsive, and user-friendly websites. I focus on clean code, accessibility, and delivering high-quality work through clear communication and reliability.",
    portrait: '/team/saif-alsharkawy.webp',
    email: 'saifalshrkawy65@gmail.com',
    linkedin: 'https://www.linkedin.com/in/saif-alshrkawy-a006b6319',
  },
  {
    id: 'haneen-mahmoud',
    name: 'Haneen Mahmoud',
    title: 'Computer Science Student · AI & Software Development',
    bio: "Hi, I'm Haneen, a Computer Science student passionate about Artificial Intelligence and software development. I enjoy learning new technologies, solving problems, and working with others to turn ideas into practical solutions. My goal is to grow my skills and contribute to innovative projects.",
    portrait: '/team/haneen-mahmoud.webp',
    email: 'haneenmahmoudm259@gmail.com',
    github: 'https://github.com/1haneenmah',
    linkedin: 'https://www.linkedin.com/in/haneen-mahmoud-a1657437a/',
  },
];
