// Nomes de programas e cursos em inglês (parte antes do " — "; a sigla da instituição fica).
const EN = {
  'Física': 'Physics', 'Ciências': 'Sciences', 'Engenharia de Materiais': 'Materials Engineering',
  'Engenharia Metalúrgica': 'Metallurgical Engineering', 'Química Industrial': 'Industrial Chemistry',
  'Engenharia Mecânica': 'Mechanical Engineering', 'Engenharia de Minas': 'Mining Engineering',
  'Engenharia Geológica': 'Geological Engineering', 'Engenharia Civil': 'Civil Engineering',
  'Engenharia de Controle e Automação': 'Control and Automation Engineering',
  'Engenharia de Automação e Controle': 'Control and Automation Engineering',
  'Química': 'Chemistry', 'Modelagem Matemática e Computacional': 'Mathematical and Computational Modeling',
  'Biotecnologia': 'Biotechnology', 'Física Aplicada': 'Applied Physics', 'Medicina Molecular': 'Molecular Medicine',
  'Conservação e Restauro': 'Conservation and Restoration', 'Engenharia': 'Engineering', 'Engenharia Química': 'Chemical Engineering',
};
export const programa = (s, lang) => {
  if (!s || lang !== 'en') return s;
  const [nome, ...resto] = s.split(' — ');
  return [EN[nome] ?? nome, ...resto].join(' — ');
};
