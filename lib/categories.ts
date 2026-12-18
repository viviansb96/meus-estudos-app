export interface StudyCategoryInfo {
  name: string;
  description: string;
  examples: string;
}

export const GENERIC_STUDY_TASK_NAME = 'Estudo Livre (Sem Certificação)';

export const PROFESSIONAL_CATEGORIES: StudyCategoryInfo[] = [
  {
    name: 'Certificação de Fabricante & Plataforma',
    description: 'Exames oficiais focados em ferramentas, tecnologias ou fabricantes específicos.',
    examples: 'Ex: Zscaler ZTDE, Fortinet NSE, AWS Security, Cisco CCNA, Microsoft SC-200.',
  },
  {
    name: 'Certificação de Mercado (Vendor-Neutral)',
    description: 'Certificações conceituais e normativas independentes de um único fabricante.',
    examples: 'Ex: CompTIA Security+, CISSP, CEH, ISO 27001, ITIL.',
  },
  {
    name: 'Cursos Técnicos & Laboratórios',
    description: 'Trilhas práticas, bootcamps, CTFs e laboratórios hands-on de tecnologia.',
    examples: 'Ex: TryHackMe, Hack The Box, Curso de Redes, Python para Segurança.',
  },
  {
    name: 'Idiomas & Comunicação',
    description: 'Estudos de línguas estrangeiras, leitura técnica e conversação profissional.',
    examples: 'Ex: Inglês Técnico, Conversação, Espanhol Corporativo.',
  },
  {
    name: 'Formação Acadêmica & Pós-Graduação',
    description: 'Disciplinas de graduação, MBA, especializações e pesquisas acadêmicas.',
    examples: 'Ex: Pós em Cibersegurança, Mestrado, TCC.',
  },
  {
    name: 'Estudo Livre & Geral',
    description: 'Temas variados, revisões e leituras que não fazem parte de uma certificação.',
    examples: 'Ex: Leitura de artigos, documentação técnica, revisão semanal.',
  },
];
