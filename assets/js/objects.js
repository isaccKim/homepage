// What each object in the diorama is, what its detection label says, which page it opens,
// and what the two holographic walls show while it is hovered.
// Edit the text here; the pages themselves live in index.html.

export const WALL_DEFAULT = {
  left: {
    title: ['Welcome to my', 'homepage'],
    lines: ["I'm Seokwon, an M.S. student", 'working on 3D perception', 'for autonomous driving.'],
  },
  right: {
    title: ['Hover over it'],
    lines: ['to run the detector.', 'Click a box to open.'],
  },
};

export const OBJECTS = {
  about: {
    label: 'About me', score: '0.99', color: '#ff9ec4', page: 'about',
    left: { title: ['About me'], lines: ['Seokwon Kim', 'M.S. student, Visual AI Lab', 'Kyung Hee University'] },
    right: { img: 'assets/img/profile.jpg', crop: [0.1, 0.04, 0.8, 0.38] },
  },
  publications: {
    label: 'Publications', score: '0.98', color: '#57d2ff', page: 'publications',
    left: { title: ['Publications'], lines: ['MonoSAOD  CVPR 2026', 'ARNAI  Radiology: AI 2026', 'PWI  MEDINFO 2025'] },
    right: { img: 'assets/img/pub/monosaod.webp' },
  },
  medical: {
    label: 'Medical imaging', score: '0.96', color: '#c39bff', page: 'publications', filter: 'med',
    left: { title: ['Medical', 'imaging'], lines: ['Spine X-rays & perfusion MRI', 'w/ Pohang Stroke and', 'Spine Hospital'] },
    right: { img: 'assets/img/pub/arnai.webp' },
  },
  research: {
    label: 'Research', score: '0.97', color: '#3ff0b4', page: 'research',
    left: { title: ['Research'], lines: ['3D perception for', 'autonomous driving', 'Auto-labeling for 3D det.'] },
    right: { big: 'Visual AI Lab', small: 'Kyung Hee University  2025 -' },
  },
  news: {
    label: 'News', score: '0.95', color: '#ffb347', page: 'news',
    left: { title: ['News'], lines: ['2026.09  ARNAI in the press', '2026.09  ARNAI: Radiology AI', '2026.02  MonoSAOD: CVPR'] },
    right: { big: 'NEWS', small: 'latest  2026.09' },
  },
  education: {
    label: 'Education', score: '0.94', color: '#a594ff', page: 'education',
    left: { title: ['Education'], lines: ['M.S. AI  Kyung Hee Univ.', 'B.S. CSEE  Handong Global', 'University, Cum Laude'] },
    right: { big: 'KHU + HGU', small: '2019 -> now' },
  },
  awards: {
    label: 'Awards', score: '0.93', color: '#ffd84d', page: 'awards',
    left: { title: ['Awards'], lines: ['Grand Prize, Capstone 2024', "President's Award, E-Festa", '+ 3 more'] },
    right: { big: 'x5', small: 'awards & scholarships' },
  },
  running: {
    label: 'Running', score: '0.92', color: '#ff7a59', page: 'running',
    left: { title: ['Running'], lines: ['2,864 km since 2021', '689 runs, 5\'33"/km', 'two running apps built'] },
    right: { img: 'assets/img/run/tbilisi.webp' },
  },
  music: {
    label: 'Music', score: '0.94', color: '#c8ff6b', page: 'music',
    left: { title: ['Music'], lines: ['Guitar for worship songs', 'COUCH WORSHIP', 'Song of Handong #25'] },
    right: { big: 'GUITAR', small: '2 videos  1 release' },
  },
  contact: {
    label: 'Contact', score: '0.91', color: '#e8edf7', page: 'contact',
    left: { title: ['Contact'], lines: ['kimsw0683@khu.ac.kr', 'Scholar / GitHub / ORCID'] },
    right: { big: '@', small: 'kimsw0683@khu.ac.kr' },
  },
};

// Window titles for each page (shown as ~/name in the window bar)
export const PAGES = ['about', 'news', 'publications', 'research', 'education', 'awards', 'running', 'contact'];
