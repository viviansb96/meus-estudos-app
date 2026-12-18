import fs from 'fs';
import path from 'path';
import { GENERIC_STUDY_TASK_NAME } from './categories';

/**
 * Trava tripla de segurança:
 * O banco fictício NUNCA é ativado em produção ou na Vercel.
 * Só funciona localmente com NODE_ENV === 'development', sem flag VERCEL, e com LOCAL_MOCK_DB === 'true' no .env.local.
 */
export function isLocalMockEnabled(): boolean {
  return (
    process.env.NODE_ENV === 'development' &&
    !process.env.VERCEL &&
    process.env.LOCAL_MOCK_DB === 'true'
  );
}

export interface MockContent {
  _id: string;
  name: string;
  categoryId: { _id: string; name: string };
  userId: string;
  status: string;
  investment: number;
  manualHours: number;
  startDate: string;
  endDate?: string | null;
  certificationDate?: string | null;
  expirationDate?: string | null;
  isPrivateOnProfile?: boolean;
  createdAt: string;
}

export interface MockSession {
  _id: string;
  userId: string;
  contentId: { _id: string; name: string } | null;
  taskLabel?: string;
  isGeneric?: boolean;
  durationInSeconds: number;
  createdAt: string;
}

export interface MockPeerUser {
  id: string;
  name: string;
  imageUrl: string;
}

export interface MockNotification {
  _id: string;
  recipientId: string;
  senderId?: string;
  senderName?: string;
  senderImage?: string;
  type: 'poke' | 'feature';
  pokeTone?: 'praise' | 'nudge' | 'fire';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface MockUserSettings {
  isPublic: boolean;
  participateInRanking: boolean;
}

interface MockDatabaseSchema {
  seededUsers: string[];
  contents: MockContent[];
  sessions: MockSession[];
  peers: MockPeerUser[];
  notifications: MockNotification[];
  userSettings: Record<string, MockUserSettings>;
}

const MOCK_FILE_PATH = path.join(process.cwd(), '.next', 'local-mock-db-v3.json');

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function daysOffsetISO(daysAgo: number, hourBrazil = 19): string {
  const now = new Date();
  const baseBrazilStr = now.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const anchor = new Date(`${baseBrazilStr}T${String(hourBrazil).padStart(2, '0')}:30:00-03:00`);
  anchor.setDate(anchor.getDate() - daysAgo);
  return anchor.toISOString();
}

function minutesAgoISO(minsAgo: number): string {
  return new Date(Date.now() - minsAgo * 60 * 1000).toISOString();
}

function futureDaysISO(daysAhead: number): string {
  const now = new Date();
  now.setDate(now.getDate() + daysAhead);
  return now.toISOString().split('T')[0] + 'T00:00:00.000Z';
}

const DEFAULT_PEERS: MockPeerUser[] = [
  { id: 'mock_peer_1', name: 'Mariana Costa', imageUrl: '' },
  { id: 'mock_peer_2', name: 'Lucas Andrade', imageUrl: '' },
  { id: 'mock_peer_3', name: 'Rafael Mendes', imageUrl: '' },
  { id: 'mock_peer_4', name: 'Camila Rocha', imageUrl: '' },
];

function loadStore(): MockDatabaseSchema {
  try {
    if (fs.existsSync(MOCK_FILE_PATH)) {
      const raw = fs.readFileSync(MOCK_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as MockDatabaseSchema;
      if (parsed && Array.isArray(parsed.contents) && Array.isArray(parsed.sessions)) {
        parsed.notifications = Array.isArray(parsed.notifications) ? parsed.notifications : [];
        parsed.userSettings = parsed.userSettings || {};
        return parsed;
      }
    }
  } catch {
    // Recria store limpo caso arquivo temporário esteja inválido
  }
  return {
    seededUsers: [],
    contents: [],
    sessions: [],
    peers: DEFAULT_PEERS,
    notifications: [],
    userSettings: {
      mock_peer_1: { isPublic: true, participateInRanking: true },
      mock_peer_2: { isPublic: true, participateInRanking: true },
      mock_peer_3: { isPublic: true, participateInRanking: true },
      mock_peer_4: { isPublic: false, participateInRanking: true },
    },
  };
}

function saveStore(store: MockDatabaseSchema) {
  try {
    const dir = path.dirname(MOCK_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(MOCK_FILE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // Ignora falha de escrita em disco se ocorrer
  }
}

export function ensureUserSeeded(userId: string): MockDatabaseSchema {
  const store = loadStore();
  if (!store.peers || store.peers.length === 0) {
    store.peers = DEFAULT_PEERS;
  }

  // Garante configurações dos colegas fictícios
  if (!store.userSettings.mock_peer_1) store.userSettings.mock_peer_1 = { isPublic: true, participateInRanking: true };
  if (!store.userSettings.mock_peer_2) store.userSettings.mock_peer_2 = { isPublic: true, participateInRanking: true };
  if (!store.userSettings.mock_peer_3) store.userSettings.mock_peer_3 = { isPublic: true, participateInRanking: true };
  if (!store.userSettings.mock_peer_4) store.userSettings.mock_peer_4 = { isPublic: false, participateInRanking: true };

  const catVendor = { _id: 'cat_fabricante', name: 'Certificação de Fabricante & Plataforma' };
  const catMarket = { _id: 'cat_mercado', name: 'Certificação de Mercado (Vendor-Neutral)' };
  const catLabs = { _id: 'cat_labs', name: 'Cursos Técnicos & Laboratórios' };
  const catLang = { _id: 'cat_idiomas', name: 'Idiomas & Comunicação' };

  // Popula certificações CONCLUÍDAS dos colegas fictícios (para visualização de Perfil Público no Ranking)
  const hasPeerContents = store.contents.some((c) => c.userId.startsWith('mock_peer_'));
  if (!hasPeerContents) {
    store.contents.push(
      {
        _id: makeId('cnt_p'),
        name: 'Palo Alto Networks PCNSE',
        categoryId: catVendor,
        userId: 'mock_peer_1',
        status: 'Concluída',
        isPrivateOnProfile: false,
        investment: 2400,
        manualHours: 84,
        startDate: daysOffsetISO(120),
        endDate: daysOffsetISO(30),
        certificationDate: daysOffsetISO(28),
        createdAt: daysOffsetISO(120),
      },
      {
        _id: makeId('cnt_p'),
        name: 'CompTIA CySA+ (CS0-003)',
        categoryId: catMarket,
        userId: 'mock_peer_1',
        status: 'Concluída',
        isPrivateOnProfile: false,
        investment: 2100,
        manualHours: 72,
        startDate: daysOffsetISO(210),
        endDate: daysOffsetISO(130),
        certificationDate: daysOffsetISO(128),
        createdAt: daysOffsetISO(210),
      },
      {
        _id: makeId('cnt_p'),
        name: 'ISC2 CISSP (Em preparação)',
        categoryId: catMarket,
        userId: 'mock_peer_1',
        status: 'Em Andamento', // NÃO deve aparecer no Perfil Público (apenas concluídas aparecem!)
        isPrivateOnProfile: false,
        investment: 3900,
        manualHours: 45,
        startDate: daysOffsetISO(20),
        createdAt: daysOffsetISO(20),
      },
      {
        _id: makeId('cnt_p'),
        name: 'AWS Certified Solutions Architect – Associate',
        categoryId: catVendor,
        userId: 'mock_peer_2',
        status: 'Concluída',
        isPrivateOnProfile: false,
        investment: 1200,
        manualHours: 61,
        startDate: daysOffsetISO(90),
        certificationDate: daysOffsetISO(15),
        createdAt: daysOffsetISO(90),
      },
      {
        _id: makeId('cnt_p'),
        name: 'CompTIA Network+ (N10-009)',
        categoryId: catMarket,
        userId: 'mock_peer_3',
        status: 'Concluída',
        isPrivateOnProfile: false,
        investment: 1500,
        manualHours: 52,
        startDate: daysOffsetISO(110),
        certificationDate: daysOffsetISO(40),
        createdAt: daysOffsetISO(110),
      }
    );
  }

  if (store.seededUsers.includes(userId)) {
    if (!store.userSettings[userId]) {
      store.userSettings[userId] = { isPublic: true, participateInRanking: true };
      saveStore(store);
    }
    return store;
  }

  // No ambiente de testes local, inicia participando para visualizar o ranking, podendo sair/entrar com 1 clique
  store.userSettings[userId] = {
    isPublic: true,
    participateInRanking: true,
  };

  const c1: MockContent = {
    _id: makeId('cnt'),
    name: 'Zscaler Digital Transformation Engineer (ZTDE)',
    categoryId: catVendor,
    userId,
    status: 'Em Andamento',
    isPrivateOnProfile: false,
    investment: 1650,
    manualHours: 36.5,
    startDate: daysOffsetISO(28),
    endDate: futureDaysISO(35),
    certificationDate: null,
    expirationDate: null,
    createdAt: daysOffsetISO(28),
  };

  const c2: MockContent = {
    _id: makeId('cnt'),
    name: 'CompTIA Security+ (SY0-701)',
    categoryId: catMarket,
    userId,
    status: 'Em Andamento',
    isPrivateOnProfile: false,
    investment: 2150,
    manualHours: 48.25,
    startDate: daysOffsetISO(45),
    endDate: futureDaysISO(20),
    certificationDate: null,
    expirationDate: null,
    createdAt: daysOffsetISO(45),
  };

  const c3: MockContent = {
    _id: makeId('cnt'),
    name: 'Laboratórios Cloud Security & Zero Trust',
    categoryId: catLabs,
    userId,
    status: 'Em Andamento',
    isPrivateOnProfile: false,
    investment: 1580,
    manualHours: 19.0,
    startDate: daysOffsetISO(15),
    endDate: futureDaysISO(60),
    certificationDate: null,
    expirationDate: null,
    createdAt: daysOffsetISO(15),
  };

  const c4: MockContent = {
    _id: makeId('cnt'),
    name: 'Inglês Técnico — Conversação & Documentação',
    categoryId: catLang,
    userId,
    status: 'Pausada',
    isPrivateOnProfile: false,
    investment: 450,
    manualHours: 24.0,
    startDate: daysOffsetISO(70),
    endDate: null,
    certificationDate: null,
    expirationDate: null,
    createdAt: daysOffsetISO(70),
  };

  const c5: MockContent = {
    _id: makeId('cnt'),
    name: 'Cisco CCNA (200-301)',
    categoryId: catVendor,
    userId,
    status: 'Concluída',
    isPrivateOnProfile: false, // Visível no Perfil Público
    investment: 1890,
    manualHours: 92.0,
    startDate: daysOffsetISO(240),
    endDate: daysOffsetISO(160),
    certificationDate: daysOffsetISO(158),
    expirationDate: futureDaysISO(55),
    createdAt: daysOffsetISO(240),
  };

  const c6: MockContent = {
    _id: makeId('cnt'),
    name: 'Fortinet NSE 4 — FortiOS Administrator',
    categoryId: catVendor,
    userId,
    status: 'Concluída',
    isPrivateOnProfile: true, // Exemplo de certificação concluída marcada como PRIVADA no perfil!
    investment: 2100,
    manualHours: 54.0,
    startDate: daysOffsetISO(140),
    endDate: daysOffsetISO(90),
    certificationDate: daysOffsetISO(88),
    expirationDate: futureDaysISO(420),
    createdAt: daysOffsetISO(140),
  };

  store.contents.push(c1, c2, c3, c4, c5, c6);

  // Sessões do usuário logado
  const userSessionPlan: Array<{ daysAgo: number; seconds: number; content: MockContent | null }> = [
    { daysAgo: 0, seconds: 5400, content: c1 },
    { daysAgo: 0, seconds: 2700, content: null },
    { daysAgo: 1, seconds: 7200, content: c1 },
    { daysAgo: 2, seconds: 6300, content: c2 },
    { daysAgo: 3, seconds: 5400, content: c3 },
    { daysAgo: 4, seconds: 8100, content: c1 },
    { daysAgo: 5, seconds: 4500, content: c2 },
    { daysAgo: 7, seconds: 7200, content: c1 },
    { daysAgo: 9, seconds: 5400, content: c3 },
    { daysAgo: 11, seconds: 9000, content: c2 },
    { daysAgo: 13, seconds: 6300, content: c1 },
    { daysAgo: 15, seconds: 7200, content: c2 },
    { daysAgo: 19, seconds: 8400, content: c1 },
    { daysAgo: 22, seconds: 7200, content: c3 },
  ];

  for (const item of userSessionPlan) {
    store.sessions.push({
      _id: makeId('ses'),
      userId,
      contentId: item.content ? { _id: item.content._id, name: item.content.name } : null,
      taskLabel: item.content ? item.content.name : GENERIC_STUDY_TASK_NAME,
      isGeneric: !item.content,
      durationInSeconds: item.seconds,
      createdAt: daysOffsetISO(item.daysAgo),
    });
  }

  // Sessões dos colegas fictícios
  const hasPeerSessions = store.sessions.some((s) => s.userId.startsWith('mock_peer_'));
  if (!hasPeerSessions) {
    const dummyContent = { _id: 'cnt_peer', name: 'Cybersecurity Track' };
    const peerPlans: Array<{ peerId: string; daysAgo: number; seconds: number }> = [
      { peerId: 'mock_peer_1', daysAgo: 0, seconds: 9000 },
      { peerId: 'mock_peer_1', daysAgo: 1, seconds: 10800 },
      { peerId: 'mock_peer_1', daysAgo: 2, seconds: 7200 },
      { peerId: 'mock_peer_1', daysAgo: 3, seconds: 7200 },
      { peerId: 'mock_peer_1', daysAgo: 4, seconds: 5400 },
      { peerId: 'mock_peer_1', daysAgo: 5, seconds: 7200 },
      { peerId: 'mock_peer_1', daysAgo: 6, seconds: 5400 },
      { peerId: 'mock_peer_1', daysAgo: 8, seconds: 14400 },

      { peerId: 'mock_peer_2', daysAgo: 0, seconds: 5400 },
      { peerId: 'mock_peer_2', daysAgo: 1, seconds: 7200 },
      { peerId: 'mock_peer_2', daysAgo: 2, seconds: 5400 },
      { peerId: 'mock_peer_2', daysAgo: 3, seconds: 3600 },
      { peerId: 'mock_peer_2', daysAgo: 6, seconds: 14400 },
      { peerId: 'mock_peer_2', daysAgo: 9, seconds: 12600 },

      { peerId: 'mock_peer_3', daysAgo: 0, seconds: 3600 },
      { peerId: 'mock_peer_3', daysAgo: 1, seconds: 4500 },
      { peerId: 'mock_peer_3', daysAgo: 7, seconds: 10800 },

      { peerId: 'mock_peer_4', daysAgo: 2, seconds: 5400 },
      { peerId: 'mock_peer_4', daysAgo: 6, seconds: 7200 },
    ];

    for (const p of peerPlans) {
      store.sessions.push({
        _id: makeId('ses'),
        userId: p.peerId,
        contentId: dummyContent,
        durationInSeconds: p.seconds,
        createdAt: daysOffsetISO(p.daysAgo),
      });
    }
  }

  // Notificações iniciais
  store.notifications.push(
    {
      _id: `ntf_v3_features_${userId}`,
      recipientId: userId,
      type: 'feature',
      title: 'Novidades disponíveis no StudyTracker!',
      message:
        'Confira os novos recursos adicionados ao seu ambiente de estudos e à Liga Semanal.',
      read: false,
      createdAt: minutesAgoISO(3),
    },
    {
      _id: makeId('ntf'),
      recipientId: userId,
      senderId: 'mock_peer_1',
      senderName: 'Mariana Costa',
      type: 'poke',
      pokeTone: 'praise',
      title: 'Mariana Costa cutucou você!',
      message: 'Mandando muito bem nos estudos! Continue nesse ritmo que a aprovação vem! 👏',
      read: false,
      createdAt: minutesAgoISO(22),
    },
    {
      _id: makeId('ntf'),
      recipientId: userId,
      senderId: 'mock_peer_2',
      senderName: 'Lucas Andrade',
      type: 'poke',
      pokeTone: 'nudge',
      title: 'Lucas Andrade cutucou você!',
      message: 'Bora estudar mais hoje! Estou encostando na sua posição na Liga! 🔥',
      read: false,
      createdAt: minutesAgoISO(95),
    }
  );

  store.seededUsers.push(userId);
  saveStore(store);
  return store;
}

export function getMockContents(userId: string): MockContent[] {
  const store = ensureUserSeeded(userId);
  return store.contents
    .filter((c) => c.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function createMockContent(
  userId: string,
  data: {
    name: string;
    categoryName: string;
    status: string;
    investment: number;
    manualHours: number;
    startDate?: string;
    endDate?: string;
    certificationDate?: string;
    expirationDate?: string;
    isPrivateOnProfile?: boolean;
  }
): MockContent {
  const store = ensureUserSeeded(userId);
  const newItem: MockContent = {
    _id: makeId('cnt'),
    name: data.name,
    categoryId: { _id: makeId('cat'), name: data.categoryName || 'Estudo Livre & Geral' },
    userId,
    status: data.status || 'Em Andamento',
    investment: Number(data.investment) || 0,
    manualHours: Number(data.manualHours) || 0,
    startDate: data.startDate ? new Date(data.startDate).toISOString() : new Date().toISOString(),
    endDate: data.endDate ? new Date(data.endDate).toISOString() : null,
    certificationDate: data.certificationDate ? new Date(data.certificationDate).toISOString() : null,
    expirationDate: data.expirationDate ? new Date(data.expirationDate).toISOString() : null,
    isPrivateOnProfile: Boolean(data.isPrivateOnProfile),
    createdAt: new Date().toISOString(),
  };
  store.contents.unshift(newItem);
  saveStore(store);
  return newItem;
}

export function updateMockContent(
  userId: string,
  id: string,
  fields: Record<string, unknown>
): MockContent | null {
  const store = ensureUserSeeded(userId);
  const idx = store.contents.findIndex((c) => c._id === id && c.userId === userId);
  if (idx === -1) return null;

  const existing = store.contents[idx];
  const updated: MockContent = { ...existing };

  if (fields.name !== undefined) updated.name = String(fields.name);
  if (fields.categoryName !== undefined) {
    updated.categoryId = {
      _id: existing.categoryId?._id || makeId('cat'),
      name: String(fields.categoryName || 'Estudo Livre & Geral'),
    };
  }
  if (fields.status !== undefined) updated.status = String(fields.status);
  if (fields.investment !== undefined) updated.investment = Number(fields.investment) || 0;
  if (fields.manualHours !== undefined) updated.manualHours = Number(fields.manualHours) || 0;
  if (fields.isPrivateOnProfile !== undefined) updated.isPrivateOnProfile = Boolean(fields.isPrivateOnProfile);
  if (fields.startDate !== undefined) {
    updated.startDate = fields.startDate ? new Date(String(fields.startDate)).toISOString() : existing.startDate;
  }
  if (fields.endDate !== undefined) {
    updated.endDate = fields.endDate ? new Date(String(fields.endDate)).toISOString() : null;
  }
  if (fields.certificationDate !== undefined) {
    updated.certificationDate = fields.certificationDate ? new Date(String(fields.certificationDate)).toISOString() : null;
  }
  if (fields.expirationDate !== undefined) {
    updated.expirationDate = fields.expirationDate ? new Date(String(fields.expirationDate)).toISOString() : null;
  }

  store.contents[idx] = updated;
  saveStore(store);
  return updated;
}

export function deleteMockContent(userId: string, id: string): boolean {
  const store = ensureUserSeeded(userId);
  const before = store.contents.length;
  store.contents = store.contents.filter((c) => !(c._id === id && c.userId === userId));
  saveStore(store);
  return store.contents.length < before;
}

export function getMockSessions(userId: string): MockSession[] {
  const store = ensureUserSeeded(userId);
  return store.sessions
    .filter((s) => s.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function createMockSession(
  userId: string,
  taskName: string,
  durationInSeconds: number,
  sessionDate: Date,
  isGeneric = false
): MockSession {
  const store = ensureUserSeeded(userId);

  if (isGeneric || taskName === GENERIC_STUDY_TASK_NAME) {
    const genericSession: MockSession = {
      _id: makeId('ses'),
      userId,
      contentId: null,
      taskLabel: taskName || GENERIC_STUDY_TASK_NAME,
      isGeneric: true,
      durationInSeconds,
      createdAt: sessionDate.toISOString(),
    };
    store.sessions.unshift(genericSession);
    saveStore(store);
    return genericSession;
  }

  let content = store.contents.find((c) => c.userId === userId && c.name === taskName);

  if (!content) {
    content = {
      _id: makeId('cnt'),
      name: taskName,
      categoryId: { _id: 'cat_livre', name: 'Estudo Livre & Geral' },
      userId,
      status: 'Em Andamento',
      isPrivateOnProfile: false,
      investment: 0,
      manualHours: 0,
      startDate: new Date().toISOString(),
      endDate: null,
      certificationDate: null,
      expirationDate: null,
      createdAt: new Date().toISOString(),
    };
    store.contents.unshift(content);
  }

  content.manualHours = Number(((content.manualHours || 0) + durationInSeconds / 3600).toFixed(4));

  const newSession: MockSession = {
    _id: makeId('ses'),
    userId,
    contentId: { _id: content._id, name: content.name },
    taskLabel: content.name,
    isGeneric: false,
    durationInSeconds,
    createdAt: sessionDate.toISOString(),
  };

  store.sessions.unshift(newSession);
  saveStore(store);
  return newSession;
}

export function getAllMockSessionsAndPeers(userId: string): {
  sessions: MockSession[];
  peers: MockPeerUser[];
  userSettings: Record<string, MockUserSettings>;
} {
  const store = ensureUserSeeded(userId);
  return {
    sessions: store.sessions,
    peers: store.peers,
    userSettings: store.userSettings,
  };
}

// === NOTIFICAÇÕES & CUTUCADAS ===
export function getMockUnreadNotifications(userId: string): MockNotification[] {
  const store = ensureUserSeeded(userId);
  return store.notifications
    .filter((n) => n.recipientId === userId && !n.read)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function markMockNotificationsRead(userId: string, notificationId?: string | 'all'): number {
  const store = ensureUserSeeded(userId);
  let count = 0;
  store.notifications.forEach((n) => {
    if (n.recipientId === userId && !n.read) {
      if (!notificationId || notificationId === 'all' || n._id === notificationId) {
        n.read = true;
        count++;
      }
    }
  });
  saveStore(store);
  return count;
}

export function createMockPoke(params: {
  senderId: string;
  senderName: string;
  senderImage?: string;
  recipientId: string;
  pokeTone: 'praise' | 'nudge' | 'fire';
  message: string;
}): MockNotification {
  const store = ensureUserSeeded(params.senderId);
  const notif: MockNotification = {
    _id: makeId('ntf'),
    recipientId: params.recipientId,
    senderId: params.senderId,
    senderName: params.senderName,
    senderImage: params.senderImage,
    type: 'poke',
    pokeTone: params.pokeTone,
    title: `${params.senderName} cutucou você!`,
    message: params.message,
    read: false,
    createdAt: new Date().toISOString(),
  };
  store.notifications.unshift(notif);
  saveStore(store);
  return notif;
}

// === CONFIGURAÇÕES DE PERFIL (PÚBLICO + PARTICIPAÇÃO NO RANKING) ===
export function getMockUserSettings(userId: string): MockUserSettings {
  const store = ensureUserSeeded(userId);
  return store.userSettings[userId] || { isPublic: false, participateInRanking: false };
}

export function updateMockUserSettings(
  userId: string,
  patch: Partial<MockUserSettings>
): MockUserSettings {
  const store = ensureUserSeeded(userId);
  const current = store.userSettings[userId] || { isPublic: false, participateInRanking: false };
  const next: MockUserSettings = {
    isPublic: patch.isPublic !== undefined ? Boolean(patch.isPublic) : current.isPublic,
    participateInRanking:
      patch.participateInRanking !== undefined ? Boolean(patch.participateInRanking) : current.participateInRanking,
  };
  store.userSettings[userId] = next;
  saveStore(store);
  return next;
}

export function getMockUserContentsAndSessions(
  requesterId: string,
  targetUserId: string
): {
  isPublic: boolean;
  completedCertifications: Array<{ name: string; categoryName: string }>;
  sessions: Array<{ durationInSeconds: number; createdAt: string }>;
} {
  const store = ensureUserSeeded(requesterId);
  const isPublic = Boolean(store.userSettings[targetUserId]?.isPublic);

  if (!isPublic && requesterId !== targetUserId) {
    return { isPublic: false, completedCertifications: [], sessions: [] };
  }

  // WHITELIST ESTRITA: SOMENTE certificações CONCLUÍDAS que NÃO estejam marcadas como privadas (isPrivateOnProfile !== true)
  const completedCertifications = store.contents
    .filter(
      (c) =>
        c.userId === targetUserId &&
        c.status === 'Concluída' &&
        !c.isPrivateOnProfile
    )
    .map((c) => ({
      name: c.name,
      categoryName: c.categoryId?.name || 'Certificação',
    }));

  const sessions = store.sessions
    .filter((s) => s.userId === targetUserId)
    .map((s) => ({
      durationInSeconds: s.durationInSeconds,
      createdAt: s.createdAt,
    }));

  return { isPublic, completedCertifications, sessions };
}
